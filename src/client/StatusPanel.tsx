import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import { useEffect, useRef, useState } from 'react'
import { isStatus, path, type name, type Status } from '../shared/protocol'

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
    <div style={{ display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 12 }}>
      <div style={{ flex: '1 1 200px', minWidth: 0, overflowWrap: 'anywhere' }}>
        <h4 style={{ margin: 0, fontSize: 14, lineHeight: '20px', fontWeight: 500 }}>{t('title')}</h4>
        <div role="status" style={{ marginTop: 4, fontSize: 13, lineHeight: '20px', color: 'var(--dsw-alias-label-secondary)' }}>
          {state.kind === 'success' ? t('success', { message: state.data.message }) : t(state.kind)}
        </div>
      </div>
      <button type="button" disabled={loading} onClick={read} style={{
        background: 'var(--dsw-alias-bg-base)', color: 'var(--dsw-alias-label-primary)',
        border: '1px solid var(--dsw-alias-border-l1)', borderRadius: 8, padding: '6px 12px',
        fontSize: 13, lineHeight: '20px', cursor: loading ? 'wait' : 'pointer', opacity: loading ? 0.6 : 1,
      }}>
        {t(action)}
      </button>
    </div>
  )
}
