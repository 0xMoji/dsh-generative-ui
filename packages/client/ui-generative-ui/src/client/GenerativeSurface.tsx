import { useCallback, useMemo, useState, type CSSProperties, type ReactNode } from 'react'
import type { PendingWait } from '@deepseek-ai/dsh-client-runtime/client'
import type { RpcResult } from '@deepseek-ai/dsh-api-remotes/client'
import type { JsonValue } from '@deepseek-ai/dsh-session/types'
import type {
  UiAction, UiDesignProfile, UiInteraction, UiInteractionKind, UiNode, UiReceipt, UiSurfaceSpec,
} from '@deepseek-ai/dsh-generative-ui/types'
import css from './GenerativeSurface.module.css'

interface GenerativeSurfaceProps {
  surface: UiSurfaceSpec
  wait?: PendingWait<'generative-ui'>
  surfaceRevision?: number
  respondInteraction?: (interaction: UiInteraction) => Promise<RpcResult<UiReceipt>>
  designProfile?: UiDesignProfile | undefined
}

interface NodeProps {
  surface: UiSurfaceSpec
  node: UiNode
  actions: ReadonlyMap<string, UiAction>
  formValues: Readonly<Record<string, string>>
  onFieldChange: (fieldId: string, value: string) => void
  insideForm: boolean
  designProfile?: UiDesignProfile | undefined
  onAction: (action: UiAction, componentId: string, payload?: JsonValue) => void
}

function recordOf(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : {}
}

function stringProp(node: UiNode, key: string, fallback = ''): string {
  const value = recordOf(node.props)[key]
  return typeof value === 'string' ? value : fallback
}

function stackDataAttributes(node: UiNode): Record<string, string> {
  const props = recordOf(node.props)
  const attributes: Record<string, string> = { 'data-component': node.type }
  const enumValue = (key: string, allowed: readonly string[]): void => {
    const value = props[key]
    if (typeof value === 'string' && allowed.includes(value)) attributes[`data-${key}`] = value
  }
  enumValue('layout', ['stack', 'grid', 'split', 'cluster'])
  enumValue('direction', ['row', 'column'])
  enumValue('gap', ['none', 'sm', 'md', 'lg'])
  enumValue('align', ['start', 'center', 'end', 'stretch'])
  enumValue('justify', ['start', 'center', 'end', 'between'])
  const columns = props.columns
  if (typeof columns === 'number' && Number.isInteger(columns) && columns >= 1 && columns <= 4) {
    attributes['data-columns'] = String(columns)
  }
  return attributes
}

function unavailableActionLabel(): string {
  const language = typeof document === 'undefined' ? '' : document.documentElement.lang
  return language.toLowerCase().startsWith('zh') ? '当前无可用操作' : 'Action unavailable'
}

const SUPPORTED_COMPONENTS = new Set([
  'stack', 'actions', 'summary', 'metric', 'progress', 'chart', 'table', 'form', 'input', 'select', 'filter',
  'status', 'evidence', 'approval', 'heading', 'text', 'alert', 'divider', 'button', 'empty', 'loading', 'error',
])

function hasUnsupportedComponent(node: UiNode): boolean {
  return !SUPPORTED_COMPONENTS.has(node.type.toLowerCase())
    || (node.children?.some(hasUnsupportedComponent) ?? false)
}

function hasInlineSurfaceTitle(node: UiNode, title: string): boolean {
  const type = node.type.toLowerCase()
  const props = recordOf(node.props)
  const inlineTitle = type === 'summary' ? props.title : type === 'heading' ? props.text ?? props.label : undefined
  if (inlineTitle === title) return true
  return node.children?.some(child => hasInlineSurfaceTitle(child, title)) ?? false
}

function pathValue(root: unknown, path: string): unknown {
  let current: unknown = root
  for (const part of path.replace(/^state\.?/, '').split('.').filter(Boolean)) {
    if (typeof current !== 'object' || current === null) return undefined
    current = (current as Record<string, unknown>)[part]
  }
  return current
}

function jsonText(value: unknown): string {
  if (typeof value === 'string') return value
  if (typeof value === 'number' || typeof value === 'boolean') return String(value)
  if (value === null || value === undefined) return ''
  return JSON.stringify(value)
}

function interactionKind(action: UiAction): UiInteractionKind {
  switch (action.kind) {
    case 'navigation': return 'navigate'
    case 'tool': return 'tool'
    case 'local': return 'change'
    case 'agent': return action.event.endsWith('.approve') ? 'approve' : 'submit'
  }
}

function freshId(prefix: string): string {
  try {
    return prefix + '-' + globalThis.crypto.randomUUID()
  } catch {
    return prefix + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2)
  }
}

function tableRows(surface: UiSurfaceSpec, node: UiNode): Record<string, unknown>[] {
  const inline = recordOf(node.props).data ?? recordOf(node.props).rows
  if (Array.isArray(inline)) return inline.map(recordOf)
  const path = node.bind?.rows
  const value = path === undefined ? undefined : pathValue(surface.state, path)
  return Array.isArray(value) ? value.map(recordOf) : []
}

function tableColumns(node: UiNode): Array<{ key: string; label: string }> {
  const columns = recordOf(node.props).columns
  if (!Array.isArray(columns)) return []
  return columns.map(recordOf).flatMap((column) => {
    const key = column.key
    if (typeof key !== 'string' || key === '') return []
    const label = typeof column.label === 'string' ? column.label : key
    return [{ key, label }]
  })
}

function numberProp(node: UiNode, key: string, fallback = 0): number {
  const value = recordOf(node.props)[key]
  return typeof value === 'number' && Number.isFinite(value) ? value : fallback
}

function arrayProp(node: UiNode, key: string): unknown[] {
  const value = recordOf(node.props)[key]
  return Array.isArray(value) ? value : []
}

function optionList(node: UiNode): Array<{ label: string; value: string }> {
  const value = recordOf(node.props).options
  if (!Array.isArray(value)) return []
  return value.flatMap((option) => {
    if (typeof option === 'string') return [{ label: option, value: option }]
    const item = recordOf(option)
    return typeof item.value === 'string'
      ? [{ label: typeof item.label === 'string' ? item.label : item.value, value: item.value }]
      : []
  })
}

function toneClass(node: UiNode): string {
  const tone = stringProp(node, 'tone', 'neutral').toLowerCase()
  return tone === 'success' || tone === 'positive' ? (css.success ?? '')
    : tone === 'warning' || tone === 'pending' ? (css.warning ?? '')
      : tone === 'danger' || tone === 'error' || tone === 'critical' ? (css.danger ?? '')
        : (css.neutral ?? '')
}

function variantFor(node: UiNode, profile: UiDesignProfile | undefined): string | undefined {
  if (profile === undefined) return undefined
  const entry = Object.entries(profile.component_variants).find(([type]) => type.toLowerCase() === node.type.toLowerCase())
  return entry?.[1]
}

function ChartNode({ surface, node, variant }: { surface: UiSurfaceSpec; node: UiNode; variant?: string | undefined }): ReactNode {
  const rows = arrayProp(node, 'data').length > 0 ? arrayProp(node, 'data') : (() => {
    const value = node.bind?.data === undefined ? undefined : pathValue(surface.state, node.bind.data)
    return Array.isArray(value) ? value : []
  })()
  const labelKey = stringProp(node, 'labelKey', 'label')
  const valueKey = stringProp(node, 'valueKey', 'value')
  const values = rows.map((row, index) => {
    const item = recordOf(row)
    const raw = item[valueKey] ?? (typeof row === 'number' ? row : 0)
    return { label: jsonText(item[labelKey] ?? index + 1), value: typeof raw === 'number' ? raw : Number(raw) || 0 }
  })
  const malformed = rows.some((row) => {
    if (typeof row === 'number') return !Number.isFinite(row)
    if (typeof row !== 'object' || row === null || Array.isArray(row)) return true
    const raw = (row as Record<string, unknown>)[valueKey]
    return typeof raw !== 'number' && (typeof raw !== 'string' || !Number.isFinite(Number(raw)))
  })
  if (malformed) return <div className={`${css.errorState} ${css.danger}`} data-component={node.type} data-variant={variant} role="alert">Chart data is malformed.</div>
  const max = Math.max(1, ...values.map(item => item.value))
  const kind = stringProp(node, 'kind', 'bar').toLowerCase()
  if (values.length === 0) return <div className={css.empty} data-component={node.type} data-variant={variant}>No data</div>
  const title = stringProp(node, 'title', 'Chart')
  const summary = values.map(item => `${item.label}: ${item.value}`).join(', ')
  if (kind === 'line' || kind === 'area') {
    const points = values.map((item, index) => `${(index / Math.max(1, values.length - 1)) * 100},${100 - (item.value / max) * 88}`).join(' ')
    return (
      <div className={css.chart} data-component={node.type} data-variant={variant} role="img" aria-label={title}>
        <span className={css.srOnly}>{title}: {summary}</span>
        <svg className={css.chartSvg} viewBox="0 0 100 100" aria-hidden="true" preserveAspectRatio="none">
          {kind === 'area' ? <polygon points={`0,100 ${points} 100,100`} className={css.area} /> : null}
          <polyline points={points} className={css.line} fill="none" />
          {values.map((item, index) => <circle key={`${item.label}-${index}`} cx={(index / Math.max(1, values.length - 1)) * 100} cy={100 - (item.value / max) * 88} r="1.8" className={css.dot} />)}
        </svg>
        <div className={css.chartLabels}>{values.map(item => <span key={item.label}>{item.label}</span>)}</div>
      </div>
    )
  }
  return (
    <div className={css.chart} data-component={node.type} data-variant={variant} role="img" aria-label={title}>
      <span className={css.srOnly}>{title}: {summary}</span>
      <div className={css.bars}>{values.map(item => <div className={css.barItem} key={item.label}><div className={css.barTrack}><div className={css.bar} style={{ height: `${Math.max(4, item.value / max * 100)}%` }} /></div><span>{item.label}</span></div>)}</div>
    </div>
  )
}

function InputNode({ node, onAction, actions, formValues, onFieldChange, insideForm }: Pick<NodeProps, 'node' | 'onAction' | 'actions' | 'formValues' | 'onFieldChange' | 'insideForm'>): ReactNode {
  const props = recordOf(node.props)
  const action = node.action_id === undefined ? undefined : actions.get(node.action_id)
  const initial = typeof props.value === 'string' || typeof props.value === 'number' ? String(props.value) : ''
  const value = formValues[node.id] ?? initial
  const submit = (): void => { if (action !== undefined) onAction(action, node.id, { value }) }
  const label = stringProp(node, 'label', stringProp(node, 'name')) || 'Input'
  return <label className={css.field}><span>{label}</span><input aria-label={label} type={stringProp(node, 'type', 'text')} value={value} placeholder={stringProp(node, 'placeholder')} onChange={(event) => { onFieldChange(node.id, event.currentTarget.value) }} onKeyDown={(event) => { if (event.key === 'Enter' && !insideForm) submit() }} onBlur={() => { if (action?.kind === 'local' && !insideForm) submit() }} /></label>
}

function SelectNode({ node, onAction, actions, formValues, onFieldChange }: Pick<NodeProps, 'node' | 'onAction' | 'actions' | 'formValues' | 'onFieldChange'>): ReactNode {
  const action = node.action_id === undefined ? undefined : actions.get(node.action_id)
  const options = optionList(node)
  const initial = stringProp(node, 'value', options[0]?.value ?? '')
  const value = formValues[node.id] ?? initial
  const label = stringProp(node, 'label', stringProp(node, 'name')) || 'Select'
  return (
    <label className={css.field}>
      <span>{label}</span>
      <select
        aria-label={label}
        value={value}
        onChange={(event) => {
          onFieldChange(node.id, event.currentTarget.value)
          if (action !== undefined) onAction(action, node.id, { value: event.currentTarget.value })
        }}
      >
        {options.map(option => <option value={option.value} key={option.value}>{option.label}</option>)}
      </select>
    </label>
  )
}

function NodeRenderer({ surface, node, actions, formValues, onFieldChange, insideForm, designProfile, onAction }: NodeProps): ReactNode {
  const type = node.type.toLowerCase()
  const children = node.children?.map(child => (
    <NodeRenderer key={child.id} surface={surface} node={child} actions={actions} formValues={formValues} onFieldChange={onFieldChange} insideForm={insideForm || type === 'form'} designProfile={designProfile} onAction={onAction} />
  ))
  const variant = variantFor(node, designProfile)
  switch (type) {
    case 'stack':
    case 'actions':
      return <div className={type === 'actions' ? css.actions : css.stack} {...(type === 'stack' ? stackDataAttributes(node) : { 'data-component': node.type })} data-variant={variant}>{children}</div>
    case 'summary':
      return (
        <section className={css.summary} data-component={node.type} data-variant={variant}>
          <strong>{stringProp(node, 'title')}</strong>
          {stringProp(node, 'caption', stringProp(node, 'description')) !== '' && <span className={css.caption}>{stringProp(node, 'caption', stringProp(node, 'description'))}</span>}
          {children}
        </section>
      )
    case 'metric':
      return (
        <section className={`${css.metric} ${toneClass(node)}`} data-component={node.type} data-variant={variant}>
          <span className={css.metricLabel}>{stringProp(node, 'label')}</span>
          <strong className={css.metricValue}>{stringProp(node, 'value', jsonText(recordOf(node.props).value))}</strong>
          {stringProp(node, 'trend', stringProp(node, 'delta')) !== '' && <span className={css.metricTrend}>{stringProp(node, 'trend', stringProp(node, 'delta'))}</span>}
          {stringProp(node, 'caption') !== '' && <span className={css.caption}>{stringProp(node, 'caption')}</span>}
        </section>
      )
    case 'progress': {
      const rawValue = recordOf(node.props).value
      if (rawValue !== undefined && (typeof rawValue !== 'number' || !Number.isFinite(rawValue))) return <div className={`${css.errorState} ${css.danger}`} data-component={node.type} role="alert">Progress value is malformed.</div>
      const value = numberProp(node, 'value')
      const max = Math.max(1, numberProp(node, 'max', 100))
      return <div className={css.progress} data-component={node.type} data-variant={variant} role="progressbar" aria-label={stringProp(node, 'label', 'Progress')} aria-valuemin={0} aria-valuemax={max} aria-valuenow={Math.min(max, Math.max(0, value))}><div className={css.progressHeader}><span>{stringProp(node, 'label')}</span><strong>{Math.round(value / max * 100)}%</strong></div><div className={css.progressTrack}><div className={css.progressBar} style={{ width: `${Math.min(100, Math.max(0, value / max * 100))}%` }} /></div></div>
    }
    case 'chart':
    case 'linechart':
    case 'barchart':
    case 'areachart': {
      const kind = type === 'linechart'
        ? 'line'
        : type === 'areachart'
          ? 'area'
          : type === 'barchart'
            ? 'bar'
            : node.props?.kind ?? 'bar'
      return <ChartNode surface={surface} node={{ ...node, props: { ...node.props, kind } }} variant={variant} />
    }
    case 'heading':
      return <h3 className={css.title} data-component={node.type}>{stringProp(node, 'text', stringProp(node, 'label'))}</h3>
    case 'text':
      return <p data-component={node.type}>{stringProp(node, 'text', stringProp(node, 'content'))}</p>
    case 'alert':
      return <aside className={css.alert} data-component={node.type}>{stringProp(node, 'text')}</aside>
    case 'divider':
      return <hr data-component={node.type} />
    case 'table': {
      const columns = tableColumns(node)
      const rows = tableRows(surface, node)
      const rawColumns = recordOf(node.props).columns
      const malformedColumns = rawColumns !== undefined && (!Array.isArray(rawColumns) || columns.length !== rawColumns.length)
      if (malformedColumns) return <div className={`${css.errorState} ${css.danger}`} data-component={node.type} role="alert">Table columns are malformed.</div>
      return (
        <div className={css.tableWrap} data-component={node.type} data-variant={variant}>
          {rows.length === 0 ? <div className={css.empty}>{stringProp(node, 'emptyText', 'No results')}</div> : <table className={css.table}>
            <caption className={css.srOnly}>{stringProp(node, 'title', 'Data table')}</caption><thead><tr>{columns.map(column => <th scope="col" key={column.key}>{column.label}</th>)}</tr></thead>
            <tbody>
              {rows.map((row, rowIndex) => (
                <tr key={jsonText(row.id) || String(rowIndex)}>
                  {columns.map(column => <td key={column.key}>{jsonText(row[column.key])}</td>)}
                </tr>
              ))}
            </tbody>
          </table>}
        </div>
      )
    }
    case 'form':
      return (
        <form
          aria-label={stringProp(node, 'title', 'Form')}
          className={css.form}
          data-component={node.type}
          data-variant={variant}
          onSubmit={(event) => {
            event.preventDefault()
            const action = node.action_id === undefined ? undefined : actions.get(node.action_id)
            if (action !== undefined) onAction(action, node.id, { values: { ...formValues } })
          }}
        >
          <div>
            {stringProp(node, 'title') !== '' && <h4 className={css.formTitle}>{stringProp(node, 'title')}</h4>}
            {stringProp(node, 'description') !== '' && <p className={css.caption}>{stringProp(node, 'description')}</p>}
          </div>
          {children}
        </form>
      )
    case 'input':
      return (
        <InputNode
          node={node}
          actions={actions}
          formValues={formValues}
          onFieldChange={onFieldChange}
          insideForm={insideForm}
          onAction={onAction}
        />
      )
    case 'select':
    case 'filter':
      return <SelectNode node={node} actions={actions} formValues={formValues} onFieldChange={onFieldChange} onAction={onAction} />
    case 'status':
      return <div className={`${css.status} ${toneClass(node)}`} data-component={node.type}><span className={css.statusDot} /><span><strong>{stringProp(node, 'label')}</strong>{stringProp(node, 'detail') !== '' && <small>{stringProp(node, 'detail')}</small>}</span></div>
    case 'evidence':
      return <aside className={css.evidence} data-component={node.type}><strong>{stringProp(node, 'label', 'Evidence')}</strong><span>{stringProp(node, 'source')}</span><small>{stringProp(node, 'detail')}</small></aside>
    case 'approval':
      return <section className={`${css.approval} ${toneClass(node)}`} data-component={node.type}><div><h4>{stringProp(node, 'title', 'Review required')}</h4><p>{stringProp(node, 'detail')}</p></div>{children}</section>
    case 'button': {
      const action = node.action_id === undefined ? undefined : actions.get(node.action_id)
      if (action === undefined) {
        // A legacy or model-mistyped Surface may declare a Button without a
        // semantic action. Keep the visual hierarchy honest: it is a disabled
        // control, not a clickable promise and not an unexplained raw error.
        return <span className={`${css.button} ${css.buttonUnavailable}`} data-component={node.type} aria-disabled="true">{stringProp(node, 'label', unavailableActionLabel())}</span>
      }
      const tone = stringProp(node, 'tone', 'secondary')
      return (
        <button
          type="button"
          className={css.button}
          data-component={node.type}
          data-tone={tone}
          data-variant={variant}
          onClick={() => { onAction(action, node.id, insideForm ? { values: { ...formValues } } : undefined) }}
        >
          {stringProp(node, 'label', action.label)}
        </button>
      )
    }
    case 'empty':
      return <div className={css.emptyState} data-component={node.type}><strong>{stringProp(node, 'title', 'Nothing here yet')}</strong><span>{stringProp(node, 'text')}</span>{children}</div>
    case 'loading':
      return <div className={css.loading} data-component={node.type} role="status" aria-live="polite"><span className={css.spinner} aria-hidden="true" />{stringProp(node, 'label', 'Loading')}</div>
    case 'error':
      return <div className={`${css.errorState} ${css.danger}`} data-component={node.type}><strong>{stringProp(node, 'title', 'Something went wrong')}</strong><span>{stringProp(node, 'text')}</span>{children}</div>
    default:
      return <div className={css.fallback}>Unsupported component: {node.type}</div>
  }
}

function interactionFor(
  surface: UiSurfaceSpec,
  action: UiAction,
  componentId: string,
  surfaceRevision: number,
  payloadOverride?: JsonValue,
): UiInteraction {
  const payload: JsonValue = payloadOverride ?? (action.payload === undefined ? null : action.payload)
  return {
    protocol_version: '0.1',
    event_id: freshId('event'),
    idempotency_key: freshId(surface.surface_id + '-' + action.id),
    surface_id: surface.surface_id,
    surface_revision: surfaceRevision,
    component_id: componentId,
    action_id: action.id,
    action_kind: interactionKind(action),
    payload,
    ...surface.state === undefined ? {} : { state: surface.state },
    source: 'user',
    client_timestamp: new Date().toISOString(),
  }
}

function profileColor(value: JsonValue | undefined, presets: Record<string, string>, fallback: string): string {
  if (typeof value !== 'string') return fallback
  if (/^#[\da-f]{6}$/iu.test(value)) return value
  if (/^#[\da-f]{3}$/iu.test(value)) return '#' + [...value.slice(1)].map(char => char + char).join('')
  return presets[value] ?? fallback
}

function isDarkHex(color: string): boolean {
  const match = /^#([\da-f]{6})$/iu.exec(color)
  if (match === null) return false
  const hex = match[1]
  if (hex === undefined) return false
  const channels = [0, 2, 4].map(offset => Number.parseInt(hex.slice(offset, offset + 2), 16) / 255)
  const linear = channels.map(channel => channel <= 0.03928 ? channel / 12.92 : ((channel + 0.055) / 1.055) ** 2.4)
  return 0.2126 * (linear[0] ?? 0) + 0.7152 * (linear[1] ?? 0) + 0.0722 * (linear[2] ?? 0) < 0.22
}

function profileStyle(profile: UiDesignProfile | undefined): CSSProperties {
  const values = profile?.values ?? {}
  const brand = profileColor(values['color.brand'], { 'blue-600': '#2563eb', 'violet-600': '#7c3aed', 'emerald-600': '#059669', 'amber-600': '#d97706' }, '#2563eb')
  const surface = profileColor(values['color.surface'], { 'slate-50': '#f8fafc', 'stone-50': '#fafaf9', 'zinc-50': '#fafafa' }, '#f8fafc')
  const darkSurface = isDarkHex(surface)
  const radius = values['radius.card'] === 'small' ? '8px' : values['radius.card'] === 'large' ? '16px' : '12px'
  const style = values['style.preset'] === 'minimal' ? 'minimal' : values['style.preset'] === 'bold' ? 'bold' : 'modern'
  const density = values['density.control'] === 'compact' ? 'compact' : 'comfortable'
  return {
    '--genui-brand': brand,
    '--genui-surface': surface,
    '--genui-radius': radius,
    '--genui-style': style,
    '--genui-density': density,
    '--genui-text': darkSurface ? '#f8fafc' : '#1f1f1f',
    '--genui-text-secondary': darkSurface ? '#cbd5e1' : '#6b7280',
    '--genui-success': darkSurface ? '#bbf7d0' : '#15803d',
    '--genui-warning': darkSurface ? '#fde68a' : '#a16207',
    '--genui-danger': darkSurface ? '#fecaca' : '#b42318',
  } as CSSProperties
}

function profileUsesDarkSurface(profile: UiDesignProfile | undefined): boolean {
  const values = profile?.values ?? {}
  const surface = profileColor(values['color.surface'], { 'slate-50': '#f8fafc', 'stone-50': '#fafaf9', 'zinc-50': '#fafafa' }, '#f8fafc')
  return isDarkHex(surface)
}

/** Render a safe, declarative MVP surface and send only typed semantic events. */
export function GenerativeSurface({ surface, wait, surfaceRevision = 1, respondInteraction, designProfile }: GenerativeSurfaceProps) {
  const [busy, setBusy] = useState(false)
  const [confirming, setConfirming] = useState<{ actionId: string; componentId: string; payload?: JsonValue } | null>(null)
  const [error, setError] = useState<string | null>(null)
  const initialFormValues = useMemo(() => {
    const values: Record<string, string> = {}
    const visit = (node: UiNode): void => {
      const props = recordOf(node.props)
      if (node.type.toLowerCase() === 'input' && (typeof props.value === 'string' || typeof props.value === 'number')) values[node.id] = String(props.value)
      if ((node.type.toLowerCase() === 'select' || node.type.toLowerCase() === 'filter')) values[node.id] = stringProp(node, 'value', optionList(node)[0]?.value ?? '')
      for (const child of node.children ?? []) visit(child)
    }
    visit(surface.root)
    return values
  }, [surface.root])
  const [formValues, setFormValues] = useState<Record<string, string>>(initialFormValues)
  const actions = useMemo(
    () => new Map((surface.actions ?? []).map(action => [action.id, action] as const)),
    [surface.actions],
  )
  const showFallback = surface.fallback?.text !== undefined && hasUnsupportedComponent(surface.root)
  const showSurfaceTitle = surface.title !== undefined && !hasInlineSurfaceTitle(surface.root, surface.title)

  const send = useCallback(async (action: UiAction, componentId: string, payloadOverride?: JsonValue): Promise<void> => {
    if (busy) return
    if (action.requires_confirmation === true && confirming?.actionId !== action.id) {
      setConfirming({ actionId: action.id, componentId, ...(payloadOverride === undefined ? {} : { payload: payloadOverride }) })
      return
    }
    setBusy(true)
    setConfirming(null)
    setError(null)
    try {
      const interaction = interactionFor(surface, action, componentId, wait?.payload.surfaceRevision ?? surfaceRevision, payloadOverride)
      if (respondInteraction !== undefined) {
        const receipt = await respondInteraction(interaction)
        if (!receipt.ok) throw new Error('UI interaction rejected: ' + receipt.error.message)
        if (receipt.value.status !== 'accepted' && receipt.value.status !== 'duplicate') {
          throw new Error('UI interaction rejected: ' + (receipt.value.errors?.join(', ') ?? receipt.value.status))
        }
      } else if (wait !== undefined) {
        const receipt = await wait.respond({
          ok: true,
          value: { sessionId: wait.sessionId, surface_id: surface.surface_id, interaction },
        })
        if (!receipt.accepted) throw new Error('UI interaction rejected: ' + receipt.reason)
      } else {
        throw new Error('UI interaction transport is unavailable')
      }
      setBusy(false)
    } catch (cause: unknown) {
      setBusy(false)
      setError(cause instanceof Error ? cause.message : String(cause))
    }
  }, [busy, confirming, respondInteraction, surface, surfaceRevision, wait])

  const pendingAction = confirming === null ? undefined : actions.get(confirming.actionId)
  const confirmationCopy = typeof document !== 'undefined' && document.documentElement.lang.toLowerCase().startsWith('zh')
    ? { title: '确认操作', body: '这项操作会把结果提交给 Agent 继续处理。', confirm: '确认执行', cancel: '取消' }
    : { title: 'Confirm action', body: 'This action will be sent to the Agent for processing.', confirm: 'Confirm', cancel: 'Cancel' }

  const cancel = useCallback(async (): Promise<void> => {
    if (busy) return
    if (wait === undefined) return
    setBusy(true)
    setError(null)
    try {
      const receipt = await wait.respond({
        ok: false,
        error: { code: 'cancelled', message: 'the user closed this UI surface', details: {} },
      })
      if (!receipt.accepted) throw new Error('UI cancellation rejected: ' + receipt.reason)
    } catch (cause: unknown) {
      setBusy(false)
      setError(cause instanceof Error ? cause.message : String(cause))
    }
  }, [busy, wait])

  return (
    <section className={css.surface} data-generative-ui-surface={surface.surface_id} data-placement={surface.presentation?.placement ?? 'inline'} data-style={designProfile?.values['style.preset'] ?? 'modern'} data-density={designProfile?.values['density.control'] === 'compact' ? 'compact' : 'comfortable'} data-contrast={profileUsesDarkSurface(designProfile) ? 'dark' : 'light'} data-motion={designProfile?.values['motion.enabled'] === false ? 'off' : 'on'} style={profileStyle(designProfile)}>
      {showSurfaceTitle && <h2 className={css.title}>{surface.title}</h2>}
      <NodeRenderer
        surface={surface}
        node={surface.root}
        actions={actions}
        formValues={formValues}
        onFieldChange={(fieldId, value) => { setFormValues(previous => ({ ...previous, [fieldId]: value })) }}
        insideForm={false}
        designProfile={designProfile}
        onAction={(action, componentId, payload) => { void send(action, componentId, payload) }}
      />
      {pendingAction !== undefined && confirming !== null && (
        <div className={css.confirmation} role="alertdialog" aria-label={confirmationCopy.title}>
          <strong>{confirmationCopy.title}</strong>
          <span>{pendingAction.label} · {confirmationCopy.body}</span>
          <div className={css.confirmationActions}>
            <button type="button" className={`${css.button} ${css.buttonPrimary}`} disabled={busy} onClick={() => { void send(pendingAction, confirming.componentId, confirming.payload) }}>{confirmationCopy.confirm}</button>
            <button type="button" className={css.button} disabled={busy} onClick={() => { setConfirming(null) }}>{confirmationCopy.cancel}</button>
          </div>
        </div>
      )}
      {error !== null && <div className={css.feedback} role="alert">{error}</div>}
      {surface.presentation?.closeable === true && wait !== undefined && (
        <button type="button" className={css.button} disabled={busy} onClick={() => { void cancel() }}>
          Close
        </button>
      )}
      {showFallback && surface.fallback?.text !== undefined && (
        <span className={css.caption}>{surface.fallback.text}</span>
      )}
    </section>
  )
}
