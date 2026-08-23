# Product Positioning and Scenario Model

## 1. Product thesis

A Harness App may combine models, prompts, tools, skills, workflows, permissions, memory, and optional visual capabilities. Generative UI is designed for installation into a configured DSH Profile today and for later inclusion in a versioned, hosted, or distributed Harness App without changing its runtime protocol or artifacts. Building and distributing that complete Harness App is outside the Generative UI capability.

Generative UI is a developer-selectable App capability. It lets the Agent decide when a visual interaction will improve the conversation, compose a coherent interactive Surface, and continue reasoning from typed user interactions. It is useful for structured input, data exploration, review, comparison, planning, editing, monitoring, and approval. Text remains the default when it is sufficient.

The product is not a collection of decorative chat cards and is not a Figma-like page builder. Its value is the closed loop between Agent reasoning, a high-quality app-consistent interface, user interaction, durable context, and authorized business actions.

## 2. Product contract

The complete experience follows this contract:

1. The developer enables GenUI, selects trusted Component Packs, pins a Style Pack, defines business-tool bindings and policy bounds, and approves signed Figma Mapping Definitions where needed.
2. A designer chooses a cross-domain visual preset, adjusts allowed parameters, imports or syncs Figma design-system sources when needed, previews real components, and publishes an app-scoped profile.
3. The Agent decides whether UI is useful and composes an allowlisted semantic Surface from the available components and layout primitives.
4. The Host validates the Surface, resolves the app scope's active immutable App UI Release, commits a revision, and selects a supported placement.
5. The client renders a focused inline interaction or a coherent workspace page.
6. Local view behavior remains local; meaningful interaction returns as a typed session event or enters the normal authorized tool path.
7. The Agent continues with text, a Surface update, or a business action whose durable command passes through Harness approval and idempotent tool execution.

If steps 6 and 7 do not work, the result is only a renderer. If the Agent can emit arbitrary HTML, CSS, scripts, fonts, assets, or tool calls, the App cannot guarantee safety, accessibility, or a stable visual identity.

## 3. Product concepts

### 3.1 Components

Component Packs provide typed, allowlisted interaction capabilities such as layout, text, status, forms, validated inputs, tables, filters, charts, metrics, timelines, evidence, review, files, and actions. A Component Library is the app-facing set assembled from compatible Component Packs.

Components are semantic runtime capabilities, not screenshots. A chart renders an actual chart with loading, empty, error, keyboard, tooltip, legend, and fallback behavior. A table implements the sorting, selection, pagination, and accessibility behavior declared by its contract.

### 3.2 Autonomous composition

The Agent, not a designer, chooses the information architecture needed for the current task. It combines semantic components with safe layout primitives under a Host-owned composition grammar that enforces responsive structure, hierarchy, nesting, size, and complexity bounds.

The composition grammar is an internal runtime constraint rather than a user-managed template library. It can provide primitives such as stack, grid, split pane, section, tabs, toolbar, and detail region, but it does not pre-decide which pages an application may need. This preserves Agent flexibility without asking the model to generate pixels or arbitrary layout code.

### 3.3 Visual style

Visual style answers how every compatible Surface should look and feel. It remains independent of industry and workflow.

| Initial preset | Visual direction | Appropriate range |
|---|---|---|
| Modern | Balanced whitespace, neutral surfaces, clear hierarchy, subtle depth | General-purpose applications |
| Minimal | Typography-led hierarchy, low ornament, restrained color, flat surfaces | Focused and content-heavy tools |
| Bold | Strong contrast, larger scale shifts, expressive accents, decisive states | Presentation-forward products |

Elegant and Playful may follow after the first three presets reach complete component-state coverage. Density, light or dark mode, brand accent, typography, locale, accessibility contrast, and reduced motion are independent profile axes rather than more style names. SaaS, Finance, Accounting, CRM, and Healthcare are domains, not visual presets.

### 3.4 Figma design-system input

Designers should be able to bring an existing Figma component system into Studio without learning a product-specific file format. Figma is an authoring source, not an executable runtime.

The supported inputs are a first-party Figma plugin that sends selected components to the App, a Figma component or library URL authorized through OAuth, and uploaded JSON produced by Figma's official REST-compatible export. Code Connect can provide mapping evidence, but only a developer-reviewed and signed Mapping Definition may connect Figma identities and presentation properties to trusted runtime component types. Resolving an import against those definitions creates an immutable Mapping Revision that a designer can select. Unmapped designs remain inspectable and previewable but cannot silently become interactive production components.

Native custom behavior remains a developer responsibility. A developer implements and tests a Component Pack, maps it to the Figma library, and installs it through the normal package and review lifecycle. A designer can then configure, sync, preview, and activate the approved mapping without writing code.

### 3.5 Surfaces and placements

A Surface is a durable semantic UI artifact with an identity, revision, lifecycle, placement, state, actions, fallback, and audit history. The initial placements are:

- `inline` for focused choices, compact results, short forms, and approvals anchored to a transcript entry;
- `workspace` for coherent dashboards, review experiences, comparisons, planners, and multi-region flows while conversation remains the coordination layer.

Additional placements can be added only when the Host has a concrete UX and lifecycle for them.

## 4. Cross-domain validation

AI accounting is the first lighthouse application because it exercises structured data, real charts and tables, evidence, reconciliation, approvals, durable state, and auditability. Core architecture must also pass wealth-management and executive-assistant scenarios.

- Accounting may use reconciliation tables, receipt evidence, exception review, close checklists, and posting approvals.
- Wealth management may use risk questionnaires, portfolio allocation, exposure charts, scenarios, rebalance proposals, and transaction confirmation.
- Executive assistant may use availability selection, agendas, travel comparison, document review, and send previews.

Calculations, ledger truth, trading, email sending, booking, and document mutation remain in authorized business services and tools. The same Modern or Minimal visual profile should render all three scenarios without changing their domain semantics.

## 5. Product roles

### Host or application operator

Owns the DSH Profile or other Host app scope, trusted plugin installation, permissions, active App UI Release binding, and runtime operations. A future application platform may package or host that scope, but those distribution responsibilities remain outside GenUI.

### Harness App developer

Enables GenUI, selects Component Libraries, Style Pack, renderer, placements, tool bindings, and policy, installs reviewed custom Component Packs, signs Mapping Definitions, declares which profile fields a designer may edit, and publishes immutable App UI Releases.

### Component developer

Builds semantic components, renderer implementations, Figma mappings, fixtures, fallbacks, migrations, tests, and package metadata under declared permissions and compatibility constraints.

### Designer or App Builder

Uses Management Studio to choose a Style Preset, adjust allowed visual parameters, import or sync Figma design sources, inspect mapped components and states, validate the complete system, and publish a versioned Design Profile without source-code access. This role cannot change business semantics, tool bindings, or permissions.

### Agent

Decides when rich UI helps, retrieves compact component capabilities, composes the Surface, declares semantic actions and fallbacks, and responds to accepted interaction events. It does not choose arbitrary visual values or execute business side effects directly.

### End user

Interacts with the Agent and rendered Surfaces. The user should not need to know which pack, profile, importer, mapping, or renderer produced the experience.

## 6. Non-goals

- Replacing every specialist application with generated UI.
- Building a free-form visual editor or asking people to assemble every possible page.
- Treating a flat component gallery as the end-user experience.
- Parsing proprietary `.fig` files or promising lossless Figma-to-runtime conversion.
- Letting imported designs or the Agent introduce executable code, unrestricted styles, hidden business logic, or permissions.
- Treating an industry category as a visual style.
- Guaranteeing rich UI in text-only clients.
- Sending keystrokes, hover, full draft state, style configuration, or local view preferences to the Agent.
- Treating financial, legal, or operational confirmation UI as a substitute for business controls.
- Packaging, hosting, distributing, billing, or operating a Marketplace for complete Harness Apps.
