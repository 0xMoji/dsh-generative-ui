/** Wire-safe Generative UI protocol types. Keep this module free of Cordis imports. */

import type { JsonValue } from '@deepseek-ai/dsh-session/types'

/** Current protocol version implemented by the first DSH renderer. */
export const GENERATIVE_UI_PROTOCOL_VERSION = '0.1' as const

/** Where a surface is placed by a capable client. */
export type UiSurfacePlacement = 'inline' | 'workspace' | 'side_panel' | 'modal'

/** Model-visible action classification. */
export type UiActionKind = 'local' | 'agent' | 'tool' | 'navigation'

/** Client event classification emitted for a semantic UI action. */
export type UiInteractionKind = 'submit' | 'change' | 'select' | 'approve' | 'cancel' | 'navigate' | 'tool'

/** The component pack a surface was authored against. */
export interface UiComponentPack {
  id: string
  version: string
}

/** Immutable app/UI-release identity resolved by the Host, never authored by the Agent. */
export interface UiAppReleaseBinding {
  app_scope_id: string
  app_ui_release: {
    release_id: string
    digest: string
  }
}

/** A semantic component exposed by a trusted Component Pack. */
export interface UiComponentDefinition {
  type: string
  description: string
  props: string[]
  events: string[]
  states: string[]
  variants: string[]
  fallback: string
  /** Optional machine-readable hints used by catalog retrieval and preview tooling. */
  allowed_children?: string[]
  accessibility?: string[]
  capabilities?: string[]
  prop_types?: Record<string, 'string' | 'number' | 'boolean' | 'array' | 'object'>
  required_props?: string[]
}

/** Registry view of one Component Pack. */
export interface UiComponentPackManifest extends UiComponentPack {
  components: UiComponentDefinition[]
}

/** Compact capability request the Agent uses before composing a Surface. */
export interface UiCatalogQuery {
  intent?: string
  placement?: UiSurfacePlacement
  capabilities?: string[]
  limit?: number
}

/** Model-facing catalog projection; visual token values and implementation details stay private. */
export interface UiCapabilityCatalog {
  protocol_version: typeof GENERATIVE_UI_PROTOCOL_VERSION
  component_pack: UiComponentPack
  placement: UiSurfacePlacement[]
  /** The only valid top-level composition node for the current pack. */
  root_component?: string
  /** Short, model-facing rules that prevent invented layout primitives. */
  composition_guidance?: string[]
  components: UiComponentDefinition[]
  limits: { max_nodes: number; max_depth: number }
}

/** Closed editor value kinds accepted by a Design Pack. */
export type UiDesignFieldKind = 'color' | 'enum' | 'number' | 'boolean' | 'string'

/** One bounded, no-code editor control declared by a Design Pack. */
export interface UiDesignField {
  id: string
  label: string
  description: string
  kind: UiDesignFieldKind
  default_value: JsonValue
  options?: string[]
  min?: number
  max?: number
}

/** Registry view of one Design Pack. */
export interface UiDesignPackManifest {
  id: string
  version: string
  component_packs: Record<string, string>
  fields: UiDesignField[]
  variants: Record<string, string[]>
}

/** An immutable app-scoped visual configuration. */
export interface UiDesignProfile {
  profile_id: string
  version: string
  app_id: string
  design_pack: UiComponentPack
  values: Record<string, JsonValue>
  component_variants: Record<string, string>
  based_on?: string
  validation_digest?: string
}

/** Mutable draft state exposed to a Management Studio. */
export interface UiDesignDraft {
  values: Record<string, JsonValue>
  component_variants: Record<string, string>
  revision: number
}

/** One validation failure returned by a Design Profile draft check. */
export interface UiDesignValidationIssue {
  path: string
  message: string
}

/** Result of validating bounded design values and component variants. */
export interface UiDesignValidationResult {
  valid: boolean
  issues: UiDesignValidationIssue[]
}

/** Registry and profile snapshot returned by the Host admin API. */
export interface UiDesignCatalog {
  component_packs: UiComponentPackManifest[]
  design_packs: UiDesignPackManifest[]
  profile: UiDesignProfile
  draft: UiDesignDraft
  history: UiDesignProfile[]
  writable: boolean
}

/** Declarative component node. `type` is an allowlisted renderer key, never code. */
export interface UiNode {
  type: string
  id: string
  props?: Record<string, JsonValue>
  bind?: Record<string, string>
  action_id?: string
  children?: UiNode[]
}

/** A user action exposed by a surface. */
export interface UiAction {
  id: string
  label: string
  kind: UiActionKind
  event: string
  payload?: JsonValue
  requires_confirmation?: boolean
  tool?: string
}

/** A declarative UI surface sent by an Agent tool. */
export interface UiSurfaceSpec {
  protocol_version: typeof GENERATIVE_UI_PROTOCOL_VERSION
  surface_id: string
  /** Retry identity supplied by the Agent; the Host owns canonical Surface identity. */
  idempotency_key?: string
  /** Optional Agent-stable logical identity used to make retries explainable. */
  surface_key?: string
  /** Short semantic purpose used for accessibility and fallback diagnostics. */
  purpose?: string
  component_pack: UiComponentPack
  title?: string
  presentation?: {
    placement: UiSurfacePlacement
    fallback_text: string
    fallback_markdown?: string
    closeable?: boolean
  }
  root: UiNode
  state?: Record<string, JsonValue>
  actions?: UiAction[]
  fallback?: {
    text: string
    markdown?: string
    action_ids?: string[]
  }
  metadata?: Record<string, JsonValue>
}

/** Immediate result of a committed `ui_present`; it never waits for a user click. */
export interface UiPresentReceipt extends UiAppReleaseBinding {
  surface_id: string
  surface_key?: string
  revision: number
  status: 'committed' | 'duplicate'
  placement: UiSurfacePlacement
}

/** Committed Surface frame sent to clients after creation or update. */
export interface UiSurfaceFrame extends UiAppReleaseBinding {
  surface_id: string
  surface_revision: number
  surface: UiSurfaceSpec
  designProfile?: UiDesignProfile
}

/** Typed semantic event returned to the Agent after a user action. */
export interface UiInteraction {
  protocol_version: typeof GENERATIVE_UI_PROTOCOL_VERSION
  event_id: string
  idempotency_key: string
  surface_id: string
  surface_revision: number
  component_id: string
  action_id: string
  action_kind: UiInteractionKind
  payload?: JsonValue
  state?: Record<string, JsonValue>
  source: 'user'
  client_timestamp?: string
}

/** Future surface mutation vocabulary. MVP transport currently accepts only present. */
export interface UiPatch {
  op: 'set_state' | 'replace_props' | 'insert_child' | 'remove_node' | 'replace_node' | 'set_status' | 'close_surface'
  path?: string
  value?: JsonValue
  node?: UiNode
  status?: 'active' | 'success' | 'error' | 'closed'
}

/** A host/client response to a UI interaction request. */
export interface UiReceipt {
  status: 'accepted' | 'duplicate' | 'stale' | 'invalid' | 'forbidden' | 'closed'
  surface_id: string
  surface_revision: number
  next_revision?: number
  errors?: string[]
}
