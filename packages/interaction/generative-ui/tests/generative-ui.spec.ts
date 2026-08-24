import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import SessionStore from '@deepseek-ai/dsh-session'
import type { JsonValue } from '@deepseek-ai/dsh-session/types'
import GenerativeUiService, {
  GENERATIVE_UI_EVENT_DESCRIPTORS,
  GENERATIVE_UI_EVENT_TYPES,
  foldGenerativeUiSurfaces,
  validateSurface,
  type UiInteraction,
  type UiPresentReceipt,
  type UiSurfaceSpec,
} from '../src/index.ts'
import GenerativeUiDesignService from '../src/design.ts'

const surface: UiSurfaceSpec = {
  protocol_version: '0.1',
  surface_id: 'review-1',
  component_pack: { id: 'office', version: '0.1' },
  root: {
    type: 'Actions',
    id: 'root',
    children: [{ type: 'Button', id: 'approve-button', action_id: 'approve' }],
  },
  actions: [{ id: 'approve', label: 'Approve', kind: 'agent', event: 'review.approve' }],
  fallback: { text: 'Approve the review.' },
}

const interaction: UiInteraction = {
  protocol_version: '0.1',
  event_id: 'event-1',
  idempotency_key: 'review-1:approve',
  surface_id: 'review-1',
  surface_revision: 1,
  component_id: 'approve-button',
  action_id: 'approve',
  action_kind: 'approve',
  payload: { decision: 'approve' },
  source: 'user',
}

const receipt: UiPresentReceipt = {
  surface_id: surface.surface_id,
  revision: 1,
  status: 'committed',
  placement: 'inline',
  app_scope_id: 'app-local',
  app_ui_release: { release_id: 'release-1', digest: 'sha256:release-1' },
}

const asJson = (value: unknown): JsonValue => value as JsonValue

describe('GenerativeUiService', () => {
  it('registers the durable event descriptors when DSH SessionStore is composed', async () => {
    const ctx = new Context()
    await ctx.plugin(SessionStore)
    await ctx.plugin(GenerativeUiService)
    expect(ctx.sessionEventRegistry.list().map(descriptor => descriptor.type)).toEqual([
      GENERATIVE_UI_EVENT_TYPES.created,
      GENERATIVE_UI_EVENT_TYPES.updated,
      GENERATIVE_UI_EVENT_TYPES.closed,
      GENERATIVE_UI_EVENT_TYPES.interaction,
    ])
  })

  it('delegates a validated surface to its provider', async () => {
    const ctx = new Context()
    await ctx.plugin(GenerativeUiService)
    const seen: UiSurfaceSpec[] = []
    ctx.generativeUi.registerProvider({
      async present(request) {
        seen.push(request.surface)
        return receipt
      },
    })

    await expect(ctx.generativeUi.present({ surface })).resolves.toEqual(receipt)
    expect(seen).toEqual([surface])
  })

  it('fails closed without a provider or for an invalid action reference', async () => {
    const ctx = new Context()
    await ctx.plugin(GenerativeUiService)
    await expect(ctx.generativeUi.present({ surface })).rejects.toMatchObject({ code: 'NO_PROVIDER' })

    expect(() => {
      validateSurface({
        ...surface,
        root: { type: 'Button', id: 'orphan', action_id: 'missing' },
      })
    }).toThrow(expect.objectContaining({ code: 'INVALID_SURFACE' }))

    expect(() => {
      validateSurface({ ...surface, root: { type: 'Button', id: 'unbound-button' } })
    }).toThrow('Button node unbound-button must reference a semantic action')
  })

  it('rejects an already aborted request before calling the provider', async () => {
    const ctx = new Context()
    await ctx.plugin(GenerativeUiService)
    let called = false
    ctx.generativeUi.registerProvider({
      async present() {
        called = true
        return receipt
      },
    })
    const controller = new AbortController()
    controller.abort()

    await expect(ctx.generativeUi.present({ surface, signal: controller.signal }))
      .rejects.toMatchObject({ code: 'PRESENT_ABORTED' })
    expect(called).toBe(false)
  })

  it('retrieves a compact, intent-scoped catalog through the provider boundary', async () => {
    const ctx = new Context()
    await ctx.plugin(GenerativeUiService)
    ctx.generativeUi.registerProvider({
      async present() { return receipt },
      async catalog(query) {
        expect(query).toMatchObject({ intent: 'monthly close', placement: 'workspace', limit: 8 })
        return {
          protocol_version: '0.1',
          component_pack: { id: 'office', version: '0.1.0' },
          placement: ['workspace'],
          components: [{ type: 'Metric', description: 'decision value', props: ['label', 'value'], events: [], states: ['default'], variants: ['default'], fallback: 'text fallback' }],
          limits: { max_nodes: 200, max_depth: 8 },
        }
      },
    })

    await expect(ctx.generativeUi.catalog({ intent: 'monthly close', placement: 'workspace', limit: 8 }))
      .resolves.toMatchObject({ component_pack: { id: 'office' }, placement: ['workspace'] })
  })
})

describe('GenerativeUiDesignService', () => {
  it('exposes a trusted catalog and rejects values outside the Design Pack', async () => {
    const ctx = new Context()
    await ctx.plugin(GenerativeUiDesignService)
    const catalog = ctx.generativeUiDesign.catalog()
    expect(catalog.component_packs[0]?.id).toBe('office')
    expect(catalog.design_packs[0]?.fields.map(field => field.id)).toContain('color.brand')

    const invalid = ctx.generativeUiDesign.validateDraft({ 'color.brand': 'raw-css' }, {})
    expect(invalid.valid).toBe(false)
    expect(invalid.issues[0]).toMatchObject({ path: 'values.color.brand' })

    const valid = ctx.generativeUiDesign.validateDraft({ ...catalog.draft.values, 'color.brand': '#f97316', 'color.surface': '#fff7ed' }, catalog.draft.component_variants)
    expect(valid.valid).toBe(true)
  })

  it('uses optimistic revisions and keeps published history immutable', async () => {
    const ctx = new Context()
    await ctx.plugin(GenerativeUiDesignService)
    const before = ctx.generativeUiDesign.catalog()
    const values = { ...before.draft.values, 'color.brand': 'violet-600' }
    const draft = await ctx.generativeUiDesign.saveDraft(values, before.draft.component_variants, before.draft.revision)
    expect(draft.revision).toBe(1)
    await expect(ctx.generativeUiDesign.saveDraft(values, before.draft.component_variants, 0))
      .rejects.toMatchObject({ code: 'REVISION_CONFLICT' })

    const published = await ctx.generativeUiDesign.publish(draft.revision)
    expect(published.version).toBe('2')
    expect(published.values['color.brand']).toBe('violet-600')
    expect(ctx.generativeUiDesign.catalog().history.map(profile => profile.version)).toEqual(['1', '2'])

    const rolledBack = await ctx.generativeUiDesign.rollback('1', ctx.generativeUiDesign.catalog().draft.revision)
    expect(rolledBack.version).toBe('1')
    expect(rolledBack.values['color.brand']).toBe('blue-600')
    expect(ctx.generativeUiDesign.catalog().history.map(profile => profile.version)).toEqual(['1', '2'])

    const republished = await ctx.generativeUiDesign.publish(ctx.generativeUiDesign.catalog().draft.revision)
    expect(republished.version).toBe('3')
    expect(ctx.generativeUiDesign.catalog().history.map(profile => profile.version)).toEqual(['1', '2', '3'])
  })
})

describe('Generative UI durable Surface projection', () => {
  const binding = { app_scope_id: 'app-local', app_ui_release: { release_id: 'release-1', digest: 'sha256:release-1' } }

  it('registers all four extension events and rebuilds active state deterministically', () => {
    expect(GENERATIVE_UI_EVENT_DESCRIPTORS.map(item => item.type)).toEqual([
      GENERATIVE_UI_EVENT_TYPES.created,
      GENERATIVE_UI_EVENT_TYPES.updated,
      GENERATIVE_UI_EVENT_TYPES.closed,
      GENERATIVE_UI_EVENT_TYPES.interaction,
    ])
    const changed: UiSurfaceSpec = { ...surface, title: 'Updated review' }
    const event = {
      type: GENERATIVE_UI_EVENT_TYPES.created,
      data: asJson({ ...binding, surface_id: surface.surface_id, revision: 1, surface }),
    }
    const interactionEvent = {
      type: GENERATIVE_UI_EVENT_TYPES.interaction,
      data: asJson({
        ...binding,
        interaction: { ...interaction, surface_revision: 2 },
      }),
    }
    const folded = foldGenerativeUiSurfaces([
      event,
      {
        type: GENERATIVE_UI_EVENT_TYPES.updated,
        data: asJson({ ...binding, surface_id: surface.surface_id, base_revision: 1, revision: 2, surface: changed }),
      },
      interactionEvent,
      interactionEvent,
    ])
    expect(folded.surfaces).toMatchObject([{ surface_id: 'review-1', revision: 2, status: 'active', surface: { title: 'Updated review' } }])
    expect(folded.interaction_ids).toEqual(['review-1:approve'])
  })

  it('rejects stale interactions and release rebinding during replay', () => {
    const created = {
      type: GENERATIVE_UI_EVENT_TYPES.created,
      data: asJson({ ...binding, surface_id: surface.surface_id, revision: 1, surface }),
    }
    expect(() => foldGenerativeUiSurfaces([
      created,
      {
        type: GENERATIVE_UI_EVENT_TYPES.interaction,
        data: asJson({ ...binding, interaction: { ...interaction, surface_revision: 2 } }),
      },
    ])).toThrow(/stale Surface revision/)
    expect(() => foldGenerativeUiSurfaces([
      created,
      {
        type: GENERATIVE_UI_EVENT_TYPES.updated,
        data: asJson({
          ...binding,
          app_ui_release: { release_id: 'release-2', digest: 'sha256:release-2' },
          surface_id: surface.surface_id,
          base_revision: 1,
          revision: 2,
          surface,
        }),
      },
    ])).toThrow(/changed release binding/)
  })

  it('closes a Surface as a durable terminal state and ignores duplicate close events', () => {
    const created = {
      type: GENERATIVE_UI_EVENT_TYPES.created,
      data: asJson({ ...binding, surface_id: surface.surface_id, revision: 1, surface }),
    }
    const closed = { type: GENERATIVE_UI_EVENT_TYPES.closed, data: asJson({ ...binding, surface_id: surface.surface_id, revision: 1, reason: 'completed' }) }
    const folded = foldGenerativeUiSurfaces([created, closed, closed])
    expect(folded.surfaces).toMatchObject([{ surface_id: surface.surface_id, revision: 1, status: 'closed', close_reason: 'completed' }])
  })
})
