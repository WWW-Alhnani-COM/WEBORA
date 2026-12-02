const STORAGE_VERSION = 1

type StoredEnvelope<T> = {
  version: number
  value: T
}

export function readStoredValue<T>(key: string, fallback: T): T {
  try {
    if (typeof window === 'undefined') return fallback
    const raw = window.localStorage.getItem(key)
    if (!raw) return fallback

    const parsed = JSON.parse(raw) as T | StoredEnvelope<T>
    if (typeof parsed === 'object' && parsed !== null && 'version' in parsed && 'value' in parsed) {
      const envelope = parsed as StoredEnvelope<T>
      return envelope.version === STORAGE_VERSION ? envelope.value : fallback
    }

    // Migrate the previous unversioned prototype value once.
    writeStoredValue(key, parsed as T)
    return parsed as T
  } catch {
    return fallback
  }
}

export function writeStoredValue<T>(key: string, value: T): void {
  try {
    if (typeof window === 'undefined') return
    const envelope: StoredEnvelope<T> = { version: STORAGE_VERSION, value }
    window.localStorage.setItem(key, JSON.stringify(envelope))
  } catch {
    // Storage can be unavailable in private browsing or restricted environments.
  }
}
