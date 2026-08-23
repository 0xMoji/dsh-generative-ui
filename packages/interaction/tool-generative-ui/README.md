# @deepseek-ai/dsh-tool-generative-ui

English | [中文](README.zh.md)

Model-facing Consumer for @deepseek-ai/dsh-generative-ui. It registers ui_catalog, ui_present, ui_update, and ui_close when a developer composes this package into an Agent preset.

The tools accept GenUI Protocol 0.1 declarative Surfaces, never executable markup. `ui_catalog` gives the Agent a compact capability projection; `ui_present` commits a Surface and later interactions arrive through the ordinary Agent input path. It is deliberately not mounted by the global tool package: selecting this capability is a developer/preset decision.

## Model Experience

The Agent can choose a structured review, form, table, or approval surface when text is not the best interaction. The UI response returns as ordinary tool-result JSON, so the next Agent step can interpret it without DOM inspection.

#### KV Cache effect

The tool's arguments and result are turn-local; no direct cache invalidation.

## Known Limitations and Deferred Work

The current vertical slice uses one trusted Component Pack. The Agent still chooses the component tree at runtime; evaluation scenarios are inputs, not page templates.
