# Changelog

All notable changes to AlterKey will be documented in this file.

## 1.2.0 — Unreleased

This release expands AlterKey with Dynamic Shadows and Token Library while refining the responsiveness and reliability of the original token tools.

### Added

- **Dynamic Shadows:** projected, silhouette-based shadows for character tokens, generated from transparent image artwork.
- Scene-wide shadow settings for light direction, length, opacity, softness, vertical offset, and contact shadow.
- Individual token shadow settings, with global, individual, and disabled modes. Previously configured individual values are retained when changing modes.
- Local, live shadow previews with Save, Cancel, and Restore defaults controls.
- Context-menu actions to toggle and configure shadows, including hidden characters. Hidden-character shadows are rendered for the GM only.
- **Token Library:** a persistent, locally stored collection of reusable character favorites, accessible across scenes when using the same browser storage and player identity.
- Save and insert character snapshots with their variants, active variant, individual scales, mirror orientation, shadow settings, and supported native token properties.
- Preserve compatible direct attachments, including images and animated image/video effects, shapes, labels, and supported Colored Rings attachments.
- Search favorites by name or category, with accent-insensitive matching and alphabetical sorting; rename, categorize, duplicate, update, or delete favorites.
- Replace a favorite's stored snapshot using a selected character without recreating the favorite.
- Export individual favorites or the complete library as JSON; import backups with skip, replace, or keep-both duplicate policies and confirmation before writing.
- Independent room-level switches for Dynamic Shadows and Token Library, enabled by default and preserving saved data when disabled.
- Bilingual README documentation, updated screenshots, and demonstrations of shadows and the library.

### Changed

- Use a shared SkSL shader with per-silhouette uniforms instead of generating different shader source for each token image, reducing potential recompilation during variant switches.
- Cache up to 128 reduced shadow masks by image URL, reuse in-flight loads, and process shadow reconciliation with up to four concurrent workers.
- Skip shadow reconciliation for position-only changes; native attachment behavior handles ordinary token movement.
- Coalesce pending shadow previews and settings/menu updates to avoid unnecessary SDK operations.
- Make variant menu initialization read-only, parallelize independent reads, avoid unnecessary thumbnail rebuilds, and request asynchronous image decoding.
- Reuse unchanged library cards, render large result sets in batches of 32, and debounce search input.
- Resize settings, shadow, and library panels according to their content; coordinate secondary panels and close those opened from the main action when it closes.
- Centralize panel height observation, geometric validation, and asynchronous task coordination in shared modules.
- Keep the project dependency footprint unchanged and declare the Node.js requirements for the current build toolchain.

### Fixed

- Prevent variant image/scale data from being overwritten by rapid switches: serialize switch and synchronization writes, coalesce pending requests for the same selection, and ignore known cross-slot image mismatches during synchronization.
- Reduce redundant variant writes and protect pending synchronization against scene changes and SDK failures.
- Prevent slow or inaccessible token images from blocking an entire shadow reconciliation batch; discard stale render results and isolate failures.
- Restore shadow controls and GM-only shadow rendering for hidden characters without exposing their shadows to players.
- Preserve supported animated attachments when saving, updating, exporting, importing, and inserting favorites.
- Rebuild favorites and attachments with new scene item identities and adapt supported attachment geometry to the destination scene grid.
- Recover from blocked IndexedDB connections and close abandoned connections that finish opening after a failed attempt.
- Stop pending panel measurements, search timers, and progressive list rendering after panel disposal.
- Escape variant thumbnail attributes and handle SDK errors in the variant menu.
- Reject malformed backups, unsafe JSON keys, unsupported image URLs, and excessive or invalid geometry before reconstruction.

### Maintenance and testing

- Remove unused prototype copy and multi-insertion paths; the library inserts one favorite per action.
- Add regression checks for variants, rapid switching, shadow synchronization and performance, hidden tokens, attachments, backups, storage recovery, and panel lifecycle.
- Run the Node regression suite through `npm test` and CI; verify all five HTML entry points and required icons during the production build.
- Document the native IndexedDB browser test and the manual GM/PLAYER, performance, and release checks separately from Node simulations.

### Compatibility notes

- Full-body humanoid tokens with transparent backgrounds and clear feet generally produce the most natural ground shadows. Circular tokens with transparent surroundings are supported but project a circular silhouette. Fully opaque images or inaccessible image URLs may not produce a shadow.
- Favorites and JSON backups contain asset references rather than embedded media files. Imported images must remain accessible to the receiving browser/account.
- The library preserves supported direct attachments only; arbitrary third-party extension metadata, nested attachments, and local rendering effects are not general-purpose backup targets.
- Existing variant metadata and valid version-1 library snapshots remain supported. The rapid-switch fix prevents the reproduced corruption but does not reconstruct images already overwritten in older versions.

## 1.1.0

### Added

- Individual scale support for each token variant.
- Synchronization with Owlbear Rodeo's native `Replace Image` action.
- Automatic scale synchronization when resizing the currently active variant.
- Room setting to allow the base variant in slot `2` to be reordered.

### Changed

- New variants now inherit the scale of the base variant when created.
- The base variant can optionally be swapped with another variant, making the new slot `2` the token's base.
- The previous base becomes a regular variant after being swapped and can be removed normally.
- Copy / Paste continues to preserve the current base variant of the destination token.
- Variant reordering can now be started by dragging the entire variant card instead of using a dedicated drag handle.
- Variant scale and token mirroring are handled independently, preserving the current mirror state when switching variants.

### Fixed

- Fixed variants with different image dimensions sharing the same visual scale.
- Fixed `Replace Image` changes being lost when switching away from and back to a variant.
- Fixed drag state cleanup when a reorder gesture is cancelled or ends without moving a variant.

## 1.0.0

### Added

- AlterKey tool activated with `V`.
- Horizontal token mirroring with shortcut `1`.
- Token variant slots mapped to shortcuts `2–9`.
- `Shift + Click` multi-selection while the AlterKey tool is active.
- Automatic base variant creation in slot `2`.
- Fixed base protection for slot `2`.
- GM management of variant slots `3–9` through the Owlbear asset library.
- Variant removal and reordering with active-variant protections.
- Copy and paste of extra variants across tokens while preserving each destination token's base image.
- Room-level feature toggles for Mirror, Variants, and Copy / Paste.
- English and Portuguese (Brazil) localization with live language switching.
- Owlbear light and dark theme integration.
- Pointer-based variant reordering for mouse and touch input.
- GM/PLAYER role-aware management controls.
- AlterKey settings panel.
