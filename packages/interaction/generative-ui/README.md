# @deepseek-ai/dsh-generative-ui

English | [中文](README.zh.md)

Generative UI Service Definition. It owns ctx.generativeUi, the provider seam used by the model-facing UI tool and the durable Surface event contract.

## Runtime contract

- ctx.generativeUi.registerProvider({ present(request) }): () => void installs one UI provider.
- ctx.generativeUi.present({ surface, agent?, signal? }) validates and commits a declarative SurfaceSpec, returning a receipt immediately.
- ctx.generativeUi.catalog(query) returns a bounded capability projection; ctx.generativeUi.update(request) and close(request) manage revisioned persistent Surfaces.
- surface is JSON-only and contains an allowlisted component-pack identity, a declarative node tree, named actions, state, and a text fallback.
- Provider transport is intentionally outside this package. The Web Host adapter emits a durable Surface frame and routes later interaction requests through the Session Event Registry and Agent Inbox.
- `GENERATIVE_UI_EVENT_DESCRIPTORS` defines the four namespaced extension events. `foldGenerativeUiSurfaces()` rebuilds active Surfaces and accepted interactions from those events; it is the projection authority for the Phase 1 runtime.

The package does not render HTML or execute model-authored code. validateSurface checks protocol version, ids, action references, and the exact live Agent ownership boundary.

## Model Experience

Indirectly, through @deepseek-ai/dsh-tool-generative-ui. While the user is deciding, the Agent tool remains pending and the user interaction does not add tokens. The accepted result is the typed UiInteraction JSON object.

#### KV Cache effect

No direct invalidation; the model-facing consumer owns any prompt/result projection.

## Current boundaries

- The current vertical slice has one trusted Component Pack and one Host Design Registry. Additional packs and Figma mappings remain later work.
- One provider is supported per Cordis context.
- Components are declarative and renderer-owned; arbitrary HTML, CSS, JavaScript, and remote code are rejected by design.
