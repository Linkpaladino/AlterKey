# Architecture

AlterKey is a vanilla JavaScript extension for Owlbear Rodeo, built with Vite and the Owlbear Rodeo SDK. This document describes the architecture of the 1.2.0 release candidate. The extension deliberately keeps its features modular, uses native Owlbear items and metadata for shared state, and avoids a separate backend or UI framework.

## 1. Runtime and entry points

Vite builds five HTML entry points. The Owlbear manifest in `public/manifest.json` declares the background page and main action popover. The other pages are opened by the extension through the SDK.

| Entry point | JavaScript entry | Responsibility |
| --- | --- | --- |
| `index.html` | `src/main.js` | Background registration, tool and menu setup, variant synchronization, local shadow reconciliation. |
| `settings.html` | `src/features/settings/ui/settings.js` | Room settings and launch buttons for secondary panels. |
| `variants.html` | `src/features/variants/ui/variants.js` | Embedded context-menu variant grid and management actions. |
| `shadows.html` | `src/features/shadows/ui/shadows.js` | Scene-wide or individual shadow editor, including local drafts. |
| `library.html` | `src/features/library/ui/library.js` | Favorite management, insertion, search, and backup controls. |

```mermaid
flowchart TD
    OBR[Owlbear Rodeo SDK] --> BG[Background: main.js]
    BG --> Tool[Shortcuts and Mirror]
    BG --> Settings[Room settings controller]
    BG --> Variants[Variant synchronization]
    BG --> Shadows[Local shadow reconciler]
    BG --> Library[Library context menu]
    SettingsUI[Settings panel] --> OBR
    VariantsUI[Variants embed] --> OBR
    ShadowUI[Shadow editor] --> OBR
    LibraryUI[Token Library] --> OBR
    LibraryUI --> DB[(IndexedDB)]
    ShadowUI -. local draft messages .-> Shadows
    Shadows --> Local[Local attached effects]
```

The background initializes through `OBR.onReady`. Shadow and library registration have independent error handling so an initialization failure in one does not necessarily disable the other features. UI pages are separate execution contexts; module-level variables are not shared automatically between their iframes.

## 2. Source layout

```text
src/
├── config/                 Stable IDs, metadata keys, limits and embed configuration
├── features/
│   ├── mirror/             Horizontal mirroring and menu registration
│   ├── variants/           Variant data, operations, synchronization, clipboard and UI
│   ├── settings/           Room settings repository, menu controller and UI
│   ├── shadows/            Configuration, masks, geometry, shader, reconciliation and UI
│   └── library/            Snapshots, attachments, persistence, backups, catalog and UI
├── i18n/                   English and Brazilian Portuguese dictionaries and helpers
├── shared/                 Cross-feature utilities and lifecycle coordination
├── tools/                  AlterKey tool, shortcut handling and selection interaction
└── main.js                 Background composition root
```

Other repository areas:

- `public/`: extension manifest and icons copied into the production output.
- `scripts/`: project/build checks, regression tests, and a browser-only storage test.
- `docs/`: architecture, testing and release documentation, plus shared README media.
- `.github/workflows/ci.yml`: dependency installation, Node regression suite and production build.
- `vite.config.js`: the five build inputs and development-server CORS configuration for Owlbear Rodeo.

## 3. State, persistence and ownership

The stable namespace is `com.dandan.alterkey`. Do not rename existing metadata keys or database identifiers as part of ordinary refactoring.

| Scope | Identifier / storage | Data and lifetime |
| --- | --- | --- |
| Room | `com.dandan.alterkey/settings` | Feature switches, base reordering permission and language. Shared room state. |
| Scene | `com.dandan.alterkey/shadow-settings` | Global shadow configuration for that scene. |
| Character item | `com.dandan.alterkey/variants` | Ordered array of variant image, grid, name and optional scale data. |
| Character item | `com.dandan.alterkey/active-variant` | Zero-based index of the currently active variant. |
| Character item | `com.dandan.alterkey/shadow` | Enabled state, global/individual mode and retained individual settings. |
| Local scene effect | `com.dandan.alterkey/shadow-preview` | Marker identifying an AlterKey-generated `EFFECT`. Reconstructed locally; not shared token data. |
| Browser IndexedDB | `com.dandan.alterkey.library`, version 1, store `favorites` | Favorite records keyed by `[ownerId, id]` and indexed by `ownerId`. |
| Browser session | `com.dandan.alterkey/active-panel` | Secondary panel instance tracking in session storage, with an in-memory fallback. |
| Background session | Variant clipboard | Temporary extra-variant buffer; not persisted as a library record. |
| Runtime memory | Mask cache, reconciliation state, write queues, drafts | Rebuildable transient state; not included in backups. |

Room and scene metadata are separate from local browser storage. The library is scoped to the extension origin, browser storage and Owlbear player ID, not to a particular room or scene. It is not cloud synchronization. A different browser, deployment origin or player identity may have a different library. Clearing site data can remove favorites; JSON export provides a portable backup of the records, not the referenced asset files.

### Room defaults

`settings.repository.js` normalizes missing or invalid settings. Mirror, Variants, Copy / Paste, Dynamic Shadows and Token Library default to enabled; base variant reordering defaults to disabled; language defaults to `en`. The GM may select `pt-BR`.

Settings updates are queued within the repository. `settings.controller.js` coalesces pending menu refreshes and uses applied-state keys to avoid recreating unchanged menus. Disabling a feature removes or disables its entry points without intentionally deleting its stored data. Shadow synchronization removes its local effects when disabled.

## 4. Mirror, shortcuts and variants

### Responsibilities

- `mirror.service.js` and `mirror.menu.js`: horizontal mirroring and its contextual action.
- `tools/shortcuts.tool.js`: tool activation, shortcut dispatch and multi-selection behavior.
- `variants.repository.js`: read and write the ordered variant array and active index.
- `variants.mapper.js`: clone image/grid values, normalize scale magnitudes, compare relevant data and apply a variant to a scene item.
- `variants.service.js`: selection and token switching, base initialization and removal rules.
- `variants.assets.js`, `variants.order.js`: asset selection and reordering.
- `variants.clipboard.js`, `variants.clipboard.menu.js`: temporary extra-variant copy/paste behavior.
- `variants.sync.js`, `variants.writes.js`: synchronization and coordinated writes.
- `variants/ui/`: embedded card grid, rendering, pointer-based reordering and interactions.

### Invariants

- Keyboard `1` mirrors; `2–9` address variant indices `0–7`. There are at most eight variants per token.
- Index `0` (slot `2`) is the base and cannot be removed. Base reordering is disabled by default; when enabled, it can be swapped with another slot, making that slot's previous image the new base.
- Extra slots `3–9` are GM-managed. An active extra variant cannot be removed.
- A variant has a name, image descriptor, grid descriptor and scale magnitude. New variants inherit the current base scale; older metadata without scale is normalized when needed.
- The sign of the current item scale represents mirror orientation and is retained when applying variant scale magnitudes.
- Copy / Paste transfers extra variants only, retaining the destination base and stored scales. If the displayed extra image no longer exists after Paste, the destination returns to its base.
- Native resizing and Replace Image are synchronized into the active variant where the change is recognized as external. An image URL already stored in a different slot is deliberately not copied over the active slot by the synchronizer.

### Switching and synchronization

Rapid switching is a correctness concern, not just a performance concern. Concurrent SDK updates and intermediate image/index snapshots previously allowed the synchronizer to overwrite other slots.

`variants.writes.js` provides a promise-based write queue and, where available, an origin-wide Web Lock named `com.dandan.alterkey/variant-writes`. The switch queue coalesces consecutive pending requests for the same target selection. It does not cancel a write that has already started. A fresh SDK item snapshot is obtained within the coordinated switch operation; already-active matching variants avoid unnecessary mutations.

`variants.sync.js` observes item changes, checks the modifying player ID and relevant variant fields, accumulates affected item IDs, and uses the same write coordination for synchronization. It checks the scene epoch before applying queued changes and ignores recognized cross-slot URL mismatches. Failures are logged without spinning on retries; subsequent scene events may retry.

The embedded menu reads state without persisting an implicit base just because the menu was opened. It parallelizes independent reads, avoids irrelevant player-driven rebuilds, and requests asynchronous thumbnail decoding.

Web Locks coordinate participating contexts on the same origin when the browser supports them. The fallback queue is local to one execution context; neither mechanism is a distributed lock across different players' browsers. Not every administrative variant operation uses this switch queue. Multiplayer contention therefore remains a separate QA concern.

## 5. Dynamic Shadows

### Configuration model

`shadows.config.js` defines the global defaults and normalizes allowed settings:

| Setting | Default | Accepted range |
| --- | ---: | --- |
| Direction | 31° | 0–360 |
| Length | 65 | 5–100 |
| Opacity | 55 | 0–100 |
| Softness | 30 | 0–100 |
| Vertical offset | 0 | -20–20 |
| Contact shadow | Enabled | Boolean |

A character has an `enabled` flag and `mode` (`global` or `individual`), plus an optional retained individual configuration. Disabling a token's shadow does not discard that configuration. `shadows.settings.js` persists scene/token settings, while `shadows.repository.js` handles eligibility and toggling. Both enforce the relevant GM, feature and scene readiness checks for writes.

### Rendering pipeline

```mermaid
flowchart TD
    State[Token and scene metadata] --> Filter[Eligibility and change filter]
    Filter --> Reconcile[Shadow reconciler]
    Reconcile --> Mask[Alpha mask cache]
    Reconcile --> Geo[Geometry and projection]
    Mask --> Renderer[Shared SkSL shader and uniforms]
    Geo --> Renderer
    Renderer --> Effect[Local MOUNT effect attached to token]
```

1. `shadows.mask.js` loads the image with anonymous CORS and an eight-second load timeout. A scan reduced to at most 256 pixels on its longest side locates the nontransparent bounds. Fully opaque or empty silhouettes are rejected.
2. The silhouette is resampled into a padded 30 × 30 alpha mask with four-bit alpha values. The cache holds up to 128 masks by image URL using LRU eviction and deduplicates concurrent loads; it does not retain full-size source images as cache entries.
3. `shadows.geometry.js` computes the local effect bounds, ground anchor, projected body size and mirror orientation from token geometry, grid DPI and shadow configuration. Shared defensive geometry checks reject excessive values.
4. `shadows.shader.js` packs mask rows into uniforms and defines a reusable SkSL shader. Projection, interpolation, opacity, softness and contact shading use uniforms rather than generating shader source per image.
5. `shadows.renderer.js` creates a local, locked, noninteractive `STANDALONE` effect on the `MOUNT` layer, attached to the token. Ordinary translation follows native attachment behavior; scale and rotation are handled by the effect calculation. Mask uniforms are reused through a WeakMap.

This is a projected artwork silhouette, not a physically simulated light source or a map-wide lighting/occlusion engine. Full-body humanoid artwork with transparent surroundings and a clear ground contact tends to look best; circular artwork projects its own outline. Animated attachments are a library capability, not a promise of frame-by-frame animated shadow silhouettes.

### Reconciliation and performance

`shadows.preview.js` is the background synchronization controller despite its historical filename. It listens for scene readiness, relevant scene items, grid and metadata changes, room feature state and player role. The dirty/running loop coalesces work; scene epochs invalidate stale operations after scene changes or eligibility changes.

`shadows.changes.js` compares only relevant shadow signatures. Position is intentionally excluded, because native attachment movement handles translation. `shadows.reconcile.js` tracks rendered and failed signatures, removes obsolete or duplicate effects, and uses up to four independent workers. Before applying a new effect, it rechecks the current token and signature. Existing effects update uniforms and geometry without replacing identical shader source. A failed image does not stop the remaining workers; failed signatures are tracked until relevant state changes or reconciliation is reset.

Each client reconstructs its own local effects from shared metadata. Hidden tokens are eligible only for the GM; their local effect can opt out of inherited visibility. Players do not receive a shared shadow effect that reveals a hidden character. Role changes and scene changes trigger reconciliation.

### Drafts and the editor

The scene editor and individual editor share `shadows/ui/`. `shadows.session.js` sends local SDK broadcast messages on `com.dandan.alterkey/shadow-draft`; these are temporary, not metadata writes. Messages are debounced, coalesced, sequenced, and refreshed while the editor is active. `shadows.draft.js` validates the current connection and GM role, rejects older messages, and expires the draft after 2.2 seconds without refresh. Save commits normalized metadata; Cancel or closure clears or expires the draft. Only committed configuration should propagate to other clients.

## 6. Token Library

### Module boundaries

| Module | Responsibility |
| --- | --- |
| `library.runtime.js` | Inject SDK scene/player/viewport APIs, builders and repository into the service. |
| `library.favorites.js` | Save, list, insert and remove; enforce feature, GM, owner and scene-revision checks. |
| `library.serializer.js` | Capture and rebuild standalone character snapshots. |
| `library.attachments.js` | Capture direct shared attachments and reconstruct them relative to the new root. |
| `library.attachments.validation.js` | Allowed attachment types, metadata, style and geometry validation. |
| `library.repository.js` | IndexedDB connections and CRUD transactions. |
| `library.management.js` | Save selected character, edit details/snapshot, duplicate. |
| `library.catalog.js` | Display names, category lists, filtering, variant counts and detail limits. |
| `library.backup.js` | Backup format, encoding/decoding and duplicate import planning. |
| `library.backup.validation.js` | Record, image, metadata, JSON and geometry validation. |
| `library.backup.transaction.js` | Atomic batch import transaction. |
| `library.menu.js`, `library.panel.js`, `ui/` | Menu registration, popover, card rendering, editing, backup controls and UI lifecycle. |

### Snapshot and insertion flow

```mermaid
flowchart LR
    Token[Standalone CHARACTER image] --> Capture[Serializer and attachments]
    Capture --> Record[Version 1 snapshot]
    Record --> DB[(IndexedDB)]
    DB --> Insert[Favorite insertion]
    Insert --> Build[SDK item builders]
    Build --> Scene[New root and direct attachments]
    DB --> JSON[Portable JSON backup]
    JSON --> Validate[Validation and duplicate planning]
    Validate --> DB
```

A favorite record stores `ownerId`, `id`, `createdAt`, optional `updatedAt`, `name` and `category`, and a `snapshot`. The version-1 snapshot includes image/grid descriptors, name, text, scale, rotation, visibility, locked state, supported optional native fields, and an allowlist of AlterKey metadata (variants, active index, shadow). Original scene ID, item ID and absolute scene position are not used as the identity of the inserted character.

Only standalone `IMAGE` items on the `CHARACTER` layer are eligible root tokens. Capturing or replacing a snapshot includes compatible direct attachments. A fresh SDK-built token is inserted at the center of the current viewport; attachment items are rebuilt with their own IDs and `attachedTo` references to the new root. The service inserts one favorite per action. Attachment offsets and supported shape dimensions are scaled by the destination/source grid DPI ratio. Inserting a favorite does not modify the saved snapshot or other instances; shadow effects are subsequently recreated by the local reconciler.

`library.management.js` can update a favorite's name/category alone or replace its snapshot with the currently selected standalone token. A duplicate favorite receives a new library record ID. Names and categories are limited to 100 and 60 characters respectively. The catalog supports accent-insensitive search and natural alphabetical ordering.

### Attachment compatibility

- Direct shared `IMAGE`, `SHAPE` and `LABEL` attachments are supported subject to type, layer and geometry checks, including compatible animated image/video artwork.
- Capture honors the native `COPY`-disabled attachment behavior and skips unsupported items. A fallback shared-item query is used when the attachment query returns no direct children.
- Unknown metadata is stripped from otherwise supported image attachments; shapes and labels with unrecognized metadata are skipped. The supported Colored Rings circle marker (`rodeo.owlbear.colored-rings/metadata` with `enabled: true`) is explicitly allowed.
- A favorite supports up to 32 validated attachments. Nested attachment graphs, arbitrary extension state and local effects are outside the supported format. This is intentional: copying external IDs blindly could connect a new token to unrelated external state.

### IndexedDB and backup format

The database and object store are version 1. Connection attempts are reused; blocked/failed attempts can be retried, abandoned late connections are closed, and version-change/close events invalidate the cached connection. CRUD operations resolve when their transactions complete. Import uses a single read-write transaction to apply duplicate planning and writes together.

Portable JSON uses the following envelope:

```json
{
  "format": "alterkey-token-library",
  "version": 1,
  "favorites": []
}
```

Each entry contains portable record fields and its snapshot, excluding the local owner ID. Import assigns the current owner, validates the entire file before committing and supports `skip`, `replace`, and `keep` (new ID for a colliding favorite). Limits include 16 MiB of UTF-8 JSON, 5,000 records per backup and JSON depth of 32. Duplicate IDs inside the incoming file are rejected. The schema version is independent of the extension release version; do not change it solely because AlterKey is released as 1.2.0.

Asset descriptors preserve URLs, not embedded media. Asset availability, access permissions and CORS may differ when backups are moved across browsers/accounts. Valid older snapshots without optional attachment fields remain supported.

### Library UI and performance

The UI separates rendering, cards, editor, catalog results and backup controls. Existing cards are reused when visible data matches. Results are assembled in batches of 32, obsolete jobs are canceled, and search input is debounced by 100 ms. Operations lock controls while busy; disposing the panel cancels pending search/render/height work. Scene loss, role loss or disabling the library invalidates the panel. These measures reduce main-thread work but do not establish a guaranteed maximum FPS or library size for all devices.

## 7. Shared infrastructure and lifecycle

| Shared module | Responsibility |
| --- | --- |
| `selection.js` | Shared selection helpers for token tools. |
| `permissions.js` | GM role helper; SDK permissions still govern item updates. |
| `theme.js` | Owlbear light/dark theme synchronization. |
| `latest-task.js` | Single running task with latest pending value and coordinated close, used for coalesced updates. |
| `panels.js` | Serialized secondary popover opening, session instance markers, BroadcastChannel liveness probes, parent action closure. |
| `content-height.js` | Shared ResizeObserver-based height measurement, coalesced SDK updates and disposal guards. |
| `geometry-limits.js` | Finite/bounded geometry, minimum DPI and derived image span validation. |

Secondary panels use a session-scoped instance ID rather than querying closed popover dimensions. `showExclusivePanel` coordinates shadow and library popovers, and `observeParentAction` closes panels launched from the main action when it closes. The individual token shadow editor does not require the main action to stay open. Height observation stops on disposal or `pagehide`; an SDK call already in progress cannot necessarily be canceled.

User-facing text belongs in `src/i18n/en.js` and `src/i18n/pt-BR.js`. UI modules consume translated messages and Owlbear's current theme rather than storing presentation preferences in token metadata.

## 8. Permissions, validation and failure handling

- GM-only: room settings, variant management (add/remove/reorder/copy/paste), shadow configuration/toggle and library operations. Players may mirror/switch allowed tokens subject to SDK item-update permissions.
- Local library ownership is checked using the player ID and a ready, unchanged scene; this is not a server-side access-control system or encryption of browser storage.
- Backup validation rejects unexpected metadata, malformed schemas, prototype-mutating JSON keys, unsupported image URL protocols and invalid dimensions. URLs must use HTTP(S), have no embedded credentials and declare a supported image/video MIME prefix.
- `geometry-limits.js` defines AlterKey-specific safety bounds: absolute geometry values up to 1,000,000, minimum grid DPI of 0.001, and derived image span up to 10,000 grid units. These are defensive limits, not Owlbear platform limits.
- Variant thumbnail attributes are escaped before HTML insertion. UI errors are handled with notifications/status messages and console diagnostics rather than leaving controls permanently busy.
- Failed or stale asynchronous work should not mutate a different scene or overwrite the newest pending state. This is enforced by local revision checks and coordinated paths where implemented, not a guarantee of distributed atomicity.

## 9. Build, testing and release boundaries

The project uses ES modules, the Owlbear Rodeo SDK (`^3.1.0`) and Vite (`^8.3.0`). `package-lock.json` is the dependency-resolution source; the declared Node requirement is `^20.19.0 || >=22.12.0`. CI uses Node 22 and runs `npm ci`, `npm test` and `npm run build`.

```bash
npm ci
npm test
npm run build
npm run preview
```

`npm test` discovers the `scripts/verify-*.mjs` Node checks, excluding the browser-only `verify-library-storage.mjs`. The current release candidate contains 19 Node checks covering project structure, variants and rapid-switch races, shadows and performance, favorites, attachments, backup validation, storage recovery and panel lifecycle. The build also validates the manifest, all five entry points, icons and generated assets in `dist/`.

For actual IndexedDB behavior, run the development server and open `http://localhost:5173/scripts/verify-library-storage.html`. Use `docs/TESTING.md` for the manual test matrix and `docs/RELEASE.md` for the publishing workflow. Simulated SDK tests do not substitute for real Owlbear multi-client permissions, GPU/memory profiling, browser compatibility or hosted deployment checks.

## 10. Maintenance conventions

- Keep stable IDs, metadata keys, stored schemas and default normalization backward-compatible. Add explicit migration logic if a future schema change is necessary.
- Keep feature rules in services and repositories, rendering in UI modules, and synchronization independent of user-facing messages.
- Prefer targeted SDK calls, event-driven updates, bounded caches and latest-state queues over repeated polling or speculative refactors.
- Avoid serializing local effects, copying arbitrary third-party metadata, or making new features depend on optional extensions.
- Validate input before writing or constructing scene items; preserve mirror orientation and active-variant invariants.
- Add a focused regression check for each reproducible bug, including failure paths, stale state and rapid repeated commands where relevant.
- Keep both README languages and dictionaries aligned when changing user-visible behavior. Update the changelog for release-visible changes and the architecture document when module responsibilities or persistence contracts change.
- Do not treat generated `dist/` assets as the source of truth. Rebuild from reviewed source before publication.
