import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots/client'
import { useEffect, useRef, useState } from 'react'
import { isStatus, path, type name, type Status } from '../../shared/protocol'

type State = { kind: 'idle' | 'loading' | 'error' } | { kind: 'success'; data: Status }

export function StatusPanel({ t }: PropsLocale<typeof name>) {
  const [state, setState] = useState<State>({ kind: 'idle' })
  const pending = useRef<AbortController | null>(null)
  useEffect(() => () => pending.current?.abort(), [])

  async function read() {
    if (pending.current) return
    const request = new AbortController()
    pending.current = request
    setState({ kind: 'loading' })
    try {
      // Resolve relative to the Web app, including deployments below a path prefix.
      const response = await fetch(path.slice(1), {
        signal: AbortSignal.any([request.signal, AbortSignal.timeout(10_000)]),
      })
      if (!response.ok) throw new Error(`HTTP ${response.status}`)
      const data: unknown = await response.json()
      if (!isStatus(data)) throw new Error('Invalid status response')
      if (!request.signal.aborted) setState({ kind: 'success', data })
    } catch {
      if (!request.signal.aborted) setState({ kind: 'error' })
    } finally {
      pending.current = null
    }
  }

  const loading = state.kind === 'loading'
  const action = state.kind === 'error' ? 'retry' : state.kind === 'success' ? 'refresh' : 'read'
  return (
    <div className="dsh-skeleton-status">
      <div className="dsh-skeleton-status__content">
        <h4>{t('title')}</h4>
        <div role="status">
          {state.kind === 'success' ? t('success', { message: state.data.message }) : t(state.kind)}
        </div>
      </div>
      <button type="button" disabled={loading} onClick={read}>
        {t(action)}
      </button>
    </div>
  )
}
