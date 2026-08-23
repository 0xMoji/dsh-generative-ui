import { describe, expect, it } from 'vitest'
import { Context } from '@deepseek-ai/cordis'
import { CallId } from '@deepseek-ai/dsh-llm'
import AgentRegistry from '@deepseek-ai/dsh-agent'
import SystemPrompt from '@deepseek-ai/dsh-system-prompt'
import ToolRuntime from '@deepseek-ai/dsh-tools'
import { GenerativeUiService, type UiPresentReceipt } from '../../generative-ui/src/index.ts'
import * as toolGenerativeUi from '../src/index.ts'

const response: UiPresentReceipt = {
  surface_id: 'review-1',
  revision: 1,
  status: 'committed',
  placement: 'inline',
  app_scope_id: 'app-local',
  app_ui_release: { release_id: 'release-1', digest: 'sha256:release-1' },
}

async function setup() {
  const ctx = new Context()
  await ctx.plugin(AgentRegistry)
  await ctx.plugin(SystemPrompt)
  await ctx.plugin(ToolRuntime)
  await ctx.plugin(GenerativeUiService)
  await ctx.plugin(toolGenerativeUi)
  return ctx
}

describe('ui_present tool', () => {
  it('exposes catalog, present, update, and close as the autonomous Surface toolset', async () => {
    const ctx = await setup()
    expect(ctx.tools.schemas().map(tool => tool.name)).toEqual(expect.arrayContaining([
      'ui_catalog', 'ui_present', 'ui_update', 'ui_close',
    ]))
    expect(ctx.tools.schemas().find(tool => tool.name === 'ui_catalog')?.description).toContain('trusted Generative UI components')
  })

  it('publishes a model-facing schema that requires the protocol envelope', async () => {
    const ctx = await setup()
    const schema = ctx.tools.schemas().find(tool => tool.name === 'ui_present')
    expect(schema?.parameters).toMatchObject({
      type: 'object',
      required: ['surface'],
      properties: {
        surface: {
          type: 'object',
          required: ['protocol_version', 'surface_id', 'component_pack', 'root'],
          properties: {
            protocol_version: { const: '0.1' },
            component_pack: { required: ['id', 'version'] },
            root: { additionalProperties: false, properties: { type: { enum: expect.arrayContaining(['Stack', 'Chart', 'Table']) } } },
          },
        },
      },
    })
    expect(schema?.description).toContain('Always use Stack as root')
  })

  it('keeps ui_update tolerant of legacy nested surface ids', async () => {
    const ctx = await setup()
    const schema = ctx.tools.schemas().find(tool => tool.name === 'ui_update')
    expect(schema?.parameters).toMatchObject({
      properties: {
        base_revision: { type: 'number' },
      },
    })
    expect(schema?.parameters.required ?? []).not.toContain('surface_id')
    expect(schema?.description).toContain('derives it from surface.surface_id')
  })

  it('registers a model-facing JSON surface tool and returns the commit receipt', async () => {
    const ctx = await setup()
    ctx.generativeUi.registerProvider({
      async present() {
        return response
      },
    })

    const result = await ctx.tools.execute({
      signal: new AbortController().signal,
      callId: CallId('ui-present-1'),
      name: 'ui_present',
      arguments: {
        surface: {
          protocol_version: '0.1',
          surface_id: 'review-1',
          component_pack: { id: 'office', version: '0.1' },
          root: { type: 'Button', id: 'approve-button', action_id: 'approve' },
          actions: [{ id: 'approve', label: 'Approve', kind: 'agent', event: 'review.approve' }],
          fallback: { text: 'Approve the review.' },
        },
      },
    })

    expect(result).toMatchObject({ isError: false, value: response })
    expect(result.content).toEqual([{ type: 'text', text: JSON.stringify(response) }])
  })
})
