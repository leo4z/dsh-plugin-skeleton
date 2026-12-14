import { Context } from '@deepseek-ai/cordis'
import * as connection from '@deepseek-ai/dsh-client-connection'
import { expect, it } from 'vitest'
import * as host from '../../src/host'
import { path } from '../../src/shared/protocol'

it('waits for Connection, validates updates and removes the exact route on disposal', async () => {
  const ctx = new Context()
  try {
    const instance = await ctx.plugin(host, {})
    expect(instance.effectiveConfig).toBeUndefined()

    // Exercise the real Connection registry without persistent credentials or a socket.
    ctx.provide('credentials', {
      modifyRecord: (_key: string, change: (current: undefined) => Promise<unknown>) => change(undefined),
    })
    await ctx.plugin(connection, {})
    await instance.await()
    const api = ctx.connection.createSharedFetchHandler('/api')
    const request = (method = 'GET') => api.fetch(
      new Request(new URL(path, 'http://localhost'), { method }), ctx.connection.browserPeer,
    )

    const response = await request()
    expect(response.headers.get('cache-control')).toBe('no-store')
    expect(await response.json()).toEqual({ message: 'Hello from DSH!' })
    expect((await request('POST')).status).toBe(404)

    await instance.update({ message: 'Updated', internal: 'not for the browser' })
    expect(await (await request()).json()).toEqual({ message: 'Updated' })
    for (const message of ['', 123]) {
      expect(() => instance.resolveConfig({ message })).toThrow(/message/)
    }
    await instance.dispose()
    expect((await request()).status).toBe(404)
  } finally {
    await ctx.fiber.dispose()
  }
})
