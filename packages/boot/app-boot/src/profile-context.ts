import { randomUUID } from 'node:crypto'
import type { Context } from '@deepseek-ai/cordis'
import type { Branded } from '@deepseek-ai/dsh-brand'

/** Version of the launcher-owned Profile Context contract. */
export const DSH_PROFILE_CONTEXT_VERSION = 1 as const

/** Context slot populated before any Profile plugin mounts. */
export const DSH_PROFILE_CONTEXT_KEY = 'dshProfileContext'

/** Opaque identity persisted in a Profile manifest. */
export type DshProfileId = Branded<'DshProfileId'>

/** Opaque identity used by shared app-scoped GenUI artifacts. */
export type DshAppScopeId = Branded<'DshAppScopeId'>

/** The launcher-owned identity context available to every mounted plugin. */
export interface DshProfileContext {
  /** Protocol version for this context value. */
  readonly version: typeof DSH_PROFILE_CONTEXT_VERSION
  /** Stable identity of the loaded DSH Profile. */
  readonly profileId: DshProfileId
  /** Stable app scope derived from the Profile identity, never from a path. */
  readonly appScopeId: DshAppScopeId
  /** Display-only Profile name. */
  readonly profileName: string
}

const PROFILE_ID_PATTERN = /^profile_[0-9a-f]{32}$/

/**
 * Validate and brand a persisted Profile identity.
 * @param value - the manifest value to validate.
 * @returns the validated opaque Profile identity.
 * @throws when the value is not a generated Profile identity.
 */
export function parseDshProfileId(value: unknown): DshProfileId {
  if (typeof value !== 'string' || !PROFILE_ID_PATTERN.test(value)) {
    throw new Error('dsh profile id must match profile_<32 lowercase hexadecimal characters>')
  }
  return value as DshProfileId
}

/**
 * Generate a new opaque Profile identity.
 * @returns a fresh Profile identity.
 */
export function createDshProfileId(): DshProfileId {
  return parseDshProfileId(`profile_${randomUUID().replaceAll('-', '')}`)
}

/**
 * Build the immutable launcher context for one Profile.
 * @param profileId - the validated persisted Profile identity.
 * @param profileName - the display name supplied by the launcher.
 * @returns the frozen context value.
 */
export function createDshProfileContext(profileId: DshProfileId, profileName: string): DshProfileContext {
  if (profileName === '') throw new Error('dsh profile name must not be empty')
  return Object.freeze({
    version: DSH_PROFILE_CONTEXT_VERSION,
    profileId,
    appScopeId: `app_${profileId.slice('profile_'.length)}` as DshAppScopeId,
    profileName,
  })
}

/**
 * Read the launcher-owned Profile Context from a mounted tree.
 * @param ctx - the Cordis context to inspect.
 * @returns the immutable Profile Context.
 * @throws when the host did not provide the prerequisite.
 */
export function dshProfileContextOf(ctx: Context): DshProfileContext {
  const value = ctx.get(DSH_PROFILE_CONTEXT_KEY)
  if (value === undefined) {
    throw new Error('dsh Profile Context is unavailable; the host must provide it before plugin activation')
  }
  return value as DshProfileContext
}

declare module '@deepseek-ai/cordis' {
  interface Context {
    /** Launcher-owned Profile identity and app scope. */
    dshProfileContext?: DshProfileContext
  }
}
