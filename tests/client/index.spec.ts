import { Context, Service } from '@deepseek-ai/cordis'
import { expect, it, vi } from 'vitest'
import en from '../../locale/en.json'
import zh from '../../locale/zh.json'
import * as client from '../../src/client'
import { StatusPanel } from '../../src/client/components/StatusPanel'
import { name } from '../../src/shared/protocol'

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
