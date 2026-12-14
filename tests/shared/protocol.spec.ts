import { expect, it } from 'vitest'
import pkg from '../../package.json'
import { isStatus, name, path } from '../../src/shared/protocol'

it('uses the package name for the plugin and its status route', () => {
  expect(name).toBe(pkg.name)
  expect(path).toBe(`/api/${pkg.name.replace(/^@/, '')}/status`)
})

it('accepts a status with a non-empty message', () => {
  expect(isStatus({ message: 'OK' })).toBe(true)
})

it.each([null, 'OK', {}, { message: '' }, { message: 42 }])('rejects invalid status %j', value => {
  expect(isStatus(value)).toBe(false)
})
