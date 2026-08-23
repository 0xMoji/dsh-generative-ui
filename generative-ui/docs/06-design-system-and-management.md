# Style System and Management Studio

## 1. Purpose

This document defines how a Harness App gives autonomously composed UI a coherent, high-quality visual language and lets designers manage it without source changes. It owns Style Packs, Style Presets, Design Profiles, Management Studio, Figma design-source management, app-scoped persistence, publishing, activation, and preview parity.

The architecture must achieve five outcomes:

1. The Agent can compose components into coherent pages without becoming a visual-design engine.
2. Every Surface follows one developer-approved, app-pinned visual system across inline and workspace placements.
3. A designer can select a common visual direction, configure bounded parameters, inspect actual components, import or sync Figma sources, and publish without code.
4. Saving, publishing, applying, syncing, and rolling back have explicit, testable effects.
5. Local DSH uses portable versioned artifacts and production renderer behavior that a future hosted Harness can consume unchanged.

## 2. Separation of authority

```text
Component Library
  → available semantic capabilities and trusted runtime implementations

Composition engine
  → safe responsive grammar for Agent-authored component trees

Style Pack + Design Profile
  → cross-domain visual grammar and app-specific expression

Figma source + signed Mapping Definitions
  → designer-authored design data resolved into an immutable Mapping Revision

RendererAdapter + Host shell
  → production component tree in inline or workspace placement
```

These layers are orthogonal. Finance, Accounting, SaaS, CRM, and Healthcare are product or domain classifications, not visual styles. Modern, Minimal, and Bold are visual styles and must work across every compatible domain.

## 3. Style concepts

### 3.1 Style Pack

A Style Pack defines visual grammar for compatible components and renderers. It owns named presets, semantic token types, typography roles, color roles, spacing scales, density rules, radii, elevation, borders, motion, chart palettes, component variant mappings, editor metadata, validation constraints, approved assets, defaults, compatibility, and migrations.

A Style Pack cannot add business tools, change event payloads, relax approval, alter action bindings, or execute arbitrary designer input. Style-to-renderer variant mappings are trusted package code; profile values are declarative data validated by the Host. Figma-to-component mappings use the separate signed Mapping Definition contract.

### 3.2 Style Preset

The first trusted Style Pack defines:

| Preset | Core expression | Must not imply |
|---|---|---|
| Modern | Clear hierarchy, balanced whitespace, neutral surfaces, subtle depth | SaaS-specific components or workflow |
| Minimal | Typography-led hierarchy, restrained color, low ornament, flat surfaces | Fewer business capabilities |
| Bold | High contrast, expressive scale, saturated accents, decisive states | Weaker accessibility or casual semantics |

Each preset maps the complete token contract and all required component states. A missing mapping is a validation failure, not permission for the renderer to improvise. Elegant and Playful can be introduced later as complete presets rather than partial skins.

### 3.3 Independent profile axes

The following are bounded dimensions rather than style names:

- light, dark, or system color mode;
- brand accent and supporting semantic color roles;
- typography family from approved assets and type scale;
- comfortable, standard, or compact density;
- corner, elevation, border, and divider intensity;
- standard, reduced, or disabled decorative motion;
- chart palette and data-density defaults;
- locale, reading direction, and number formatting;
- accessibility contrast and focus-indicator requirements.

The selected preset provides defaults. App policy decides which axes a designer may change. Host validation prevents combinations that break contrast, legibility, state distinction, or component compatibility.

### 3.4 Design Profile

A Design Profile is an immutable, app-scoped published configuration accepted by one Style Pack version. It records preset identity, allowed overrides, selected component variants, approved asset references, compatibility pins, author, timestamps, lineage, and validation digest. A mutable draft becomes a profile only after validation and publish.

The Design Profile is not sent to the Agent or embedded in each Surface. It resolves out of band from the active App UI Release so style remains stable across turns, domains, sessions, and Figma syncs.

### 3.5 App UI Configuration

The developer selects the Component Library, Style Pack, initial Design Profile, renderer, composition grammar, placements, signed Mapping Definitions, action bindings, and policy. Publication resolves those selections and one validated Mapping Revision into an immutable App UI Release. The effective editor schema is the intersection of Style Pack capabilities, installed component compatibility, and app policy. A designer never gains authority merely because a token or Figma property exists.

## 4. Agent composition versus visual configuration

The Agent authors Surface purpose, information hierarchy, component types, semantic layout regions, content, data, bindings, actions, emphasis, and fallback. It may request an approved semantic variant such as `compact` or `evidence-first` when component and app contracts allow it.

The Agent does not author exact spacing, grid tracks, breakpoints, font families, brand colors, shadows, radii, chart colors, CSS, HTML, remote assets, or a complete profile. The Host-owned composition grammar resolves safe layout behavior, and the Style Pack resolves visual expression.

Designers configure the system that constrains and styles future Agent composition. They do not predict or manually assemble every page the Agent might need.

## 5. Install unit and DSH entry

The product install unit is one aggregate DSH bundle such as `@deepseek-ai/dsh-generative-ui-bundle`. Its bundle patch mounts runtime tools, session integration, Component and Style registries, trusted starter packs, Host interaction bridge, inline renderer, workspace contribution, Figma import service, admin service, and Studio entry point.

The local adapter can contribute `settings.plugins.tab` with id `generative-ui` for bundle health, active app configuration, and a launch action. The complete Studio should open in a dedicated full-width application view or equivalent Host surface because catalog browsing, import diagnostics, responsive preview, inspector controls, comparison, and history are not a small settings form.

The DSH Host exposes a `genuiAdmin` service for reading effective configuration, managing drafts, validating fixtures, managing Figma imports and Mapping Revisions, publishing immutable profiles and App UI Releases, updating app-scope activation records, listing versions, comparing, rolling back, and reporting active resolution. Every write is validated server-side.

## 6. Studio information architecture

Studio borrows the information density and component-inspection mental model of a design tool but is not a free-form editor.

| Region | Responsibility |
|---|---|
| Top bar | App target, draft or published status, source freshness, validation, Save draft, Publish and apply |
| Left navigation | Overview, Styles, Components, Figma Imports, Versions |
| Center canvas | Production-rendered component or representative autonomous page fixture |
| Right inspector | Contextual profile controls, component states and mappings, accessibility results, locked-field explanations |

### 6.1 Overview

Overview shows bundle health, current app target, active App UI Release, Component Library, Style Pack and Preset, published Design Profile, renderer and grammar versions, Figma source freshness, Mapping Revision coverage, validation failures, and exact activation-record state. It distinguishes “draft saved,” “artifacts published,” and “release activated.”

### 6.2 Styles

Styles begins with large comparable previews for Modern, Minimal, and Bold using the same neutral cross-domain fixture. Selecting a preset updates the draft canvas only. The inspector exposes developer-approved axes such as brand accent, typography, density, radius, elevation, motion, and chart palette.

Preset previews use equivalent data and component structure so designers compare visual language rather than different scenarios. Domain names do not appear as preset choices.

### 6.3 Components

Components is generated from the active Component Registry and organized into Foundations, Layout, Inputs, Data Display, Visualization, Navigation, Feedback, Workflow, and App Extensions. Search and filters include pack, capability, state coverage, accessibility, renderer compatibility, Figma mapping, and source version.

Each component detail shows purpose, selection guidance, properties, bindings, events, allowed children, loading, partial, empty, error, disabled and selected states, responsive behavior, fallback, accessibility, approved variants, runtime source, Figma source, mapping status, version, and deterministic fixtures. The canvas renders the actual production implementation with the active draft profile.

A screenshot or a rectangle labeled chart, dashboard, or table is not a valid component preview. Complex page quality is demonstrated through representative fixture Surfaces composed from the real registry, not through human-maintained page templates.

### 6.4 Figma Imports

Figma Imports supports:

- “Send from Figma” sessions initiated by the first-party plugin;
- Figma component or library URLs authorized through OAuth;
- uploaded JSON from Figma's official REST-compatible export;
- source revision, node identity, last sync, and credential status;
- Mapping Definition and Revision coverage grouped by mapped, partial, ambiguous, unsupported, and stale;
- side-by-side Figma-source and production-renderer previews;
- property, variant, auto-layout, variable, token, and asset diagnostics;
- explicit activation of a validated Mapping Revision to an app draft;
- non-destructive sync into a new import revision.

Studio never offers `.fig` parsing or asks designers to package a custom archive. An imported node becomes production-eligible only when a signed developer-owned Mapping Definition maps it to an installed trusted runtime component and validation produces an immutable Mapping Revision. Mapping Definitions cannot write actions, bindings, URLs, payload schemas, credentials, or permissions. Unsupported nodes remain preview-only with a concrete developer handoff.

### 6.5 Versions

Versions shows immutable Design Profiles, App UI Releases, activation history, import revisions, Mapping Revisions, source presets, changed fields, assets, validation digest, author, release note, compatibility, and rollback eligibility. Compare renders semantic diffs and representative component or page fixtures side by side through the production renderer.

## 7. Designer and developer workflows

### 7.1 Configure an existing library

1. The designer selects the app target and a Style Preset.
2. They adjust only the fields exposed by app policy.
3. They inspect actual components and required states with realistic fixtures.
4. They validate accessibility, compatibility, localization, responsive behavior, assets, and profile constraints.
5. They publish and apply to an explicit target.
6. Studio reports when the change takes effect and provides a verification action.

### 7.2 Bring a mapped Figma library

1. The designer sends a selection from Figma, pastes an authorized URL, or uploads official REST-format JSON.
2. Studio creates an import revision and reports source and version.
3. The importer uses Code Connect as evidence and resolves signed Mapping Definitions.
4. The designer reviews mapped previews, tokens, assets, variants, warnings, and unsupported nodes.
5. The importer produces an immutable Mapping Revision, which the designer selects in the app draft.
6. They validate, publish an App UI Release, activate it for the selected app target, and verify the result.
7. A later Figma sync creates a new revision and diff; it does not change production by itself.

### 7.3 Add behavior not present in the runtime

1. Studio marks the Figma component as unsupported and produces a developer handoff containing source identity, properties, variants, assets, and desired semantics.
2. A developer implements a Component Pack contract and renderer, defines events and fallback, adds tests, and creates a reviewed and signed Mapping Definition.
3. The package follows normal dependency, signature, permission, and developer or organization review under Host policy.
4. After installation, the designer re-runs mapping and completes preview and activation.

The designer remains no-code; the trust boundary remains honest.

## 8. Save, validate, publish, and apply

### Save draft

`Save draft` persists the working configuration under the selected app draft and expected revision. It affects only Studio preview. The success message states: “Draft saved. End-user UI has not changed,” and includes the draft id and revision.

### Validate

`Validate` runs schema, compatibility, accessibility, asset, component-state, responsive, renderer, Figma mapping, and source-integrity checks against required fixtures. The validation digest is bound to the exact draft and import revisions. Editing either invalidates the digest.

### Publish profile

`Publish profile` converts a validated draft into an immutable Design Profile. Publication alone never changes the active end-user UI.

### Publish and apply

`Publish and apply` creates the immutable profile and App UI Release under optimistic revision control and atomically updates the selected app scope's activation record. It never edits an existing profile or historical release. The result states:

- profile id and version;
- App UI Release id and digest;
- target Host app scope and activation revision;
- Style Preset and Style Pack version;
- Component Library and mapping revision;
- whether new sessions see the change immediately;
- what happens to active sessions;
- whether the Host requires restart, session recreation, or no additional action;
- a direct preview or verification action.

### Rollback

Rollback updates the app scope's activation record to a compatible historical App UI Release. It never mutates a historical release, profile, or Mapping Revision. The same activation summary appears after rollback.

## 9. Preview and production parity

Studio and end-user rendering use the same Component Registry, composition engine, Style Registry, profile resolver, RendererAdapter, fonts, assets, locale rules, and fixture schema. The cache key includes App UI Release digest, component builds, Style Pack and profile version, Mapping Revision, renderer build, grammar version, locale, color mode, and viewport class.

Required preview states include normal, loading, partial data, empty, error, disabled, selected, validation, approval, long content, localization expansion, narrow and wide viewports, keyboard focus, reduced motion, light, and dark where supported. A profile cannot publish when required fixtures fail compatibility, accessibility, mapping, or renderer validation.

Representative multi-region fixture Surfaces show how the active style and library behave when the Agent composes a dashboard, review flow, comparison, or planner. They are test inputs and previews, not runtime templates the Agent must select.

## 10. Persistence and future Host compatibility

The target architecture keeps DSH Settings limited to user-scoped Studio preferences such as selected viewport, last catalog filter, or panel expansion. In the current local vertical slice, the `generative-ui-design` Settings namespace is an explicit durable bootstrap adapter for the active profile, draft, and history so Save/Apply survives a DSH restart; it is not the hosted source of truth and is not machine-global state. Shared app drafts, profiles, assets, Figma imports, Mapping Definitions and Revisions, validation results, App UI Releases, and activation records must move behind the versioned `genuiAdmin` artifact and activation adapters before multi-user hosting.

The artifact and admin interfaces accept an opaque Host-provided app scope and keep storage, authorization, and activation behind adapters. Local DSH currently proves the renderer and Studio lifecycle with the Settings bootstrap adapter; the next artifact-store step replaces only that adapter. A future hosted Host can replace it without changing Design Profiles, App UI Releases, Surface events, component contracts, or renderer inputs.

An App UI Release is content-addressed and contains enough immutable pins and declarative artifacts to reproduce renderer configuration. It contains no Figma credentials, general business credentials, development-machine paths, or unnecessary source data. A future complete Harness App package may include or reference this release by id and digest; building that package is outside GenUI.

## 11. Conceptual artifacts

### 11.1 Published Design Profile

```json
{
  "profile_id": "profile_01",
  "version": "7",
  "app_scope_id": "appscope_01",
  "style_pack": {
    "package": "@deepseek-ai/dsh-genui-style-adaptive",
    "version": "1.0.0",
    "integrity": "sha512:..."
  },
  "preset": "modern",
  "values": {
    "color.brand": "indigo-600",
    "density.control": "compact",
    "radius.scale": "medium",
    "motion.level": "reduced"
  },
  "component_variants": {
    "DataTable": "dense",
    "ReviewPanel": "evidence-first"
  },
  "based_on": "6",
  "validation_digest": "sha256:..."
}
```

Values reference enums, bounded semantic values, or approved asset ids. They are not arbitrary CSS strings.

### 11.2 App UI Release

```json
{
  "release_id": "ui-release-12",
  "release_digest": "sha256:...",
  "app_scope_id": "appscope_01",
  "host_adapter": {
    "protocol": "1",
    "required_capabilities": ["app-scope", "session-extension-events", "artifact-store", "activation-store", "agent-inbox", "tool-policy", "inline", "workspace"]
  },
  "component_library": {
    "id": "app.primary-library",
    "revision": "4",
    "packs": [
      {
        "package": "@deepseek-ai/dsh-genui-components-core",
        "version": "1.0.0",
        "integrity": "sha512:..."
      }
    ]
  },
  "design_profile": {
    "id": "profile_01",
    "version": "7",
    "digest": "sha256:..."
  },
  "figma_mapping_revision": {
    "id": "mapping_03",
    "version": "5",
    "digest": "sha256:..."
  },
  "renderer": {
    "package": "@deepseek-ai/dsh-genui-renderer-json-web",
    "version": "1.0.0",
    "integrity": "sha512:..."
  },
  "composition_grammar": {
    "id": "web-responsive",
    "version": "1",
    "digest": "sha256:..."
  },
  "placements": ["inline", "workspace"],
  "action_bindings": {
    "revision": "bindings_03",
    "digest": "sha256:...",
    "entries": {
      "post_expense": {
        "tool": "accounting_post_expense",
        "delivery": "idempotent"
      }
    }
  },
  "policy": {
    "id": "genui-policy",
    "version": "3",
    "digest": "sha256:..."
  },
  "fallback": {
    "mode": "text",
    "locale": "en"
  },
  "existing_session_policy": "pin-at-session-start"
}
```

These examples are conceptual and version independently from GenUI Protocol.

## 12. Security and roles

The Host policy recognizes developer, designer, publisher, and viewer capabilities. Local DSH may assign them to one trusted operator; a future multi-user Host may authorize them separately. Developers select executable packages, create and sign Mapping Definitions, configure bindings, and set editable bounds. Designers create bounded drafts, manage official Figma sources, and select valid Mapping Revisions. Publishers create App UI Releases and update activation records. Viewers inspect without writing.

Every admin write includes Host app scope, target, actor or local operator identity, expected revision, and idempotency information where appropriate. The Host validates capability, scope, schema, compatibility, accessibility, asset provenance, locked fields, signatures, source credentials, and executable-content policy.

Design configuration, Mapping Revisions, and Figma imports cannot introduce scripts, handlers, remote stylesheets, unrestricted URLs, tool references, action overrides, hidden bindings, payload schemas, or permission changes. Audit covers import, sync, Mapping Definition approval, Mapping Revision creation, draft save where required, validation, release publication, activation-record updates, rollback, migration, actor, source and target versions, and resulting pins.

## 13. Acceptance criteria

- No industry or product category appears as a core Style Preset.
- Modern, Minimal, and Bold render all required component states and cross-domain fixtures.
- Studio supports real Component Library discovery and production previews, not placeholder cards.
- The canvas and end-user Surfaces use the same runtime components and resolver inputs.
- A designer can change allowed brand, typography, density, radius, motion, and chart settings without code.
- A designer can import or sync an official Figma source, inspect mapping coverage, preview trusted runtime components, and activate a valid mapping without a custom file format.
- Save draft visibly leaves production unchanged.
- Publish and apply creates an immutable App UI Release and an audited activation-record update, then explains how and when the change takes effect.
- Locked semantics, actions, bindings, schemas, mappings that require developer approval, and permissions cannot be changed through style APIs.
- Unsupported Figma nodes remain preview-only; Mapping Definitions require developer review and signatures, and executable Component Packs require package review and signatures.
- History, sync, migration, rollback, and existing-session behavior are deterministic and auditable.
- A published App UI Release resolves identically in two clean Host adapter instances and contains no secret, development-machine path, or loopback-only dependency.
- Text fallback remains usable when any component, profile, mapping, renderer, or client capability is unavailable.

## 14. Delivery order

The phase gates, test methods, acceptance standards, and peer-review requirements are defined in [Phased Delivery, Testing, and Review Plan](./05-delivery-and-evaluation.md). Studio implementation begins only after Phases 1–3 establish durable Surfaces, the production renderer, and an autonomous workspace vertical slice whose real output Studio must preview.
