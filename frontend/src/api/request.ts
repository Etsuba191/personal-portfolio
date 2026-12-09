export const API_URL = (
  import.meta.env.VITE_API_URL ??
  (import.meta.env.PROD
    ? 'https://personal-portfolio-backend-r6qk.onrender.com/api'
    : 'http://localhost:4000/api')
).replace(/\/$/, '')

const REQUEST_TIMEOUT_MS = 30000
const REQUEST_TOTAL_TIMEOUT_MS = 45000
const REQUEST_RETRY_COUNT = 2
const RETRYABLE_STATUSES = new Set([502, 503, 504])
const RETRY_DELAYS_MS = [1000, 2000]

const wait = (duration: number) =>
  new Promise((resolve) => window.setTimeout(resolve, duration))

const timeoutError = (cause?: unknown) =>
  new Error(
    'The server/database is taking too long to respond. Please try again.',
    cause === undefined ? undefined : { cause },
  )

export const apiRequest = async <T = unknown>(
  path: string,
  options: RequestInit = {},
  credentials = false,
  retries = REQUEST_RETRY_COUNT,
): Promise<T> => {
  const method = (options.method ?? 'GET').toUpperCase()
  const isSafeToRetry = method === 'GET'
  const retryCount = isSafeToRetry && Number.isFinite(retries)
    ? Math.min(REQUEST_RETRY_COUNT, Math.max(0, Math.floor(retries)))
    : 0
  const startedAt = Date.now()

  for (let attempt = 0; attempt <= retryCount; attempt += 1) {
    const remainingTime = REQUEST_TOTAL_TIMEOUT_MS - (Date.now() - startedAt)
    if (remainingTime <= 0) throw timeoutError()

    const controller = new AbortController()
    const timeout = window.setTimeout(
      () => controller.abort(),
      Math.min(REQUEST_TIMEOUT_MS, remainingTime),
    )
    let retryDelay: number | undefined

    try {
      const response = await fetch(`${API_URL}${path}`, {
        ...options,
        credentials: credentials ? 'include' : options.credentials,
        signal: controller.signal,
      })

      const result =
        response.status === 204
          ? null
          : await response.json().catch(() => null)

      const message =
        typeof result === 'object' &&
        result !== null &&
        'message' in result &&
        typeof result.message === 'string'
          ? result.message
          : 'The server could not complete the request.'

      if (!response.ok) {
        if (isSafeToRetry && RETRYABLE_STATUSES.has(response.status) && attempt < retryCount) {
          retryDelay = RETRY_DELAYS_MS[attempt]
        } else {
          throw new Error(message)
        }
      } else {
        return result as T
      }
    } catch (error) {
      const isNetworkOrTimeout =
        (error instanceof DOMException && error.name === 'AbortError') ||
        error instanceof TypeError

      if (isSafeToRetry && isNetworkOrTimeout && attempt < retryCount) {
        retryDelay = RETRY_DELAYS_MS[attempt]
      } else if (error instanceof DOMException && error.name === 'AbortError') {
        throw timeoutError(error)
      } else if (error instanceof TypeError) {
        throw new Error(
          'Unable to reach the server. Check your connection and try again.',
          { cause: error },
        )
      } else {
        throw error
      }
    } finally {
      window.clearTimeout(timeout)
    }

    if (retryDelay !== undefined) await wait(retryDelay)
  }

  throw timeoutError()
}
