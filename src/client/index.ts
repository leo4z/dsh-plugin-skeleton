import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-plugin-manager/client'
import type {} from '@deepseek-ai/dsh-client-ui-renderer/client'
import en from '../../locale/en.json'
import zh from '../../locale/zh.json'
import { name } from '../shared/protocol'
import { StatusPanel } from './components/StatusPanel'

import './styles/statusPanel.css'

declare module '@deepseek-ai/dsh-client-ui-slots/client' {
  interface LocaleNamespaceMap {
    [name]: keyof typeof en.ui
  }
}

export { name }
export const inject = ['slots', 'locale']

export function apply(ctx: Context): void {
  ctx.effect(function* () {
    yield ctx.locale.register(name, 'en', en.ui)
    yield ctx.locale.register(name, 'zh', zh.ui satisfies typeof en.ui)
  }, `${name}: dictionaries`)

  const slot = 'plugins.bundle.config'
  ctx.slots.inject(slot, () => ctx.slots.register({
    name: slot,
    key: name,
    locale: name,
  }, StatusPanel))
}
