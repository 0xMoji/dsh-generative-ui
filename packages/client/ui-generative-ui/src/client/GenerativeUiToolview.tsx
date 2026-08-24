import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type { ToolCallViewProps } from '@deepseek-ai/dsh-client-ui-tool/client'
import type { PendingWait } from '@deepseek-ai/dsh-client-runtime/client'
import type { RpcResult } from '@deepseek-ai/dsh-api-remotes/client'
import type { UiInteraction, UiReceipt, UiSurfaceSpec } from '@deepseek-ai/dsh-generative-ui/types'
import { GenerativeSurface } from './GenerativeSurface.tsx'
import surfaceCss from './GenerativeSurface.module.css'

type GenerativeUiRowProps = ToolCallViewProps & PropsLocale<'conversation'> & {
  generativeUiInteract: (input: { surface_id: string; interaction: UiInteraction }) => Promise<RpcResult<UiReceipt>>
}

function readSurfaceId(value: unknown): string | undefined {
  if (typeof value !== 'object' || value === null) return undefined
  const id = (value as { surface_id?: unknown }).surface_id
  return typeof id === 'string' && id !== '' ? id : undefined
}

/**
 * Accept the current ui_present envelope and the two early envelopes that
 * shipped before the Surface protocol was finalized. This is deliberately a
 * read-only client compatibility layer: Host validation remains canonical.
 */
export function surfaceIdFromArgsRaw(argsRaw: string | undefined): string | undefined {
  if (argsRaw === undefined) return undefined
  try {
    const parsed: unknown = JSON.parse(argsRaw)
    return readSurfaceId(parsed)
      ?? (typeof parsed === 'object' && parsed !== null
        ? readSurfaceId((parsed as { surface?: unknown }).surface)
          ?? readSurfaceId((parsed as { request?: { surface?: unknown } }).request?.surface)
          ?? readSurfaceId((parsed as { input?: { surface?: unknown } }).input?.surface)
        : undefined)
  } catch {
    return undefined
  }
}

/**
 * Recover a successful historical ui_update when the optional live Surface
 * projection has not reached the browser yet (for example, opening an old
 * session while the mux connection is being re-established). Host validation
 * remains authoritative; this is only a read-only conversation fallback for a
 * settled, non-error tool result.
 */
export function surfaceFromUpdateArgsRaw(
  argsRaw: string | undefined,
  toolName: string,
  isError: boolean,
): { surface: UiSurfaceSpec; revision: number } | undefined {
  if (toolName !== 'ui_update' || isError || argsRaw === undefined) return undefined
  try {
    const parsed: unknown = JSON.parse(argsRaw)
    if (typeof parsed !== 'object' || parsed === null) return undefined
    const record = parsed as { surface?: unknown; base_revision?: unknown }
    if (typeof record.base_revision !== 'number' || !Number.isInteger(record.base_revision) || record.base_revision < 1) return undefined
    const candidate = record.surface
    if (typeof candidate !== 'object' || candidate === null) return undefined
    const surface = candidate as UiSurfaceSpec
    if (surface.protocol_version !== '0.1' || typeof surface.surface_id !== 'string' || surface.surface_id === '') return undefined
    return { surface, revision: record.base_revision + 1 }
  } catch {
    return undefined
  }
}

function unknownRecord(value: unknown): Record<string, unknown> {
  return typeof value === 'object' && value !== null ? value as Record<string, unknown> : {}
}

/**
 * Find the one conversation row that owns the current committed Surface.
 * Historical ui_present rows are still useful as a trajectory, but they must
 * not each render the mutable latest Surface or the conversation shows the
 * same interactive UI several times.
 */
export function latestSurfacePresentCallId(
  nodes: readonly unknown[],
  runningCalls: readonly unknown[],
  surfaceId: string | undefined,
): string | undefined {
  if (surfaceId === undefined) return undefined
  let latest: { callId: string; rank: number } | undefined
  const visit = (node: unknown, running = false): void => {
    const item = unknownRecord(node)
    if (running || item.kind === 'tool-result') {
      const call = running ? item : unknownRecord(item.call)
      const callId = item.callId
      const argsRaw = call.argsRaw
      // The slot is keyed by ui_present, but older sessions may have a
      // truncated call head or a compatibility envelope with no reliable
      // tool name. The stable Surface id is the stronger discriminator here.
      if (typeof callId === 'string' && typeof argsRaw === 'string' && surfaceIdFromArgsRaw(argsRaw) === surfaceId) {
        const rank = running ? Number.MAX_SAFE_INTEGER : typeof item.seq === 'number' && Number.isFinite(item.seq) ? item.seq : -1
        if (latest === undefined || rank > latest.rank) latest = { callId, rank }
      }
    }
    if (Array.isArray(item.subCalls)) for (const child of item.subCalls) visit(child, running)
  }
  for (const node of nodes) visit(node)
  for (const call of runningCalls) visit(call, true)
  return latest?.callId
}

function argsSurface(block: GenerativeUiRowProps['block']): string | undefined {
  const argsRaw = 'kind' in block ? block.call?.argsRaw : block.argsRaw
  return surfaceIdFromArgsRaw(argsRaw)
}

function pendingFor(
  pending: readonly PendingWait[],
  surfaceId: string | undefined,
): PendingWait<'generative-ui'> | undefined {
  if (surfaceId === undefined) return undefined
  return pending.find((item): item is PendingWait<'generative-ui'> => {
    if (item.kind !== 'generative-ui') return false
    return (item as PendingWait<'generative-ui'>).payload.surface.surface_id === surfaceId
  })
}

/** Render one pending surface; settled calls return to a compact semantic row. */
export function GenerativeUiToolview(props: GenerativeUiRowProps) {
  const surfaceId = argsSurface(props.block)
  const historicalUpdate = 'kind' in props.block && props.block.kind === 'tool-result'
    ? surfaceFromUpdateArgsRaw(props.block.call?.argsRaw, props.toolName, props.block.isError)
    : undefined
  const resolvedSurfaceId = props.useSession((snapshot) => {
    if (surfaceId !== undefined) return surfaceId
    const surfaces = snapshot.surfaces ?? []
    return props.toolName === 'ui_present' && surfaces.length === 1 ? surfaces[0]?.surface_id : undefined
  })
  const wait = props.useSession(snapshot => pendingFor(snapshot.pending, resolvedSurfaceId))
  const latestPresentCallId = props.useSession(snapshot => latestSurfacePresentCallId(
    snapshot.chat.legacy.nodes,
    snapshot.runningCalls,
    resolvedSurfaceId,
  ))
  const committed = props.useSession((snapshot) => {
    const surfaces = snapshot.surfaces ?? []
    if (resolvedSurfaceId !== undefined) return surfaces.find(surface => surface.surface_id === resolvedSurfaceId)
    // A legacy ui_present call may have no parseable id. Only infer it when
    // the session has one active Surface; multiple Surfaces would be unsafe
    // to guess and should remain an explicit fallback row.
    return props.toolName === 'ui_present' && surfaces.length === 1 ? surfaces[0] : undefined
  })
  if (committed === undefined && historicalUpdate !== undefined) {
    return (
      <GenerativeSurface
        key={`${historicalUpdate.surface.surface_id}:${historicalUpdate.revision}:history`}
        surface={historicalUpdate.surface}
        surfaceRevision={historicalUpdate.revision}
        respondInteraction={interaction => props.generativeUiInteract({ surface_id: historicalUpdate.surface.surface_id, interaction })}
      />
    )
  }
  if (committed !== undefined) {
    if (latestPresentCallId !== undefined && latestPresentCallId !== props.block.callId) {
      return <div data-generative-ui-settled data-generative-ui-superseded>Interactive UI{surfaceId === undefined ? '' : ': ' + surfaceId}</div>
    }
    // Workspace placement intentionally has two projections: the conversation
    // copy is the immediate Agent response, while the workspace view is the
    // durable destination for later browsing. Both use the same revision and
    // interaction transport; this is not a second Surface or Agent runtime.
    return (
      <div className={committed.surface.presentation?.placement === 'workspace' ? surfaceCss.workspaceInline : undefined} data-generative-ui-workspace-anchor={committed.surface.presentation?.placement === 'workspace' ? committed.surface_id : undefined}>
        <GenerativeSurface
          key={`${committed.surface_id}:${committed.surface_revision}`}
          surface={committed.surface}
          surfaceRevision={committed.surface_revision}
          designProfile={committed.designProfile}
          respondInteraction={interaction => props.generativeUiInteract({ surface_id: committed.surface_id, interaction })}
        />
      </div>
    )
  }
  if (wait !== undefined) {
    const surface = wait.payload.surface
    return <GenerativeSurface key={wait.key} surface={surface} wait={wait} designProfile={wait.payload.designProfile} />
  }
  return <div data-generative-ui-settled>Interactive UI{surfaceId === undefined ? '' : ': ' + surfaceId}</div>
}
