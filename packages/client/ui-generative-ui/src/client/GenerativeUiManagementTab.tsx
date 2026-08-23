import { Component, useCallback, useEffect, useState, type ErrorInfo, type ReactNode } from 'react'
import type { IApiClient } from '@deepseek-ai/dsh-api-remotes/client'
import type { InjectFace, PropsLocale, PropsRuntime } from '@deepseek-ai/dsh-client-ui-slots'
import type { UiDesignCatalog, UiDesignField, UiDesignValidationResult } from '@deepseek-ai/dsh-generative-ui/types'
import type { UiAction, UiDesignProfile, UiInteraction, UiReceipt, UiSurfaceSpec } from '@deepseek-ai/dsh-generative-ui/types'
import type { JsonValue } from '@deepseek-ai/dsh-session/types'
import { GenerativeSurface } from './GenerativeSurface.tsx'
import css from './GenerativeUiManagementTab.module.css'
import type { GenerativeUiLocaleKey } from './locales.ts'

export interface GenerativeUiManagementTabInjected { api: Pick<IApiClient, 'generativeUi'> }
export type GenerativeUiManagementTabProps = PropsRuntime<'settings.plugins.tab'> & PropsLocale<'settings.generativeUi'> & InjectFace<GenerativeUiManagementTabInjected>

type LoadState = { status: 'loading' } | { status: 'error'; message: string } | { status: 'ready'; catalog: UiDesignCatalog }
type DesignValues = Record<string, JsonValue>
type LocaleT = GenerativeUiManagementTabProps['t']

const STYLE_PRESETS = [
  { id: 'modern', label: 'styleModern', description: 'styleModernDescription', className: 'styleThumbModern' },
  { id: 'minimal', label: 'styleMinimal', description: 'styleMinimalDescription', className: 'styleThumbMinimal' },
  { id: 'bold', label: 'styleBold', description: 'styleBoldDescription', className: 'styleThumbBold' },
] as const satisfies readonly { id: string; label: GenerativeUiLocaleKey; description: GenerativeUiLocaleKey; className: string }[]

const FIELD_COPY: Record<string, { label: GenerativeUiLocaleKey; description: GenerativeUiLocaleKey }> = {
  'color.brand': { label: 'brandAccent', description: 'brandAccentDescription' },
  'color.surface': { label: 'surfaceTone', description: 'surfaceToneDescription' },
  'density.control': { label: 'controlDensity', description: 'controlDensityDescription' },
  'radius.card': { label: 'cardRadius', description: 'cardRadiusDescription' },
  'motion.enabled': { label: 'motion', description: 'motionDescription' },
  'style.preset': { label: 'visualStyle', description: 'visualStyleDescription' },
}

const COLOR_PRESET_HEX: Record<string, string> = {
  'blue-600': '#2563eb', 'violet-600': '#7c3aed', 'emerald-600': '#059669', 'amber-600': '#d97706',
  'slate-50': '#f8fafc', 'stone-50': '#fafaf9', 'zinc-50': '#fafafa',
}

const COMPONENT_COPY: Record<string, GenerativeUiLocaleKey> = {
  Stack: 'componentStack', Actions: 'componentActions', Summary: 'componentSummary', Metric: 'componentMetric',
  Progress: 'componentProgress', Chart: 'componentChart', Table: 'componentTable', Form: 'componentForm',
  Input: 'componentInput', Select: 'componentSelect', Filter: 'componentFilter', Status: 'componentStatus',
  Evidence: 'componentEvidence', Approval: 'componentApproval', Heading: 'componentHeading', Text: 'componentText',
  Alert: 'componentAlert', Divider: 'componentDivider', Button: 'componentButton', Empty: 'componentEmpty',
  Loading: 'componentLoading', Error: 'componentError',
}

const COMPONENT_DESCRIPTION_COPY: Record<string, GenerativeUiLocaleKey> = {
  Stack: 'componentStackDescription', Actions: 'componentActionsDescription', Summary: 'componentSummaryDescription', Metric: 'componentMetricDescription',
  Progress: 'componentProgressDescription', Chart: 'componentChartDescription', Table: 'componentTableDescription', Form: 'componentFormDescription',
  Input: 'componentInputDescription', Select: 'componentSelectDescription', Filter: 'componentFilterDescription', Status: 'componentStatusDescription',
  Evidence: 'componentEvidenceDescription', Approval: 'componentApprovalDescription', Heading: 'componentHeadingDescription', Text: 'componentTextDescription',
  Alert: 'componentAlertDescription', Divider: 'componentDividerDescription', Button: 'componentButtonDescription', Empty: 'componentEmptyDescription',
  Loading: 'componentLoadingDescription', Error: 'componentErrorDescription',
}

const CATEGORIES = [
  { id: 'layout', label: 'categoryLayout', components: ['Stack', 'Actions', 'Summary', 'Heading', 'Text', 'Divider'] },
  { id: 'data', label: 'categoryData', components: ['Metric', 'Progress', 'Chart', 'Table'] },
  { id: 'forms', label: 'categoryForms', components: ['Form', 'Input', 'Select', 'Filter'] },
  { id: 'decisions', label: 'categoryDecisions', components: ['Status', 'Evidence', 'Approval', 'Button', 'Alert', 'Empty', 'Loading', 'Error'] },
] as const satisfies readonly { id: string; label: GenerativeUiLocaleKey; components: readonly string[] }[]

function previewSurface(t: LocaleT): UiSurfaceSpec {
  return {
    protocol_version: '0.1', surface_id: 'studio-preview', component_pack: { id: 'office', version: '0.1.0' },
    title: t('previewWorkspaceTitle'), presentation: { placement: 'workspace', fallback_text: t('previewFallback') },
    root: { type: 'Stack', id: 'preview-root', children: [
      { type: 'Stack', id: 'preview-metrics', props: { layout: 'grid' }, children: [
        { type: 'Metric', id: 'preview-revenue', props: { label: t('previewMetricRevenue'), value: '¥8,245,310', trend: '+8.6%' } },
        { type: 'Metric', id: 'preview-paid', props: { label: t('previewMetricPaid'), value: '¥6,183,240', trend: '+12.4%' } },
        { type: 'Metric', id: 'preview-risk', props: { label: t('previewMetricRisk'), value: '¥214,520', trend: '+3.7%', tone: 'warning' } },
        { type: 'Metric', id: 'preview-rate', props: { label: t('previewMetricRate'), value: '74.8%', trend: '+6.1%' } },
      ] },
      { type: 'Chart', id: 'preview-chart', props: { kind: 'area', title: t('previewTrend'), labelKey: 'label', valueKey: 'value', data: [{ label: '04-01', value: 42 }, { label: '04-07', value: 58 }, { label: '04-14', value: 51 }, { label: '04-21', value: 74 }, { label: '04-28', value: 86 }] } },
      { type: 'Table', id: 'preview-table', bind: { rows: 'state.rows' }, props: { title: t('previewTableTitle'), columns: [{ key: 'name', label: t('previewColumnName') }, { key: 'status', label: t('previewColumnStatus') }], emptyText: t('previewEmpty') } },
      { type: 'Stack', id: 'preview-actions', props: { layout: 'grid' }, children: [
        { type: 'Evidence', id: 'preview-evidence', props: { label: t('previewEvidence'), source: 'invoice-2025-0428.pdf', detail: t('previewEvidenceDetail') } },
        { type: 'Approval', id: 'preview-approval', props: { title: t('previewApproval'), detail: t('previewApprovalDetail'), tone: 'warning' }, children: [{ type: 'Button', id: 'preview-approve', action_id: 'preview-approve', props: { label: t('previewApprove'), tone: 'default' } }, { type: 'Button', id: 'preview-return', action_id: 'preview-return', props: { label: t('previewReturn'), tone: 'quiet' } }] },
      ] },
    ] },
    actions: [
      { id: 'preview-approve', label: t('previewApprove'), kind: 'local', event: 'preview.approve' },
      { id: 'preview-return', label: t('previewReturn'), kind: 'local', event: 'preview.return' },
    ] satisfies UiAction[],
    state: { rows: [{ name: t('previewRow1'), status: t('previewPending') }, { name: t('previewRow2'), status: t('previewReady') }, { name: t('previewRow3'), status: t('previewRisk') }] },
    fallback: { text: t('previewFallback') },
  }
}

function componentPreviewSurface(type: string, t: LocaleT): UiSurfaceSpec {
  const base = previewSurface(t)
  const examples: Record<string, UiSurfaceSpec['root']> = {
    Stack: { type: 'Stack', id: 'component-preview', children: [
      { type: 'Heading', id: 'component-heading', props: { text: t('previewWorkspaceTitle') } },
      { type: 'Text', id: 'component-text', props: { text: t('previewEvidenceDetail') } },
      { type: 'Divider', id: 'component-divider' },
      { type: 'Status', id: 'component-status', props: { label: t('previewSynced'), detail: t('previewJustNow'), tone: 'success' } },
    ] },
    Actions: { type: 'Actions', id: 'component-preview', children: [
      { type: 'Button', id: 'component-approve', action_id: 'preview-approve', props: { label: t('previewApprove'), tone: 'default' } },
      { type: 'Button', id: 'component-return', action_id: 'preview-return', props: { label: t('previewReturn'), tone: 'quiet' } },
    ] },
    Summary: { type: 'Summary', id: 'component-preview', props: { title: t('previewTableTitle'), caption: t('previewEvidenceDetail') }, children: [{ type: 'Text', id: 'summary-text', props: { text: t('previewRow1') } }] },
    Metric: { type: 'Metric', id: 'component-preview', props: { label: t('previewMetricRevenue'), value: '¥8,245,310', trend: '+8.6%', tone: 'success' } },
    Progress: { type: 'Progress', id: 'component-preview', props: { label: t('previewProgress'), value: 72, max: 100 } },
    Chart: { type: 'Chart', id: 'component-preview', props: { kind: 'area', title: t('previewTrend'), data: [{ label: '04-01', value: 42 }, { label: '04-14', value: 58 }, { label: '04-28', value: 74 }] } },
    Table: { type: 'Table', id: 'component-preview', bind: { rows: 'state.rows' }, props: { title: t('previewTableTitle'), columns: [{ key: 'name', label: t('previewColumnName') }, { key: 'status', label: t('previewColumnStatus') }] } },
    Form: { type: 'Form', id: 'component-preview', props: { title: t('previewFormTitle'), description: t('previewFormDescription') }, children: [{ type: 'Input', id: 'component-input', props: { label: t('previewInput'), placeholder: t('previewInputPlaceholder') } }, { type: 'Select', id: 'component-select', props: { label: t('previewPriority'), options: [{ label: t('previewNormal'), value: 'normal' }, { label: t('previewHigh'), value: 'high' }] } }] },
    Input: { type: 'Input', id: 'component-preview', props: { label: t('previewInput'), value: '', placeholder: t('previewInputPlaceholder') } },
    Select: { type: 'Select', id: 'component-preview', props: { label: t('previewPriority'), options: [{ label: t('previewNormal'), value: 'normal' }, { label: t('previewHigh'), value: 'high' }] } },
    Filter: { type: 'Filter', id: 'component-preview', props: { label: t('previewPriority'), options: [{ label: t('previewNormal'), value: 'normal' }, { label: t('previewHigh'), value: 'high' }] } },
    Status: { type: 'Status', id: 'component-preview', props: { label: t('previewSynced'), detail: t('previewJustNow'), tone: 'success' } },
    Evidence: { type: 'Evidence', id: 'component-preview', props: { label: t('previewEvidence'), source: 'invoice-2025-0428.pdf', detail: t('previewEvidenceDetail') } },
    Approval: { type: 'Approval', id: 'component-preview', props: { title: t('previewApproval'), detail: t('previewApprovalDetail'), tone: 'warning' }, children: [{ type: 'Button', id: 'approval-button', action_id: 'preview-approve', props: { label: t('previewApprove'), tone: 'default' } }] },
    Heading: { type: 'Heading', id: 'component-preview', props: { text: t('previewWorkspaceTitle') } },
    Text: { type: 'Text', id: 'component-preview', props: { text: t('previewEvidenceDetail') } },
    Alert: { type: 'Alert', id: 'component-preview', props: { text: t('previewApprovalDetail') } },
    Divider: { type: 'Divider', id: 'component-preview' },
    Button: { type: 'Button', id: 'component-preview', action_id: 'preview-approve', props: { label: t('previewApprove'), tone: 'default' } },
    Empty: { type: 'Empty', id: 'component-preview', props: { title: t('previewEmptyTitle'), text: t('previewEmpty') } },
    Loading: { type: 'Loading', id: 'component-preview', props: { label: t('previewLoading') } },
    Error: { type: 'Error', id: 'component-preview', props: { title: t('previewErrorTitle'), text: t('previewError') } },
  }
  return { ...base, surface_id: `studio-preview-${type.toLowerCase()}`, root: examples[type] ?? { type, id: 'component-preview', props: { text: t('previewComponentFallback') } } }
}

function errorMessage(error: unknown): string { return error instanceof Error ? error.message : String(error) }
function resultValue<T>(response: { result: { ok: true; value: T } | { ok: false; error: { message: string } } }): T {
  if (!response.result.ok) throw new Error(response.result.error.message)
  return response.result.value
}
function valueFor(field: UiDesignField, values: DesignValues): JsonValue {
  const value = values[field.id]
  return value === undefined ? field.default_value : value
}
function fieldCopy(field: UiDesignField, t: LocaleT): { label: string; description: string } {
  const copy = FIELD_COPY[field.id]
  return copy === undefined
    ? { label: field.label, description: field.description }
    : { label: t(copy.label), description: t(copy.description) }
}

function colorInputValue(value: JsonValue, fallback: string): string {
  if (typeof value !== 'string') return fallback
  if (/^#[\da-f]{6}$/iu.test(value)) return value.toLowerCase()
  if (/^#[\da-f]{3}$/iu.test(value)) return '#' + [...value.slice(1)].map(char => char + char).join('').toLowerCase()
  return COLOR_PRESET_HEX[value] ?? fallback
}
function componentDescription(type: string, fallback: string, t: LocaleT): string {
  const key = COMPONENT_DESCRIPTION_COPY[type]
  return key === undefined ? fallback : t(key)
}

class StudioErrorBoundary extends Component<{ children: ReactNode; fallback: ReactNode }, { error: Error | undefined }> {
  override state: { error: Error | undefined } = { error: undefined }
  static getDerivedStateFromError(error: unknown): { error: Error } {
    return { error: error instanceof Error ? error : new Error(String(error)) }
  }
  override componentDidCatch(_error: Error, _info: ErrorInfo): void { /* Keep the settings shell alive when a preview renderer fails. */ }
  override render(): ReactNode { return this.state.error === undefined ? this.props.children : this.props.fallback }
}

function FieldControl({ field, values, onChange, t }: {
  field: UiDesignField
  values: DesignValues
  onChange(id: string, value: JsonValue): void
  t: LocaleT
}): ReactNode {
  const value = valueFor(field, values)
  const copy = fieldCopy(field, t)
  const label = <span>{copy.label}<small>{copy.description}</small></span>
  if (field.id === 'style.preset') return null
  if (field.kind === 'color') {
    const fallback = field.id === 'color.surface' ? '#f8fafc' : '#2563eb'
    const color = colorInputValue(value, fallback)
    return <label className={css.control}>{label}<span className={css.colorControl}><input aria-label={`${copy.label} color picker`} type="color" value={color} onChange={(event) => { onChange(field.id, event.currentTarget.value) }} /><input aria-label={`${copy.label} HEX`} type="text" inputMode="text" spellCheck={false} value={typeof value === 'string' ? value : color} placeholder="#2563eb" onChange={(event) => { onChange(field.id, event.currentTarget.value) }} /></span></label>
  }
  if (field.kind === 'boolean') return <label className={css.control}><span>{copy.label}<small>{copy.description}</small></span><input type="checkbox" checked={value === true} onChange={(event) => { onChange(field.id, event.currentTarget.checked) }} /></label>
  if (field.kind === 'enum' && field.options !== undefined) {
    return <label className={css.control}>{label}<select aria-label={copy.label} value={typeof value === 'string' ? value : ''} onChange={(event) => { onChange(field.id, event.currentTarget.value) }}>{field.options.map(option => <option key={option} value={option}>{option}</option>)}</select></label>
  }
  return <label className={css.control}>{label}<input aria-label={copy.label} type={field.kind === 'number' ? 'number' : 'text'} value={typeof value === 'string' || typeof value === 'number' ? value : ''} min={field.min} max={field.max} onChange={(event) => { const raw = event.currentTarget.value; onChange(field.id, field.kind === 'number' && raw !== '' ? Number(raw) : raw) }} /></label>
}

function StyleCard({ id, label, description, className, selected, onSelect, t }: {
  id: string
  label: GenerativeUiLocaleKey
  description: GenerativeUiLocaleKey
  className: string
  selected: boolean
  onSelect(): void
  t: LocaleT
}): ReactNode {
  return <button type="button" className={`${css.styleCard} ${selected ? css.styleCardSelected : ''}`} data-style={id} aria-pressed={selected} onClick={onSelect}>
    <span className={`${css.styleThumb} ${css[className]}`} aria-hidden="true"><span /><span /><span /></span>
    <span className={css.styleCardCopy}><strong>{t(label)}</strong><small>{t(description)}</small></span>
    {selected ? <span className={css.selectedMark} aria-label={t('selected')} /> : null}
  </button>
}

/** No-code, visual-first Management Studio for the active Component/Design registries. */
export function GenerativeUiManagementTab({ api, t }: GenerativeUiManagementTabProps): ReactNode {
  const [state, setState] = useState<LoadState>({ status: 'loading' })
  const [values, setValues] = useState<DesignValues>({})
  const [componentVariants, setComponentVariants] = useState<Record<string, string>>({})
  const [busy, setBusy] = useState(false)
  const [notice, setNotice] = useState<string>()
  const [issues, setIssues] = useState<UiDesignValidationResult['issues']>([])
  const [selectedComponent, setSelectedComponent] = useState<string>()
  const [hasUnsavedChanges, setHasUnsavedChanges] = useState(false)
  const [previewAction, setPreviewAction] = useState<string>()

  const load = useCallback(async () => {
    setState({ status: 'loading' })
    try {
      const response = await api.generativeUi.catalog({})
      const catalog = resultValue(response)
      setState({ status: 'ready', catalog })
      setValues({ ...catalog.draft.values })
      setComponentVariants({ ...catalog.draft.component_variants })
      setHasUnsavedChanges(false)
    } catch (error) { setState({ status: 'error', message: errorMessage(error) }) }
  }, [api])

  useEffect(() => { void load() }, [load])

  if (state.status === 'loading') return <p className={css.status}>{t('loading')}</p>
  if (state.status === 'error') {
    const technicalDetail = state.message.includes('Design Registry') ? t('registryMissing') : state.message
    return <div className={css.errorState}><div><strong>{t('loadFailedTitle')}</strong><p role="alert">{t('loadFailedDescription')}</p><details><summary>{t('advancedInfo')}</summary><code>{technicalDetail}</code></details></div><button type="button" onClick={() => { void load() }}>{t('retry')}</button></div>
  }

  const { catalog } = state
  const designPack = catalog.design_packs[0]
  const componentPack = catalog.component_packs[0]
  const currentStyle = typeof values['style.preset'] === 'string' ? values['style.preset'] : 'modern'
  const categorizedComponents = new Map(componentPack?.components.map(component => [component.type, component]) ?? [])
  const run = async (operation: () => Promise<void>): Promise<void> => {
    setBusy(true); setNotice(undefined); setIssues([])
    try { await operation() } catch (error) { setNotice(`${t('operationFailed')}: ${errorMessage(error)}`) } finally { setBusy(false) }
  }
  const validate = async (): Promise<void> => await run(async () => {
    const response = await api.generativeUi.validate({ values, component_variants: componentVariants })
    const validation = resultValue(response)
    setIssues(validation.issues); setNotice(validation.valid ? t('validated') : undefined)
  })
  const save = async (): Promise<number> => {
    const response = await api.generativeUi.saveDraft({
      values,
      component_variants: componentVariants,
      expectedRevision: catalog.draft.revision,
    })
    const draft = resultValue(response)
    setState(previous => previous.status === 'ready' ? { ...previous, catalog: { ...previous.catalog, draft } } : previous)
    setHasUnsavedChanges(false)
    return draft.revision
  }
  const saveDraft = async (): Promise<void> => await run(async () => { await save(); setNotice(t('saved')) })
  const apply = async (): Promise<void> => await run(async () => {
    const revision = hasUnsavedChanges ? await save() : catalog.draft.revision
    const response = await api.generativeUi.publish({ expectedRevision: revision })
    resultValue(response)
    setNotice(t('applied'))
    await load()
  })
  const previewProfile: UiDesignProfile = { ...catalog.profile, values, component_variants: componentVariants }
  const preview = selectedComponent === undefined ? previewSurface(t) : componentPreviewSurface(selectedComponent, t)
  const styleLabel = currentStyle === 'minimal' ? t('styleMinimal') : currentStyle === 'bold' ? t('styleBold') : t('styleModern')
  const componentLabel = selectedComponent === undefined ? undefined : t(COMPONENT_COPY[selectedComponent] ?? 'componentFallbackTitle')
  const respondPreviewInteraction = async (interaction: UiInteraction): Promise<{ ok: true; value: UiReceipt }> => {
    setPreviewAction(interaction.action_id)
    return { ok: true, value: { status: 'accepted', surface_id: interaction.surface_id, surface_revision: interaction.surface_revision } }
  }

  return (
    <div className={css.section} aria-busy={busy}>
      <header className={css.studioHeader}>
        <div className={css.studioTitle}><div className={css.titleLine}><h3>{t('studioTitle')}</h3><span className={css.liveStatus}><span />{t('enabled')}</span></div><p>{t('studioSubtitle')}</p></div>
        <div className={css.studioActions}><div className={css.publishStatus} aria-label={t('publishStatus')}><span className={`${css.statusDot} ${hasUnsavedChanges ? css.statusDotUnsaved : ''}`} aria-hidden="true" /><span>{hasUnsavedChanges ? t('syncUnsaved') : t('appliedStatus')}</span><code className={css.statusVersion}>{t('versionPrefix')}{catalog.profile.version}</code></div><button type="button" className={css.applyButton} disabled={busy || !catalog.writable} onClick={() => { void apply() }}>{t('applyToHarness')}</button></div>
      </header>
      {notice !== undefined ? <p className={css.notice} role="status">{notice}</p> : null}
      {issues.length > 0 ? <div className={css.issues} role="alert">{issues.map(issue => <p key={`${issue.path}:${issue.message}`}>{issue.path}: {issue.message}</p>)}</div> : null}

      <section className={css.styleSection}>
        <div className={css.sectionHeader}><div><h4>{t('styleSectionTitle')}</h4><p>{t('styleSectionDescription')}</p></div><span className={css.sectionHelp}>?</span></div>
        <div className={css.styleCards}>{STYLE_PRESETS.map(style => <StyleCard key={style.id} {...style} selected={currentStyle === style.id} onSelect={() => { setValues(previous => ({ ...previous, 'style.preset': style.id })); setHasUnsavedChanges(true); setNotice(t('previewUpdated')) }} t={t} />)}</div>
      </section>

      <div className={css.studioMain}>
        <section className={css.libraryPanel}>
          <div className={css.sectionHeader}><div><h4>{t('libraryTitle')}</h4><p>{t('libraryDescription')}</p></div><span className={css.libraryMeta}><span className={css.readOnlyBadge}>{t('catalogReadOnly')}</span><span className={css.countBadge}>{componentPack?.components.length ?? 0}</span></span></div>
          <div className={css.categoryList}>
            {CATEGORIES.map(category => <details className={css.category} key={category.id} open>
              <summary><span>{t(category.label)}</span><small>{category.components.length}</small></summary>
              <div className={css.componentTiles}>{category.components.map((type) => {
                const component = categorizedComponents.get(type)
                if (component === undefined) return null
                const selected = selectedComponent === type
                return <button type="button" className={`${css.componentTile} ${selected ? css.componentTileSelected : ''}`} key={type} aria-pressed={selected} onClick={() => { setSelectedComponent(type) }}><span className={css.componentGlyph}>{type.slice(0, 2)}</span><span><strong>{t(COMPONENT_COPY[type] ?? 'componentFallbackTitle')}</strong><small>{componentDescription(type, component.description, t)}</small></span></button>
              })}</div>
            </details>)}
          </div>
          <button type="button" className={css.allComponents} onClick={() => { setSelectedComponent(undefined) }}>{t('viewAllComponents')} <span>→</span></button>
        </section>

        <section className={css.previewPanel}>
          <div className={css.sectionHeader}><div><h4>{selectedComponent === undefined ? t('previewTitle') : `${t('componentPreviewTitle')} · ${componentLabel}`}</h4><p>{t('previewDescription')}</p></div><span className={css.previewContext}>{t('styleApplied')}: {styleLabel}</span></div>
          <StudioErrorBoundary key={`${selectedComponent ?? 'workspace'}:${currentStyle}`} fallback={<div className={css.previewError}><strong>{t('previewFailedTitle')}</strong><span>{t('previewFailedDescription')}</span></div>}>
            <GenerativeSurface key={`${selectedComponent ?? 'workspace'}:${currentStyle}`} surface={preview} surfaceRevision={1} designProfile={previewProfile} respondInteraction={respondPreviewInteraction} />
          </StudioErrorBoundary>
          {previewAction !== undefined ? <p className={css.previewNotice} role="status">{t('previewInteractionRecorded')}</p> : null}
        </section>
      </div>

      <section className={css.tuningSection}>
        <details open>
          <summary><span><strong>{t('tuningTitle')}</strong><small>{t('tuningDescription')}</small></span><span>⌄</span></summary>
          <div className={css.tuningGrid}>
            {designPack?.fields.map(field => (
              <FieldControl
                key={field.id}
                field={field}
                values={values}
                onChange={(id, value) => {
                  setValues(previous => ({ ...previous, [id]: value }))
                  setHasUnsavedChanges(true)
                }}
                t={t}
              />
            ))}
          </div>
        </details>
      </section>

      <footer className={css.studioFooter}><button type="button" className={css.secondaryButton} disabled={busy || !catalog.writable} onClick={() => { void validate() }}>{t('validate')}</button><button type="button" className={css.secondaryButton} disabled={busy || !catalog.writable} onClick={() => { void saveDraft() }}>{t('save')}</button><span className={css.footerHint}>{catalog.writable ? t('changesHint') : t('readOnly')}</span><details className={css.advanced}><summary>{t('advancedInfo')}</summary><div className={css.advancedGrid}><span>{t('profileId')}<code>{catalog.profile.profile_id}</code></span><span>{t('designPackId')}<code>{catalog.profile.design_pack.id}</code></span><span>{t('componentPackId')}<code>{componentPack?.id ?? '—'}@{componentPack?.version ?? '—'}</code></span><span>{t('revision')}<code>{catalog.draft.revision}</code></span></div>{catalog.history.length > 1 ? <ul className={css.historyList}>{catalog.history.slice().reverse().map(profile => <li className={css.historyItem} key={`${profile.profile_id}:${profile.version}`}><code>{profile.version}</code><span>{profile.profile_id}</span><button type="button" disabled={busy || !catalog.writable || profile.version === catalog.profile.version} onClick={() => { void run(async () => { const response = await api.generativeUi.rollback({ version: profile.version, expectedRevision: catalog.draft.revision }); resultValue(response); setNotice(t('rolledBack')); await load() }) }}>{t('rollback')}</button></li>)}</ul> : null}</details></footer>
    </div>
  )
}
