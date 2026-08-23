# Interaction and Context Contract

## 1. Central contract

The defining capability is a closed semantic loop:

```text
Agent intent
  → declarative Surface
  → Host validation and session-event commit
  → client rendering
  → user semantic action
  → typed ui_interaction
  → Host validation and durable event
  → Agent input or authorized tool
  → text, tool result, or Surface update
```

The Agent does not recognize UI from screenshots or DOM inspection. The renderer already knows component identity, state binding, action identity, and payload schema, so it emits typed semantic events.

## 2. Target model-visible tools

### 2.1 `ui_catalog`

`ui_catalog` retrieves a compact, task-relevant capability subset rather than placing the full registry in every prompt. Inputs may include intent, desired placement, required capabilities, and result limit. Results contain component type, short description, key props, allowed children, action kinds, semantic variants, and compatibility identity.

The Host may also project a very small always-on summary so the Agent knows rich UI exists. Detailed schemas remain retrieval-based.

### 2.2 `ui_present`

`ui_present` creates a committed Surface. Required inputs include protocol version, creation `idempotency_key`, optional Agent-stable logical `surface_key`, purpose, requested placement, root semantic tree, initial committed state where required, declared actions, and functional fallback. The Host assigns the canonical `surface_id` and resolves the app scope and App UI Release; the Agent cannot select either.

The call returns after validation and commit:

```json
{
  "surface_id": "reconcile",
  "surface_key": "reconcile-current",
  "revision": 1,
  "status": "committed",
  "placement": "workspace",
  "app_scope_id": "appscope_01",
  "app_ui_release": {
    "release_id": "ui-release-12",
    "digest": "sha256:..."
  }
}
```

The tool must not remain blocked until the first user interaction. User interaction is a later session input, which allows multiple Surfaces, reconnection, updates, and normal Agent scheduling. Retrying the same idempotency key and identical request returns the original receipt. Reusing a key with different content returns a conflict. A network timeout is recovered by retrying the same key; no separate state query is required.

### 2.3 `ui_update`

`ui_update` applies typed operations to a committed Surface and requires `surface_id`, `base_revision`, and an idempotency key. The first protocol may allow full validated replacement plus a small patch vocabulary; it should not adopt unrestricted JSON Patch before schema and conflict behavior are specified.

### 2.4 `ui_close`

`ui_close` settles or retires a Surface with a reason and optional final summary. Closing removes it from active projection but never deletes session history.

### 2.5 State reads

A separate model-visible state-read tool is disabled by default. The Agent should receive accepted interaction deltas and business results rather than repeatedly fetching the complete Surface. Add a read only for a demonstrated case that session projection cannot satisfy.

## 3. Host-to-Agent interaction

`ui_interaction` is a Host event, not a model-callable tool. DSH persists it as a registered ignorable plugin event; when it is model-visible, the Host crash-consistently commits the correlated durable Agent Inbox insertion, updates the Inbox projection, and schedules one wake-up in the same acceptance operation. A representative accepted event is:

```json
{
  "protocol_version": "0.1",
  "event_id": "uievt_01",
  "idempotency_key": "session_7:reconcile:4:approve:01",
  "surface_id": "reconcile",
  "surface_revision": 4,
  "app_scope_id": "appscope_01",
  "app_ui_release": {
    "release_id": "ui-release-12",
    "digest": "sha256:..."
  },
  "component_id": "approve-button",
  "action_id": "approve_matches",
  "action_kind": "agent",
  "payload": {
    "selected_match_ids": ["m_12", "m_18"],
    "comment": "Evidence reviewed"
  },
  "state_delta": {
    "selected_match_ids": ["m_12", "m_18"]
  },
  "source": "user"
}
```

The Host derives app scope and release identity from the committed Surface rather than trusting client fields. It verifies session scope, Surface identity, bound release, current or accepted base revision, component and action declaration, payload schema, policy, idempotency, and size limits before appending the event. The Agent receives a compact projection such as:

```text
Surface reconciliation@4: user submitted approve_matches.
Selected match ids: m_12, m_18.
Comment: Evidence reviewed.
```

## 4. Interaction routing

| Kind | Examples | Session log | Agent | Authority |
|---|---|---:|---:|---|
| `local` | sort cached rows, expand, switch tab, hover, viewport change | No | No | Component contract |
| `agent` | submit form, choose option, request refinement, confirm intent | Yes | Yes | Session input policy |
| `tool` | search ledger, create draft, send email, post transaction | Yes | Usually after result | Harness tool permissions and approvals |
| `navigation` | open an approved app route or link | Policy-dependent | No | Host navigation policy |

A UI confirmation never authorizes a sensitive operation by itself. A tool action references an app-declared action binding. Accepting it atomically persists the interaction and a command or outbox record keyed by the interaction id; only then may a worker map the binding to an installed business tool and enter normal permission, approval, execution, and audit handling.

Every direct tool binding declares one delivery contract:

- `idempotent`: the target business service durably deduplicates the supplied key and returns the prior result, so restart may replay an unsettled command;
- `at-most-once`: the Host never automatically retries after dispatch begins; if a crash leaves no durable result, the action becomes `outcome_unknown` and a declared status query, reconciliation workflow, or operator decision must settle it.

A tool without either contract cannot be bound to a direct UI `tool` action. The projection exposes queued, approval-required, running, succeeded, denied, failed, and outcome-unknown states. Outbox durability prevents a lost command; only the declared business contract determines whether replay is safe.

## 5. Surface state and event model

```mermaid
stateDiagram-v2
    [*] --> Proposed
    Proposed --> Rejected: validation failure
    Proposed --> Active: surface-created committed
    Active --> Active: surface-updated committed
    Active --> Active: local interaction
    Active --> Active: accepted agent or tool interaction
    Active --> Settled: surface-closed
    Active --> Failed: unrecoverable render failure
    Failed --> Settled: fallback shown
```

The session log stores immutable facts. `ui/surface-created` records the Host-assigned app scope reference and exact App UI Release id and digest used for validation and rendering. The Surface projection folds those facts into the current active state, and every update and interaction inherits and verifies that binding. Only committed revisions accept meaningful interactions. A user event does not implicitly close or remove the Surface; the Agent or Host must explicitly update or close it.

## 6. Draft and committed state

Draft state includes keystrokes, focus, hover, partially edited values, temporary selections, expansion, scroll, and cached sorting. It remains client-local by default. Components may persist a draft only under explicit app and privacy policy.

Committed state includes a submitted form, confirmed choice, accepted edit, approval decision, or tool result. The client sends the smallest schema-valid delta required by the action. It must not send the full component tree or full input state on every interaction.

## 7. Placement and autonomous composition

Placement is a Host presentation request, not visual styling. `inline` is appropriate for a focused interaction anchored to the transcript. `workspace` is appropriate for a dashboard, review experience, comparison, planner, or multi-region flow.

The Agent supplies a semantic component tree. The Host validates it against installed component schemas and a composition grammar that controls layout primitives, allowed children, responsive behavior, depth, width, density, and complexity. The Agent can select regions and hierarchy but cannot emit arbitrary coordinates, CSS, breakpoints, hidden handlers, or visual tokens.

Every workspace Surface remains anchored to a conversation event and uses the same `ui_interaction` path. Opening a workspace does not create an independent Agent or bypass session, policy, approval, or context rules.

## 8. Surface specification skeleton

```json
{
  "protocol_version": "0.1",
  "idempotency_key": "session_7:present:expense-review:01",
  "surface_key": "expense-review",
  "purpose": "Review extracted expense",
  "presentation": {
    "placement": "inline",
    "closeable": false
  },
  "root": {
    "type": "Stack",
    "id": "review-layout",
    "props": {
      "gap": "section"
    },
    "children": [
      {
        "type": "KeyValueList",
        "id": "expense-details",
        "props": {
          "items": [
            {"label": "Merchant", "value": "Example Hotel"},
            {"label": "Amount", "value": "CNY 820"},
            {"label": "Category", "value": "Travel"}
          ]
        }
      },
      {
        "type": "ActionBar",
        "id": "review-actions",
        "props": {},
        "children": [
          {
            "type": "Button",
            "id": "accept-button",
            "props": {"label": "Accept correction"},
            "action_id": "accept"
          }
        ]
      }
    ]
  },
  "actions": [
    {
      "id": "accept",
      "kind": "agent",
      "event": "expense.review.accept",
      "payload_schema": {
        "type": "object",
        "properties": {
          "decision": {"const": "accept"}
        },
        "required": ["decision"]
      }
    }
  ],
  "fallback": {
    "text": "Review expense: Example Hotel, CNY 820, Travel. Reply accept or provide corrections."
  }
}
```

The model-authored request contains no Design Profile, app scope, App UI Release, raw style-token field, executable code, or Figma node tree. Semantic variants are allowlisted component props resolved by the Host-pinned release.

## 9. Revision, ordering, and idempotency

- Every committed Surface has a Host-assigned canonical id and monotonically increasing revision.
- Every created Surface is durably bound to one Host app scope reference and exact App UI Release id and digest. Updates and interactions cannot change that identity.
- Every create request has an idempotency key. Identical retries return the original receipt; payload mismatch returns conflict.
- Updates and interactions identify the revision they were based on.
- Stale non-commutative changes are rejected with the latest revision.
- Every committed interaction and tool-facing action has an idempotency key.
- Duplicate delivery returns the original accepted result and does not append a duplicate semantic fact.
- A tool-facing interaction and its durable command intent share one correlation id and crash-consistent acceptance boundary.
- Direct tool bindings declare `idempotent` or `at-most-once` delivery. Automatic replay is permitted only for the former; ambiguous delivery of the latter settles as `outcome_unknown`.
- Server ordering and timestamps are authoritative; client timestamps are informational.

## 10. Streaming behavior

The client may display a non-interactive skeleton while tool arguments or content stream. It must not activate Agent-proposed actions before Host validation and event commit.

After commit, updates may stream only when each operation is independently valid, revisioned, and recoverable. Broken partial trees must never become trusted interactive UI.

## 11. Capability negotiation

A compact capability summary can take this form:

```json
{
  "rich_ui": true,
  "protocols": ["0.1"],
  "placements": ["inline", "workspace"],
  "component_libraries": {
    "app.primary": "4"
  },
  "supported_actions": ["local", "agent", "tool", "navigation"],
  "catalog_tool": "ui_catalog"
}
```

The summary excludes CSS, token values, complete schemas, component source, Figma data, and Studio configuration. If a required capability is unavailable, the Agent uses functional text fallback instead of inventing an unsupported component.

## 12. Failure and fallback

| Failure | Required behavior |
|---|---|
| Invalid Surface | Concise validation error; one bounded Agent repair; then fallback |
| Unknown component | Reject commit and show functional fallback |
| Stale event | Reject with latest revision |
| Duplicate event | Return original accepted result |
| Renderer error | Isolate Surface, preserve conversation, show fallback |
| Tool denied | Record denied result and show a safe explanation |
| Disconnect | Rebuild committed projection and reconcile pending delivery |
| Unsupported client | Use text or Markdown workflow |

## 13. Fork and compaction

- Session forks derive compatible active Surface projections from copied session events and preserve source audit references.
- Interactions after a fork belong only to the forked session.
- Conversation compaction may summarize Surface history for the model but cannot delete persisted Surface or interaction events.
- The Host declares `pin-at-session-start` or `pin-per-surface` activation policy. The first policy durably binds the session before its first Surface; the second resolves activation for each new Surface. Both policies record the exact release on every created Surface, and restoration never follows the latest activation record implicitly.
- App, component, profile, or renderer upgrades do not reinterpret old revisions without an explicit migration that records a new release binding and revision.
- If the bound release cannot be resolved or migrated, the Host renders the persisted functional text fallback and marks rich interaction unavailable; it never substitutes the currently active release silently.
