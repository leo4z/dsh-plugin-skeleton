import type { Context } from '@deepseek-ai/cordis'
import type {} from '@deepseek-ai/dsh-client-connection'
import Schema from '@deepseek-ai/schemastery'
import { name, path, type Status } from '../shared/protocol'

export { name }
export const inject = ['connection']

export const Config = Schema.object({
  message: Schema.string().min(1).default('Hello from DSH!'),
})

export type Config = ReturnType<typeof Config>

export function apply(ctx: Context, config: Config): void {
  // Connection owns the route as a Cordis effect on the calling plugin's fiber.
  ctx.connection.fetch.register({
    path,
    methods: ['GET'],
    requestBody: 'buffered',
    async fetch() {
      return Response.json({ message: config.message } satisfies Status, {
        headers: { 'cache-control': 'no-store' },
      })
    },
  })
}
