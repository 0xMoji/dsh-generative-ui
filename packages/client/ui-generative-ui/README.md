# @deepseek-ai/dsh-client-ui-generative-ui

English | [中文](README.zh.md)

Optional Web renderer for the durable Generative UI Surface. Compose it together with @deepseek-ai/dsh-client-ui-tool to render `ui_present` and subsequent Surface revisions.

The production baseline renderer supports layout, metric, progress, line/bar/area charts, tables, forms, inputs, filters, status, evidence, approval, loading, empty, error, and action primitives. Modern, Minimal, and Bold profiles are applied through trusted semantic tokens. Unknown nodes degrade to a visible text fallback. It renders a declarative tree with React elements only; model-authored HTML, CSS, JavaScript, and URLs are not interpreted.

Every action is converted into a typed UiInteraction and sent through `generativeUi.interact`. Host validation remains authoritative for session, surface, revision, action membership, and response shape. The same renderer is used by the Management preview.

## Model Experience

The surface appears inside the conversation while the tool is pending. When the user clicks an action, the pending tool resolves and the Agent continues with the semantic event JSON.

#### KV Cache effect

No direct effect. The renderer is client-only and sends no prompt text by itself.

## Current boundaries

- The first vertical slice uses inline and workspace placement; side_panel and modal remain compatibility vocabulary.
- Component packs and Figma mappings are trusted release inputs, not model-authored runtime code.
