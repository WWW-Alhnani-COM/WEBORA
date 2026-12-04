import type { ApiErrorPayload, ApiRequestOptions, ApiResult } from './types'

const API_BASE_URL = (import.meta.env.VITE_API_BASE_URL ?? '').replace(/\/+$/, '')
let accessTokenProvider: (() => string | null | Promise<string | null>) | undefined

export class ApiError extends Error {
  readonly status: number
  readonly code?: string
  readonly details?: unknown

  constructor(message: string, status: number, payload?: ApiErrorPayload) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = payload?.code
    this.details = payload?.details
  }
}

export function configureAccessTokenProvider(provider?: () => string | null | Promise<string | null>) {
  accessTokenProvider = provider
}

export function getApiBaseUrl() {
  return API_BASE_URL
}

export async function apiRequest<T>(path: string, options: ApiRequestOptions = {}): Promise<ApiResult<T>> {
  if (!API_BASE_URL) {
    throw new ApiError('API is not configured. Set VITE_API_BASE_URL before enabling server-backed actions.', 0, { code: 'API_NOT_CONFIGURED' })
  }

  const { body, token, headers: suppliedHeaders, ...requestOptions } = options
  const headers = new Headers(suppliedHeaders)
  const isFormData = typeof FormData !== 'undefined' && body instanceof FormData
  if (body !== undefined && !isFormData) headers.set('Content-Type', 'application/json')
  headers.set('Accept', 'application/json')

  const accessToken = token ?? await accessTokenProvider?.()
  if (accessToken) headers.set('Authorization', 'Bearer ' + accessToken)

  const normalizedPath = path.startsWith('/') ? path : '/' + path
  let response: Response
  try {
    response = await fetch(API_BASE_URL + normalizedPath, {
      ...requestOptions,
      headers,
      body: body === undefined ? undefined : isFormData ? body as FormData : JSON.stringify(body),
      credentials: requestOptions.credentials ?? 'include',
    })
  } catch (error) {
    throw new ApiError(error instanceof Error ? error.message : 'Unable to reach the API.', 0, { code: 'NETWORK_ERROR' })
  }

  const contentType = response.headers.get('content-type') ?? ''
  let payload: unknown
  try {
    payload = response.status === 204
      ? undefined
      : contentType.includes('application/json')
        ? await response.json()
        : await response.text()
  } catch {
    throw new ApiError('The server returned an unreadable response.', response.status, { code: 'INVALID_RESPONSE' })
  }

  if (!response.ok) {
    const errorPayload = typeof payload === 'object' && payload !== null ? payload as ApiErrorPayload : undefined
    const message = errorPayload?.message ?? (typeof payload === 'string' && payload ? payload : response.statusText || 'Request failed')
    throw new ApiError(message, response.status, errorPayload)
  }

  return { data: payload as T, status: response.status, headers: response.headers }
}

export const api = {
  get: <T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) => apiRequest<T>(path, { ...options, method: 'GET' }),
  post: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) => apiRequest<T>(path, { ...options, method: 'POST', body }),
  put: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) => apiRequest<T>(path, { ...options, method: 'PUT', body }),
  patch: <T>(path: string, body?: unknown, options?: Omit<ApiRequestOptions, 'method' | 'body'>) => apiRequest<T>(path, { ...options, method: 'PATCH', body }),
  delete: <T>(path: string, options?: Omit<ApiRequestOptions, 'method' | 'body'>) => apiRequest<T>(path, { ...options, method: 'DELETE' }),
}

/** Resolve API-served media paths against the API origin, not the storefront origin. */
export function resolveApiAssetUrl(value?: string | null): string {
  if (!value) return ''
  const url = value.trim()
  if (!url || /^(data:|blob:)/i.test(url)) return url
  try {
    const base = API_BASE_URL || (typeof window !== 'undefined' ? window.location.origin : '')
    return base ? new URL(url, base).toString() : url
  } catch {
    return url
  }
}
