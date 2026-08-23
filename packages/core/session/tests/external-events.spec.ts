import { Context } from '@deepseek-ai/cordis'
import { describe, expect, it } from 'vitest'
import SessionStore, { Session, SessionId } from '@deepseek-ai/dsh-session'
import type { JsonValue } from '@deepseek-ai/dsh-session'

async function mount(): Promise<Context> {
  const ctx = new Context()
  await ctx.plugin(SessionStore)
  return ctx
}

describe('SessionEventRegistry', () => {
  it('registers, validates, appends, and disposes an external event', async () => {
    const ctx = await mount()
    const session = ctx.sessions.create(SessionId('external'))
    const registry = ctx.sessionEventRegistry
    const seen: string[] = []
    ctx.on('session/event', (_session, event) => { seen.push(event.type) })
    const dispose = registry.register({
      type: 'ui/surface-created',
      payloadSchema: { type: 'object', required: ['surfaceId'] },
      dataVersion: 1,
      migrationOwner: '@deepseek-ai/dsh-client-ui-generative-ui',
      validate(payload: JsonValue): void {
        if (typeof payload !== 'object' || payload === null || Array.isArray(payload)
          || typeof payload.surfaceId !== 'string') {
          throw new Error('surfaceId is required')
        }
      },
    })

    const event = registry.append(session, 'ui/surface-created', { surfaceId: 'surface-1' })
    expect(event).toMatchObject({
      type: 'ui/surface-created',
      data: { surfaceId: 'surface-1' },
      ignorable: true,
      seq: 0,
    })
    expect(seen).toEqual(['ui/surface-created'])

    const replayed = Session.create(SessionId('external-replay'), [structuredClone(event)])
    expect(replayed.events[0]).toEqual(event)
    expect(() => registry.append(session, 'ui/surface-created', { surfaceId: 1 })).toThrow('surfaceId is required')

    dispose()
    expect(registry.get('ui/surface-created')).toBeUndefined()
    expect(() => registry.append(session, 'ui/surface-created', { surfaceId: 'surface-2' }))
      .toThrow('is not registered')
  })

  it('rejects core, unnamespaced, duplicate, and invalid descriptors', async () => {
    const ctx = await mount()
    const registry = ctx.sessionEventRegistry
    const descriptor = {
      type: 'ui/test',
      payloadSchema: {},
      dataVersion: 1,
      migrationOwner: 'test',
      validate: (): void => {},
    }
    registry.register(descriptor)
    expect(() => registry.register(descriptor)).toThrow('already registered')
    expect(() => registry.register({ ...descriptor, type: 'turn/start' })).toThrow('must be namespaced')
    expect(() => registry.register({ ...descriptor, type: 'invalid' })).toThrow('must be namespaced')
    expect(() => registry.register({ ...descriptor, type: 'ui/invalid-version', dataVersion: 0 }))
      .toThrow('positive safe integer')
  })
})
