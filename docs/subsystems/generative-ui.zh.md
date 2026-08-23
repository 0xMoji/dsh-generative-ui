# 生成式 UI

[English](generative-ui.md) | 中文

这是面向插件化 Generative UI runtime 的 DSH Host surface。持久协议、Design Profile、Management Studio 与未来 Figma 导入契约写在 [`generative-ui/`](../../generative-ui/AGENTS.md)；本页记录 Host 提供的 Cordis 可注入服务。

服务层有意与 renderer 解耦。Plugin 可以注册受信任的 provider，并使用声明式、allowlist 约束的 Surface 数据；它不能执行模型生成的 HTML、CSS、JavaScript 或任意工具引用。app scope 来自挂载前的 `DshProfileContext`，模型可见交互则使用 Session Event Registry 与相关 Agent Inbox bridge 持久化。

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

产品架构与阶段 checkpoint 见 [`generative-ui/docs/05-delivery-and-evaluation.md`](../../generative-ui/docs/05-delivery-and-evaluation.md)。本 subsystem 页面不表示生产 renderer、可配置 release 或 Figma importer 已经完成。
