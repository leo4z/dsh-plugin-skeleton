export const name = 'dsh-plugin-skeleton'
export const path = `/api/${name.replace(/^@/, '')}/status`

export interface Status {
  message: string
}

export function isStatus(value: unknown): value is Status {
  return typeof value === 'object' && value !== null
    && 'message' in value && typeof value.message === 'string' && value.message.length > 0
}
