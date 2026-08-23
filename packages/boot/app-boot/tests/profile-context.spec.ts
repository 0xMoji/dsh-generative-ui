import { Context } from '@deepseek-ai/cordis'
import { describe, expect, it } from 'vitest'
import {
  createDshProfileContext,
  createDshProfileId,
  dshProfileContextOf,
  DSH_PROFILE_CONTEXT_KEY,
  parseDshProfileId,
} from '../src/index.ts'

describe('DshProfileContext', () => {
  it('creates an immutable app scope without using a filesystem path', () => {
    const profileId = createDshProfileId()
    const context = createDshProfileContext(profileId, 'finance')
    expect(context).toEqual({
      version: 1,
      profileId,
      appScopeId: `app_${profileId.slice('profile_'.length)}`,
      profileName: 'finance',
    })
    expect(Object.isFrozen(context)).toBe(true)
    expect(context.appScopeId).not.toContain('finance')
    expect(context.appScopeId).not.toContain('\\')
    expect(context.appScopeId).not.toContain('/')
  })

  it('provides and reads the same value before plugin activation', () => {
    const ctx = new Context()
    const context = createDshProfileContext(createDshProfileId(), 'web')
    ctx.provide(DSH_PROFILE_CONTEXT_KEY, context)
    expect(dshProfileContextOf(ctx)).toBe(context)
  })

  it('rejects malformed and missing identities', () => {
    expect(() => parseDshProfileId('profile_not-an-id')).toThrow('profile id')
    expect(() => dshProfileContextOf(new Context())).toThrow('unavailable')
  })
})
