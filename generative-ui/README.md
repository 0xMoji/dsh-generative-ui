# DSH Generative UI

DSH Generative UI is an optional Harness capability for agent-directed,
declarative, interactive surfaces.

The Agent does not emit arbitrary HTML, CSS, JavaScript, or unrestricted URLs.
It discovers a compact component catalog and emits a validated semantic Surface
through `ui_catalog`, `ui_present`, `ui_update`, and `ui_close`. DSH validates,
persists, places, and renders the Surface with the active Component Pack and
Design Profile. User actions and form values return through typed session
events and become ordinary Agent input or approved business-tool work.

## Repository scope

This feature is intentionally published as a DSH integration branch rather
than as a standalone UI library. The runtime depends on DSH session, Agent,
API proxy, plugin, settings, and web-shell contracts.

Included:

- renderer-neutral protocol and service definition;
- Agent-facing Generative UI tools and interaction bridge;
- Host validation, durable Surface projection, and replay support;
- trusted Component Pack and Style/Design Registry contracts;
- React conversation renderer and workspace adapter;
- Generative UI bundle and Settings → Plugins management entry;
- protocol fixtures, unit tests, evaluation scenarios, and architecture docs.

Excluded from source control:

- local `.dsh` state and credentials;
- local demo storage;
- accounting acceptance materials and generated screenshots;
- hosted distribution, Marketplace, and complete Harness App packaging.

## Local development

From the DSH repository root:

```powershell
pnpm install
pnpm dsh web --port 3108
```

The optional bundle is mounted by the profile patch in
`packages/bundle/generative-ui/cordis.patch.yml`. The demo patch is kept in
`generative-ui/web-demo.patch.yml`.

## Verification

The feature's focused checks are:

```powershell
pnpm exec vitest run packages/client/ui-generative-ui/tests/surface.client.spec.tsx
pnpm exec vitest run packages/interaction/generative-ui/tests/generative-ui.spec.ts
pnpm exec tsc -b packages/interaction/generative-ui/tsconfig.json
pnpm --filter @deepseek-ai/dsh-client-ui-generative-ui bundle
```

## Architecture

See [`AGENTS.md`](./AGENTS.md) for the canonical implementation rules and
[`docs/02-system-architecture.md`](./docs/02-system-architecture.md) for the
runtime, protocol, persistence, renderer, style, and future Harness App
release boundaries.
