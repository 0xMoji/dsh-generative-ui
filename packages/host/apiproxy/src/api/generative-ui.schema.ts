/** Zod schema for the browser response to one pending `ui_present` request. */

import { z } from 'zod'
import type { GenerativeUiResponsePayload } from './generative-ui.ts'
import type {
  UiDesignCatalog, UiDesignDraft, UiDesignProfile, UiDesignValidationResult, UiReceipt,
} from '@deepseek-ai/dsh-generative-ui/types'
import type { RequestPayload } from './rpc-map.ts'
import type { Wire } from './rpc.schema.ts'
import { sessionIdSchema } from './sessions.schema.ts'

const interactionSchema = z.object({
  protocol_version: z.literal('0.1'),
  event_id: z.string().min(1),
  idempotency_key: z.string().min(1),
  surface_id: z.string().min(1),
  surface_revision: z.number().int().nonnegative(),
  component_id: z.string().min(1),
  action_id: z.string().min(1),
  action_kind: z.union([
    z.literal('submit'), z.literal('change'), z.literal('select'), z.literal('approve'),
    z.literal('cancel'), z.literal('navigate'), z.literal('tool'),
  ]),
  payload: z.unknown().optional(),
  state: z.record(z.string(), z.unknown()).optional(),
  source: z.literal('user'),
  client_timestamp: z.string().optional(),
})

/** Response payload schema; action membership is checked against the pending surface in the gateway. */
export const generativeUiResponsePayloadSchema = z.object({
  sessionId: sessionIdSchema,
  surface_id: z.string().min(1),
  interaction: interactionSchema,
}) as unknown as z.ZodType<Wire<GenerativeUiResponsePayload>>

/** Unary client request for a committed Surface interaction. */
export const generativeUiInteractRequestSchema = generativeUiResponsePayloadSchema as unknown as z.ZodType<Wire<RequestPayload<'generativeUi.interact'>>>

/** Receipt returned after Host validation and Session acceptance. */
export const generativeUiReceiptValueSchema = z.object({
  status: z.union([
    z.literal('accepted'), z.literal('duplicate'), z.literal('stale'), z.literal('invalid'),
    z.literal('forbidden'), z.literal('closed'),
  ]),
  surface_id: z.string().min(1),
  surface_revision: z.number().int().nonnegative(),
  errors: z.array(z.string()).optional(),
}).passthrough() as unknown as z.ZodType<Wire<UiReceipt>>

/** Empty request for generativeUi.catalog. */
export const generativeUiCatalogRequestSchema = z.object({}) satisfies z.ZodType<Wire<RequestPayload<'generativeUi.catalog'>>>

const designDraftValuesSchema = z.object({
  values: z.record(z.string(), z.unknown()),
  component_variants: z.record(z.string(), z.string()),
})

/** Draft save request with optimistic revision control. */
export const generativeUiSaveDraftRequestSchema = designDraftValuesSchema.extend({
  expectedRevision: z.number().int().nonnegative().optional(),
}) as unknown as z.ZodType<Wire<RequestPayload<'generativeUi.saveDraft'>>>

/** Draft validation request. */
export const generativeUiValidateRequestSchema = designDraftValuesSchema as unknown as z.ZodType<Wire<RequestPayload<'generativeUi.validate'>>>

/** Profile publish request. */
export const generativeUiPublishRequestSchema = z.object({
  expectedRevision: z.number().int().nonnegative().optional(),
}) satisfies z.ZodType<Wire<RequestPayload<'generativeUi.publish'>>>

/** Profile rollback request. */
export const generativeUiRollbackRequestSchema = z.object({
  version: z.string().min(1),
  expectedRevision: z.number().int().nonnegative().optional(),
}) satisfies z.ZodType<Wire<RequestPayload<'generativeUi.rollback'>>>

const uiDesignProfileValueSchema = z.object({
  profile_id: z.string(),
  version: z.string(),
  app_id: z.string(),
  design_pack: z.object({ id: z.string(), version: z.string() }),
  values: z.record(z.string(), z.unknown()),
  component_variants: z.record(z.string(), z.string()),
  based_on: z.string().optional(),
  validation_digest: z.string().optional(),
}).passthrough() as unknown as z.ZodType<Wire<UiDesignProfile>>

/** S→C value schema for the Management Studio catalog snapshot. */
export const generativeUiCatalogValueSchema = z.object({
  component_packs: z.array(z.unknown()),
  design_packs: z.array(z.unknown()),
  profile: uiDesignProfileValueSchema,
  draft: z.object({
    values: z.record(z.string(), z.unknown()),
    component_variants: z.record(z.string(), z.string()),
    revision: z.number().int().nonnegative(),
  }),
  history: z.array(uiDesignProfileValueSchema),
  writable: z.boolean(),
}).passthrough() as unknown as z.ZodType<Wire<UiDesignCatalog>>

export const generativeUiDraftValueSchema = z.object({
  values: z.record(z.string(), z.unknown()),
  component_variants: z.record(z.string(), z.string()),
  revision: z.number().int().nonnegative(),
}).passthrough() as unknown as z.ZodType<Wire<UiDesignDraft>>

export const generativeUiValidationValueSchema = z.object({
  valid: z.boolean(),
  issues: z.array(z.object({ path: z.string(), message: z.string() })),
}).passthrough() as unknown as z.ZodType<Wire<UiDesignValidationResult>>

export const generativeUiProfileValueSchema = uiDesignProfileValueSchema
