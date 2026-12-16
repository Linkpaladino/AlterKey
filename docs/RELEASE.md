# Release process

This guide prepares AlterKey **1.2.0** for publication. Use `release/1.2.0` as the release branch and `v1.2.0` as the final Git tag. Keep the production deployment unchanged until hosted QA passes.

## 1. Prepare the release candidate

- Keep the release in feature freeze: only fix confirmed release-blocking regressions.
- Confirm `package.json`, both root version fields in `package-lock.json`, and `public/manifest.json` agree on `1.2.0`.
- Preserve `manifest_version`, the extension author, the existing action and background paths, and persistent metadata/storage identifiers. Do not change the production manifest URL.
- Check `README.md`, `README.pt-BR.md`, `CHANGELOG.md`, `LICENSE`, `docs/ARCHITECTURE.md`, `docs/TESTING.md` and the eight shared media files under `docs/images/`.
- Keep the `1.2.0` changelog entry marked Unreleased until production has passed its final smoke test.
- Use Node.js 22.12+ (or another version allowed by `package.json`). Run `npm ci` if dependencies need a clean installation; do not regenerate or upgrade the lockfile during release preparation.
- Export a Token Library backup before testing. Use a separate test room and retain the previous stable production deployment for rollback.

## 2. Manual QA and automated validation

Complete applicable items in [TESTING.md](TESTING.md) using the release candidate source. Record any skipped checks and their reasons; do not treat skipped tests as passes. Mobile checks may be completed with the hosted preview.

```bash
npm test
npm run build
```

The Node suite and production build verification must pass. Native IndexedDB is a separate browser test: with `npm run dev` running, open `http://localhost:5173/scripts/verify-library-storage.html` and confirm success.

The build verifies the source and generated assets. Confirm that `dist/` contains:

- `index.html`, `settings.html`, `variants.html`, `shadows.html`, `library.html`;
- `manifest.json` with version `1.2.0`;
- `icons/alterkey.svg`, `icons/alterkey-icon.png`, `icons/library.svg`, `icons/shadow-preview.svg`, `icons/shadow-settings.svg`;
- the bundled JavaScript and CSS assets.

Do not edit `dist/manifest.json` manually; rebuild from `public/manifest.json`.

## 3. Test the production build locally

```bash
npm run preview
```

Install the manifest from the preview URL printed by Vite (normally `http://localhost:4173/manifest.json`). Repeat the core GM/PLAYER smoke tests. Confirm that the compiled build behaves like the development version before pushing the release candidate.

## 4. Push the release branch

Check the current branch, working tree and remote before creating or switching to the release branch. Run the following from the prepared local release candidate, if `release/1.2.0` does not already exist:

```bash
git status
git branch --show-current
git switch -c release/1.2.0
```

If the branch already exists, switch to it instead and ensure the intended changes are present. Review the complete diff before staging. Do not commit `node_modules/`, `dist/`, local environment files, private assets or temporary backups.

```bash
git add .
git diff --cached --stat
git diff --cached --check
git commit -m "Release AlterKey v1.2.0"
git push -u origin release/1.2.0
```

If the branch is already tracking its remote, subsequent changes can use `git push`. Do not merge into `main` yet. Open a pull request targeting `main` for CI validation; require all applicable checks to pass before merging.

## 5. Vercel preview deployment

Confirm that Vercel creates a preview deployment for `release/1.2.0` and that the production branch is still `main`. Use the actual preview deployment's public `manifest.json` URL to install the release candidate in Owlbear Rodeo. Verify the manifest version, page and icon availability, and the absence of loading errors.

The production URL must remain unchanged during preview testing. Use a separate test room or account as appropriate; do not load two AlterKey runtimes into the same test room simultaneously.

Token Library favorites are stored in IndexedDB and scoped to the browser origin and owner. A preview deployment or localhost can therefore have a different library from production. Export and import a test backup when necessary; backups reference images rather than embedding their bytes, and those images must remain accessible.

## 6. Hosted QA

Repeat relevant checks in [TESTING.md](TESTING.md) on the preview. At minimum, verify:

- core shortcuts, Mirror, multi-selection and Copy / Paste;
- all eight variant slots, rapid switching, per-variant scales, `Replace Image`, base variant reordering and full-card drag and drop;
- Dynamic Shadows: global and individual controls, preview/cancel/save, hidden-token visibility, movement, scale, mirroring, rapid variant changes and scene switching;
- Token Library: save, insert, update, rename, search, duplicate, delete, persistence, compatible attachments (including animated images), JSON export/import and duplicate policies;
- settings toggles, independent individual shadow editor, mutually exclusive secondary panels and closure with the main action;
- GM and PLAYER permissions, multiplayer synchronization and isolation of unsaved shadow previews;
- English and Portuguese, light and dark themes, desktop and at least one touch/mobile device;
- responsiveness on a populated scene and a prolonged session, with browser/GPU/memory observations where available.

Use eight intact distinct variants to verify that repeated rapid switching does not overwrite images or scales, including after reload. Record results from the actual Owlbear session separately from Node simulations.

Do not proceed if a release-blocking regression is found. Fix it on the release branch, rerun tests and verify the updated preview before merging.

## 7. Merge to production

Once hosted QA and CI pass, merge the release pull request into `main`. Confirm that Vercel successfully deploys the new production build to:

```text
https://alter-key.vercel.app
```

Verify the public manifest returns version `1.2.0` and the expected assets:

```text
https://alter-key.vercel.app/manifest.json
```

Install or reload the production extension and perform one final GM/PLAYER smoke test. Verify that previously saved token settings and existing production favorites remain usable. If a critical regression occurs, restore the previously verified production deployment through Vercel and reconcile the source branch before another release attempt. Do not assume reverting code automatically restores overwritten data; keep the backup available.

## 8. Finalize the release

Only after the production smoke test passes:

- Replace `Unreleased` in the `1.2.0` heading of `CHANGELOG.md` with the actual release date (ISO format `YYYY-MM-DD`). Preserve the older release entries.
- Commit and push the changelog date on `main`, then confirm that the final commit and production deployment are consistent.
- Confirm that the working tree is clean, that `main` is up to date, and that `v1.2.0` is not already in use. Tag the verified release commit and push the tag explicitly:

```bash
git switch main
git pull --ff-only origin main
git status
git tag -a v1.2.0 -m "AlterKey v1.2.0"
git push origin refs/tags/v1.2.0
```

- Publish a GitHub Release for `v1.2.0`, using the corresponding changelog notes and the existing public manifest URL. Do not mark the release as a prerelease once it has passed production QA.
- Check both README languages, image/GIF rendering, and the public installation link on GitHub.

Store/showcase submission or updates can be prepared separately after the public extension URL is stable.
