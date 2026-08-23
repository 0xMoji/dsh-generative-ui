# Component, Figma Import, and Plugin Model

## 1. Plugin positioning

Generative UI is selected by a Harness App developer as one capability. Enabling it adds a small Agent tool surface, durable runtime, Component and Style registries, a constrained composition engine, renderer and workspace adapters, app UI policy, Figma import services, Management Studio, and an admin API.

The product may ship a trusted default bundle. Developers can add reviewed organization or app-private Component Packs and Style Packs while preserving one install, upgrade, disable, and removal lifecycle for the capability.

## 2. Package and artifact types

### 2.1 Runtime plugin

Provides Agent tools, protocol validation, registered ignorable Session extension events, Surface projection, interaction routing, context projection, placement negotiation, fallback, and Host adapters. An out-of-tree runtime uses the versioned Host event registry and append API rather than assuming its event types joined the DSH build-generated catalog. Only one runtime owns a GenUI protocol and session path unless an explicit orchestration layer exists.

### 2.2 Component Pack

Provides model-described, schema-defined semantic components, typed states and events, trusted renderer implementations, deterministic fixtures, accessibility behavior, fallbacks, compatibility, and migrations. It is executable software and follows developer packaging and review controls.

### 2.3 Component Library

A Component Library is the app-facing selection of compatible Component Packs. It is configuration rather than executable code. Studio presents it as one categorized catalog with search, states, provenance, mapping status, and production previews while exact pins identify the underlying packages.

### 2.4 Style Pack

Provides cross-domain visual grammar: named presets, semantic design tokens, typography scales, color roles, spacing, density, radii, elevation, motion, chart palettes, component variant mappings, editor metadata, constraints, approved assets, compatibility, and migrations. It cannot add semantic actions, tool bindings, business authority, or industry terminology.

### 2.5 Design Profile

A Design Profile is an immutable app-scoped artifact that selects one Style Pack and preset plus bounded token overrides, component variants, approved asset references, compatibility metadata, lineage, and validation digest. It is resolved outside the model-authored Surface.

### 2.6 Renderer adapter

Translates canonical Surface semantics and a normalized composition plan into a client rendering framework, applies the resolved Design Profile, and translates component events back into protocol events. The first web adapter may use `json-render`, but session persistence and policy remain renderer-neutral.

### 2.7 Mapping Definition and Mapping Revision

A Mapping Definition is a developer-authored, reviewed, and signed declarative contract that connects one Figma component identity and allowlisted presentation properties to one installed runtime component type. It cannot define actions, tool bindings, navigation URLs, payload schemas, credentials, permissions, or executable code. Code Connect can seed or provide evidence for a definition but does not grant runtime trust.

A Mapping Revision is the immutable result of resolving one import revision against pinned Mapping Definitions and Component Pack builds. A designer may inspect and activate a valid Mapping Revision but cannot broaden its authority.

### 2.8 App UI Release

An App UI Release is the immutable GenUI configuration artifact that atomically pins the Component Library, Design Profile, Mapping Revision, renderer, composition grammar, GenUI-facing binding and policy revisions, and fallback. It pins binding identities and delivery contracts rather than credentials or business-service implementations. The Host activates one release for an app scope through a revisioned activation record containing the release id and digest plus existing-session policy. A future complete Harness App Release may pin the same id and digest. Apply creates a new release and updates an activation record under an expected revision; it never edits an existing release.

### 2.9 Figma import adapter

Connects an official Figma source to the internal candidate model, records provenance and source version, extracts supported design information, resolves mappings, validates assets and tokens, and produces previews. The adapter never grants runtime trust to a Figma node.

### 2.10 Management Studio adapter

Integrates catalog discovery, Figma import and sync, mapping review, preset selection, bounded style editing, production preview, validation, publish-and-apply, history, and rollback into the Host management experience.

### 2.11 Aggregate DSH bundle

The installable package such as `@deepseek-ai/dsh-generative-ui-bundle` depends on the runtime, Agent consumer, registries, trusted default packs, renderer, workspace, import service, admin service, and Studio adapters and mounts them through one DSH bundle patch. Its compatibility metadata requires the supported `GenUIHostAdapter` protocol and capabilities, and activation fails loudly when the Host does not provide them. Internal packages remain independently testable.

## 3. Component model

### 3.1 Trusted starter capabilities

The trusted starter library should include:

- layout primitives: stack, grid, section, split pane, toolbar, tabs, scroll region, and action bar;
- content: text, Markdown, badge, status, alert, key-value display, evidence, file, empty and error state;
- input: button, text, number, date, selection, filters, grouped form, validation summary, and approval;
- data: metric, progress, list, table, pagination, timeline, and comparison;
- visualization: line, bar, area, pie or donut, allocation, and categorical charts with accessible summaries.

Visual placeholders are not components. A component described as a chart, dashboard, table, form, or approval must implement the actual behavior and required states.

### 3.2 Specialized components

App-installed packs may add specialized semantics such as `JournalEntryDraft`, `PortfolioAllocation`, or `MeetingAgendaBuilder`. A specialized component is justified when it improves correctness, accessibility, performance, or Agent selection over a composition of generic capabilities.

Business-domain extensions are ordinary Component Packs and tool bindings. The GenUI core does not need a separate domain-package type to understand accounting, wealth management, or assistant workflows.

### 3.3 Component contract

Every component declares:

- a globally scoped type name and semantic version;
- concise model description with positive and negative selection guidance;
- property, state-binding, and emitted-event schemas;
- allowed children and composition constraints;
- supported action kinds and sensitivity rules;
- loading, partial, empty, error, disabled, selected, and validation behavior where relevant;
- accessibility and keyboard contract;
- text fallback;
- supported renderers and Design Profile compatibility;
- deterministic fixtures and automated tests;
- optional Figma component identities and reviewed property mappings.

Components never accept model-authored executable handlers. Data props are bounded by size and shape limits. Renderer code cannot discover arbitrary tools.

## 4. Autonomous composition model

The Agent creates a semantic tree from installed components and layout primitives. The composition engine validates the tree and deterministically resolves responsive details under a versioned Host grammar.

The catalog is a semantic decision surface, not a list of page recipes. Each component advertises bounded capability tags, a concise description, and positive or negative selection guidance. The Agent should map intent to the smallest sufficient structure: collection uses Form/Input/Select, one decision uses Status/Evidence/Approval, comparison uses Metric/Chart/Table, and recovery uses Empty/Error plus an action. A workspace is appropriate for ongoing analysis, not as the default for every request. The catalog must preserve enough alternatives for the Agent to change hierarchy, density, and layout when the task changes.

Layout props are executable contract inputs rather than decorative hints. `Stack` supports the safe `stack`, `grid`, `split`, and `cluster` modes plus bounded direction, columns, gap, alignment, and justification values. The renderer applies these values; a legacy workspace fallback is only used when no explicit layout is declared. This preserves autonomous composition without creating a human-maintained page catalog.

The grammar defines:

- allowed parent and child relationships;
- region, depth, node-count, and data-size budgets;
- responsive collapse and stacking rules;
- minimum and maximum widths for known capabilities;
- overflow and virtualization rules;
- focus and reading order;
- local navigation boundaries;
- required loading, empty, error, and fallback coverage;
- validation errors that the Agent can repair.

The grammar is not a public designer file, a prebuilt page catalog, or an Agent prompt full of layouts. It is runtime policy. The Agent remains responsible for choosing the page's purpose, hierarchy, components, content, and actions for each user request.

## 5. Style model

The first trusted Style Pack should ship complete Modern, Minimal, and Bold presets. Elegant and Playful can be added after the initial presets pass all state, accessibility, and cross-domain visual tests.

Independent bounded axes include color mode, brand accent, typography, density, corner scale, elevation, borders, motion, chart palette, locale, and accessibility options. A preset supplies defaults; app policy determines which values a designer may override.

Product categories such as SaaS, Finance, Accounting, CRM, and Healthcare are prohibited as core preset identifiers. A profile may use brand assets or a domain fixture without changing the semantic meaning of the preset.

## 6. Figma interoperability

### 6.1 Supported source paths

The product supports three design-source paths:

1. **Figma plugin transfer — primary.** A first-party “Send to DSH” plugin exports the selected Component, Component Set, Frame, or Section through Figma's Plugin API and sends it to an authenticated Studio import session.
2. **Figma URL plus OAuth — connected sync.** A designer pastes a component or library node URL. The service parses the file key and node id, requests authorized data from Figma's REST file-node endpoints, and can later sync the same source.
3. **Official REST-format JSON — offline.** A designer uploads JSON returned by the Plugin API's `exportAsync({ format: 'JSON_REST_V1' })` path. Studio treats this as a Figma source snapshot, not as a product-specific package.

SVG, PNG, JPG, and other image exports are asset-only inputs. Proprietary `.fig` files are not accepted because they are not a stable third-party interchange contract.

The paths are intentionally not treated as capability-equivalent:

| Source | Node and component data | Variables | Assets | Connected sync |
|---|---|---|---|---|
| Figma plugin transfer | Selected nodes in official REST-compatible form | Only when the plugin explicitly exports accessible collections | Explicit plugin exports | No; send a new revision |
| URL plus OAuth | Authorized REST file-node and metadata endpoints | Only when API entitlement, scope, and plan permit | Authorized Figma asset endpoints | Yes |
| Official REST-format JSON | Snapshot fields present in the uploaded object | Only when included by an official export workflow | References only unless separately supplied through an approved asset flow | No |

The importer records detected capabilities and missing data for every revision. Absence is not inferred as an empty design decision.

Official references:

- [Figma Plugin API: exportAsync](https://developers.figma.com/docs/plugins/api/properties/nodes-exportasync/)
- [Figma REST API: file endpoints and GET file nodes](https://developers.figma.com/docs/rest-api/file-endpoints/)
- [Figma REST API overview](https://developers.figma.com/docs/rest-api/)
- [Figma REST API: variables](https://developers.figma.com/docs/rest-api/variables/)
- [Figma Code Connect](https://developers.figma.com/docs/code-connect/)

### 6.2 Internal normalized candidate

All source paths normalize their available semantics into one private import candidate containing source identity and version where available, source-capability flags, node tree, auto-layout constraints, component and instance relationships, properties, variants, accessible variables, supported assets, mapping status, warnings, and validation results.

This representation is an implementation detail. It is not advertised as a file format, accepted as an arbitrary upload, or promised as a stable public SDK contract. The raw Figma snapshot is retained according to policy for reproducibility and future re-import.

### 6.3 Mapping to trusted runtime components

Code Connect can provide component identity, property mapping, and implementation evidence. Runtime trust comes only from a signed Mapping Definition owned by a developer and the installed Component Pack it targets:

```text
Figma component identity and available properties
  + signed Mapping Definition
  + pinned Component Pack contract
  → immutable Mapping Revision entry
```

Property mappings convert Figma text, boolean, variant, and instance-swap properties into allowlisted presentation props. Auto-layout and compatible frames convert into Host layout primitives. Variables can propose semantic profile tokens only when the source exposes them and a definition explicitly maps them. Assets become managed references after provenance, license, type, and size validation. Mappings cannot write action ids, bindings, URLs, payload schemas, permissions, or credentials.

Code Connect is mapping metadata and implementation guidance, not approval and not a mechanism for executing code from a Figma document. The runtime always renders the installed Component Pack implementation.

### 6.4 Unsupported and ambiguous nodes

Unmapped components, free-form vector compositions, unsupported effects, prototype-only transitions, arbitrary layer naming, or properties without a safe contract remain preview-only. Studio shows why each item is unsupported and what a developer must map or implement.

Prototype reactions may become local preview candidates such as opening a tab or toggling a disclosure. They cannot create Agent events, tool calls, navigation authority, approvals, or payload schemas. A developer must define those semantics in the runtime component contract and app action bindings.

### 6.5 Import lifecycle

Import, validation, mapping, activation, and sync are separate:

1. Create an import revision from an official source.
2. Extract and normalize candidates.
3. Resolve source evidence against signed Mapping Definitions.
4. Validate component contracts, assets, tokens, accessibility, and compatibility.
5. Preview mapped and unsupported states through the production renderer.
6. Let an authorized developer create or approve a Mapping Definition where required.
7. Produce an immutable Mapping Revision against exact component builds.
8. Let a designer or publisher activate only that validated revision in an app draft.
9. Publish and apply an immutable App UI Release explicitly.
10. Sync into a new import revision without mutating the active release or activation record.

## 7. Custom component workflow

### Designer-only path

A designer uses existing trusted runtime components. They import or sync the Figma library, inspect mapping coverage, choose assets and visual tokens within allowed bounds, preview all states, and activate a validated Mapping Revision in an app draft. No source code or custom archive authoring is required.

### Developer-assisted path

When a Figma component has behavior that no installed runtime component supports, a developer:

1. implements or selects a semantic Component Pack component;
2. defines schemas, events, fallback, accessibility, fixtures, and tests;
3. creates, reviews, and signs the Figma-to-runtime Mapping Definition;
4. packages, signs, reviews, and installs the Component Pack under Host policy;
5. re-runs the import so Studio produces a new Mapping Revision;
6. hands control back to the designer for preview, style configuration, and activation.

This split gives designers a no-code management workflow without pretending that a visual design can safely define executable business behavior.

## 8. Business tool binding

Components emit declared actions but cannot discover or invoke arbitrary tools. A tool-facing action references an app-defined binding. The Host validates binding existence, installed tool identity, app and user permissions, payload schema, approval state, delivery semantics, and audit fields, then crash-consistently records the accepted interaction and a correlated command or outbox entry before dispatch.

An `idempotent` binding requires the target service to durably deduplicate the Host key and return the prior result; unsettled commands may replay. An `at-most-once` binding is not retried after dispatch begins and must declare a status-query, reconciliation, or operator path for `outcome_unknown`. A tool that declares neither contract cannot be exposed as a direct UI tool action. Results return through the standard tool lifecycle and may produce a Surface update.

Figma mappings, style configuration, and imported prototype reactions cannot create or modify action bindings.

## 9. App UI Configuration and release

An App UI Configuration draft selects the inputs below. Publish resolves them into one immutable App UI Release that the current Host can activate and a future Harness App Release can pin. Every executable Component Pack, Style Pack, renderer adapter, and import adapter pin records package name, exact version, and integrity digest; declarative grammar, profile, mapping, binding, policy, and asset pins record their immutable identity and content digest:

- whether GenUI is enabled;
- Component Library and exact Component Pack builds;
- Style Pack, preset, and published Design Profile;
- renderer and allowed placements;
- composition-grammar version and complexity limits;
- allowed action kinds and business-tool bindings;
- data-classification and payload limits;
- designer-editable profile fields and component variants;
- active Figma import and immutable Mapping Revision where applicable;
- fallback language and behavior;
- existing-session activation policy.

The Agent receives a compact semantic capability summary derived from this configuration, never the complete implementation, visual profile, mapping table, or Figma source.

## 10. Trust and package review

Declarative artifacts include Surface data, Style Profiles, asset references, Figma source snapshots, signed Mapping Definitions, Mapping Revisions, and App UI Releases. Mapping Definitions are developer-owned trust artifacts even though they contain no executable code; designers may reference only resulting Mapping Revisions and cannot create or broaden definitions.

Executable artifacts include runtime plugins, Component Packs, renderer adapters, import adapters, and Management Studio code. They require dependency policy, permissions, signatures where the Host policy requires them, compatibility metadata, automated tests, and developer or organization review. Arbitrary HTML or JavaScript is a separate sandboxed integration mode and never receives native component trust automatically.

Emergency revocation distinguishes blocking new installation from disabling an already pinned build. A security revocation uses a Host-controlled safe fallback and preserves an auditable reason.

## 11. Anti-patterns

- Calling SaaS, Finance, Accounting, or CRM a visual style.
- Asking designers to assemble every possible page or maintain page templates for the Agent.
- A pile of unrelated cards presented as a coherent page.
- Placeholder rectangles labeled chart or dashboard.
- One model tool per visual component.
- Components that embed business credentials or business truth.
- UI confirmation that bypasses Harness approval.
- Parsing `.fig` or inventing a product-specific designer archive when official Figma sources are available.
- Treating Figma export or Code Connect as executable runtime code.
- Treating Code Connect presence as mapping approval, or allowing a mapping to write actions, bindings, URLs, or permissions.
- Automatically activating unmapped Figma nodes.
- Mutating an App UI Release instead of creating a new release and updating the app scope's audited activation record.
- Letting Studio change actions, bindings, payload schemas, or permissions.
- Using loopback user settings as shared app configuration.
- Rendering different component implementations in Studio and production.
