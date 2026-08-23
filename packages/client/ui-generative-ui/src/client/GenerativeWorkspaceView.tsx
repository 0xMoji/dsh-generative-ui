import type { ConvViewProps } from '@deepseek-ai/dsh-client-ui-conversation/client'
import type { PropsLocale } from '@deepseek-ai/dsh-client-ui-slots'
import type { RpcResult } from '@deepseek-ai/dsh-api-remotes/client'
import type { UiInteraction, UiReceipt, UiSurfaceFrame } from '@deepseek-ai/dsh-generative-ui/types'
import { GenerativeSurface } from './GenerativeSurface.tsx'
import css from './GenerativeWorkspaceView.module.css'

/**
 * The durable workspace placement. It is a conversation view, not a second
 * Agent or app runtime: all surfaces and interactions still come from the
 * current Session snapshot and the same Host RPC.
 */
interface GenerativeWorkspaceViewProps extends ConvViewProps, PropsLocale<'settings.generativeUi'> {
  generativeUiInteract: (input: { surface_id: string; interaction: UiInteraction }) => Promise<RpcResult<UiReceipt>>
}

export function GenerativeWorkspaceView({ useSession, generativeUiInteract, t }: GenerativeWorkspaceViewProps) {
  const surfaces = useSession(snapshot => (snapshot.surfaces ?? []).filter(surface => surface.surface.presentation?.placement === 'workspace'))
  if (surfaces.length === 0) {
    return <section className={css.empty}><strong>{t('workspace')}</strong><span>{t('workspaceEmpty')}</span></section>
  }
  return (
    <main className={css.workspace} aria-label={t('workspace')}>
      {surfaces.map((surface: UiSurfaceFrame) => (
        <GenerativeSurface
          key={`${surface.surface_id}:${surface.surface_revision}`}
          surface={surface.surface}
          surfaceRevision={surface.surface_revision}
          designProfile={surface.designProfile}
          respondInteraction={interaction => generativeUiInteract({ surface_id: surface.surface_id, interaction })}
        />
      ))}
    </main>
  )
}
