// @vitest-environment jsdom

import { afterEach, describe, expect, it, vi } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { PendingWait } from '@deepseek-ai/dsh-client-runtime/client'
import type { ClientResponse, RpcReceipt, RpcResult, SessionId } from '@deepseek-ai/dsh-api-remotes/client'
import { RpcId } from '@deepseek-ai/dsh-client-connection/client'
import type { UiDesignProfile, UiInteraction, UiReceipt, UiSurfaceFrame, UiSurfaceSpec } from '@deepseek-ai/dsh-generative-ui/types'
import { GenerativeSurface } from '../src/client/GenerativeSurface.tsx'
import { GenerativeWorkspaceView } from '../src/client/GenerativeWorkspaceView.tsx'
import { latestSurfacePresentCallId, surfaceFromUpdateArgsRaw, surfaceIdFromArgsRaw } from '../src/client/GenerativeUiToolview.tsx'
import { apply, inject } from '../src/client/index.ts'

const SID = 'session-1' as SessionId

const acceptedInteraction = (_interaction: UiInteraction): Promise<RpcResult<UiReceipt>> => Promise.resolve({
  ok: true as const,
  value: { status: 'accepted' as const, surface_id: 'test-surface', surface_revision: 1 },
})

const acceptedTransport = (input: { surface_id: string; interaction: UiInteraction }): Promise<RpcResult<UiReceipt>> =>
  acceptedInteraction(input.interaction)

const surface: UiSurfaceSpec = {
  protocol_version: '0.1',
  surface_id: 'expense-review',
  component_pack: { id: 'office', version: '0.1' },
  root: {
    type: 'Stack',
    id: 'root',
    children: [
      { type: 'Summary', id: 'summary', props: { title: '费用审核', caption: '2 笔待审核' } },
      {
        type: 'Table',
        id: 'table',
        bind: { rows: 'state.expenses' },
        props: { columns: [{ key: 'merchant', label: '商户' }] },
      },
      {
        type: 'Button',
        id: 'approve-button',
        action_id: 'approve',
        props: { label: '批准入账', tone: 'primary' },
      },
    ],
  },
  state: { expenses: [{ merchant: '上海云杉酒店' }] },
  actions: [{
    id: 'approve',
    label: '批准入账',
    kind: 'agent',
    event: 'expense.review.approve',
    payload: { decision: 'approve' },
    requires_confirmation: true,
  }],
  fallback: { text: '请批准费用。' },
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

function renderSurface(
  respond = vi.fn((_message: ClientResponse) => Promise.resolve<RpcReceipt>({ accepted: true })),
) {
  const wait = new PendingWait(
    'generative-ui',
    RpcId('ui-1'),
    SID,
    { surface, surfaceRevision: 1 },
    respond,
  )
  return { respond, ...render(<GenerativeSurface surface={surface} wait={wait} />) }
}

describe('GenerativeSurface', () => {
  it('keeps historical ui_present argument envelopes renderable', () => {
    expect(surfaceIdFromArgsRaw(JSON.stringify({ surface: { surface_id: 'current' } }))).toBe('current')
    expect(surfaceIdFromArgsRaw(JSON.stringify({ surface_id: 'legacy-top-level' }))).toBe('legacy-top-level')
    expect(surfaceIdFromArgsRaw(JSON.stringify({ request: { surface: { surface_id: 'legacy-request' } } }))).toBe('legacy-request')
    expect(surfaceIdFromArgsRaw(JSON.stringify({ input: { surface: { surface_id: 'legacy-input' } } }))).toBe('legacy-input')
    expect(surfaceIdFromArgsRaw('{not-json}')).toBeUndefined()
  })

  it('recovers an accepted historical ui_update when the live projection is absent', () => {
    const recovered = surfaceFromUpdateArgsRaw(JSON.stringify({
      surface_id: surface.surface_id,
      base_revision: 1,
      surface,
    }), 'ui_update', false)
    expect(recovered?.surface.surface_id).toBe(surface.surface_id)
    expect(recovered?.revision).toBe(2)
    expect(surfaceFromUpdateArgsRaw(JSON.stringify({ base_revision: 1, surface }), 'ui_update', true)).toBeUndefined()
    expect(surfaceFromUpdateArgsRaw(JSON.stringify({ base_revision: 1, surface }), 'ui_present', false)).toBeUndefined()
  })

  it('selects only the latest ui_present row for a committed surface', () => {
    expect(latestSurfacePresentCallId([
      { kind: 'tool-result', seq: 10, callId: 'old', call: { name: 'ui_present', argsRaw: '{"surface":{"surface_id":"s"}}' } },
      { kind: 'tool-result', seq: 14, callId: 'new', call: { name: 'ui_present', argsRaw: '{"surface":{"surface_id":"s"}}' } },
      { kind: 'tool-result', seq: 18, callId: 'other', call: { name: 'ui_present', argsRaw: '{"surface":{"surface_id":"other"}}' } },
    ], [], 's')).toBe('new')
    expect(latestSurfacePresentCallId([
      { kind: 'tool-result', seq: 10, callId: 'old', call: { name: 'ui_present', argsRaw: '{"surface":{"surface_id":"s"}}' } },
    ], [{ callId: 'running', name: 'ui_present', argsRaw: '{"surface":{"surface_id":"s"}}' }], 's')).toBe('running')
    expect(latestSurfacePresentCallId([
      { kind: 'tool-result', seq: 10, callId: 'parent', call: { name: 'repeat-tool-reminder', argsRaw: '{}' }, subCalls: [
        { kind: 'tool-result', seq: 12, callId: 'nested', call: { name: 'ui_present', argsRaw: '{"surface":{"surface_id":"s"}}' } },
      ] },
    ], [], 's')).toBe('nested')
  })

  it('renders explicit Stack layout props as executable data attributes', () => {
    const { container } = render(<GenerativeSurface surface={{
      ...surface,
      root: { ...surface.root, props: { layout: 'grid', columns: 3, gap: 'lg', align: 'stretch', justify: 'between' } },
    }} />)
    const root = container.querySelector('[data-component="Stack"]')
    expect(root?.getAttribute('data-layout')).toBe('grid')
    expect(root?.getAttribute('data-columns')).toBe('3')
    expect(root?.getAttribute('data-gap')).toBe('lg')
    expect(root?.getAttribute('data-align')).toBe('stretch')
    expect(root?.getAttribute('data-justify')).toBe('between')
  })

  it('exports the browser Loader plugin shape directly', () => {
    expect(inject).toEqual(['slots', 'locale', 'connection', 'sessions'])
    expect(typeof apply).toBe('function')
  })

  it('renders the allowlisted tree and requires confirmation before sending', () => {
    vi.stubGlobal('crypto', { randomUUID: () => 'uuid-1' })
    document.documentElement.lang = 'zh-CN'
    const { respond } = renderSurface()

    expect(screen.getByText('费用审核')).toBeTruthy()
    expect(screen.getByText('上海云杉酒店')).toBeTruthy()
    const approve = screen.getByRole('button', { name: '批准入账' })
    fireEvent.click(approve)
    expect(respond).not.toHaveBeenCalled()
    expect(screen.getByRole('alertdialog')).toBeTruthy()
    expect(screen.getByText('批准入账 · 这项操作会把结果提交给 Agent 继续处理。')).toBeTruthy()
    fireEvent.click(screen.getByRole('button', { name: '确认执行' }))

    const message: unknown = respond.mock.calls[0]?.[0]
    expect(message).toMatchObject({
      type: 'client-response',
      rpcId: RpcId('ui-1'),
      result: {
        ok: true,
        value: {
          sessionId: SID,
          surface_id: 'expense-review',
          interaction: {
            event_id: 'event-uuid-1',
            idempotency_key: 'expense-review-approve-uuid-1',
            action_id: 'approve',
            source: 'user',
          },
        },
      },
    })
  })

  it('renders inline table data when the Agent provides props.data', () => {
    const inlineTable: UiSurfaceSpec = {
      protocol_version: '0.1',
      surface_id: 'inline-table',
      component_pack: { id: 'office', version: '0.1.0' },
      root: {
        type: 'Stack', id: 'root', children: [{
          type: 'Table', id: 'table', props: {
            title: '费用明细',
            columns: [{ key: 'id', label: '单据号' }, { key: 'amount', label: '金额' }],
            data: [{ id: 'EXP-001', amount: '¥1,280' }],
          },
        }],
      },
      fallback: { text: '请查看费用明细。' },
    }
    render(<GenerativeSurface surface={inlineTable} />)

    expect(screen.getByText('EXP-001')).toBeTruthy()
    expect(screen.getByText('¥1,280')).toBeTruthy()
    expect(screen.queryByText('No results')).toBeNull()
  })

  it('accepts Summary.description as a compatibility alias for caption', () => {
    render(<GenerativeSurface surface={{
      protocol_version: '0.1', surface_id: 'summary-description', component_pack: { id: 'office', version: '0.1.0' },
      root: { type: 'Summary', id: 'summary', props: { title: '补证清单', description: '需要补齐三项证据。' } },
      fallback: { text: '请查看补证清单。' },
    }} />)
    expect(screen.getByText('补证清单')).toBeTruthy()
    expect(screen.getByText('需要补齐三项证据。')).toBeTruthy()
  })

  it('shows a visible fallback for an unknown component without evaluating markup', () => {
    const unknown = { ...surface, root: { type: 'CustomHtml', id: 'unknown' } }
    const wait = new PendingWait(
      'generative-ui',
      RpcId('ui-2'),
      SID,
      { surface: unknown, surfaceRevision: 1 },
      vi.fn((_message: ClientResponse) => Promise.resolve<RpcReceipt>({ accepted: true })),
    )
    render(<GenerativeSurface surface={unknown} wait={wait} />)

    expect(screen.getByText('Unsupported component: CustomHtml')).toBeTruthy()
    expect(screen.getByText('请批准费用。')).toBeTruthy()
  })

  it('renders production data, form, state, and workspace primitives through the same renderer', () => {
    const production: UiSurfaceSpec = {
      protocol_version: '0.1',
      surface_id: 'accounting-workspace',
      component_pack: { id: 'office', version: '0.1' },
      presentation: { placement: 'workspace', fallback_text: 'Workspace fallback' },
      root: {
        type: 'Stack',
        id: 'workspace-root',
        children: [
          { type: 'Metric', id: 'cash', props: { label: '现金余额', value: '¥128,400', trend: '+12.4%', tone: 'success' } },
          { type: 'Progress', id: 'close-progress', props: { label: '月结进度', value: 72, max: 100 } },
          {
            type: 'Chart',
            id: 'revenue-chart',
            props: {
              title: '收入趋势',
              kind: 'line',
              data: [{ label: '一月', value: 42 }, { label: '二月', value: 56 }, { label: '三月', value: 68 }],
            },
          },
          {
            type: 'Form',
            id: 'filter-form',
            props: { title: '筛选账期' },
            action_id: 'filter-submit',
            children: [
              { type: 'Input', id: 'period', action_id: 'filter-submit', props: { label: '账期', value: '2026-08' } },
              { type: 'Select', id: 'status', props: { label: '状态', options: [{ label: '待审核', value: 'pending' }, { label: '已完成', value: 'done' }] } },
            ],
          },
          { type: 'Status', id: 'sync-status', props: { label: '数据已同步', tone: 'success', detail: '刚刚更新' } },
          { type: 'Evidence', id: 'evidence', props: { label: '数据来源', source: '银行流水', detail: '已校验 128 笔交易' } },
          { type: 'Empty', id: 'empty', props: { title: '暂无异常', text: '所有对账项均已匹配。' } },
        ],
      },
      actions: [{ id: 'filter-submit', label: '应用筛选', kind: 'local', event: 'accounting.filter' }],
      fallback: { text: '请查看账务摘要。' },
    }
    const profile: UiDesignProfile = {
      profile_id: 'profile-1', version: '1', app_id: 'local-harness',
      design_pack: { id: 'platform.default-office', version: '0.1.0' },
      values: { 'style.preset': 'minimal', 'color.brand': 'violet-600', 'color.surface': 'zinc-50', 'radius.card': 'small', 'density.control': 'compact', 'motion.enabled': false },
      component_variants: {}, validation_digest: 'digest-1',
    }
    const respondInteraction = vi.fn(acceptedInteraction)
    render(<GenerativeSurface surface={production} surfaceRevision={3} designProfile={profile} respondInteraction={respondInteraction} />)

    expect(screen.getByText('现金余额')).toBeTruthy()
    expect(screen.getByText('72%')).toBeTruthy()
    expect(document.querySelector('[data-component="Chart"] svg')).toBeTruthy()
    expect(screen.getByLabelText('账期')).toBeTruthy()
    expect(screen.getByText('数据已同步')).toBeTruthy()
    expect(screen.getByText('暂无异常')).toBeTruthy()
    expect(document.querySelector('[data-placement="workspace"][data-style="minimal"]')).toBeTruthy()
    expect(document.querySelector('[data-placement="workspace"][data-density="compact"]')).toBeTruthy()

    fireEvent.change(screen.getByLabelText('账期'), { target: { value: '2026-09' } })
    fireEvent.submit(screen.getByRole('form'))
    expect(respondInteraction).toHaveBeenCalled()
    expect(respondInteraction.mock.calls[0]?.[0]).toMatchObject({ surface_revision: 3, action_id: 'filter-submit' })
    expect(respondInteraction.mock.calls[0]?.[0].payload).toEqual({ values: { period: '2026-09', status: 'pending' } })
  })

  it('includes collected field values when a button submits from inside a Form', () => {
    const formSurface: UiSurfaceSpec = {
      protocol_version: '0.1', surface_id: 'form-button-values', component_pack: { id: 'office', version: '0.1.0' },
      root: { type: 'Form', id: 'form', props: { title: '补证信息' }, children: [
        { type: 'Input', id: 'business_purpose', props: { label: '业务目的' } },
        { type: 'Input', id: 'approver', props: { label: '审批人' } },
        { type: 'Button', id: 'submit', action_id: 'submit', props: { label: '提交补证信息' } },
      ] },
      actions: [{ id: 'submit', label: '提交补证信息', kind: 'agent', event: 'evidence.submit' }],
    }
    const respondInteraction = vi.fn(acceptedInteraction)
    render(<GenerativeSurface surface={formSurface} respondInteraction={respondInteraction} />)

    fireEvent.change(screen.getByLabelText('业务目的'), { target: { value: '客户研讨会' } })
    fireEvent.change(screen.getByLabelText('审批人'), { target: { value: '王敏' } })
    fireEvent.click(screen.getByRole('button', { name: '提交补证信息' }))

    expect(respondInteraction.mock.calls[0]?.[0].payload).toEqual({ values: { business_purpose: '客户研讨会', approver: '王敏' } })
  })

  it('renders workspace-placed Surfaces from the conversation view projection', () => {
    const workspaceSurface: UiSurfaceFrame = {
      surface_id: 'workspace-1', surface_revision: 1, surface: {
        ...surface,
        surface_id: 'workspace-1',
        presentation: { placement: 'workspace', fallback_text: 'Workspace fallback' },
      },
      app_scope_id: 'app-local', app_ui_release: { release_id: 'release-1', digest: 'sha256:release-1' },
    }
    const useSession = ((select: (snapshot: { surfaces: UiSurfaceFrame[] }) => unknown) => (
      select({ surfaces: [workspaceSurface] })
    )) as never
    const workspaceProps = {
      useSession,
      sessionId: SID,
      useProjection: vi.fn(),
    } as unknown as Parameters<typeof GenerativeWorkspaceView>[0]
    render(<GenerativeWorkspaceView
      {...workspaceProps}
      t={((key: string) => key === 'workspace' ? 'Generative UI Workspace' : key) as never}
      generativeUiInteract={vi.fn(acceptedTransport)}
    />)
    expect(screen.getByRole('main', { name: 'Generative UI Workspace' })).toBeTruthy()
    expect(screen.getByText('费用审核')).toBeTruthy()
  })

  it('keeps an actionless Button visibly disabled instead of showing an unexplained error', () => {
    document.documentElement.lang = 'zh-CN'
    render(<GenerativeSurface surface={{
      protocol_version: '0.1', surface_id: 'unbound-button-surface', component_pack: { id: 'office', version: '0.1.0' },
      root: { type: 'Stack', id: 'root', children: [{ type: 'Button', id: 'button', props: {} }] },
      fallback: { text: '请查看文本结果。' },
    }} />)
    const button = document.querySelector('[data-component="Button"]')
    expect(button?.textContent).toBe('当前无可用操作')
    expect(button?.getAttribute('aria-disabled')).toBe('true')
    expect(screen.queryByText('Unavailable action')).toBeNull()
  })

  it('applies custom hex colors and every exposed component variant', () => {
    const variantSurface: UiSurfaceSpec = {
      ...surface,
      surface_id: 'variant-surface',
      root: { type: 'Stack', id: 'variant-root', children: [
        { type: 'Metric', id: 'variant-metric', props: { label: '余额', value: '¥100' } },
        { type: 'Chart', id: 'variant-chart', props: { title: '趋势', data: [{ label: '一月', value: 1 }] } },
        { type: 'Table', id: 'variant-table', bind: { rows: 'state.rows' }, props: { columns: [{ key: 'name', label: '名称' }] } },
        { type: 'Button', id: 'variant-button', action_id: 'approve', props: { label: '危险操作' } },
      ] },
      state: { rows: [{ name: '项目 A' }] },
    }
    const profile: UiDesignProfile = {
      profile_id: 'profile-variants', version: '1', app_id: 'local-harness',
      design_pack: { id: 'platform.default-office', version: '0.1.0' },
      values: { 'style.preset': 'modern', 'color.brand': '#f97316', 'color.surface': '#fff7ed', 'radius.card': 'medium', 'density.control': 'comfortable', 'motion.enabled': true },
      component_variants: { Metric: 'emphasis', Chart: 'compact', Table: 'dense', Button: 'danger' }, validation_digest: 'digest-variants',
    }
    render(<GenerativeSurface surface={variantSurface} designProfile={profile} respondInteraction={vi.fn(acceptedInteraction)} />)
    const root = document.querySelector('[data-generative-ui-surface="variant-surface"]')
    expect(root?.getAttribute('style')).toContain('--genui-brand: #f97316')
    expect(root?.querySelector('[data-component="Metric"]')?.getAttribute('data-variant')).toBe('emphasis')
    expect(root?.querySelector('[data-component="Chart"]')?.getAttribute('data-variant')).toBe('compact')
    expect(root?.querySelector('[data-component="Table"]')?.getAttribute('data-variant')).toBe('dense')
    expect(root?.querySelector('[data-component="Button"]')?.getAttribute('data-variant')).toBe('danger')
  })

  it('keeps readable foreground tokens when a custom surface is dark', () => {
    const darkProfile: UiDesignProfile = {
      profile_id: 'profile-dark-surface', version: '1', app_id: 'local-harness',
      design_pack: { id: 'platform.default-office', version: '0.1.0' },
      values: { 'style.preset': 'bold', 'color.brand': '#1afff0', 'color.surface': '#000000', 'radius.card': 'large', 'density.control': 'comfortable', 'motion.enabled': true },
      component_variants: {}, validation_digest: 'digest-dark',
    }
    render(<GenerativeSurface surface={{
      protocol_version: '0.1', surface_id: 'dark-surface', component_pack: { id: 'office', version: '0.1.0' },
      root: { type: 'Stack', id: 'root', children: [
        { type: 'Heading', id: 'heading', props: { text: 'Dark surface' } },
        { type: 'Text', id: 'text', props: { text: 'Readable copy' } },
        { type: 'Button', id: 'button', props: { label: 'Review' }, action_id: 'review' },
      ] },
      actions: [{ id: 'review', label: 'Review', kind: 'local', event: 'review.open' }],
    }} designProfile={darkProfile} respondInteraction={vi.fn(acceptedInteraction)} />)
    const root = document.querySelector('[data-generative-ui-surface="dark-surface"]')
    expect(root?.getAttribute('data-contrast')).toBe('dark')
    expect(root?.getAttribute('style')).toContain('--genui-text: #f8fafc')
    expect(root?.getAttribute('style')).toContain('--genui-text-secondary: #cbd5e1')
  })
})
