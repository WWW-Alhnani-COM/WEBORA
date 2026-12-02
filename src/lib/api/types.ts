export type ApiRequestOptions = Omit<RequestInit, 'body'> & { body?: unknown; token?: string | null }

export type ApiEnvelope<T> = {
  data: T
  message?: string
  meta?: { page?: number; pageSize?: number; total?: number }
}

export type ApiErrorPayload = {
  code?: string
  message?: string
  details?: unknown
}

export type ApiResult<T> = {
  data: T
  status: number
  headers: Headers
}
