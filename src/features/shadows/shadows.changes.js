import { shadowSignature } from "./shadows.reconcile.js";

// Native attachments handle position-only updates. Compare only properties
// that require the shadow reconciler; scene/grid/draft events remain separate.
export function createShadowChangeFilter(isEnabled, getConfig) {
  let previous = null;
  function changed(items) {
    const next = new Map();
    let different = previous === null;
    for (const item of items) {
      if (!isEnabled(item)) continue;
      const signature = shadowSignature(item, 0, getConfig(item));
      next.set(item.id, signature);
      if (previous?.get(item.id) !== signature) different = true;
    }
    if (previous?.size !== next.size) different = true;
    if (different) previous = next;
    return different;
  }
  return { changed, reset() { previous = null; } };
}
