# Generative UI

English | [中文](generative-ui.zh.md)

The DSH host surface for the plugin-oriented Generative UI runtime. The durable protocol, Design Profile, Management Studio, and future Figma import contracts are specified in [`generative-ui/`](../../generative-ui/AGENTS.md); this page records the injectable Cordis services exposed by the Host.

The service layer is intentionally renderer-neutral. A Plugin can register a trusted provider and use declarative, allowlisted Surface data; it cannot execute model-authored HTML, CSS, JavaScript, or arbitrary tool references. The app scope comes from the pre-mount `DshProfileContext`, while durable model-visible interactions use the Session Event Registry and correlated Agent Inbox bridge.

<!-- BEGIN GENERATED cordis-surface (gen-cordis-catalog.ts) — do not edit between markers -->

<a id="cordis-surface"></a>

## Cordis API

Generated from source by `scripts/gen-cordis-catalog.ts` (verified fresh by `pnpm run verify-cordis-catalog` in doc-sync; regenerate with `pnpm run gen-cordis-catalog`) — this section is byte-identical in both language sides of the page. Signature blocks use a `ts cordis-catalog` fence and keep the original source JSDoc; dispatch modes are defined in the [primer](../cordis-primer.md#dispatch-modes), and the framework-inherited `ctx` API lives in [cordis-api/inherited.md](../cordis-api/inherited.md).

<a id="ctxgenerativeui--generativeuiservice"></a>

### `ctx.generativeUi` — `GenerativeUiService`

`ctx.generativeUi`: provider-owned declarative UI presentation seam.

```ts cordis-catalog
/**
 * Register the one UI provider and return its disposal function.
 * @param provider - the renderer/provider that owns the interactive UI lifecycle.
 * @returns an idempotent disposer that clears this provider registration.
 */
registerProvider(provider: GenerativeUiProvider): () => void

/**
 * Validate and present one surface, waiting for a typed user interaction.
 * @param request - the declarative Surface, optional Agent, and cancellation signal.
 * @returns the validated semantic interaction returned by the provider.
 */
async present(request: GenerativeUiPresentRequest): Promise<UiInteraction>

/**
 * Forward a future patch batch to the active provider when supported.
 * @param surfaceId - stable Surface identity to patch.
 * @param patches - one or more bounded declarative patches.
 * @returns the provider receipt for the accepted patch batch.
 */
async update(surfaceId: string, patches: UiPatch[]): Promise<UiReceipt>

/**
 * Close a future persistent surface when its provider supports it.
 * @param surfaceId - stable Surface identity to close.
 * @returns the provider receipt for the close operation.
 */
async close(surfaceId: string): Promise<UiReceipt>
```

Source: [`packages/interaction/generative-ui/src/index.ts:59`](../../packages/interaction/generative-ui/src/index.ts)

<a id="ctxgenerativeuidesign--generativeuidesignservice"></a>

### `ctx.generativeUiDesign` — `GenerativeUiDesignService`

Host-owned Design Registry and in-process Profile Store.

```ts cordis-catalog
/**
 * Return the active registry and profile state for the Management Studio.
 * @returns detached component packs, Design Packs, draft, active profile, and history.
 */
catalog(): UiDesignCatalog

/**
 * Save a bounded draft after checking the caller's optimistic revision.
 * @param values - Design Profile values keyed by exposed field id.
 * @param componentVariants - selected variants keyed by component type.
 * @param expectedRevision - optional optimistic-concurrency revision.
 * @returns the detached saved draft.
 */
saveDraft( values: Record<string, JsonValue>, componentVariants: Record<string, string>, expectedRevision?: number, ): UiDesignDraft

/**
 * Validate a draft without changing the current published profile or draft.
 * @param values - Design Profile values keyed by exposed field id.
 * @param componentVariants - selected variants keyed by component type.
 * @returns validation status and field/component issues.
 */
validateDraft( values: Record<string, JsonValue>, componentVariants: Record<string, string>, ): UiDesignValidationResult

/**
 * Publish the current valid draft as a new immutable profile version.
 * @param expectedRevision - optional optimistic-concurrency revision.
 * @returns the detached newly published profile.
 */
publish(expectedRevision?: number): UiDesignProfile

/**
 * Move the active profile to a compatible historical version without mutating history.
 * @param version - historical profile version to activate.
 * @param expectedRevision - optional optimistic-concurrency revision.
 * @returns the detached rolled-back active profile.
 */
rollback(version: string, expectedRevision?: number): UiDesignProfile
```

Source: [`packages/interaction/generative-ui/src/design.ts:40`](../../packages/interaction/generative-ui/src/design.ts)
<!-- END GENERATED cordis-surface -->

For the product architecture and phase checkpoints, see [`generative-ui/docs/05-delivery-and-evaluation.md`](../../generative-ui/docs/05-delivery-and-evaluation.md). This subsystem page does not imply that the production renderer, configurable releases, or Figma importer are complete.
