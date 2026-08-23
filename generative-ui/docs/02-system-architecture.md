# System Architecture

## 1. Architecture summary

Generative UI is one installable Harness capability composed from a small Agent tool surface, a renderer-neutral protocol, a durable Surface runtime, independent component and style registries, a constrained composition engine, production renderers, a Figma import pipeline, and a feature-owned Management Studio.

```mermaid
flowchart TD
    Developer[Harness App Developer] --> AppConfig[App UI Configuration]
    Designer[Designer or App Builder] --> Studio[Management Studio]
    Figma[Figma official sources] --> Importer[Figma Import Service]
    Mapping[Signed Mapping Definitions] --> Importer
    Importer --> Components[Component Registry]
    Studio --> ConfigStore[Versioned GenUI Artifact Store]
    ConfigStore --> Profile[Published Design Profile]
    ConfigStore --> Release[Immutable App UI Release]
    AppConfig --> Components
    AppConfig --> Styles[Style Registry]
    Agent[Agent Loop] --> Tools[GenUI Agent Tools]
    Tools --> Runtime[GenUI Runtime]
    Components --> Runtime
    Runtime --> Composer[Composition Engine]
    Composer --> Events[Session Event Log]
    Events --> Projection[Surface Projection]
    Projection --> Shell[Conversation and Workspace Shell]
    Shell --> Renderer[Renderer Adapter]
    Components --> Renderer
    Styles --> Resolver[Profile Resolver]
    Profile --> Resolver
    Release --> Runtime
    Resolver --> Renderer
    Renderer --> Runtime
    Runtime --> Policy[Harness Policy and Approval]
    Policy --> Business[Business Tools and Services]
```

The Agent controls semantic intent, information hierarchy, component selection, content, bindings, and declared actions. The app controls installed capabilities, placements, visual profile, business bindings, and policy. The composition engine turns a valid semantic tree into a safe responsive plan. The renderer combines that plan with the resolved visual profile. No one layer owns all four decisions.

## 2. Architectural layers

### 2.1 Host integration

The Host supplies an opaque app scope, session runtime, plugin lifecycle, permissions, credential references, persistence adapters, and the binding from that app scope to an active App UI Release. DSH implements this role with an installable bundle and Profile-scoped adapters. Complete Harness packaging, hosting, distribution, and Marketplace operation are separate application-platform concerns.

### 2.2 Harness application

The Harness application owns the configured Agent, sessions, tools, skills, workflows, memory, permissions, placement policy, and an active immutable App UI Release. The release atomically identifies component builds, Design Profile, Mapping Revision, renderer, composition grammar, GenUI-facing business-action bindings, fallback, and GenUI policy. It is a UI configuration artifact, not a package of the complete Harness application.

### 2.3 Agent consumer

The Agent consumer exposes the target tool set `ui_catalog`, `ui_present`, `ui_update`, and `ui_close`. It projects compact component capabilities only when useful and converts accepted semantic interactions into ordinary Agent input. It does not place renderer implementations, complete schemas, design tokens, or Figma documents in model context.

### 2.4 Generative UI runtime

The runtime validates and normalizes Surface specifications, commits revisions, writes typed session events, derives Surface projections, validates and deduplicates interactions, applies typed patches, negotiates client capabilities, and produces fallbacks. It does not execute business operations outside the Harness tool and policy path.

For a tool-facing interaction, acceptance and durable dispatch intent form one crash-consistent operation. The Host records an interaction-to-command correlation and a command or outbox record before a worker can invoke the business tool. Each binding declares delivery semantics. An `idempotent` binding requires the business service to durably deduplicate the supplied key, so restart may replay an unsettled command. An `at-most-once` binding is never automatically retried after dispatch begins; a crash before a durable result produces `outcome_unknown` and requires a declared reconciliation or operator path. A binding without either contract cannot be exposed as a direct UI tool action.

The target durable event contract is:

| Event | Meaning |
|---|---|
| `ui/surface-created` | A validated Surface revision was committed |
| `ui/surface-updated` | A typed patch produced a new committed revision |
| `ui/surface-closed` | A Surface was settled or retired without deleting history |
| `ui/interaction` | A validated user or system semantic action was accepted |

An out-of-tree DSH bundle cannot add required types to the build-generated Session event catalog. A conforming DSH Host therefore provides a versioned Plugin Session Event Registry and append API. GenUI registers its namespaced event descriptors, payload schemas, data versions, migrations, and projection owner; registration returns a descriptor-bound typed appender that validates the durable boundary without widening core `SessionEventMap`. External events are persisted with `ignorable: true`; uninstalling GenUI must leave the core transcript readable. For a model-visible interaction, the API crash-consistently accepts the extension fact and its correlated durable Agent Inbox insertion as one operation, updates the Inbox projection, and schedules at most one Agent wake-up. In DSH this standard path persists `agent/inbox/spliced`; the Agent loop later claims it and emits `user/message` inside the step. Restart cannot retain only one side or activate twice. Every Surface also has a functional fallback in the standard transcript or tool result, so ignoring GenUI events cannot change core conversation meaning. A plugin that requires an unknown event to reinterpret core history must ship that event in the Harness build rather than use the external registry.

The Surface Store is a projection over the Session Log rather than an unrelated in-memory database. Business data remains authoritative in business services.

### 2.5 Component registry

The Component Registry resolves semantic contracts and trusted renderer implementations from pinned Component Packs. Every component has a schema, state and event contract, allowed children, layout behavior, fallbacks, accessibility requirements, deterministic fixtures, compatibility metadata, and tests.

### 2.6 Composition engine

The composition engine validates and normalizes the Agent-authored tree against a Host-owned grammar. The grammar provides responsive primitives and rules for hierarchy, nesting, region count, content density, breakpoints, overflow, focus order, and complexity budgets. It may repair deterministic layout details but cannot invent business content, actions, or hidden workflow.

This engine is what makes autonomous composition practical without a human-maintained catalog of complete pages. It is internal runtime infrastructure, not a designer-managed artifact.

### 2.7 Style registry and profile resolver

The Style Registry resolves cross-domain presets, semantic token schemas, component variant mappings, editor metadata, assets, compatibility, and migrations from Style Packs. The profile resolver combines the selected Style Pack with the immutable app-scoped Design Profile and returns a validated renderer configuration.

### 2.8 Host shell and renderer

The Host shell places committed Surfaces in `inline` or `workspace` according to the request, client capability, and app policy. In DSH, the committed Surface is rendered by the `ui_present` conversation tool view for both placements, while `workspace` additionally contributes to the existing `conversation.view` extension point. This keeps a generated page visible at the point where the Agent presented it and also gives the user a persistent workspace view; it is not a second application runtime.

The renderer owns accessibility, responsive rendering, profile application, optimistic local interaction, input state, visualization, and event delivery. It cannot authorize a business action. The initial web renderer uses `json-render` behind `RendererAdapter` with a curated React component implementation, while the persisted protocol remains renderer-neutral.

### 2.9 Figma import

The import service accepts only Figma-authorized sources, detects each source's available capabilities, and normalizes supported design metadata into an internal candidate model. Code Connect may provide identity and property-mapping evidence, but it grants no runtime trust.

A developer-reviewed and signed Mapping Definition may map one Figma component identity and presentation properties to an installed Component Pack contract. It cannot map actions, tool bindings, navigation URLs, payload schemas, credentials, or permissions. The Importer and Host resolve an import against pinned definitions and component builds to create an immutable Mapping Revision; a designer may only reference that revision from a draft. Unmapped nodes stay preview-only. Figma prototype reactions can suggest local preview behavior but never create Agent events, tool bindings, approval behavior, or business authority.

### 2.10 Management

Management Studio exposes app status, Style Presets, bounded token controls, Component Libraries, real production previews, Figma imports and mappings, draft validation, publish-and-apply, version history, and rollback. A dedicated admin API enforces developer-defined bounds and persists app-scoped configuration. Management state never becomes session or model state.

### 2.11 Host adapter contract

`GenUIHostAdapter` is a versioned capability contract. Version 1 requires an opaque stable app scope, Plugin Session Event Registry and append API, GenUI artifact and activation stores, the durable Agent Inbox bridge, tool and approval routing, credential references, and `inline` placement. It negotiates optional capabilities such as `workspace`, Figma OAuth, shared-role authorization, and hosted storage. A capability that an App UI Release lists in its placements or feature pins becomes required for activating that release; otherwise the release must declare an explicit compatible fallback. The aggregate bundle fails at activation with a concrete compatibility error when a required capability or protocol version is absent; it does not silently fall back to machine-global state or volatile events.

## 3. Required data paths

### 3.1 Agent to UI

The Agent retrieves a compact catalog when needed and calls `ui_present`, `ui_update`, or `ui_close`. Create requests carry an idempotency key and optional logical Surface key; the Host assigns the canonical Surface id and returns the original receipt for an identical retry. The Host validates component types, props, children, bindings, actions, placement, revision, limits, and policy before appending a session event. The client renders only committed projections.

### 3.2 UI to Agent

The user performs a meaningful action. The client submits a typed `ui_interaction`. The Host verifies the Surface and revision, validates the payload, and enforces idempotency. An Agent action appends a durable event before projection. A tool action atomically records the accepted interaction and durable command intent, then a worker follows the binding's declared idempotent-replay or at-most-once outcome-unknown policy through the normal Harness approval and tool lifecycle.

### 3.3 Business state to UI

Business tool results update a Surface through a new declarative tree or typed patch. The Surface stores enough display state for restoration but is not a second ledger, portfolio, calendar, CRM, or document database.

### 3.4 Designer to production configuration

Studio edits an app-scoped draft in the GenUI artifact store and previews it through the production renderer. Saving affects only that draft. The Importer and Host create an immutable Mapping Revision after import and mapping validation; the designer only references it. Validation produces a digest for exact draft and import revisions. Publishing creates an immutable Design Profile. Applying creates a new immutable App UI Release and atomically updates the Host-owned activation record for the selected app scope. It never mutates an existing release. A future complete Harness App Release may pin the App UI Release id and digest directly instead of following a mutable activation record.

### 3.5 Figma to trusted runtime

A Figma plugin transfer, OAuth-authorized URL fetch, or official REST-format JSON upload creates an import revision. A source capability matrix records which metadata, node, variable, asset, and sync features were actually available. The pipeline extracts candidates, resolves signed Mapping Definitions into a Mapping Revision, validates assets and tokens, and generates previews. Importing and syncing never mutate the active App UI Release; activation is a separate reviewed operation.

## 4. State ownership

| State | Source of truth | Persistence |
|---|---|---|
| Conversation and activations | Harness Session Runtime | Durable |
| Business entities and transactions | Business service or tool | Domain-defined |
| Surface revisions and interactions | Harness Session Log | Durable and auditable |
| Surface query state | GenUI projection from Session Log | Rebuildable |
| Draft input, sort, expansion, selected tab | Client | Ephemeral or client-local |
| Permissions and approvals | Harness policy system | Durable and auditable |
| Component, profile, Mapping Revision, renderer, grammar, binding, and policy pins | App UI Release | Immutable |
| App UI Releases | GenUI artifact store | Immutable and content-addressed |
| App-scope activation record | Host adapter over the GenUI artifact store | Mutable only through authorization, expected revision, and audit controls |
| Design Profile drafts and versions | GenUI artifact store; local DSH vertical slice uses the namespaced Settings adapter until the artifact adapter lands | Durable and versioned |
| Figma imports, Mapping Definitions and Revisions, and sync history | GenUI artifact store | Durable, signed where trusted, and versioned |
| Local Studio preferences | DSH Settings or client preferences | User-scoped |

## 5. Render resolution

A Surface does not carry arbitrary visual values or a complete Design Profile. The Host resolves:

```text
new Surface: Host app scope and activation record
restored Surface: event-recorded app scope and App UI Release digest
future packaged App: Harness App Release pin
  + immutable App UI Release
  + component-library builds
  + design-profile version
  + Mapping Revision
  + renderer and grammar versions
  + client capability, locale, color mode, and viewport
  → validated composition plan and renderer configuration
```

The Host consults activation only when the configured session or per-Surface pin policy selects a new release. Updates, interactions, reconnect, and restore resolve the binding recorded on the Surface. The Agent may request only allowlisted semantic intents such as emphasis or compact data density. The profile maps those intents to concrete variants and tokens. Style remains stable across Agent turns and stays out of model context.

## 6. DSH integration

DeepSeek Harness is the first Host implementation, not the canonical GenUI protocol.

### 6.1 Installable bundle

The user-facing install unit is an aggregate package such as `@deepseek-ai/dsh-generative-ui-bundle`. Its bundle patch mounts the runtime, Agent consumer, registries, trusted starter packs, Host bridge, web renderer, workspace contribution, admin service, and Studio entry point. Internal packages remain independently testable, while install, upgrade, disable, and removal remain one plugin lifecycle.

### 6.2 Host adapter

The DSH adapter registers tools through the existing tool extension path, registers GenUI extension events through the Plugin Session Event Registry, derives projections through session infrastructure, enforces permissions through Harness policy, renders inline transcript attachments, and contributes a workspace through `conversation.view`.

Profile initialization writes an immutable opaque `dsh.profile.id` alongside the ordered bundle list. Before any plugin row mounts, the DSH launcher provides a versioned `DshProfileContext` containing branded `profileId` and `appScopeId` plus the display-only `profileName`; no filesystem path participates in portable identity. `app_scope_id` is the canonical persisted and runtime field name, and the GenUI DSH adapter passes it to every shared artifact and admin operation. A missing, malformed, or locally duplicated id fails loudly; a copied Profile must receive a new id through Host tooling before it boots. The adapter never derives shared identity from the current working directory or stores app-owned configuration in machine-wide user settings.

DSH must also provide the Plugin Session Event Registry and external append API described above before GenUI can satisfy the durable Surface contract as a bundle installed through `dsh plugin add`. These Profile Context and event-extension services are Phase 0 Harness prerequisites, not private workarounds inside the GenUI package.

The existing `settings.plugins.tab` extension is appropriate for bundle health, active configuration, and launching Studio. The current DSH implementation uses that tab as a visual Management Studio with bilingual styles, categorized component previews, and the production renderer; a richer management experience can move to a dedicated app-level view when the Host exposes one without changing the Studio API or artifact model.

## 7. Future Harness release compatibility

GenUI does not build, host, distribute, or publish complete Harness Apps. It preserves that future option through a narrow portability contract:

- every shared artifact belongs to an opaque Host-provided app scope rather than a machine-wide singleton;
- every published App UI Release is immutable, content-addressed, and resolves exact component, profile, mapping, renderer, grammar, binding, and policy compatibility identities;
- artifacts contain managed asset and credential references rather than secrets, development-machine paths, or loopback-only addresses;
- storage, app-scope resolution, authorization, and activation are Host adapters rather than assumptions inside the Surface protocol or renderer;
- schema versions and migrations allow a future Harness App Release to pin an App UI Release id and digest and reproduce the same renderer inputs.

A hosted or per-customer Harness distribution can therefore replace local adapters and pin the same artifacts without changing Agent tools, Surface events, component contracts, or renderer behavior. Multi-tenant services, complete App packaging, deployment, distribution, and Marketplace workflows remain outside the GenUI roadmap.

## 8. Security and failure behavior

Every runtime or admin write carries the relevant Host app scope, actor or local operator identity, expected revision, and idempotency fields. The Host validates scope, capability, compatibility, schemas, payload size, depth, placement, profile bounds, asset provenance, accessibility constraints, locked fields, and action authority.

Executable Component Packs require developer packaging, dependency review, signatures, and Host package policy. Mapping Definitions are signed developer-owned declarative contracts; Mapping Revisions are immutable Importer and Host outputs that designers may reference but not author. Figma imports, visual profiles, mappings, and Surface specifications cannot contain scripts, event handlers, remote stylesheets, unrestricted URLs, credentials, action bindings, permissions, or new tool references. If any component, mapping, profile, renderer, or client capability cannot resolve safely, the Host falls back to trusted compatible UI or functional text.

## 9. Architecture acceptance criteria

- A multi-region accounting, wealth-management, or assistant Surface is composed autonomously and renders as one coherent responsive workspace without a human-authored page template.
- Every model-visible Surface and interaction is reconstructable from typed session events.
- A GenUI bundle installed out of tree can register and append its extension events, and uninstalling it leaves the standard transcript and functional fallbacks readable.
- Local interactions do not grow model context; meaningful interactions arrive as compact semantic deltas.
- Studio and end-user rendering resolve identical fixtures through the same component registry, profile resolver, and renderer.
- Save, validate, publish, apply, and rollback have distinct visible effects and auditable results; apply never mutates an App UI Release.
- Figma import records per-source capabilities, preserves source and version identity, resolves only signed Mapping Definitions to trusted runtime components, and leaves unsupported nodes preview-only.
- Accepted tool actions survive crashes through durable command correlation; idempotent bindings replay without duplicate effects, while at-most-once bindings stop in auditable `outcome_unknown` until reconciliation.
- The same App UI Release resolves identically through two clean Host adapter instances and contains no secret, development-machine path, or loopback-only dependency.
- Every Surface restores against its recorded app scope and App UI Release digest; a missing release produces explicit migration or text fallback rather than reinterpretation through current activation.
- Invalid combinations fail closed to a trusted profile or text fallback.
