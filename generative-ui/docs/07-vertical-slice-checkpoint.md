# Vertical-slice checkpoint

This checkpoint is the first point where a human can evaluate the product in
DSH instead of only reading protocol tests.

## What is now runnable

1. The developer composes the optional Generative UI bundle into a DSH Web
   profile.
2. The Agent sees `ui_catalog`, `ui_present`, `ui_update`, and `ui_close`.
3. The Agent can choose inline or workspace placement and compose an ordinary
   declarative Surface from the trusted Component Pack.
4. The Host validates the pack/version, node grammar, children, props, action
   references, release binding, limits, and text fallback before commit.
5. The browser renders the committed Surface with the active Modern, Minimal,
   or Bold profile directly in the `ui_present` conversation row. Workspace
   Surfaces are also available in the conversation Workspace view, so the
   generated page is not hidden in a separate tab.
6. Input and Select values remain local until an action is submitted; the
   resulting semantic interaction enters the durable Session Event and Agent
   Inbox path exactly once.
7. `ui_update` produces a durable revision and `ui_close` retires the Surface
   without deleting transcript history.
8. Management Studio can edit bounded style values, choose component variants,
   inspect the categorized Component Pack, click a component for an isolated
   preview, and use the same `GenerativeSurface` renderer as production.
9. The local `generative-ui-design` Settings namespace restores the active
   profile, draft, and version history after a cold DSH process. The Host also
   accepts the legacy `office@0.1` spelling and early `ui_present` argument
   envelopes so historical calls do not collapse to a blank generic row.

## Human checkpoint

Use a Web profile with the optional bundle enabled and ask the Agent for:

- an accounting monthly-close review with metrics, chart, evidence, table, and
  approval;
- a wealth allocation comparison with a rebalance decision;
- an assistant planner that collects missing constraints before confirmation.

The scenario files under `generative-ui/evaluation/` are task intents for
repeatable evaluation. They are not page recipes: the model still chooses the
component tree at runtime.

## Evidence recorded before this checkpoint

- the selected GenUI/Host/client regression set passes the focused Surface and
  design-service tests, with the exact count recorded by the current test run;
- the protocol fixture validator passes all 4 schemas and 4 fixtures;
- TypeScript build passes for the interaction, tool, Host, runtime, and client
  packages;
- the actual Host and browser bundles were rebuilt after the latest changes;
- an independent peer review was run after Phase 2 implementation. Its valid
  findings were fixed or explicitly kept as post-checkpoint production work.

## Deliberate boundary

This is a Phase 3 vertical slice, not the final production-scale evaluation
gate. The remaining work includes persisted Design Registry artifacts,
multi-pack capability retrieval, full visual regression and automated
accessibility audits, 30-scenario model evaluation, and hosted release
distribution. Those do not block this human checkpoint because they do not
change the core question being tested here: can an Agent autonomously compose
a coherent, styled, interactive Surface and receive its interaction back?
