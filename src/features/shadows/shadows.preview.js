import OBR from "@owlbear-rodeo/sdk";

import { createPreview, isShadowPreview } from "./shadows.renderer";
import { isShadowEnabled, isShadowToken } from "./shadows.repository";
import { createShadowReconciler } from "./shadows.reconcile";
import { DEFAULT_SHADOW, effectiveShadow } from "./shadows.config.js";
import { readSceneShadow, readTokenShadow } from "./shadows.settings.js";
import { registerShadowDraft } from "./shadows.draft.js";
import { getSettings, readSettings } from "../settings/settings.repository";
import { createShadowChangeFilter } from "./shadows.changes.js";

export async function registerShadowSync() {
  const [settings, initialRole] = await Promise.all([getSettings(), OBR.player.getRole()]);
  let enabled = settings.shadowsEnabled;
  let role = initialRole;
  let global = DEFAULT_SHADOW;
  let epoch = 0;
  let dirty = false;
  let running = false;
  const draft = registerShadowDraft(() => { if (enabled) scheduleSync(); });
  function stateFor(item) {
    const preview = draft.get();
    return item && preview?.tokenId === item.id ? preview.state : readTokenShadow(item);
  }
  function eligible(item) { return isShadowToken(item, role); }
  function shouldRender(item) {
    if (!enabled || !eligible(item)) return false;
    const preview = draft.get();
    // No configuration normalization for every ordinary unshadowed image.
    return preview?.tokenId === item.id ? preview.state.enabled : isShadowEnabled(item);
  }
  function getConfig(item) { return effectiveShadow(stateFor(item), draft.get()?.global ?? global); }
  const changes = createShadowChangeFilter(shouldRender, getConfig);
  const reconciler = createShadowReconciler({
    local: OBR.scene.local,
    createEffect: createPreview,
    getToken: async (id) => (await OBR.scene.items.getItems([id]))[0],
    isEnabled: shouldRender,
    getConfig,
    onError: (id, error) => console.warn("[AlterKey Shadows]", id, error),
  });

  async function sync() {
    if (running) return;
    running = true;
    try {
      while (dirty) {
        dirty = false;
        const revision = epoch;
        const isCurrent = () => revision === epoch;
        if (!(await OBR.scene.isReady()) || !isCurrent()) continue;
        if (!enabled) {
          const effects = await OBR.scene.local.getItems(isShadowPreview);
          if (isCurrent() && effects.length) {
            await OBR.scene.local.deleteItems(effects.map(item => item.id));
          }
          continue;
        }
        const [items, effects, dpi, metadata] = await Promise.all([
          OBR.scene.items.getItems(eligible),
          OBR.scene.local.getItems(isShadowPreview),
          OBR.scene.grid.getDpi(),
          OBR.scene.getMetadata(),
        ]);
        if (isCurrent() && await OBR.scene.isReady()) {
          global = readSceneShadow(metadata);
          await reconciler.reconcile(items.filter(shouldRender), effects, dpi, isCurrent);
        }
      }
    } catch (error) {
      changes.reset(); // Let the next scene event retry a failed reconciliation.
      console.warn("[AlterKey Shadows] Sync failed", error);
    } finally {
      running = false;
      if (dirty) void sync();
    }
  }

  function scheduleSync() { dirty = true; void sync(); }
  OBR.scene.onReadyChange((ready) => {
    ++epoch;
    draft.reset();
    reconciler.reset();
    changes.reset();
    if (ready) scheduleSync();
  });
  OBR.scene.items.onChange((items) => {
    if (enabled && changes.changed(items)) scheduleSync();
  });
  OBR.scene.grid.onChange(() => { if (enabled) scheduleSync(); });
  OBR.scene.onMetadataChange(() => { if (enabled) scheduleSync(); });
  OBR.room.onMetadataChange(metadata => {
    const next = readSettings(metadata).shadowsEnabled;
    if (next === enabled) return;
    enabled = next;
    ++epoch;
    draft.reset();
    reconciler.reset();
    changes.reset();
    scheduleSync();
  });
  OBR.player.onChange((player) => {
    if (player.role === role) return;
    role = player.role;
    ++epoch;
    reconciler.reset();
    changes.reset();
    if (role !== "GM") draft.reset();
    scheduleSync();
  });
  scheduleSync();
}
