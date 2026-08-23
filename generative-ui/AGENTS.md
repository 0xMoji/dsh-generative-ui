# Generative UI — Agent and Developer Instructions

> Canonical entry point for Generative UI work

## Product definition

Generative UI is a Harness App capability. The Agent composes allowlisted declarative Surfaces; the Host validates, persists, places, and renders them with the app profile; meaningful interactions return through session events or authorized tools. Text is default when sufficient.

## Concepts

- A Component Pack owns typed components, events, fixtures, fallbacks, and trusted renderer mappings. A Component Library selects compatible packs for one App.
- A Style Pack owns cross-domain presets and semantic visual rules. An immutable Design Profile applies bounded app-specific choices.
- A Surface is durable semantic UI with revisions, placement, state, actions, and fallback. An immutable App UI Release pins components, profile, mappings, renderer, grammar, policy, and bindings.
- The Agent composes pages from components and layout primitives under a Host-owned composition grammar. Human-maintained complete-page catalogs are not product concepts.
- The Agent chooses the smallest sufficient composition for each intent. Catalog entries expose semantic capability tags and positive/negative selection guidance; they are selection metadata, not page templates. A new task must be allowed to change the information hierarchy and layout.
- Designers import through Figma sources. Code Connect can inform a developer-reviewed, signed Mapping Definition; an immutable Mapping Revision resolves it against pinned runtime components. Neither grants code trust. Internal normalized data is not a public format.
- Modern, Minimal, and Bold are visual styles. SaaS, Finance, Accounting, CRM, and Healthcare are domains.

## Invariants

1. The model emits declarative semantic UI, never executable handlers, raw HTML, arbitrary CSS, fonts, remote assets, or unrestricted URLs.
2. The Host validates components, bindings, actions, placement, profile, revision, limits, and permissions before commit or execution.
3. Local view behavior and unsubmitted drafts stay client-local. Every model-visible outcome first enters the Session Log and projection.
4. The Agent receives compact capability summaries and semantic deltas, not complete registries, renderer source, visual tokens, Studio state, or Figma documents.
5. Components do not own business truth or bypass tool policy. Tool bindings declare delivery semantics; replay requires durable business idempotency, otherwise ambiguous dispatch becomes `outcome_unknown`.
6. `inline` and `workspace` are the initial placements. Every rich Surface has functional text fallback.
7. Studio preview and production use the same component registry, composition engine, profile resolver, renderer, assets, locale, and viewport rules.
8. Declared Stack layout props are executable renderer inputs. A workspace fallback grid may preserve legacy Surfaces, but it must not override an explicit `stack`, `grid`, `split`, or `cluster` composition.
9. Save, validate, publish, apply, sync, and rollback are distinct. Apply creates an immutable App UI Release and updates a Host-owned app-scope activation record; it never mutates an existing release.
10. Figma import never executes generated code, parses proprietary `.fig`, or activates unmapped nodes as trusted components.
11. Shared app design state is app-scoped, versioned, and auditable. The local vertical slice may use a namespaced DSH Settings adapter for durable bootstrap persistence, but a hosted or multi-user Host must move that state to its app-scoped artifact and activation stores; it must never become machine-global configuration.
12. An installed external bundle uses the Host's versioned Plugin Session Event Registry and append API; its ignorable extension events always have standard transcript or durable Agent Inbox fallbacks so uninstall cannot make a Session unreadable.
13. DSH supplies an immutable Profile id as opaque app scope before plugins mount. Every created Surface records that scope and the exact App UI Release id and digest; restore never follows current activation implicitly.

## Required reading

- [Product positioning](./docs/01-product-positioning.md)
- [System architecture](./docs/02-system-architecture.md)
- [Interaction and context contract](./docs/03-interaction-contract.md)
- [Component, Figma import, and plugin model](./docs/04-component-and-plugin-model.md)
- [Phased delivery, testing, and review gates](./docs/05-delivery-and-evaluation.md)
- [Style system and Management Studio](./docs/06-design-system-and-management.md)
- [Repository-wide rules](../AGENTS.md)

## Target decisions

- Model tools are `ui_catalog`, `ui_present`, `ui_update`, and `ui_close`; `ui_interaction` is a Host-to-Agent event.
- `ui_present` is create-idempotent, commits, and returns a Host-assigned Surface receipt. Durable state is projected from typed session events.
- DSH implements `workspace` through `conversation.view`; `json-render` stays behind `RendererAdapter`.
- A committed `ui_present` Surface is rendered in the conversation tool row for both `inline` and `workspace` placement; the workspace view is a secondary persistent view, not the only place the user can find the result. Historical calls accept the current nested Surface envelope and the early top-level/request/input id variants.
- The current trusted Component Pack is `office@0.1.0`; the Host accepts the original `office@0.1` spelling as a compatibility alias and normalizes it to the same trusted pack.
- Figma sources are plugin transfer, URL plus OAuth, and official `JSON_REST_V1` JSON. Unmapped nodes remain preview-only.
- The settings tab is an entry and status surface; the complete Studio may use a dedicated application view.
- One aggregate bundle is the user-facing install unit.
- An App UI Release is a portable GenUI configuration artifact, not a complete Harness App package. A future Harness App Release may pin its id and digest through Host adapters.
- `GenUIHostAdapter` version negotiation fails loudly unless app scope, external session events, artifact and activation stores, Agent input, tool policy, credential references, and inline rendering are available.

## Change rules

Do not add one model tool per component, a human-maintained page-template catalog, `.fig` parsing, a public import archive, or full-state interaction payloads. Durable state uses typed session events, and business side effects use existing tool, policy, and approval paths. Complete Harness App packaging, hosting, distribution, and Marketplace workflows stay outside the GenUI roadmap; preserve compatibility through opaque app scopes, Host adapters, content-addressed releases, and explicit version metadata. Each delivery phase requires automated evidence, explicit acceptance results, and independent peer review. Inspect source and tests before describing a target decision as implemented.
