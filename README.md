# AlterKey

*Faster token control, dynamic shadows, and reusable characters for Owlbear Rodeo.*

**English** | [Português (Brasil)](README.pt-BR.md)

AlterKey is an extension for Owlbear Rodeo designed to keep token management simple during play. Switch character images with keyboard shortcuts, mirror tokens, bring scenes to life with dynamic shadows, and save prepared characters to a reusable token library.

## Features

- **Mirror:** flip tokens horizontally from the keyboard or context menu.
- **Token Variants:** switch between up to eight images per token, each with its own scale.
- **Dynamic Shadows:** project shadows based on character silhouettes, with scene-wide and individual lighting settings.
- **Token Library:** save and reuse prepared characters with their variants, shadow settings, and compatible attachments.
- **Multi-selection and Copy / Paste:** apply shortcuts to multiple tokens and reuse variant sets.
- **Room settings:** enable or disable features, choose English or Brazilian Portuguese, and use Owlbear Rodeo's light or dark theme.

## Installation

Add AlterKey to your Owlbear Rodeo account using its manifest URL:

```text
https://alter-key.vercel.app/manifest.json
```

The URL serves the currently deployed release.

## Quick controls

Press `V` to activate the AlterKey tool. With the tool active, use the following shortcuts on selected image tokens:

| Shortcut | Action |
| --- | --- |
| `V` | Activate AlterKey |
| `1` | Mirror selected token(s) |
| `2–9` | Switch to the matching variant slot |
| `Shift + Click` | Add or remove a token from the selection |

### Mirror and multi-selection

Select one or more image tokens and press `1` to mirror them horizontally. Mirror is also available from the context menu.

Hold `Shift` and click tokens while the AlterKey tool is active to build or modify your selection. Mirror and variant shortcuts can then be applied to the selected tokens together.

![Selecting multiple tokens with AlterKey](docs/images/multi-selection.png)

## Token Variants

A token can hold up to eight image variants, including its base image. Use shortcuts `2–9` or click a thumbnail in the **Variants** section of the token context menu. The active variant is highlighted.

![AlterKey variants panel](docs/images/variants.png)

### Managing variants

The GM can add images from the Owlbear asset library, reorder variants by dragging their cards, and remove inactive extra variants.

- Slot `2` is the base variant and is protected by default.
- Slots `3–9` hold additional variants.
- Enable **Reorder base variant** in room settings to swap another variant into slot `2`. The previous base moves to the other slot and becomes a regular extra variant.
- Switch away from an active extra variant before removing it.

### Individual scale and image synchronization

Each variant retains its own scale. New variants initially inherit the base variant's scale; resizing a token manually updates only its active variant. Switching images preserves the token's current mirror orientation.

![Switching between variants with different scales](docs/images/variant-scale.gif)

Owlbear Rodeo's native **Replace Image** action can also update the active variant. To protect existing variants during rapid switching, AlterKey does not automatically overwrite the active slot with an image already registered in another slot.

### Copy / Paste

The GM can use **Copy variants** and **Paste variants** in the context menu to transfer extra variants (`3–9`) to one or more destination tokens, preserving their individual scales. Each destination keeps its own base variant in slot `2`. If its current image is no longer part of the new variant set, it returns to the base image.

## Dynamic Shadows

Add projected shadows that follow character silhouettes as tokens move, rotate, resize, mirror, or change variants.

![Adjusting dynamic shadow settings and switching a token variant](docs/images/dynamic-shadows.gif)

> **For best results:** use full-body humanoid tokens with a transparent background and a clearly defined silhouette, especially around the feet. Circular or coin-style tokens, such as the default Owlbear Rodeo tokens shown here, also work, but their shadows follow the circular outline of the artwork. Humanoid tokens generally produce a more natural ground-shadow effect.

### Adding a shadow

1. Enable **Dynamic Shadows** in the AlterKey room settings.
2. Right-click a character token and select **Toggle shadow**.
3. Move the token or switch its variant to see the shadow follow it.

### Scene lighting

Open **Scene shadow settings** from the AlterKey panel to adjust the shared lighting of the current scene.

![Global scene shadow settings](docs/images/shadow-settings.png)

The controls include direction, length, opacity, softness, vertical offset, and contact shadow. Use **Restore defaults** to return to the default settings.

### Individual token shadows

Choose **Configure shadow** in a character's context menu to customize its shadow independently:

| Mode | Behavior |
| --- | --- |
| **Global** | Uses the current scene's lighting settings. |
| **Individual** | Uses custom settings for this token. |
| **Disabled** | Turns off the shadow while retaining individual settings. |

Changes are previewed locally. Click **Save** to apply them or **Cancel** to discard the preview. Hidden characters can retain their shadows: those shadows are visible to the GM, not to players.

## Token Library

Prepare a character once, save it as a favorite, and reuse it across scenes without rebuilding its AlterKey configuration.

![Token Library with saved characters](docs/images/token-library.png)

### Save and reuse a character

1. Right-click a standalone character token and select **Save to Library**. Alternatively, select a character and use **Save selected** inside the library.
2. Open **Token Library** from the AlterKey panel.
3. Find a favorite and click **Insert** to place an independent copy at the center of the current viewport.

![Saving and reusing a character with variants and shadow settings](docs/images/token-library.gif)

Favorites preserve the character image, name, variants, individual scales, mirror state, shadow configuration, and other supported token properties. Compatible direct attachments are also preserved, including static and animated image attachments (such as GIF or WebM), supported shapes and labels, and compatible Colored Rings. Nested attachments, unsupported effects, and arbitrary third-party metadata are not copied.

Each insertion creates a new independent token and new copies of its supported attachments. Global-mode shadows use the destination scene's lighting.

### Organize favorites

Favorites are sorted alphabetically and can be searched or filtered by category. Use the card actions to edit the library name or category, duplicate, export, or delete a favorite.

To replace a favorite's saved token configuration, select the updated character in the scene, open the favorite's edit dialog, and enable **Replace token settings with the currently selected character** before saving. Previously inserted copies remain independent.

### Import and export

Export individual favorites from their cards or use **Library backup** to export the entire collection as a JSON file. When importing, choose whether to skip matching favorite IDs, replace duplicates, or keep both copies, then confirm the import.

Favorites are stored locally using browser storage (IndexedDB), separated by Owlbear player ID. They are available across scenes in the same browser and extension origin, but do not automatically synchronize across browsers or accounts.

**Important:** backups include configuration and image URLs, not the image files themselves. Assets must remain accessible to display correctly after import. Only import backups you trust, and export a backup before clearing browser data or switching to another browser.

## Room settings

Open AlterKey from the extension toolbar to access its settings.

![AlterKey room settings](docs/images/settings.png)

The GM can enable or disable Mirror, Variants, Copy / Paste, base variant reordering, Dynamic Shadows, and Token Library. Base variant reordering is disabled by default; the other features are enabled by default. Disabling shadows or the library does not delete saved settings or favorites.

The panel also lets the GM choose the room's interface language (English or Português (Brasil)). English is the default. AlterKey follows Owlbear Rodeo's light and dark themes.

## Permissions

Players can mirror tokens and switch variants when Owlbear Rodeo grants them permission to update those tokens. Managing variants, reordering, Copy / Paste, changing room settings, managing shadows, and managing the Token Library are GM-only operations. Players can see room settings but cannot change them.

## Development

AlterKey is built with vanilla JavaScript, the Owlbear Rodeo SDK, and Vite.

Requirements: Node.js 20.19.x or 22.12+ (see [`package.json`](package.json) for the supported range) and npm.

```bash
npm install
npm run dev
```

For local testing, install `http://localhost:5173/manifest.json` in Owlbear Rodeo.

Run the automated regression suite and generate a production build:

```bash
npm test
npm run build
```

The production output is generated in `dist/`. The native IndexedDB check can be run separately by opening `http://localhost:5173/scripts/verify-library-storage.html` while the dev server is running.

See [Architecture](docs/ARCHITECTURE.md), [Testing](docs/TESTING.md), [Release](docs/RELEASE.md), and the [Changelog](CHANGELOG.md) for more information.

## Acknowledgements

AlterKey was inspired in part by **[Chargr](https://github.com/MissingLinkDev/changr)**, an Owlbear Rodeo extension that helped shape the original idea for fast token image switching. AlterKey is an independent project and is not affiliated with or maintained by the Chargr developer.

## Author and license

Created by **Linkpaladino**. Released under the [MIT License](LICENSE).
