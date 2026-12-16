import OBR, { isImage } from "@owlbear-rodeo/sdk";

import { BASE_VARIANT_INDEX } from "../../config/constants";
import { isGM } from "../../shared/permissions";
import {
  applyVariantDataToItem,
  createVariant,
  normalizeVariantScales,
  variantMatchesItem,
} from "./variants.mapper";
import {
  getActiveVariantIndex,
  getStoredActiveVariantIndex,
  getVariants,
  saveVariants,
  setVariantsOnItem,
} from "./variants.repository";

import { enqueueVariantSwitch } from "./variants.writes";

let sceneRevision = 0;
let watchingScene = false;
function currentSceneRevision() {
  if (!watchingScene && OBR.scene.onReadyChange) {
    watchingScene = true;
    OBR.scene.onReadyChange(() => { sceneRevision++; });
  }
  return sceneRevision;
}

function getNormalizedVariants(item) {
  const currentVariants = getVariants(item);
  const { variants, changed } = normalizeVariantScales(currentVariants, item.scale);

  if (changed) {
    const activeIndex = getStoredActiveVariantIndex(item) ?? getActiveVariantIndex(item);
    setVariantsOnItem(item, variants, activeIndex);
  }

  return variants;
}

function switchVariants(ids, index, revision) {
  const targets = [...new Set(ids)].sort();
  const key = JSON.stringify([revision, targets]);
  return enqueueVariantSwitch(key, async () => {
    if (revision !== sceneRevision) return { status: "superseded" };
    let imageCount = 0;
    let applied = 0;
    // The SDK obtains a fresh snapshot only after acquiring the write lock.
    await OBR.scene.items.updateItems(targets, (items) => {
      if (revision !== sceneRevision) return;
      for (const item of items) {
        if (!isImage(item)) continue;
        imageCount++;
        if (!getVariants(item)[index]) continue;
        const variant = getNormalizedVariants(item)[index];
        if (getStoredActiveVariantIndex(item) !== index || !variantMatchesItem(variant, item)) {
          applyVariantDataToItem(item, variant, index);
        }
        applied++;
      }
    });
    if (revision !== sceneRevision) return { status: "superseded" };
    if (!imageCount) return { status: "no-selection" };
    if (!applied) return { status: "missing" };
    return { status: "applied", count: applied };
  });
}

export function applyVariantToToken(tokenId, index) {
  return switchVariants([tokenId], index, currentSceneRevision());
}

export async function applyVariantToSelection(index) {
  const revision = currentSceneRevision();
  const ids = await OBR.player.getSelection();
  if (!ids?.length) return { status: "no-selection" };
  return switchVariants(ids, index, revision);
}

export async function removeVariantFromToken(tokenId, index) {
  if (!(await isGM())) {
    return { status: "forbidden" };
  }

  if (index === BASE_VARIANT_INDEX) {
    return { status: "base" };
  }

  const items = await OBR.scene.items.getItems([tokenId]);
  const token = items[0];

  if (!token) {
    return { status: "not-found" };
  }

  if (getActiveVariantIndex(token) === index) {
    return { status: "active" };
  }

  await OBR.scene.items.updateItems([tokenId], (updatedItems) => {
    for (const item of updatedItems) {
      const variants = [...getNormalizedVariants(item)];

      if (!variants[index]) {
        continue;
      }

      let activeIndex = getActiveVariantIndex(item);
      variants.splice(index, 1);

      if (activeIndex !== null && activeIndex > index) {
        activeIndex -= 1;
      }

      setVariantsOnItem(item, variants, activeIndex);
    }
  });

  return { status: "removed" };
}

export function readVariantState(token) {
  const existingVariants = getVariants(token);

  if (existingVariants.length) {
    const { variants, changed } = normalizeVariantScales(existingVariants, token.scale);
    const activeIndex = getStoredActiveVariantIndex(token) ?? getActiveVariantIndex(token);

    return { variants, activeIndex, changed };
  }

  const variants = [
    createVariant(token.image, token.grid, token.name || "Base", token.scale),
  ];

  return { variants, activeIndex: BASE_VARIANT_INDEX, changed: true };
}

export async function ensureBaseVariant(token) {
  const { variants, activeIndex, changed } = readVariantState(token);
  if (changed) await saveVariants(token.id, variants, activeIndex);
  return { variants, activeIndex };
}
