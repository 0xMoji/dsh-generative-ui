/** Model-facing Consumer for the Generative UI capability seam. */

import type { Context } from '@deepseek-ai/cordis'
import { defineTool } from '@deepseek-ai/dsh-tools'
import '@deepseek-ai/dsh-generative-ui'
import type { JsonValue } from '@deepseek-ai/dsh-session/types'
import type { UiNode, UiSurfaceSpec } from '@deepseek-ai/dsh-generative-ui/types'

export const name = 'tool-generative-ui'
export const inject = ['tools', 'generativeUi']

const componentTypes = ['Stack', 'Actions', 'Summary', 'Metric', 'Progress', 'Chart', 'Table', 'Form', 'Input', 'Select', 'Filter', 'Status', 'Evidence', 'Approval', 'Heading', 'Text', 'Alert', 'Divider', 'Button', 'Empty', 'Loading', 'Error']
const compositionRules = 'Always use Stack as root. Use only catalog component types; container, page, card, grid, and dashboard are not component types. Choose the smallest sufficient structure for the task: collect with Form/Input/Select, make one decision with Status/Evidence/Approval, compare with Metric/Chart/Table, recover with Empty/Error plus an action, and use workspace only for ongoing analysis. Do not default to a dashboard, and do not copy a previous Surface layout when the task has a different intent. Stack layout props are real: put layout, direction, columns, gap, align, and justify inside the node.props object, using safe values; the root-level aliases are accepted only as a compatibility repair. Use layout=stack, grid, split, or cluster when a different arrangement helps. Nest children only where allowed_children permits them. Compose one coherent page with a single visual hierarchy: if surface.title is set, do not repeat the same title in a Heading or Summary; use Summary for the page-level title or use Heading for section titles, but avoid duplicate headings. Every interactive node (especially Button, Form, Input, Select, and Filter) must reference a matching named action in surface.actions; never emit a visually interactive control without a real action. When several buttons have different outcomes, give each a distinct action id and event with a discriminating payload; do not route them all through a generic submit/cancel action with a null payload. For Table, use the catalog-declared columns plus either props.data or bind.rows; never invent unsupported props. For ui_present, pass exactly one top-level object with a required surface property containing the complete SurfaceSpec; do not pass SurfaceSpec fields beside surface and do not wrap it in request or input. For ui_update, surface_id and base_revision are top-level arguments and the nested surface.surface_id must match; do not omit surface_id or put it only inside surface. Do not send a top-level variant; the active Design Profile supplies visual variants.'

const description = `Present a declarative, allowlisted interactive UI surface in the conversation when a structured form, single decision, comparison, empty state, or connected workflow gives the user a better experience than plain text. First retrieve relevant capabilities with ui_catalog, then compose one coherent surface autonomously. ${compositionRules} Never send HTML, CSS, JavaScript, or executable code.`

const STACK_LAYOUT_KEYS = ['layout', 'direction', 'columns', 'gap', 'align', 'justify'] as const

/** Repair only the safe layout aliases models sometimes place beside props. */
function normalizeLayoutAliases(surface: UiSurfaceSpec): UiSurfaceSpec {
  const normalizeNode = (node: UiNode): UiNode => {
    const raw = node as unknown as Record<string, unknown>
    const props = typeof node.props === 'object' && node.props !== null ? { ...node.props } : {}
    let changed = false
    for (const key of STACK_LAYOUT_KEYS) {
      if (props[key] === undefined && raw[key] !== undefined) {
        props[key] = raw[key] as JsonValue
        changed = true
      }
    }
    const normalized = Object.fromEntries(
      Object.entries(node).filter(([key]) => !STACK_LAYOUT_KEYS.includes(key as typeof STACK_LAYOUT_KEYS[number])),
    ) as UiNode & Record<string, unknown>
    if (changed) normalized.props = props
    if (node.children !== undefined) normalized.children = node.children.map(normalizeNode)
    return normalized
  }
  return { ...surface, root: normalizeNode(surface.root) }
}

/** Register model-facing capability retrieval and the Surface composition tool. */
export function apply(ctx: Context): void {
  ctx.tools.register(defineTool({
    name: 'ui_catalog',
    description: `Retrieve the trusted Generative UI components and their semantic capabilities before composing a Surface. The result includes the active pack, task-relevant component definitions, the required root, allowed children, safe layout props, and composition guidance. Choose components and layout autonomously, but follow the returned contract exactly; ${compositionRules}`,
    parameters: {
      intent: { type: 'string', description: 'Short task intent such as review, compare, monitor, or collect information.' },
      placement: { type: 'string', enum: ['inline', 'workspace'], description: 'Preferred conversation placement.' },
      capabilities: { type: 'array', items: { type: 'string' }, description: 'Semantic capabilities needed, such as chart, table, form, approval, or evidence.' },
      limit: { type: 'number', description: 'Maximum number of component definitions, capped by the Host.' },
    },
    output: { schema: { type: 'json' }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }] },
    execute(args): Promise<import('@deepseek-ai/dsh-session/types').JsonValue> {
      return ctx.generativeUi.catalog(args as { intent?: string; placement?: 'inline' | 'workspace'; capabilities?: string[]; limit?: number })
        .then(catalog => catalog as unknown as import('@deepseek-ai/dsh-session/types').JsonValue)
    },
  }))

  ctx.tools.register(defineTool({
    name: 'ui_update',
    description: 'Replace one committed Generative UI Surface with a new validated revision after a meaningful Agent turn. Send surface_id and base_revision as top-level arguments, preserve the same id in surface.surface_id, and keep a functional fallback. If surface_id is omitted, the tool derives it from surface.surface_id for compatibility, but explicit top-level surface_id is preferred.',
    parameters: {
      surface_id: { type: 'string', description: 'Top-level Surface id. Must equal surface.surface_id; may be derived from the nested Surface only for compatibility.' },
      base_revision: { type: 'number', required: true, description: 'Top-level revision currently displayed by the user.' },
      surface: { type: 'json', required: true, description: 'A complete replacement SurfaceSpec with the same surface_id.' },
      idempotency_key: { type: 'string', description: 'Stable retry key for this update.' },
    },
    output: { schema: { type: 'json' }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }] },
    execute(args, exec): Promise<import('@deepseek-ai/dsh-session/types').JsonValue> {
      const surface = normalizeLayoutAliases(args.surface as unknown as UiSurfaceSpec)
      const surfaceId = typeof args.surface_id === 'string' && args.surface_id.trim() !== ''
        ? args.surface_id
        : surface.surface_id
      return ctx.generativeUi.update({
        surface_id: surfaceId,
        base_revision: args.base_revision,
        surface,
        ...(args.idempotency_key === undefined ? {} : { idempotency_key: args.idempotency_key }),
        ...(exec.agent === undefined ? {} : { agent: exec.agent }),
        signal: exec.signal,
      }).then(receipt => receipt as unknown as import('@deepseek-ai/dsh-session/types').JsonValue)
    },
  }))

  ctx.tools.register(defineTool({
    name: 'ui_close',
    description: 'Explicitly retire a committed Generative UI Surface after the workflow is complete or no longer relevant. Closing preserves the transcript and interaction history.',
    parameters: {
      surface_id: { type: 'string', required: true },
      revision: { type: 'number', required: true },
      reason: { type: 'string', enum: ['completed', 'cancelled', 'replaced', 'fallback'] },
    },
    output: { schema: { type: 'json' }, render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }] },
    execute(args, exec): Promise<import('@deepseek-ai/dsh-session/types').JsonValue> {
      return ctx.generativeUi.close({
        surface_id: args.surface_id,
        revision: args.revision,
        ...(args.reason === undefined ? {} : { reason: args.reason as 'completed' | 'cancelled' | 'replaced' | 'fallback' }),
        ...(exec.agent === undefined ? {} : { agent: exec.agent }),
        signal: exec.signal,
      }).then(receipt => receipt as unknown as import('@deepseek-ai/dsh-session/types').JsonValue)
    },
  }))

  ctx.tools.register(defineTool({
    name: 'ui_present',
    description,
    parameters: {
      surface: {
        type: 'object',
        required: true,
        additionalProperties: false,
        description: 'A GenUI Protocol 0.1 SurfaceSpec. It is declarative JSON only: use stable node/action ids and never send markup or executable code.',
        properties: {
          protocol_version: { type: 'string', const: '0.1', required: true, description: 'Must be exactly "0.1".' },
          surface_id: { type: 'string', required: true, description: 'Stable id for this surface.' },
          idempotency_key: { type: 'string', description: 'Stable retry key for the same creation attempt.' },
          surface_key: { type: 'string', description: 'Optional logical identity used for later updates.' },
          purpose: { type: 'string', description: 'Short semantic purpose used for accessibility and fallback.' },
          component_pack: {
            type: 'object', additionalProperties: false, required: true,
            properties: {
              id: { type: 'string', required: true, description: 'Trusted component pack id returned by ui_catalog, usually "office".' },
              version: { type: 'string', required: true, description: 'Exact trusted component pack version returned by ui_catalog, currently "0.1.0".' },
            },
          },
          title: { type: 'string', description: 'Optional visible surface title.' },
          presentation: {
            type: 'object', additionalProperties: false,
            properties: {
              placement: { type: 'string', enum: ['inline', 'workspace', 'side_panel', 'modal'] },
              fallback_text: { type: 'string', required: true },
              fallback_markdown: { type: 'string' },
              closeable: { type: 'boolean' },
            },
          },
          root: {
            type: 'object', additionalProperties: false, required: true,
            description: `Root declarative node. Every Surface must use type Stack. Every node needs type and id; children is an array of more nodes. ${compositionRules}`,
            properties: {
              type: { type: 'string', enum: componentTypes, required: true },
              id: { type: 'string', required: true },
              props: { type: 'json' },
              layout: { type: 'string', enum: ['stack', 'grid', 'split', 'cluster'], description: 'Compatibility alias; prefer props.layout.' },
              direction: { type: 'string', enum: ['row', 'column'], description: 'Compatibility alias; prefer props.direction.' },
              columns: { type: 'number', description: 'Compatibility alias; prefer props.columns.' },
              gap: { type: 'string', enum: ['none', 'sm', 'md', 'lg'], description: 'Compatibility alias; prefer props.gap.' },
              align: { type: 'string', enum: ['start', 'center', 'end', 'stretch'], description: 'Compatibility alias; prefer props.align.' },
              justify: { type: 'string', enum: ['start', 'center', 'end', 'between'], description: 'Compatibility alias; prefer props.justify.' },
              bind: { type: 'json' },
              action_id: { type: 'string' },
              children: { type: 'array', items: { type: 'json' } },
            },
          },
          state: { type: 'json', description: 'Optional JSON state referenced by node bindings.' },
          actions: {
            type: 'array',
            description: 'Optional semantic actions. Nodes reference them with action_id.',
            items: {
              type: 'object', additionalProperties: true,
              properties: {
                id: { type: 'string', required: true },
                label: { type: 'string', required: true },
                kind: { type: 'string', enum: ['local', 'agent', 'tool', 'navigation'], required: true },
                event: { type: 'string', required: true },
                payload: { type: 'json' },
                requires_confirmation: { type: 'boolean' },
                tool: { type: 'string' },
              },
            },
          },
          fallback: {
            type: 'object', additionalProperties: false,
            description: 'Text fallback for clients that cannot render the surface.',
            properties: {
              text: { type: 'string', required: true },
              markdown: { type: 'string' },
              action_ids: { type: 'array', items: { type: 'string' } },
            },
          },
          metadata: { type: 'json' },
        },
      },
    },
    output: {
      schema: { type: 'json' },
      render: (_args, value) => [{ type: 'text', text: JSON.stringify(value) }],
    },
    execute(args, exec): Promise<import('@deepseek-ai/dsh-session/types').JsonValue> {
      return ctx.generativeUi.present({
        surface: normalizeLayoutAliases(args.surface as unknown as UiSurfaceSpec),
        ...exec.agent === undefined ? {} : { agent: exec.agent },
        signal: exec.signal,
      }).then(receipt => receipt as unknown as import('@deepseek-ai/dsh-session/types').JsonValue)
    },
  }))
}
