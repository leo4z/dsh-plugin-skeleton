// @vitest-environment jsdom
import { Context, Service } from '@deepseek-ai/cordis'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { expect, it, vi } from 'vitest'
import en from '../locale/en.json'
import zh from '../locale/zh.json'
import * as client from '../src/client'
import { StatusPanel } from '../src/client/components/StatusPanel'
import { name, path } from '../src/shared/protocol'

it('registers a keyed bundle panel and releases both dictionaries on unload', async () => {
  const ctx = new Context()
  const unregister = vi.fn()
  const dictionary = vi.fn(() => unregister)
  const removePanel = vi.fn()
  const register = vi.fn(() => removePanel)
  class Slots extends Service {
    register = register
    inject(slot: string, mount: () => () => void) {
      expect(slot).toBe('plugins.bundle.config')
      return this.ctx.effect(mount)
    }
  }
  ctx.provide('locale', { register: dictionary })
  new Slots(ctx, 'slots')

  try {
    const instance = await ctx.plugin(client)
    expect(dictionary.mock.calls).toEqual([[name, 'en', en.ui], [name, 'zh', zh.ui]])
    expect(register).toHaveBeenCalledWith({ name: 'plugins.bundle.config', key: name, locale: name }, StatusPanel)
    await instance.dispose()
    expect(unregister).toHaveBeenCalledTimes(2)
    expect(removePanel).toHaveBeenCalledOnce()
  } finally {
    await ctx.fiber.dispose()
  }
})

async function mountPanel(dict: Record<string, string>) {
  vi.stubGlobal('IS_REACT_ACT_ENVIRONMENT', true)
  const container = document.createElement('div')
  const root = createRoot(container)
  await act(() => root.render(<StatusPanel t={(key, params) =>
    (dict[key] ?? key).replace('{message}', String(params?.message))} />))
  const button = container.querySelector('button')!
  return {
    button,
    status: container.querySelector('[role=status]')!,
    click: () => act(async () => { button.click() }),
    dispose: () => act(() => root.unmount()),
  }
}

it.each([en.ui, zh.ui])('reads on demand and offers retry for HTTP and wire failures ($title)', async dict => {
  const fetch = vi.fn()
    .mockResolvedValueOnce(new Response(null, { status: 503 }))
    .mockResolvedValueOnce(Response.json({ message: 42 }))
    .mockResolvedValueOnce(Response.json({ message: 'OK' }))
  vi.stubGlobal('fetch', fetch)
  const panel = await mountPanel(dict)
  try {
    expect(fetch).not.toHaveBeenCalled()
    expect(panel.button.textContent).toBe(dict.read)
    for (let attempt = 0; attempt < 2; attempt++) {
      await panel.click()
      expect(panel.status.textContent).toBe(dict.error)
      expect(panel.button.textContent).toBe(dict.retry)
    }
    await panel.click()
    expect(fetch).toHaveBeenCalledWith(path.slice(1), { signal: expect.any(AbortSignal) })
    expect(panel.status.textContent).toBe(dict.success.replace('{message}', 'OK'))
    expect(panel.button.textContent).toBe(dict.refresh)
  } finally {
    await panel.dispose()
  }
})

it('prevents duplicate reads and cancels an in-flight request when the panel closes', async () => {
  const pending = Promise.withResolvers<Response>()
  const fetch = vi.fn((_url: string, _init: RequestInit) => pending.promise)
  vi.stubGlobal('fetch', fetch)
  const panel = await mountPanel(en.ui)
  await panel.click()
  expect(panel.status.textContent).toBe(en.ui.loading)
  expect(panel.button.disabled).toBe(true)
  await panel.click()
  expect(fetch).toHaveBeenCalledOnce()
  await panel.dispose()
  expect(fetch.mock.calls[0]?.[1].signal?.aborted).toBe(true)
  pending.reject(new Error('cancelled'))
})
