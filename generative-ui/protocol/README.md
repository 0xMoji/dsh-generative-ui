# Generative UI Protocol 0.1

English | [中文](README.zh.md)

This directory owns the framework-neutral wire contract for interactive Agent UI. DSH adapters consume this contract; renderers and domain packs do not define a second protocol.

## Closed loop

The protocol models one complete path:

```text
Agent tool call
  -> SurfaceSpec
  -> Host validation and revision assignment
  -> Client render
  -> semantic UiInteraction
  -> Host validation and idempotency check
  -> Agent input / tool result
```

`UiInteraction` is semantic. It identifies the surface, component, action, committed revision, and validated payload. The Agent never needs a screenshot, DOM selector, or renderer-specific event.

## Files

- `schemas/surface.schema.json` — declarative component tree, state, actions, presentation, and fallback.
- `schemas/interaction.schema.json` — user action submitted to the Host for Agent consumption.
- `schemas/patch.schema.json` — revisioned Host or Agent update to an existing surface.
- `schemas/receipt.schema.json` — Host acknowledgement for accepted, duplicate, stale, or rejected interactions.
- `fixtures/expense-review.surface.json` — accounting lighthouse surface.
- `fixtures/expense-review.interaction.json` — semantic approval interaction for that surface.
- `fixtures/expense-review.patch.json` — a revisioned state update after approval.

## DSH mapping

The first DSH adapter maps `SurfaceSpec` to the arguments of the model-visible `ui_present` tool and maps `UiInteraction` to the pending interaction response for that tool call. The adapter may use DSH's existing Tool presentation and pending-wait transport, but the wire fields remain owned here.

The adapter must preserve these properties:

- the Host validates every model-produced surface before rendering;
- the Client submits only allowlisted component and action values;
- local draft changes do not become Agent input;
- an accepted interaction is represented by the Agent-visible tool result or a durable session event;
- a stale or duplicate interaction never executes the business action twice;
- the fallback remains usable when the renderer or component pack is unavailable.

## Versioning

`protocol_version` is required on every persisted object. `revision` belongs to the Host-owned surface instance and increases only after an accepted state transition. `event_id` and `idempotency_key` are distinct: the former identifies an emitted interaction, while the latter deduplicates retries of the same user action.

The JSON Schemas are the source of truth for field presence and value domains. DSH adapters add domain validation, permission checks, action capability checks, and business-tool authorization at their own execution boundary.
