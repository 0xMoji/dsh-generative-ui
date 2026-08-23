import type { Context } from '@deepseek-ai/cordis'
import type { InvariantInstaller } from '@deepseek-ai/dsh-invariants'

const PACKAGE_NAME = '@deepseek-ai/dsh-generative-ui-bundle'

export const name = 'generative-ui-bundle-invariant'
export const inject = ['invariants']
const install: InvariantInstaller = () => {
  // No runtime invariant: the bundle only mounts leaf packages through its patch.
}

/** Reserve the package-owned invariant namespace. */
export const apply = (ctx: Context): Promise<() => void> =>
  Promise.resolve(ctx.invariants.register(PACKAGE_NAME, install))
