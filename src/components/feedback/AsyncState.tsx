import type { ReactNode } from 'react'
import type { AsyncStatus } from '../../types/domain'

type AsyncStateProps = {
  status: AsyncStatus
  children: ReactNode
  errorMessage?: string
  emptyMessage?: string
  loadingMessage?: string
}

export function AsyncState({
  status,
  children,
  errorMessage = 'Something went wrong. Please try again.',
  emptyMessage = 'There is nothing to show yet.',
  loadingMessage = 'Loading…',
}: AsyncStateProps) {
  if (status === 'loading') {
    return <div className="async-state" role="status" aria-live="polite">{loadingMessage}</div>
  }

  if (status === 'error') {
    return <div className="async-state async-state-error" role="alert">{errorMessage}</div>
  }

  if (status === 'empty') {
    return <div className="async-state" role="status">{emptyMessage}</div>
  }

  return <>{children}</>
}
