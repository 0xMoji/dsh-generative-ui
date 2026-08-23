/** Invariant companion for the model-facing Generative UI tool. */

import type { Context } from '@deepseek-ai/cordis'
import type { InvariantInstaller } from '@deepseek-ai/dsh-invariants'

const PACKAGE_NAME = '@deepseek-ai/dsh-tool-generative-ui'

export const name = 'tool-generative-ui-invariant'
export const inject = ['invariants']
const install: InvariantInstaller = () => {
  // No runtime invariant: the model-facing tool is covered by its execution contract tests.
}

/** Reserve the package-owned invariant namespace. */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
