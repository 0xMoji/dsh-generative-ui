/** Generative UI interaction response carried by POST /api/respond. */

import type { UiInteraction, UiReceipt } from '@deepseek-ai/dsh-generative-ui/types'
import type {
  UiDesignCatalog, UiDesignDraft, UiDesignProfile, UiDesignValidationResult,
} from '@deepseek-ai/dsh-generative-ui/types'
import type { JsonValue, SessionId } from '@deepseek-ai/dsh-session/types'
import type { RpcRequest, RpcResponse } from './rpc.ts'

/** Client response for one pending `ui_present` surface. */
export interface GenerativeUiResponsePayload {
  sessionId: SessionId
  surface_id: string
  interaction: UiInteraction
}

/** Host admin methods for the active Component/Design registries and profile store. */
export interface GenerativeUiAdminApi {
  /** Accept one client semantic interaction against a committed Surface. */
  interact(request: RpcRequest<{
    sessionId: SessionId
    surface_id: string
    interaction: UiInteraction
  }>): Promise<RpcResponse<UiReceipt>>
  /** Read the active packs, profile, draft, and immutable profile history. */
  catalog(request: RpcRequest<{}>): Promise<RpcResponse<UiDesignCatalog>>
  /** Save a bounded Design Profile draft with optimistic revision control. */
  saveDraft(request: RpcRequest<{
    values: Record<string, JsonValue>
    component_variants: Record<string, string>
    expectedRevision?: number
  }>): Promise<RpcResponse<UiDesignDraft>>
  /** Validate values and variants without changing the draft or profile. */
  validate(request: RpcRequest<{
    values: Record<string, JsonValue>
    component_variants: Record<string, string>
  }>): Promise<RpcResponse<UiDesignValidationResult>>
  /** Publish the current valid draft as an immutable profile version. */
  publish(request: RpcRequest<{ expectedRevision?: number }>): Promise<RpcResponse<UiDesignProfile>>
  /** Roll back the active profile to one compatible historical version. */
  rollback(request: RpcRequest<{ version: string; expectedRevision?: number }>): Promise<RpcResponse<UiDesignProfile>>
}
