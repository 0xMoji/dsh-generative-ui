/** Service Definition for Agent-driven declarative UI interactions. */

import { Context, Service } from '@deepseek-ai/cordis'
import type { Agent } from '@deepseek-ai/dsh-agent'
import { HarnessError } from '@deepseek-ai/dsh-llm'
import type {} from '@deepseek-ai/dsh-session'
import type {
  UiCatalogQuery, UiCapabilityCatalog, UiPresentReceipt, UiReceipt, UiSurfaceSpec,
} from './types.ts'
import { GENERATIVE_UI_PROTOCOL_VERSION } from './types.ts'
import { GENERATIVE_UI_EVENT_DESCRIPTORS } from './surface.ts'

export type * from './types.ts'
export {
  GENERATIVE_UI_EVENT_DESCRIPTORS,
  GENERATIVE_UI_EVENT_TYPES,
  foldGenerativeUiSurfaces,
  isGenerativeUiEventType,
} from './surface.ts'
export type {
  GenerativeUiEventType,
  GenerativeUiSessionEvent,
  UiInteractionPayload,
  UiSurfaceClosedPayload,
  UiSurfaceCreatedPayload,
  UiSurfaceProjection,
  UiSurfaceProjectionState,
  UiSurfaceReleaseBinding,
  UiSurfaceUpdatedPayload,
} from './surface.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    generativeUi: GenerativeUiService
  }
}

/** Request for one declarative Surface. The call resolves after Host commit, not after interaction. */
export interface GenerativeUiPresentRequest {
  surface: UiSurfaceSpec
  agent?: Agent
  signal?: AbortSignal
}

/** Agent-owned revisioned replacement; the Host retains the release binding. */
export interface GenerativeUiUpdateRequest {
  surface_id: string
  base_revision: number
  surface: UiSurfaceSpec
  idempotency_key?: string
  agent?: Agent
  signal?: AbortSignal
}

/** Agent-owned explicit retirement request. */
export interface GenerativeUiCloseRequest {
  surface_id: string
  revision: number
  reason?: 'completed' | 'cancelled' | 'replaced' | 'fallback'
  agent?: Agent
  signal?: AbortSignal
}

/** UI-side provider. A deployment may install one provider per Cordis context. */
export interface GenerativeUiProvider {
  catalog?(query: UiCatalogQuery): Promise<UiCapabilityCatalog>
  present(request: GenerativeUiPresentRequest): Promise<UiPresentReceipt>
  update?(request: GenerativeUiUpdateRequest): Promise<UiReceipt>
  close?(request: GenerativeUiCloseRequest): Promise<UiReceipt>
}

/** Stable error taxonomy for the Generative UI seam. */
export class GenerativeUiError extends HarnessError {
  constructor(message: string, code: string, options?: ErrorOptions) {
    super(message, code, options)
    this.name = 'GenerativeUiError'
  }
}

/** `ctx.generativeUi`: provider-owned declarative UI presentation seam. */
export class GenerativeUiService extends Service {
  private provider: GenerativeUiProvider | undefined

  constructor(ctx: Context) {
    super(ctx, 'generativeUi')
    // The event registry is optional so headless consumers can still use the
    // validation/provider seam. A DSH composition with SessionStore receives
    // the four descriptors before the Host can append any Surface fact.
    ctx.inject(['sessionEventRegistry'], (eventCtx) => {
      const disposers = GENERATIVE_UI_EVENT_DESCRIPTORS.map(descriptor => eventCtx.sessionEventRegistry.register(descriptor))
      eventCtx.effect(() => () => { for (const dispose of disposers.reverse()) dispose() }, 'generative-ui: session event descriptors')
    })
  }

  /**
   * Register the one UI provider and return its disposal function.
   * @param provider - the renderer/provider that owns the interactive UI lifecycle.
   * @returns an idempotent disposer that clears this provider registration.
   */
  registerProvider(provider: GenerativeUiProvider): () => void {
    const dispose = this.ctx.effect(function* (this: GenerativeUiService) {
      if (this.provider !== undefined) {
        throw new GenerativeUiError('a Generative UI provider is already registered', 'DUPLICATE_PROVIDER')
      }
      this.provider = provider
      yield () => { this.provider = undefined }
    }.bind(this), 'generativeUi.registerProvider()')
    return () => void dispose()
  }

  /**
   * Validate and commit one Surface, returning its Host-owned identity immediately.
   * @param request - the declarative Surface, optional Agent, and cancellation signal.
   * @returns the Host receipt for the committed Surface.
   */
  async present(request: GenerativeUiPresentRequest): Promise<UiPresentReceipt> {
    if (request.signal?.aborted) {
      throw new GenerativeUiError('ui_present was aborted before the surface was shown', 'PRESENT_ABORTED')
    }
    validateSurface(request.surface)
    this.assertAgent(request.agent)
    if (this.provider === undefined) {
      throw new GenerativeUiError('no Generative UI provider is registered', 'NO_PROVIDER')
    }
    return this.provider.present(request)
  }

  /** Return only the bounded capability projection needed for the current Agent intent. */
  async catalog(query: UiCatalogQuery = {}): Promise<UiCapabilityCatalog> {
    const provider = this.provider
    if (provider?.catalog === undefined) throw new GenerativeUiError('no Generative UI provider is registered', 'NO_PROVIDER')
    return provider.catalog(query)
  }

  /**
   * Forward a future patch batch to the active provider when supported.
   * @param surfaceId - stable Surface identity to patch.
   * @param patches - one or more bounded declarative patches.
   * @returns the provider receipt for the accepted patch batch.
   */
  async update(request: GenerativeUiUpdateRequest): Promise<UiReceipt> {
    if (request.surface_id.trim() === '' || request.base_revision < 1) {
      throw new GenerativeUiError('ui_update requires a surface id and at least one patch', 'INVALID_UPDATE')
    }
    if (request.signal?.aborted) throw new GenerativeUiError('ui_update was aborted', 'UPDATE_ABORTED')
    validateSurface(request.surface)
    this.assertAgent(request.agent)
    const provider = this.provider
    if (provider?.update === undefined) throw new GenerativeUiError('the active provider does not support ui_update yet', 'UNSUPPORTED_UPDATE')
    return provider.update(request)
  }

  /**
   * Close a future persistent surface when its provider supports it.
   * @param surfaceId - stable Surface identity to close.
   * @returns the provider receipt for the close operation.
   */
  async close(request: GenerativeUiCloseRequest): Promise<UiReceipt> {
    if (request.surface_id.trim() === '' || request.revision < 1) throw new GenerativeUiError('ui_close requires a surface id and revision', 'INVALID_CLOSE')
    if (request.signal?.aborted) throw new GenerativeUiError('ui_close was aborted', 'CLOSE_ABORTED')
    this.assertAgent(request.agent)
    const provider = this.provider
    if (provider?.close === undefined) throw new GenerativeUiError('the active provider does not support ui_close yet', 'UNSUPPORTED_CLOSE')
    return provider.close(request)
  }

  private assertAgent(agent: Agent | undefined): void {
    if (agent === undefined) return
    const agents = this.ctx.get('agents')
    if (agents === undefined || agents.get(agent.id) !== agent) {
      throw new GenerativeUiError(
        'Generative UI requires the exact live calling agent when an agent is supplied',
        'CALLER_NOT_LIVE',
      )
    }
    if (!agents.roots().includes(agent)) {
      throw new GenerativeUiError(
        'Generative UI is unavailable while the calling agent is owned by another live agent',
        'DELEGATED_CALLER',
      )
    }
  }
}

const REFERENCE_COMPONENT_TYPES = new Set([
  'stack', 'actions', 'summary', 'metric', 'progress', 'chart', 'linechart', 'barchart', 'areachart', 'table',
  'form', 'input', 'select', 'filter', 'status', 'evidence', 'approval', 'heading', 'text', 'alert', 'divider',
  'button', 'empty', 'loading', 'error',
])

/** Fail closed at the seam before a provider can render arbitrary input. */
export function validateSurface(surface: UiSurfaceSpec): void {
  const candidate = objectRecord(surface)
  if (candidate === undefined) invalidSurface('surface must be an object')
  const protocolVersion = candidate.protocol_version
  if (protocolVersion !== GENERATIVE_UI_PROTOCOL_VERSION) {
    throw new GenerativeUiError('unsupported Generative UI protocol version: ' + String(protocolVersion), 'BAD_PROTOCOL')
  }
  const surfaceId = candidate.surface_id
  if (typeof surfaceId !== 'string' || surfaceId.trim() === '') invalidSurface('surface_id must not be empty')
  const componentPack = objectRecord(candidate.component_pack)
  if (
    componentPack === undefined
    || typeof componentPack.id !== 'string'
    || typeof componentPack.version !== 'string'
    || componentPack.id.trim() === ''
    || componentPack.version.trim() === ''
  ) {
    invalidSurface('component_pack.id and component_pack.version are required')
  }
  const nodeIds = new Set<string>()
  const referencedActions = new Set<string>()
  let nodeCount = 0
  const visit = (value: unknown, depth = 1): void => {
    const node = objectRecord(value)
    if (node === undefined || typeof node.id !== 'string' || typeof node.type !== 'string') {
      invalidSurface('every UI node requires a string id and type')
    }
    if (node.id.trim() === '' || nodeIds.has(node.id)) invalidSurface(`duplicate or empty UI node id: ${node.id}`)
    if (!REFERENCE_COMPONENT_TYPES.has(node.type.toLowerCase())) invalidSurface(`unsupported UI component type: ${node.type}`)
    if (node.type.toLowerCase() === 'button' && (typeof node.action_id !== 'string' || node.action_id.trim() === '')) {
      invalidSurface(`Button node ${node.id} must reference a semantic action`)
    }
    nodeIds.add(node.id)
    nodeCount += 1
    if (nodeCount > 200) invalidSurface('surface exceeds the 200-node composition budget')
    if (depth > 8) invalidSurface('surface exceeds the 8-level composition depth')
    if (node.action_id !== undefined) {
      if (typeof node.action_id !== 'string' || node.action_id.trim() === '') invalidSurface(`UI node ${node.id} has an invalid action_id`)
      referencedActions.add(node.action_id)
    }
    if (node.children !== undefined && !Array.isArray(node.children)) invalidSurface(`UI node ${node.id} has invalid children`)
    for (const child of node.children ?? []) visit(child, depth + 1)
  }
  if (candidate.root === undefined) invalidSurface('surface.root is required')
  visit(candidate.root)
  const actionIds = new Set<string>()
  const actionsValue = candidate.actions
  if (actionsValue !== undefined && !Array.isArray(actionsValue)) invalidSurface('surface.actions must be an array')
  for (const value of actionsValue ?? []) {
    const action = objectRecord(value)
    if (
      action === undefined
      || typeof action.id !== 'string'
      || typeof action.label !== 'string'
      || typeof action.kind !== 'string'
      || typeof action.event !== 'string'
    ) {
      invalidSurface('every UI action requires string id, label, kind, and event')
    }
    if (action.id.trim() === '' || actionIds.has(action.id)) invalidSurface(`duplicate or empty UI action id: ${action.id}`)
    if (!['local', 'agent', 'tool', 'navigation'].includes(action.kind)) invalidSurface(`unsupported UI action kind: ${action.kind}`)
    actionIds.add(action.id)
    if (action.event.trim() === '') invalidSurface(`UI action ${action.id} has no event`)
  }
  for (const actionId of referencedActions) {
    if (!actionIds.has(actionId)) invalidSurface(`UI node references unknown action ${actionId}`)
  }
}

export const name = 'generative-ui'
export const inject: string[] = []
export default GenerativeUiService

function objectRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : undefined
}

function invalidSurface(message: string): never {
  throw new GenerativeUiError(message, 'INVALID_SURFACE')
}
