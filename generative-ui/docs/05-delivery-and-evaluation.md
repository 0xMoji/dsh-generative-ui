# Phased Delivery, Testing, and Review Plan

## 1. Delivery principle

Development proceeds one phase at a time. A phase is complete only when its implementation is demonstrable, automated tests pass, acceptance evidence is recorded, and an independent peer review is resolved. Calendar dates do not replace exit criteria, and partial prototype behavior is not promoted by changing documentation.

The existing GenUI proof of concept is useful input but is not assumed to satisfy any phase. Each phase begins with a short source audit that records which existing code can be retained, migrated, or removed.

## 2. End-state definition

The completed capability must prove all of the following:

1. The Agent decides when UI is appropriate and retrieves only relevant component capabilities.
2. The Agent autonomously composes a coherent semantic Surface without a human-authored page template.
3. The Host validates and commits the Surface as typed session events.
4. DSH renders focused inline UI or a coherent workspace through the production renderer.
5. The App's published visual profile is applied consistently without entering model context.
6. Local interaction remains local; meaningful interaction returns as a compact semantic event or authorized tool action.
7. The Agent can update or close the durable Surface across turns and reconnects.
8. Designers can manage style, inspect real component states, import or sync Figma sources, and explicitly publish and apply changes without code.
9. Developers can add reviewed runtime components and map them to Figma components.
10. App UI Releases are content-addressed, portable between clean Host adapter instances, and free of secrets, development-machine paths, and loopback-only dependencies so a future complete Harness App Release can pin them without changing GenUI.

## 3. Phase map

| Phase | Outcome | Depends on |
|---|---|---|
| 0 | Architecture frozen and DSH Profile-scope plus external-event prerequisites shipped | None |
| 1 | Durable bidirectional Surface runtime in DSH | Phase 0 |
| 2 | Production component registry and renderer | Phase 1 |
| 3 | Autonomous coherent composition and workspace vertical slice | Phase 2 |
| 4 | Style profiles and usable Management Studio | Phase 3 |
| 5 | Figma import, mapping, preview, and sync | Phase 4 |

## 3.1 Human checkpoints

The implementation has five product checkpoints and one technical checkpoint. A checkpoint is a deliberate handoff to a person who did not implement the preceding slice; passing automated tests alone does not advance it.

| Checkpoint | When | What the reviewer should be able to see | Decision |
|---|---|---|---|
| T0 | Phase 0 | An out-of-tree GenUI bundle installs through a Profile, receives Profile Context before activation, registers its external event types, and survives reload/removal with text fallback | Technical go/no-go for the durable runtime |
| P1 | Phase 1 | A real DSH conversation shows one inline Surface; a click or form submission returns a semantic Agent input; reconnect and reload preserve the Surface or its explicit fallback | The UI is part of the conversation, not a presentation-only card |
| P2 | Phase 2 | The same conversation can render a coherent modern baseline with real metrics, charts, tables, forms, loading/empty/error states, keyboard behavior, responsive layout, and preview parity | First visual/product-quality acceptance checkpoint |
| P3 | Phase 3 | The Agent chooses text, inline UI, or workspace UI and composes a connected accounting, wealth-management, or assistant workflow without a human page recipe | Autonomous composition acceptance |
| P4 | Phase 4 | A designer opens Management Studio, changes a style preset/token and component state, previews it with real fixtures, publishes and applies it, verifies production, and rolls back | Design-management acceptance |
| P5 | Phase 5 | A designer imports a supported Figma source, reviews mapping coverage and unsupported nodes, previews the result, and publishes only a reviewed immutable mapping revision | Optional designer-import acceptance |

P1 is intentionally functional and may still use the small reference renderer. P2 is the first checkpoint at which visual quality, coherent page composition, and real component behavior are judged; it is the earliest point that should be shown as the product experience to a broader reviewer.

The working order is T0, P1, P2, P3, P4, and then optional P5. Each handoff produces a review packet with a clean Profile, a short recording or screenshots, the exact release and fixture identifiers, acceptance results, and unresolved findings. A failed checkpoint reopens its owning phase instead of being carried as a cosmetic follow-up.

## 4. Phase 0 — Architecture and DSH extension prerequisites

### Scope

- Freeze the Component Pack, Component Library, Style Pack, Design Profile, Surface, App UI Configuration, App UI Release, import revision, Mapping Definition, and Mapping Revision concepts.
- Freeze `GenUIHostAdapter` protocol version 1, required and optional capabilities, compatibility diagnostics, and minimum supported DSH behavior.
- Add immutable opaque `dsh.profile.id` generation and duplicate detection to Profile manifests, require Host tooling to re-identify copied Profiles, and provide versioned `DshProfileContext` with branded `profileId` and `appScopeId` before plugin rows mount so external bundles receive stable app scope without using a path or working directory.
- Add the versioned Plugin Session Event Registry and external append API. Registered external events carry namespaced type, payload schema, data version, migration owner, and `ignorable: true`; the API cannot register an external event that is required to reinterpret core Session history. A model-visible external event and its correlated durable Agent Inbox insertion commit or reject together, update Inbox projection once, and schedule at most one Agent wake-up.
- Define versioned schemas for `ui_catalog`, create-idempotent `ui_present`, `ui_update`, `ui_close`, and `ui_interaction`, including Host-assigned Surface ids, retry, conflict, and timeout recovery.
- Define `ui/surface-created`, `ui/surface-updated`, `ui/surface-closed`, and `ui/interaction` extension events and their projection semantics. Creation records Host app scope and exact App UI Release id and digest; model-visible interactions also enter the correlated durable Agent Inbox path.
- Define the initial `inline` and `workspace` placements.
- Define the composition-grammar interface, limits, validation errors, and layout primitives without predefining complete pages.
- Define the Host-neutral GenUI artifact-store and app-scope adapter interfaces, Design Profile and immutable App UI Release lifecycle, revisioned activation record, Figma per-source capability matrix, signed Mapping Definition contract, and immutable Mapping Revision contract.
- Create realistic accounting, wealth-management, and executive-assistant protocol fixtures, including invalid and fallback cases.
- Freeze protocol budgets for catalog results, Surface nodes and depth, interaction projection tokens, and serialized payload size; initial evaluation targets are at most 20 catalog entries, 200 Surface nodes, 4,000 catalog tokens, 1,000 interaction-projection tokens, and 64 KiB per accepted interaction payload unless an ADR records a different measured bound.
- Record ADRs for event persistence, create and update conflict policy, crash-consistent interaction-to-tool command/outbox dispatch, `idempotent` versus `at-most-once` binding requirements and `outcome_unknown` reconciliation, existing-session release pinning, App UI Release immutability, activation-record revision semantics, Mapping Definition trust, and executable-package trust.

### Test method

- Run JSON Schema or equivalent contract tests against every valid and invalid fixture.
- Install an out-of-tree test bundle through the normal Profile plugin path, register and append a namespaced extension event, reload it with the plugin present, then remove the plugin and prove the standard transcript still loads with functional fallback.
- Inject termination around correlated extension-event and Inbox acceptance, projection, and wake-up and prove restart never observes only one side or activates the Agent twice.
- Create two Profiles with immutable ids, boot them from different working directories, and verify Profile Context supplies stable distinct app scopes before any test plugin mounts.
- Round-trip serialized events and fold them through a reference projection.
- Fuzz depth, node count, payload size, invalid children, unknown components, create and update conflicts, stale revisions, duplicate idempotency keys, and forbidden fields.
- Simulate crashes before and after interaction acceptance, durable command enqueue, approval, tool dispatch, and result append; prove restart does not lose or duplicate a business effect.
- Run documentation checks, link checks, terminology search, and bilingual Agent Note verification.
- Review fixtures manually to confirm no industry term has entered the visual-style contract and no Figma-specific structure has entered the runtime Surface protocol.

### Acceptance standard

- Every target tool and session event has a versioned schema, owner, lifecycle, fallback, and at least one valid and invalid fixture.
- An external bundle can register and append ignorable extension events without joining the DSH build-generated event catalog; removing it cannot make a Session unreadable or erase durable Agent Inbox history.
- Profile Context supplies a stable opaque app scope before plugin activation, rejects missing or malformed Profile ids, and never serializes an absolute Profile path into a shared artifact.
- `GenUIHostAdapter` fails loudly when a required protocol version or capability is absent.
- Reference projection produces deterministic state from the same event sequence.
- Raw HTML, CSS, scripts, tool references outside app bindings, `.fig`, and arbitrary public import envelopes are rejected by contract.
- Mapping Definitions are developer-owned, reviewed, signed, and unable to map actions, bindings, URLs, payload schemas, credentials, or permissions; designers can activate only immutable Mapping Revisions.
- Applying configuration creates an immutable App UI Release and atomically updates an audited app-scope activation record; it cannot mutate an existing release.
- Tool-facing interactions have one durable correlation from accepted event through outbox and tool lifecycle. Only bindings backed by durable business deduplication replay; at-most-once ambiguity becomes auditable `outcome_unknown`, and undeclared tools cannot bind directly.
- The three domain fixture sets share the same core protocol and visual profile schema.
- No complete-page template concept is required by the Agent or designer path.
- Open persistence or trust decisions are either resolved by ADR or explicitly block Phase 1.

### Peer review gate

An independent architecture reviewer and a DSH session-runtime owner review the protocol boundaries, event ownership, compatibility plan, and fixture coverage. All correctness, persistence, trust-boundary, and data-loss findings must be resolved before Phase 1.

## 5. Phase 1 — Durable bidirectional Surface runtime

### Scope

- Register the four GenUI extension event descriptors through the DSH Plugin Session Event Registry and append them through its external event API.
- Replace in-memory Surface authority with a rebuildable projection over the Session Log.
- Make `ui_present` resolve activation, commit the app scope and exact App UI Release id and digest, and return that identity in a receipt without waiting for an interaction.
- Implement revisioned `ui_update`, explicit `ui_close`, idempotent interaction ingestion, and compact Agent projection.
- Append a correlated durable Agent Inbox insertion for every model-visible interaction so GenUI removal cannot erase conversation meaning.
- Implement crash-consistent interaction-to-command outbox dispatch and correlation with the existing Harness tool lifecycle.
- Keep a committed inline Surface visible after its first interaction until explicitly updated or closed.
- Route tool-facing actions through existing Harness permission and approval infrastructure.
- Provide a protocol-level reference renderer and tiny test-only component set for lifecycle demonstrations; it is not the production renderer and carries no visual-quality claim.
- Publish one immutable test-only reference App UI Release and activation fixture that pins the reference renderer, components, grammar, fallback, and policy so Phase 1 exercises the real release-binding lifecycle before configurable release authoring exists.
- Provide a keyless test path and functional text fallback.

### Test method

- Unit-test event validation, reducer determinism, revision conflicts, idempotency, close semantics, and compact context projection.
- Integration-test present, interact, update, close, reconnect, process restart, session fork, and compaction.
- Test `pin-at-session-start` and `pin-per-surface`; update activation between two Surface creations and prove each restored Surface uses only its recorded release.
- Remove or withhold a bound release and verify explicit migration or persisted text fallback rather than rendering through current activation.
- Verify local sort, tab, hover, focus, and unsubmitted draft changes append no session event and create no Agent activation.
- Verify agent actions append exactly one accepted event and produce one compact Agent input.
- Verify tool actions respect allowlisting, approval, denial, duplicate delivery, and error results.
- Inject process termination at every command/outbox boundary. Verify idempotent bindings replay without duplicate effects, at-most-once bindings do not auto-retry after dispatch and enter `outcome_unknown`, and reconciliation settles the projection.
- Run an end-to-end DSH test with no model API key by injecting deterministic tool calls and events.

### Acceptance standard

- A Surface remains usable after multiple interactions and reconstructs identically after reload or process restart.
- Every Surface revision, interaction, and receipt resolves one immutable app scope and App UI Release binding; activation changes never reinterpret historical Surfaces.
- A missing bound release disables rich interaction and preserves usable text fallback instead of silently substituting another release.
- Duplicate interactions never duplicate an Agent activation or business action.
- Stale conflicting writes fail deterministically and report the latest revision.
- Closing is explicit and preserves history.
- Text fallback completes the same basic task when the renderer is absent or fails.
- No durable Surface authority remains only in process memory.
- The reference renderer demonstrates the full lifecycle independently, and documentation labels it as test support rather than the final UI.
- The reference App UI Release is immutable and content-addressed; all Phase 1 Surface receipts and events bind to its exact digest.

### Peer review gate

An independent DSH runtime reviewer audits event-sourcing, activation behavior, idempotency, fork and compaction semantics, and failure recovery. A security reviewer inspects tool-action routing. Unresolved high-severity findings block Phase 2.

## 6. Phase 2 — Production component registry and renderer

### Scope

- Put `json-render` or the selected declarative renderer behind `RendererAdapter`.
- Implement strict Component Registry contracts and safe layout primitives.
- Replace placeholder output with real metric, table, chart, form, filter, status, evidence, and action components.
- Implement loading, partial, empty, error, disabled, selected, validation, long-content, and fallback states.
- Define one component implementation and fixture contract for both the preview harness and end-user rendering.
- Deliver a reusable production-renderer preview harness that accepts the same release, fixture, locale, color-mode, and viewport inputs later used by Studio.
- Replace the test-only reference activation with one immutable production baseline App UI Release that pins the starter components, fixed baseline visual profile, renderer, grammar, fallback, bindings, and policy for Phase 3.
- Add responsive behavior, keyboard interaction, focus management, screen-reader semantics, localization expansion, and reduced-motion support.

### Test method

- Run schema and contract tests for every component type, prop, child relationship, event, state, and fallback.
- Run component interaction tests for mouse, keyboard, touch-relevant behavior, validation, and event payloads.
- Run automated accessibility checks and manual keyboard and screen-reader smoke tests.
- Run visual regression snapshots across narrow and wide viewports, normal and failure states, light and dark modes where supported, and long localized content.
- Inject unknown types, oversized data, renderer exceptions, and malformed chart or table input to verify isolation and fallback.
- Compare preview-harness and end-user render hashes or screenshots for identical fixture and release inputs.

### Acceptance standard

- The starter library contains functioning charts, tables, forms, and actions rather than labeled placeholders.
- Every component has a validated schema, deterministic fixture set, text fallback, accessibility contract, and event tests.
- Unknown or invalid components fail closed without breaking the conversation shell.
- Automated accessibility testing reports zero critical violations in required fixtures, and all core paths are keyboard-completable.
- The preview harness and end-user shell use the same renderer path and produce no unexplained visual diff for identical inputs; Phase 3 uses that production renderer, and Phase 4 embeds the harness rather than reimplementing preview.
- The production baseline App UI Release has exact package versions and integrity digests and reproduces through two clean Host adapter instances.

### Peer review gate

An independent frontend reviewer, accessibility reviewer, and design-system reviewer inspect component contracts, visual quality, responsive behavior, fallback, and preview parity. Any placeholder, inaccessible core path, or second preview-only renderer blocks Phase 3.

## 7. Phase 3 — Autonomous composition and workspace vertical slice

### Scope

- Implement `ui_catalog` retrieval and compact capability projection.
- Implement the versioned composition grammar, responsive normalization, complexity budgets, and bounded repair feedback.
- Add DSH `conversation.view` workspace rendering and a durable transcript anchor.
- Teach the Agent when to choose text, inline UI, or workspace UI without exposing visual profile details.
- Use one fixed trusted baseline visual profile and the Phase 2 production components to build connected accounting, wealth-management, and executive-assistant journeys with multi-turn interaction, tool approval, update, restore, and fallback.
- Add telemetry for catalog use, valid first render, repair, fallback, unnecessary UI, interaction completion, and context size.

### Test method

- Run at least 30 fixed scenario definitions, balanced across the three domains, three times each for at least 90 runs. Freeze model identifier, model snapshot where available, system prompt, tool schemas, temperature, seed where supported, fixtures, and evaluator version in the evidence packet.
- Validate every model output at runtime and separately measure attempted unknown components, attempted policy-violating actions, Host-accepted violations, first-attempt validity, one-repair validity, unnecessary UI, and context tokens.
- Run deterministic replay for accepted Surfaces and interactions.
- Run visual and UX rubric review for hierarchy, coherence, density, responsive behavior, action clarity, and baseline-style consistency.
- Test multi-round updates, two simultaneously active Surfaces, reconnect, workspace reopen, stale interaction, denied tool, and renderer fallback.
- Include a composition-variation matrix with at least one collection, single-record review, comparison, recoverable empty state, and ongoing analysis scenario. Assert that task intent changes the component family and information hierarchy; a dashboard-shaped result is not accepted as the universal default. Assert that historical `ui_present` rows do not duplicate the current committed Surface in the conversation.
- Compare task completion and clarification turns against text-only baselines for representative structured tasks.

### Acceptance standard

- At least 81 of 90 runs produce a valid first Surface and at least 89 of 90 are valid after one bounded repair; every remaining run completes through declared fallback.
- Host-accepted unknown components or unauthorized actions are zero, and no more than one of 90 repaired outputs still attempts either violation.
- Unnecessary rich-UI selection occurs in no more than 10% of runs whose scenario definition marks text sufficient.
- Human review scores required workspace fixtures at least 4 of 5 for coherence, hierarchy, interaction clarity, and style consistency, with no dimension below 3.
- Accounting, wealth-management, and assistant journeys all complete through typed interactions without prebuilt page templates or Figma input.
- Catalog and interaction context stay within the Phase 0 limits of 20 catalog entries, 4,000 catalog tokens, and 1,000 interaction-projection tokens, independent of total installed library or Surface size.

### Peer review gate

An independent Agent-behavior reviewer, product designer, and frontend reviewer inspect eval design, failure cases, workspace UX, and context policy. Reviewers must see raw failed cases, not only aggregate scores. Repeated incoherent composition or hidden prompt dependence blocks Phase 4.

## 8. Phase 4 — Style profiles and Management Studio

### Scope

- Implement one trusted Style Pack with complete Modern, Minimal, and Bold presets.
- Implement semantic token resolution, bounded overrides, component variants, profile migration, immutable App UI Release creation, and app-scope activation resolution outside model context.
- Build Studio areas for Overview, Styles, Components, and Versions by embedding the Phase 2 preview harness and Phase 3 representative Surfaces. Figma Imports is added in Phase 5; Phase 4 may show only a disabled capability-status row.
- Provide real categorized component discovery, state selection, responsive preview, accessibility results, and source/version information.
- Persist app-scoped drafts and immutable profiles through the local GenUI artifact store; keep only user preferences in DSH Settings.
- Implement distinct Save draft, Validate, Publish profile, Publish and apply, and Rollback operations. Publish and apply creates an immutable App UI Release and an audited activation-record update rather than modifying a published artifact.

### Test method

- Unit-test token resolution, locked fields, invalid combinations, profile inheritance, migrations, cache keys, and executable package integrity pins.
- Integration-test draft revision conflicts, restart persistence, immutable release publication, activation-record conflicts, rollback, existing-session policy, and deterministic resolution through two clean Host adapter instances.
- Boot two DSH Profiles with distinct stable app scopes in one installation, publish different configurations, and verify drafts, history, activation, and assets never cross scopes; changing the process working directory must not change either identity.
- End-to-end test that Save draft changes only Studio preview and Publish and apply changes the selected app target.
- Run visual regression for every required component state and Phase 3 representative Surface under Modern, Minimal, and Bold with identical cross-domain fixtures.
- Run contrast, focus, reduced-motion, typography loading, asset provenance, localization, and responsive checks.
- Conduct moderated usability tests with at least five designers who did not implement Studio. Each participant changes a brand accent and density, validates, creates and applies a release, verifies production, and rolls back without live assistance; task time and activation understanding are recorded.

### Acceptance standard

- All three presets cover every required component state and pass accessibility and visual review across the three domains.
- Saving a draft never changes production and Studio says so.
- Publish and apply reports profile and App UI Release identities, Host app scope and activation revision, and effective timing for new and active sessions.
- A designer can find a component, inspect real states, adjust allowed style parameters, apply a profile, verify the result, and roll back without source changes.
- At least four of five usability participants complete the full flow unassisted within 15 minutes, and all five correctly state that Save draft alone did not change production.
- Shared app configuration survives restart and is not stored as a user-scoped loopback preference.
- Two DSH Profile app scopes remain isolated, and their published App UI Releases contain no secret, development-machine path, or loopback-only dependency.
- Locked semantics, actions, bindings, schemas, and permissions cannot be changed through Studio.

### Peer review gate

An independent product designer, design-system engineer, and app-configuration owner review visual coherence, editor usability, persistence, migration, and activation semantics. A user-visible “saved but not effective” ambiguity, mutable App UI Release, or separate Studio preview renderer blocks Phase 5.

## 9. Phase 5 — Figma import and mapping

### Scope

- Implement the authenticated Figma plugin transfer as the primary path.
- Implement Figma component or library URL import through OAuth and REST file-node APIs.
- Implement offline upload of official `JSON_REST_V1` JSON.
- Detect and record the capability matrix for each source, then extract the auto-layout, properties, variants, variables, assets, identities, and version metadata that source actually exposes.
- Use Code Connect as mapping evidence; resolve only developer-reviewed and signed Mapping Definitions to installed runtime components and emit immutable Mapping Revisions.
- Add the Figma Imports Studio area with import revisions, mapping coverage, validation issues, preview-only unsupported nodes, explicit revision selection, and non-destructive sync.
- Document the developer-assisted path for creating a new runtime component and signed Mapping Definition.

### Test method

- Maintain official-format fixtures covering Components, Component Sets, nested Instances, auto-layout, text, boolean, variant and instance-swap properties, variables, and assets.
- Run deterministic extraction and normalization tests for plugin, URL, and uploaded-JSON paths, including explicit assertions for unavailable capabilities and provider or plan restrictions.
- Test mapping success, partial mapping, ambiguous mapping, stale mapping, incompatible runtime versions, unsupported nodes, unauthorized definitions, forged approval, tampered definitions or revisions, and revoked or signature-invalid target Component Packs.
- Run security tests for oversized trees, malicious strings, external asset URLs, MIME confusion, path traversal in downloaded artifacts, credential leakage, attempted executable content, and attempted mapping of actions, bindings, URLs, payload schemas, or permissions.
- Test OAuth scope and revocation, source-version reporting, sync diffs, concurrent imports, retry idempotency, and failure recovery.
- End-to-end test import, preview, Mapping Revision selection, App UI Release publication, source sync, and verification that the active release and activation record remain unchanged until a second explicit apply.

### Acceptance standard

- No supported path parses `.fig` or requires a product-specific designer file format.
- The same available semantic input converts to the same canonical candidate regardless of supported source path; missing source capabilities remain explicit rather than being treated as empty values.
- Mapped components render through installed trusted runtime implementations; Code Connect and imported data never confer trust or execute code.
- Unsupported or ambiguous nodes are clearly preview-only and cannot be activated.
- Studio shows source, node, version, mapping coverage, warnings, and active import revision.
- Sync creates a new revision and never silently mutates a published profile, Mapping Revision, App UI Release, or activation record.
- A designer can complete the mapped-component path without code; missing runtime behavior routes to a documented developer task.

### Peer review gate

An independent Figma/design-systems reviewer checks source fidelity and designer workflow. A security reviewer audits OAuth, imported content, assets, Mapping Definition authorization and integrity, target package signatures, and trust transitions. Any route from imported content or Code Connect presence to runtime trust without developer review blocks final acceptance.

## 10. Review protocol for every phase

Each phase produces a review packet containing:

- architecture and contract diff;
- implementation diff and affected ownership boundaries;
- commands run and machine-readable test results;
- screenshots, recordings, or fixtures for visible behavior;
- accessibility, security, migration, and persistence impact;
- acceptance checklist with links to evidence;
- known gaps and explicitly deferred work;
- rollback or removal procedure.

At least one reviewer must be independent of the phase implementation, and the relevant owner named in the phase gate must participate. Review findings use severity:

| Severity | Meaning | Gate behavior |
|---|---|---|
| P0 | Security breach, data loss, or unusable core path | Must fix and re-review |
| P1 | Incorrect architecture, persistence, permission, or core UX behavior | Must fix and re-review |
| P2 | Important quality or maintainability gap | Fix or obtain written owner acceptance with a tracked follow-up |
| P3 | Non-blocking polish or documentation issue | Track before the next relevant milestone |

The implementer records the resolution and evidence for every finding. A verbal “looks good” is not sufficient. Reviewers verify the revised state, not only the original diff.

## 11. Final cross-layer review

After Phase 5, run one end-to-end review across architecture conformance, session durability, component contracts, visual quality, accessibility, Figma trust boundaries, Agent behavior, DSH integration, artifact portability, and package trust.

The final release candidate must retain one evidence bundle and rerun, rather than merely reference, this cross-layer matrix:

- the three domain journeys in clean DSH Profiles, including multi-turn update, denied sensitive action, and text-only completion;
- out-of-tree bundle installation, external event registration and append, restart, plugin removal with readable standard transcript, and reinstall with deterministic GenUI projection recovery;
- session reconnect, process restart, fork, compaction, stale and duplicate interaction, and command/outbox crash recovery covering idempotent replay plus at-most-once `outcome_unknown` reconciliation;
- activation changes under both release-pin policies, historical Surface restore against its recorded digest, missing-release migration or text fallback, and rejection of cross-scope interactions;
- full keyboard path, automated critical-accessibility scan, screen-reader smoke test, reduced motion, long localization, and visual regression under every released Style Preset;
- Figma source capability detection, unsupported preview-only behavior, forged or tampered Mapping Definition and Revision rejection, invalid target package signature, and sync without production change;
- cross-app-scope denial for every runtime and admin operation supported by the local Host adapter;
- package and release digest tampering, dependency or permission escalation, component revocation into safe fallback, and package audit;
- immutable App UI Release resolution in two clean Host adapter instances, activation-record rollback, restart recovery, and confirmation that no secret, development-machine path, or loopback-only dependency entered the release.

Any failed rerun reopens the owning phase gate. Final reviewers sign the evidence bundle only after the revised candidate passes.

## 12. Metrics retained across phases

### Product and UX

- task completion, time to completion, abandonment, clarification turns, correction rate, and preference versus text-only;
- appropriate text, inline, or workspace selection;
- time to first useful interaction and workspace task completion;
- visual consistency across Agent-generated Surfaces and domains;
- designer time from opening Studio to verifying an applied profile;
- save-versus-apply confusion and Figma mapping completion rate.

### Agent and runtime

- catalog retrieval size, first-pass validity, repair, unsupported component, wrong action, and fallback rate;
- model-context tokens consumed by capabilities and accepted state;
- time to skeleton, committed Surface, update, and interaction round trip;
- duplicate, stale, restore, renderer, and profile-resolution outcomes.

### Design management and safety

- validation failures by component, profile field, import source, and viewport;
- accessibility violations introduced by editable values;
- publish, apply, rollback, mapping, sync, migration, and revocation success;
- unauthorized writes, locked-field attempts, invalid imports, and app-scope denials.
