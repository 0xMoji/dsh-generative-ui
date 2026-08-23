/** Trusted Design Registry and app-scoped Design Profile service. */

import { Service, type Context } from '@deepseek-ai/cordis'
import { HarnessError } from '@deepseek-ai/dsh-llm'
import z from '@deepseek-ai/schemastery'
import { installSettingsSection, settingsNamespace } from '@deepseek-ai/dsh-settings'
import type { JsonValue } from '@deepseek-ai/dsh-session/types'
import type {
  UiComponentDefinition,
  UiComponentPackManifest,
  UiDesignCatalog,
  UiDesignDraft,
  UiDesignField,
  UiDesignPackManifest,
  UiDesignProfile,
  UiDesignValidationIssue,
  UiDesignValidationResult,
} from './types.ts'

declare module '@deepseek-ai/cordis' {
  interface Context {
    generativeUiDesign: GenerativeUiDesignService
  }
}

export type { UiDesignValidationIssue, UiDesignValidationResult } from './types.ts'

/** Host settings namespace for the active Design Profile, draft, and history. */
export const GENERATIVE_UI_DESIGN_SETTINGS_NAMESPACE = settingsNamespace('generative-ui-design')

type PersistedDesignState = {
  profile: unknown
  draft: unknown
  history: unknown[]
}

const PersistedDesignState: z<PersistedDesignState> = z.object({
  profile: z.any(),
  draft: z.any(),
  history: z.array(z.any()),
})

/** Stable error taxonomy for Design Registry operations. */
export class GenerativeUiDesignError extends HarnessError {
  constructor(
    message: string,
    code: string,
    options?: ErrorOptions,
    readonly expectedRevision?: number,
    readonly actualRevision?: number,
  ) {
    super(message, code, options)
    this.name = 'GenerativeUiDesignError'
  }
}

/** Host-owned Design Registry and in-process Profile Store. */
export class GenerativeUiDesignService extends Service {
  private readonly componentPacks: UiComponentPackManifest[] = [defaultComponentPack()]
  private readonly designPacks: UiDesignPackManifest[] = [defaultDesignPack()]
  private profile: UiDesignProfile = defaultProfile()
  private draft: UiDesignDraft = draftFromProfile(this.profile, 0)
  private history: UiDesignProfile[] = [this.profile]
  private stateSource: () => PersistedDesignState = () => this.snapshotState()

  constructor(ctx: Context) {
    super(ctx, 'generativeUiDesign')
    const entry = this.snapshotState()
    installSettingsSection(ctx, GENERATIVE_UI_DESIGN_SETTINGS_NAMESPACE, PersistedDesignState, entry, {
      setSource: (source) => { this.stateSource = source },
      onChange: () => { this.restoreState(this.stateSource()) },
    })
  }

  /**
   * Return the active registry and profile state for the Management Studio.
   * @returns detached component packs, Design Packs, draft, active profile, and history.
   */
  catalog(): UiDesignCatalog {
    return {
      component_packs: this.componentPacks.map(cloneComponentPack),
      design_packs: this.designPacks.map(cloneDesignPack),
      profile: cloneProfile(this.profile),
      draft: cloneDraft(this.draft),
      history: this.history.map(cloneProfile),
      writable: true,
    }
  }

  /**
   * Save a bounded draft after checking the caller's optimistic revision.
   * @param values - Design Profile values keyed by exposed field id.
   * @param componentVariants - selected variants keyed by component type.
   * @param expectedRevision - optional optimistic-concurrency revision.
   * @returns the detached saved draft.
   */
  async saveDraft(
    values: Record<string, JsonValue>,
    componentVariants: Record<string, string>,
    expectedRevision?: number,
  ): Promise<UiDesignDraft> {
    this.assertRevision(expectedRevision)
    const result = this.validateDraft(values, componentVariants)
    if (!result.valid) throw new GenerativeUiDesignError('design draft is invalid', 'INVALID_DRAFT')
    const previous = this.snapshotState()
    this.draft = {
      values: cloneRecord(values),
      component_variants: { ...componentVariants },
      revision: this.draft.revision + 1,
    }
    try {
      await this.persistState()
      return cloneDraft(this.draft)
    } catch (error) {
      this.restoreState(previous)
      throw error
    }
  }

  /**
   * Validate a draft without changing the current published profile or draft.
   * @param values - Design Profile values keyed by exposed field id.
   * @param componentVariants - selected variants keyed by component type.
   * @returns validation status and field/component issues.
   */
  validateDraft(
    values: Record<string, JsonValue>,
    componentVariants: Record<string, string>,
  ): UiDesignValidationResult {
    const issues: UiDesignValidationIssue[] = []
    const pack = this.designPacks[0] as UiDesignPackManifest
    const fields = new Map(pack.fields.map(field => [field.id, field] as const))
    for (const [id, value] of Object.entries(values)) {
      const field = fields.get(id)
      if (field === undefined) {
        issues.push({ path: `values.${id}`, message: 'field is not exposed by the active Design Pack' })
        continue
      }
      validateField(field, value, issues)
    }
    for (const field of pack.fields) {
      if (!Object.hasOwn(values, field.id)) {
        issues.push({ path: `values.${field.id}`, message: 'required design field is missing' })
      }
    }
    for (const [component, variant] of Object.entries(componentVariants)) {
      const allowed = pack.variants[component]
      if (allowed === undefined || !allowed.includes(variant)) {
        issues.push({ path: `component_variants.${component}`, message: `unsupported variant: ${variant}` })
      }
    }
    return { valid: issues.length === 0, issues }
  }

  /**
   * Publish the current valid draft as a new immutable profile version.
   * @param expectedRevision - optional optimistic-concurrency revision.
   * @returns the detached newly published profile.
   */
  async publish(expectedRevision?: number): Promise<UiDesignProfile> {
    this.assertRevision(expectedRevision)
    const validation = this.validateDraft(this.draft.values, this.draft.component_variants)
    if (!validation.valid) throw new GenerativeUiDesignError('design draft is invalid', 'INVALID_DRAFT')
    const previous = this.snapshotState()
    const nextVersion = nextDesignProfileVersion(this.profile.version, this.history)
    this.profile = {
      profile_id: this.profile.profile_id,
      version: nextVersion,
      app_id: this.profile.app_id,
      design_pack: { ...this.profile.design_pack },
      values: cloneRecord(this.draft.values),
      component_variants: { ...this.draft.component_variants },
      based_on: this.profile.version,
      validation_digest: `design-${nextVersion}`,
    }
    this.history = [...this.history, this.profile]
    this.draft = draftFromProfile(this.profile, this.draft.revision + 1)
    try {
      await this.persistState()
      return cloneProfile(this.profile)
    } catch (error) {
      this.restoreState(previous)
      throw error
    }
  }

  /**
   * Move the active profile to a compatible historical version without mutating history.
   * @param version - historical profile version to activate.
   * @param expectedRevision - optional optimistic-concurrency revision.
   * @returns the detached rolled-back active profile.
   */
  async rollback(version: string, expectedRevision?: number): Promise<UiDesignProfile> {
    this.assertRevision(expectedRevision)
    const target = this.history.find(profile => profile.version === version)
    if (target === undefined) throw new GenerativeUiDesignError(`unknown design profile version: ${version}`, 'UNKNOWN_VERSION')
    const previous = this.snapshotState()
    this.profile = cloneProfile(target)
    this.draft = draftFromProfile(this.profile, this.draft.revision + 1)
    try {
      await this.persistState()
      return cloneProfile(this.profile)
    } catch (error) {
      this.restoreState(previous)
      throw error
    }
  }

  private snapshotState(): PersistedDesignState {
    return {
      profile: cloneProfile(this.profile),
      draft: cloneDraft(this.draft),
      history: this.history.map(cloneProfile),
    }
  }

  private async persistState(): Promise<void> {
    const settings = this.ctx.get('settings')
    if (settings !== undefined) await settings.replace(GENERATIVE_UI_DESIGN_SETTINGS_NAMESPACE, this.snapshotState())
  }

  private restoreState(state: PersistedDesignState): void {
    const profile = readProfile(state.profile)
    const draft = readDraft(state.draft)
    const history = state.history.map(readProfile)
    if (profile === undefined || draft === undefined || history.some(item => item === undefined)) return
    this.profile = profile
    this.draft = draft
    this.history = history as UiDesignProfile[]
  }

  private assertRevision(expectedRevision: number | undefined): void {
    if (expectedRevision !== undefined && expectedRevision !== this.draft.revision) {
      throw new GenerativeUiDesignError(
        `design draft revision ${String(this.draft.revision)} does not match expected ${String(expectedRevision)}`,
        'REVISION_CONFLICT',
        undefined,
        expectedRevision,
        this.draft.revision,
      )
    }
  }
}

export const name = 'generative-ui-design'
export const inject: string[] = []
export default GenerativeUiDesignService

function validateField(field: UiDesignField, value: JsonValue, issues: UiDesignValidationIssue[]): void {
  switch (field.kind) {
    case 'color':
      if (typeof value !== 'string' || (!isHexColor(value) && (field.options === undefined || !field.options.includes(value)))) {
        issues.push({ path: `values.${field.id}`, message: 'value must be a supported color preset or a hex color' })
      }
      return
    case 'enum':
    case 'string':
      if (typeof value !== 'string' || (field.options !== undefined && !field.options.includes(value))) {
        issues.push({ path: `values.${field.id}`, message: 'value is not one of the allowed options' })
      }
      return
    case 'number':
      if (typeof value !== 'number' || !Number.isFinite(value)
        || (field.min !== undefined && value < field.min)
        || (field.max !== undefined && value > field.max)) {
        issues.push({ path: `values.${field.id}`, message: 'value is outside the allowed numeric range' })
      }
      return
    case 'boolean':
      if (typeof value !== 'boolean') issues.push({ path: `values.${field.id}`, message: 'value must be boolean' })
      return
  }
}

function isHexColor(value: string): boolean {
  return /^#[\da-f]{3}(?:[\da-f]{3})?$/iu.test(value)
}

function defaultComponentPack(): UiComponentPackManifest {
  const components = [
    ['Stack', 'Composes content as a stack, responsive grid, split region, or action cluster.', ['direction', 'gap', 'layout', 'columns', 'align', 'justify'], ['change'], ['default', 'grid'], 'text fallback'],
    ['Actions', 'Groups workflow actions with consistent hierarchy.', ['layout'], ['submit', 'approve', 'cancel'], ['default', 'spread'], 'text fallback'],
    ['Summary', 'Shows a compact title and caption.', ['title', 'caption', 'description'], [], ['default', 'quiet'], 'text fallback'],
    ['Metric', 'Shows one decision-relevant value with optional trend or delta.', ['label', 'value', 'trend', 'delta', 'caption', 'tone'], [], ['default', 'positive', 'warning'], 'text fallback'],
    ['Progress', 'Shows bounded progress toward a target.', ['value', 'max', 'label'], [], ['default', 'success', 'warning'], 'text fallback'],
    ['Chart', 'Shows a compact line, bar, or area data visualization.', ['kind', 'data', 'labelKey', 'valueKey', 'title'], ['select'], ['default', 'compact'], 'text fallback'],
    ['Table', 'Shows structured rows and columns with empty and loading states.', ['columns', 'data', 'row_key', 'emptyText', 'title'], ['select', 'change'], ['default', 'dense'], 'text fallback'],
    ['Form', 'Groups fields and submits one declared semantic action.', ['title', 'description'], ['submit'], ['default', 'card'], 'text fallback'],
    ['Input', 'Collects a text or numeric value locally until submitted.', ['label', 'placeholder', 'type', 'name'], ['change', 'submit'], ['default', 'error'], 'text fallback'],
    ['Select', 'Collects one value from an allowlisted option list.', ['label', 'options', 'name', 'value'], ['change', 'submit'], ['default'], 'text fallback'],
    ['Filter', 'Presents compact filter controls for a data surface.', ['label', 'options', 'value'], ['change'], ['default', 'pills'], 'text fallback'],
    ['Status', 'Shows a semantic state such as pending, success, or risk.', ['label', 'tone', 'detail'], [], ['default', 'success', 'warning', 'danger'], 'text fallback'],
    ['Evidence', 'Shows provenance or supporting evidence for a decision.', ['label', 'source', 'detail'], ['select'], ['default', 'compact'], 'text fallback'],
    ['Approval', 'Shows an explicit decision boundary with confirmation actions.', ['title', 'detail', 'risk'], ['approve', 'cancel'], ['default', 'critical'], 'text fallback'],
    ['Heading', 'Shows a semantic heading.', ['text'], [], ['default'], 'text fallback'],
    ['Text', 'Shows readable supporting text.', ['text', 'content'], [], ['default'], 'text fallback'],
    ['Alert', 'Shows a status or risk notice.', ['tone', 'text'], [], ['default', 'quiet'], 'text fallback'],
    ['Divider', 'Separates content groups.', [], [], ['default'], 'text fallback'],
    ['Button', 'Emits one declared action.', ['label', 'tone'], ['submit', 'approve', 'cancel'], ['default', 'quiet', 'danger'], 'text fallback'],
    ['Empty', 'Explains that a data region has no results and offers recovery.', ['title', 'text'], ['submit'], ['default'], 'text fallback'],
    ['Loading', 'Communicates that a data region is still loading.', ['label'], [], ['default'], 'text fallback'],
    ['Error', 'Communicates a recoverable data or validation error.', ['title', 'text'], ['submit'], ['default'], 'text fallback'],
  ] as const
  const semanticCapabilities: Record<string, string[]> = {
    Stack: ['layout', 'compose', '组织', '布局'],
    Actions: ['action', 'commit', 'decision', '操作', '提交', '决定'],
    Summary: ['orient', 'overview', 'context', '概览', '上下文'],
    Metric: ['summarize', 'compare', 'kpi', '指标', '对比'],
    Progress: ['progress', 'completion', 'status', '进度', '完成度'],
    Chart: ['trend', 'compare', 'distribution', 'analysis', '趋势', '对比', '分析'],
    Table: ['inspect', 'compare', 'bulk-review', 'records', '明细', '对比', '批量复核'],
    Form: ['collect', 'input', 'submit', '录入', '收集', '提交'],
    Input: ['collect', 'input', 'field', '录入', '字段'],
    Select: ['collect', 'choose', 'filter', '选择', '筛选'],
    Filter: ['filter', 'narrow', 'query', '筛选', '查询'],
    Status: ['status', 'state', 'risk', '状态', '风险'],
    Evidence: ['evidence', 'source', 'audit', 'proof', '证据', '来源', '核验'],
    Approval: ['approval', 'decision', 'confirm', 'review', '审批', '决定', '确认', '复核'],
    Heading: ['orient', 'section', '层级', '区块标题'],
    Text: ['explain', 'narrative', '说明', '解释'],
    Alert: ['risk', 'notice', 'warning', '风险', '提醒', '警告'],
    Divider: ['separate', '分隔'],
    Button: ['action', 'submit', 'approve', 'cancel', '操作', '提交', '通过', '取消'],
    Empty: ['empty', 'no-results', 'recover', '无结果', '恢复'],
    Loading: ['loading', 'progress', '加载'],
    Error: ['error', 'recover', '校验', '错误', '恢复'],
  }
  return {
    id: 'office',
    version: '0.1.0',
    components: components.map(([type, description, props, events, variants, fallback]) => ({
      type, description, props: [...props], events: [...events], states: ['default', 'loading', 'empty', 'disabled', 'error'], variants: [...variants], fallback,
      accessibility: ['keyboard', 'screen-reader'],
      capabilities: [type.toLowerCase(), ...(semanticCapabilities[type] ?? [])],
      ...componentContract(type),
    })),
  }
}

function componentContract(type: string): Pick<UiComponentDefinition, 'allowed_children' | 'prop_types' | 'required_props'> {
  const allowedChildren: Record<string, string[]> = {
    Stack: ['Stack', 'Summary', 'Metric', 'Progress', 'Chart', 'Table', 'Form', 'Filter', 'Status', 'Evidence', 'Approval', 'Heading', 'Text', 'Alert', 'Divider', 'Actions', 'Button', 'Empty', 'Loading', 'Error'],
    Actions: ['Button'],
    Approval: ['Actions', 'Button'],
    Form: ['Input', 'Select', 'Filter', 'Button', 'Actions', 'Text', 'Alert'],
    Summary: ['Heading', 'Text', 'Metric', 'Status'],
    Empty: ['Button', 'Actions'],
    Error: ['Button', 'Actions'],
    Loading: [],
  }
  const propTypes: Record<string, Record<string, 'string' | 'number' | 'boolean' | 'array' | 'object'>> = {
    Stack: { direction: 'string', gap: 'string', layout: 'string', columns: 'number', align: 'string', justify: 'string' },
    Metric: { label: 'string', value: 'string', trend: 'string', delta: 'string', caption: 'string', tone: 'string' },
    Progress: { value: 'number', max: 'number', label: 'string' },
    Chart: { kind: 'string', data: 'array', labelKey: 'string', valueKey: 'string', title: 'string' },
    Table: { columns: 'array', data: 'array', row_key: 'string', emptyText: 'string', title: 'string' },
    Input: { label: 'string', placeholder: 'string', type: 'string', name: 'string', value: 'string' },
    Select: { label: 'string', options: 'array', name: 'string', value: 'string' },
    Filter: { label: 'string', options: 'array', value: 'string' },
  }
  const requiredProps: Record<string, string[]> = {
    Metric: ['label', 'value'],
    Chart: ['title'],
    Table: ['columns'],
  }
  return {
    allowed_children: allowedChildren[type] ?? [],
    ...propTypes[type] === undefined ? {} : { prop_types: propTypes[type] },
    ...requiredProps[type] === undefined ? {} : { required_props: requiredProps[type] },
  }
}

function defaultDesignPack(): UiDesignPackManifest {
  return {
    id: 'platform.default-office',
    version: '0.1.0',
    component_packs: { office: '>=0.1 <0.2' },
    fields: [
      { id: 'style.preset', label: 'Visual style', description: 'Cross-domain visual language applied consistently to every Surface.', kind: 'enum', default_value: 'modern', options: ['modern', 'minimal', 'bold'] },
      { id: 'color.brand', label: 'Brand accent', description: 'Primary action and focus color.', kind: 'color', default_value: 'blue-600', options: ['blue-600', 'violet-600', 'emerald-600', 'amber-600'] },
      { id: 'color.surface', label: 'Surface tone', description: 'Neutral surface tone for cards and panels.', kind: 'color', default_value: 'slate-50', options: ['slate-50', 'stone-50', 'zinc-50'] },
      { id: 'density.control', label: 'Control density', description: 'Spacing scale for interactive controls.', kind: 'enum', default_value: 'comfortable', options: ['comfortable', 'compact'] },
      { id: 'radius.card', label: 'Card radius', description: 'Corner radius for surface cards.', kind: 'enum', default_value: 'medium', options: ['small', 'medium', 'large'] },
      { id: 'motion.enabled', label: 'Motion', description: 'Whether non-essential transitions are enabled.', kind: 'boolean', default_value: true },
    ],
    variants: {
      Metric: ['default', 'emphasis'],
      Chart: ['default', 'compact'],
      Form: ['default', 'card'],
      Table: ['default', 'dense'],
      Button: ['default', 'quiet', 'danger'],
    },
  }
}

function defaultProfile(): UiDesignProfile {
  const pack = defaultDesignPack()
  return {
    profile_id: 'default-office',
    version: '1',
    app_id: 'local-harness',
    design_pack: { id: pack.id, version: pack.version },
    values: Object.fromEntries(pack.fields.map(field => [field.id, field.default_value])),
    component_variants: { Metric: 'default', Chart: 'default', Form: 'default', Table: 'default', Button: 'default' },
    validation_digest: 'design-1',
  }
}

function draftFromProfile(profile: UiDesignProfile, revision: number): UiDesignDraft {
  return { values: cloneRecord(profile.values), component_variants: { ...profile.component_variants }, revision }
}

/**
 * Profile versions are immutable identifiers, including after rollback. A
 * rollback changes the active pointer but must never make a future publish
 * reuse an identifier that already exists in history.
 */
function nextDesignProfileVersion(current: string, history: readonly UiDesignProfile[]): string {
  const used = new Set(history.map(profile => profile.version))
  const numeric = history
    .map(profile => Number(profile.version))
    .filter(version => Number.isSafeInteger(version) && version >= 0)
  let candidate = Number(current)
  if (!Number.isSafeInteger(candidate) || candidate < 0) candidate = numeric.length === 0 ? 0 : Math.max(...numeric)
  do candidate += 1
  while (used.has(String(candidate)))
  return String(candidate)
}

function cloneRecord(record: Record<string, JsonValue>): Record<string, JsonValue> {
  return Object.fromEntries(Object.entries(record).map(([key, value]) => [key, cloneJson(value)]))
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function readProfile(value: unknown): UiDesignProfile | undefined {
  if (!isRecord(value) || typeof value.profile_id !== 'string' || typeof value.version !== 'string' || typeof value.app_id !== 'string' || !isRecord(value.design_pack) || typeof value.design_pack.id !== 'string' || typeof value.design_pack.version !== 'string' || !isRecord(value.values) || !isRecord(value.component_variants) || typeof value.validation_digest !== 'string') return undefined
  if (!Object.values(value.component_variants).every(variant => typeof variant === 'string')) return undefined
  return cloneProfile(value as unknown as UiDesignProfile)
}

function readDraft(value: unknown): UiDesignDraft | undefined {
  if (!isRecord(value) || !isRecord(value.values) || !isRecord(value.component_variants) || typeof value.revision !== 'number' || !Number.isInteger(value.revision) || value.revision < 0) return undefined
  if (!Object.values(value.component_variants).every(variant => typeof variant === 'string')) return undefined
  return cloneDraft(value as unknown as UiDesignDraft)
}

function cloneJson(value: JsonValue): JsonValue {
  if (Array.isArray(value)) return value.map(cloneJson)
  if (typeof value === 'object' && value !== null) return Object.fromEntries(Object.entries(value).map(([key, child]) => [key, cloneJson(child)]))
  return value
}

function cloneComponentPack(pack: UiComponentPackManifest): UiComponentPackManifest {
  return {
    ...pack,
    components: pack.components.map(component => ({
      ...component,
      props: [...component.props],
      events: [...component.events],
      states: [...component.states],
      variants: [...component.variants],
    })),
  }
}

function cloneDesignPack(pack: UiDesignPackManifest): UiDesignPackManifest {
  return {
    ...pack,
    component_packs: { ...pack.component_packs },
    fields: pack.fields.map(field => ({
      ...field,
      ...field.options === undefined ? {} : { options: [...field.options] },
    })),
    variants: Object.fromEntries(Object.entries(pack.variants).map(([key, values]) => [key, [...values]])),
  }
}

function cloneProfile(profile: UiDesignProfile): UiDesignProfile {
  return {
    ...profile,
    design_pack: { ...profile.design_pack },
    values: cloneRecord(profile.values),
    component_variants: { ...profile.component_variants },
  }
}

function cloneDraft(draft: UiDesignDraft): UiDesignDraft {
  return { ...draft, values: cloneRecord(draft.values), component_variants: { ...draft.component_variants } }
}
