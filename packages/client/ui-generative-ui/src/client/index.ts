/** Optional web client plugin for the Generative UI toolview. */

import type { ClientContext } from '@deepseek-ai/dsh-client-runtime/client'
import type { ConnectionHandle } from '@deepseek-ai/dsh-api-remotes/client'
import type { RpcResult } from '@deepseek-ai/dsh-api-remotes/client'
import type {} from '@deepseek-ai/dsh-client-ui-conversation/client'
import type {} from '@deepseek-ai/dsh-client-locale/client'
import type {} from '@deepseek-ai/dsh-client-ui-settings/client'
import type { UiInteraction, UiReceipt } from '@deepseek-ai/dsh-generative-ui/types'
import { GenerativeUiManagementTab, type GenerativeUiManagementTabInjected } from './GenerativeUiManagementTab.tsx'
import { GenerativeUiToolview } from './GenerativeUiToolview.tsx'
import { GenerativeWorkspaceView } from './GenerativeWorkspaceView.tsx'
import { en, zh, type GenerativeUiLocaleKey } from './locales.ts'

declare module '@deepseek-ai/dsh-client-ui-slots' {
  interface LocaleNamespaceMap { 'settings.generativeUi': GenerativeUiLocaleKey }
  interface SessionStandardProps {
    /** Session-bound durable Surface interaction transport. */
    generativeUiInteract: (input: { surface_id: string; interaction: UiInteraction }) => Promise<RpcResult<UiReceipt>>
  }
}

/** Services required to register the tool-owned and workspace views. */
export const inject = ['slots', 'locale', 'connection', 'sessions']

/** Register the tool-owned keyed view. */
export function apply(ctx: ClientContext): void {
  ctx.effect(() => ctx.locale.register('settings.generativeUi', { zh, en }), 'ui-generative-ui: dictionaries')
  const t = ctx.locale.bind('settings.generativeUi')
  const connection = ctx.get('connection') as ConnectionHandle
  ctx.effect(() => ctx.sessions.provide({
    props: ['generativeUiInteract'],
    resolve: binding => ({
      props: {
        generativeUiInteract: async (input: { surface_id: string; interaction: UiInteraction }) =>
          (await connection.api.generativeUi.interact({ sessionId: binding.sessionId, ...input })).result,
      },
    }),
  }), 'ui-generative-ui: session interaction transport')
  const injected = (): GenerativeUiManagementTabInjected => ({ api: connection.api })
  ctx.slots.inject('settings.plugins.tab', () => ctx.slots.register({
    name: 'settings.plugins.tab', id: 'generative-ui', order: 20, label: () => t('tab'),
    locale: 'settings.generativeUi', inject: injected,
  }, GenerativeUiManagementTab))
  ctx.slots.inject('tool.call.toolview', () => ctx.slots.register(
    { name: 'tool.call.toolview', key: 'ui_present', locale: 'conversation' },
    GenerativeUiToolview,
  ))
  ctx.slots.inject('tool.call.toolview', () => ctx.slots.register(
    { name: 'tool.call.toolview', key: 'ui_update', locale: 'conversation' },
    GenerativeUiToolview,
  ))
  ctx.slots.inject('conversation.view', () => ctx.slots.register({
    name: 'conversation.view', id: 'generative-ui-workspace', order: 20,
    locale: 'settings.generativeUi', label: () => t('workspace'),
  }, GenerativeWorkspaceView))
}

export type { UiInteraction }
