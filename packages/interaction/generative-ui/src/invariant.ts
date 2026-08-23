/** Invariant companion for the Generative UI Service Definition. */

import type { Context } from '@deepseek-ai/cordis'
import type { InvariantInstaller } from '@deepseek-ai/dsh-invariants'

const PACKAGE_NAME = '@deepseek-ai/dsh-generative-ui'

export const name = 'generative-ui-invariant'
export const inject = ['invariants']
const install: InvariantInstaller = () => {
  // No runtime invariant: the Service Definition enforces protocol validation at its seam.
}

/** Reserve the package-owned invariant namespace. */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
