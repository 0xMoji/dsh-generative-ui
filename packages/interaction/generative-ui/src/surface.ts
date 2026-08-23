/** Durable Generative UI event payloads and the rebuildable Surface projection. */

import type { SessionEventDescriptor } from '@deepseek-ai/dsh-session/types'
import type { JsonValue } from '@deepseek-ai/dsh-session/types'
import type { UiAction, UiInteraction, UiSurfaceSpec } from './types.ts'

/** The four extension events owned by the Generative UI bundle. */
export const GENERATIVE_UI_EVENT_TYPES = {
  created: 'ui/surface-created',
  updated: 'ui/surface-updated',
  closed: 'ui/surface-closed',
  interaction: 'ui/interaction',
} as const

export type GenerativeUiEventType = typeof GENERATIVE_UI_EVENT_TYPES[keyof typeof GENERATIVE_UI_EVENT_TYPES]

/** The Host-owned binding that makes a Surface render deterministically after restore. */
export interface UiSurfaceReleaseBinding {
  app_scope_id: string
  app_ui_release: { release_id: string; digest: string }
}

/** Durable fact emitted after a validated Surface is created. */
export interface UiSurfaceCreatedPayload extends UiSurfaceReleaseBinding {
  surface_id: string
  surface_key?: string
  revision: 1
  surface: UiSurfaceSpec
}

/** Durable fact emitted after a validated Surface replacement is committed. */
export interface UiSurfaceUpdatedPayload extends UiSurfaceReleaseBinding {
  surface_id: string
  base_revision: number
  revision: number
  idempotency_key?: string
  surface: UiSurfaceSpec
}

/** Durable fact emitted when a Surface is explicitly closed. */
export interface UiSurfaceClosedPayload extends UiSurfaceReleaseBinding {
  surface_id: string
  revision: number
  reason: 'completed' | 'cancelled' | 'replaced' | 'fallback'
  summary?: string
}

/** Durable fact emitted for a meaningful user or system action. */
export interface UiInteractionPayload extends UiSurfaceReleaseBinding {
  interaction: UiInteraction
}

/** One event shape accepted by the projection; external event owners need no core type merge. */
export interface GenerativeUiSessionEvent {
  type: string
  data: JsonValue
  seq?: number
}

/** A currently renderable Surface, derived only from committed session facts. */
export interface UiSurfaceProjection extends UiSurfaceReleaseBinding {
  surface_id: string
  surface_key?: string
  revision: number
  status: 'active' | 'closed'
  surface: UiSurfaceSpec
  last_update_idempotency_key?: string
  close_reason?: UiSurfaceClosedPayload['reason']
}

/** Projection result, including accepted interaction ids for idempotent replay. */
export interface UiSurfaceProjectionState {
  surfaces: readonly UiSurfaceProjection[]
  interactions: readonly UiInteractionPayload[]
  interaction_ids: readonly string[]
}

/** A descriptor set that an out-of-tree bundle can register before appending events. */
export const GENERATIVE_UI_EVENT_DESCRIPTORS: readonly SessionEventDescriptor[] = [
  descriptor(GENERATIVE_UI_EVENT_TYPES.created, validateCreated),
  descriptor(GENERATIVE_UI_EVENT_TYPES.updated, validateUpdated),
  descriptor(GENERATIVE_UI_EVENT_TYPES.closed, validateClosed),
  descriptor(GENERATIVE_UI_EVENT_TYPES.interaction, validateInteraction),
]

/** Rebuild the complete GenUI projection from an ordered Session event sequence. */
export function foldGenerativeUiSurfaces(events: readonly GenerativeUiSessionEvent[]): UiSurfaceProjectionState {
  const surfaces = new Map<string, UiSurfaceProjection>()
  const interactions = new Map<string, UiInteractionPayload>()
  for (const event of events) {
    if (!isGenerativeUiEventType(event.type)) continue
    switch (event.type) {
      case GENERATIVE_UI_EVENT_TYPES.created: applyCreated(surfaces, event.data); break
      case GENERATIVE_UI_EVENT_TYPES.updated: applyUpdated(surfaces, event.data); break
      case GENERATIVE_UI_EVENT_TYPES.closed: applyClosed(surfaces, event.data); break
      case GENERATIVE_UI_EVENT_TYPES.interaction: applyInteraction(surfaces, interactions, event.data); break
    }
  }
  return {
    surfaces: [...surfaces.values()].map(cloneProjection),
    interactions: [...interactions.values()].map(cloneInteraction),
    interaction_ids: [...interactions.keys()],
  }
}

/** Return true when a Session event belongs to this bundle. */
export function isGenerativeUiEventType(type: string): type is GenerativeUiEventType {
  return Object.values(GENERATIVE_UI_EVENT_TYPES).includes(type as GenerativeUiEventType)
}

function applyCreated(surfaces: Map<string, UiSurfaceProjection>, value: JsonValue): void {
  const payload = parsePayload<UiSurfaceCreatedPayload>(value, validateCreated, GENERATIVE_UI_EVENT_TYPES.created)
  const current = surfaces.get(payload.surface_id)
  if (current !== undefined) {
    if (sameBinding(current, payload) && current.revision === payload.revision && sameJson(current.surface, payload.surface)) return
    throw new Error(`Generative UI Surface ${payload.surface_id} was created more than once`)
  }
  surfaces.set(payload.surface_id, {
    surface_id: payload.surface_id,
    ...payload.surface_key === undefined ? {} : { surface_key: payload.surface_key },
    revision: payload.revision,
    status: 'active',
    surface: cloneSurface(payload.surface),
    app_scope_id: payload.app_scope_id,
    app_ui_release: { ...payload.app_ui_release },
  })
}

function applyUpdated(surfaces: Map<string, UiSurfaceProjection>, value: JsonValue): void {
  const payload = parsePayload<UiSurfaceUpdatedPayload>(value, validateUpdated, GENERATIVE_UI_EVENT_TYPES.updated)
  const current = surfaces.get(payload.surface_id)
  if (current === undefined) throw new Error(`Generative UI Surface ${payload.surface_id} was updated before creation`)
  if (current.status !== 'active') throw new Error(`Generative UI Surface ${payload.surface_id} is already closed`)
  if (!sameBinding(current, payload)) throw new Error(`Generative UI Surface ${payload.surface_id} changed release binding`)
  if (current.revision === payload.revision && sameJson(current.surface, payload.surface)) return
  if (payload.base_revision !== current.revision || payload.revision !== current.revision + 1) {
    throw new Error(`Generative UI Surface ${payload.surface_id} has a revision conflict`)
  }
  current.revision = payload.revision
  current.surface = cloneSurface(payload.surface)
  if (payload.idempotency_key !== undefined) current.last_update_idempotency_key = payload.idempotency_key
}

function applyClosed(surfaces: Map<string, UiSurfaceProjection>, value: JsonValue): void {
  const payload = parsePayload<UiSurfaceClosedPayload>(value, validateClosed, GENERATIVE_UI_EVENT_TYPES.closed)
  const current = surfaces.get(payload.surface_id)
  if (current === undefined) throw new Error(`Generative UI Surface ${payload.surface_id} was closed before creation`)
  if (!sameBinding(current, payload)) throw new Error(`Generative UI Surface ${payload.surface_id} changed release binding`)
  if (current.status === 'closed' && current.revision === payload.revision) return
  if (current.status !== 'active' || current.revision !== payload.revision) {
    throw new Error(`Generative UI Surface ${payload.surface_id} has a close revision conflict`)
  }
  current.status = 'closed'
  current.close_reason = payload.reason
}

function applyInteraction(
  surfaces: Map<string, UiSurfaceProjection>,
  interactions: Map<string, UiInteractionPayload>,
  value: JsonValue,
): void {
  const payload = parsePayload<UiInteractionPayload>(value, validateInteraction, GENERATIVE_UI_EVENT_TYPES.interaction)
  const existing = interactions.get(payload.interaction.idempotency_key)
  if (existing !== undefined) {
    if (!sameJson(existing, payload)) throw new Error(`duplicate UI interaction key ${payload.interaction.idempotency_key} has different data`)
    return
  }
  const surface = surfaces.get(payload.interaction.surface_id)
  if (surface === undefined) throw new Error(`Generative UI interaction targets an unknown Surface ${payload.interaction.surface_id}`)
  if (!sameBinding(surface, payload)) throw new Error(`Generative UI interaction ${payload.interaction.event_id} changed release binding`)
  if (surface.status !== 'active' || surface.revision !== payload.interaction.surface_revision) {
    throw new Error(`Generative UI interaction ${payload.interaction.event_id} targets a stale Surface revision`)
  }
  const action = findAction(surface.surface, payload.interaction.action_id)
  if (action === undefined) throw new Error(`Generative UI interaction references unknown action ${payload.interaction.action_id}`)
  if (interactionKind(action) !== payload.interaction.action_kind) {
    throw new Error(`Generative UI interaction ${payload.interaction.event_id} has an action-kind mismatch`)
  }
  interactions.set(payload.interaction.idempotency_key, cloneInteraction(payload))
}

function interactionKind(action: UiAction): UiInteraction['action_kind'] {
  switch (action.kind) {
    case 'navigation': return 'navigate'
    case 'tool': return 'tool'
    case 'local': return 'change'
    case 'agent': return action.event.endsWith('.approve') ? 'approve' : 'submit'
  }
}

function findAction(surface: UiSurfaceSpec, id: string): UiAction | undefined {
  return surface.actions?.find(action => action.id === id)
}

function sameBinding(left: UiSurfaceReleaseBinding, right: UiSurfaceReleaseBinding): boolean {
  return left.app_scope_id === right.app_scope_id
    && left.app_ui_release.release_id === right.app_ui_release.release_id
    && left.app_ui_release.digest === right.app_ui_release.digest
}

function descriptor(type: GenerativeUiEventType, validate: (payload: JsonValue) => void): SessionEventDescriptor {
  return {
    type,
    payloadSchema: { type: 'object', required: ['surface_id'] },
    dataVersion: 1,
    migrationOwner: '@deepseek-ai/dsh-generative-ui',
    validate,
  }
}

function parsePayload<T>(value: JsonValue, validate: (payload: JsonValue) => void, _type: string): T {
  validate(value)
  return value as unknown as T
}

function validateCreated(value: JsonValue): void {
  const payload = object(value, 'ui/surface-created')
  string(payload, 'surface_id', 'ui/surface-created')
  positiveRevision(payload, 'revision', 'ui/surface-created')
  surface(payload.surface, 'ui/surface-created')
  binding(payload, 'ui/surface-created')
}

function validateUpdated(value: JsonValue): void {
  const payload = object(value, 'ui/surface-updated')
  string(payload, 'surface_id', 'ui/surface-updated')
  positiveRevision(payload, 'base_revision', 'ui/surface-updated')
  positiveRevision(payload, 'revision', 'ui/surface-updated')
  if (payload.idempotency_key !== undefined) string(payload, 'idempotency_key', 'ui/surface-updated')
  surface(payload.surface, 'ui/surface-updated')
  binding(payload, 'ui/surface-updated')
}

function validateClosed(value: JsonValue): void {
  const payload = object(value, 'ui/surface-closed')
  string(payload, 'surface_id', 'ui/surface-closed')
  positiveRevision(payload, 'revision', 'ui/surface-closed')
  if (!['completed', 'cancelled', 'replaced', 'fallback'].includes(string(payload, 'reason', 'ui/surface-closed'))) {
    throw new Error('ui/surface-closed.reason is invalid')
  }
  binding(payload, 'ui/surface-closed')
}

function validateInteraction(value: JsonValue): void {
  const payload = object(value, 'ui/interaction')
  const interaction = object(payload.interaction, 'ui/interaction.interaction')
  string(interaction, 'event_id', 'ui/interaction')
  string(interaction, 'idempotency_key', 'ui/interaction')
  string(interaction, 'surface_id', 'ui/interaction')
  positiveRevision(interaction, 'surface_revision', 'ui/interaction')
  string(interaction, 'component_id', 'ui/interaction')
  string(interaction, 'action_id', 'ui/interaction')
  binding(payload, 'ui/interaction')
}

function binding(payload: Record<string, JsonValue>, type: string): void {
  if (string(payload, 'app_scope_id', type).trim() === '') throw new Error(`${type}.app_scope_id must not be empty`)
  const release = object(payload.app_ui_release, `${type}.app_ui_release`)
  string(release, 'release_id', type)
  string(release, 'digest', type)
}

function surface(value: JsonValue | undefined, type: string): void {
  if (value === undefined || typeof value !== 'object' || value === null || Array.isArray(value)) {
    throw new Error(`${type}.surface must be an object`)
  }
}

function positiveRevision(payload: Record<string, JsonValue>, key: string, type: string): number {
  const value = payload[key]
  if (typeof value !== 'number' || !Number.isSafeInteger(value) || value < 1) throw new Error(`${type}.${key} must be a positive integer`)
  return value
}

function string(payload: Record<string, JsonValue>, key: string, type: string): string {
  const value = payload[key]
  if (typeof value !== 'string' || value.trim() === '') throw new Error(`${type}.${key} must be a non-empty string`)
  return value
}

function object(value: JsonValue | undefined, type: string): Record<string, JsonValue> {
  if (typeof value !== 'object' || value === null || Array.isArray(value)) throw new Error(`${type} must be an object`)
  return value
}

function cloneProjection(value: UiSurfaceProjection): UiSurfaceProjection {
  return structuredClone(value)
}

function cloneInteraction(value: UiInteractionPayload): UiInteractionPayload {
  return structuredClone(value)
}

function cloneSurface(value: UiSurfaceSpec): UiSurfaceSpec {
  return structuredClone(value)
}

function sameJson(left: unknown, right: unknown): boolean {
  return JSON.stringify(left) === JSON.stringify(right)
}
