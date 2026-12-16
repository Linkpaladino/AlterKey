import OBR, { isImage } from "@owlbear-rodeo/sdk";

import {
  normalizeVariantScales,
  updateVariantFromItem,
  variantMatchesItem,
} from "./variants.mapper";
import {
  getStoredActiveVariantIndex,
  getVariants,
  setVariantsOnItem,
} from "./variants.repository";

import { withVariantWrite } from "./variants.writes";

function getSyncState(item) {
  if (!isImage(item)) {
    return null;
  }

  const currentVariants = getVariants(item);

  if (!currentVariants.length) {
    return null;
  }

  const activeIndex = getStoredActiveVariantIndex(item);

  if (activeIndex === null) {
    return null;
  }

  const normalized = normalizeVariantScales(currentVariants, item.scale);
  const activeVariant = normalized.variants[activeIndex];

  if (!activeVariant) {
    return null;
  }

  // A known image in another slot is a switch/mismatched snapshot, not
  // an external image replacement. Never copy it over the active slot.
  if (activeVariant.image?.url !== item.image?.url &&
      normalized.variants.some((variant, index) =>
        index !== activeIndex && variant.image?.url === item.image?.url)) {
    return null;
  }

  return {
    activeIndex,
    variants: normalized.variants,
    needsUpdate: normalized.changed || !variantMatchesItem(activeVariant, item),
  };
}

function syncItem(item) {
  const state = getSyncState(item);

  if (!state?.needsUpdate) {
    return;
  }

  const variants = [...state.variants];
  variants[state.activeIndex] = updateVariantFromItem(
    variants[state.activeIndex],
    item,
  );

  setVariantsOnItem(item, variants, state.activeIndex);
}

export async function registerVariantSync() {
  const playerId = await OBR.player.getId();

  const pending = new Set();
  let running = false;
  let epoch = 0;

  async function flush() {
    if (running) return;
    running = true;
    try {
      while (pending.size) {
        const revision = epoch;
        const ids = [...pending];
        pending.clear();
        try {
          await withVariantWrite(async () => {
            if (revision !== epoch) return;
            await OBR.scene.items.updateItems(ids, (updatedItems) => {
              if (revision !== epoch) return;
              for (const item of updatedItems) {
                if (item.lastModifiedUserId === playerId) syncItem(item);
              }
            });
          });
        } catch (error) {
          // A subsequent scene event can retry; do not spin on SDK failures.
          console.warn("[AlterKey Variants] Sync failed", error);
        }
      }
    } finally {
      running = false;
    }
  }

  OBR.scene.onReadyChange(() => {
    ++epoch;
    pending.clear();
  });
  OBR.scene.items.onChange((items) => {
    for (const item of items) {
      if (item.lastModifiedUserId === playerId && getSyncState(item)?.needsUpdate) {
        pending.add(item.id);
      }
    }
    if (pending.size) void flush();
  });
}
