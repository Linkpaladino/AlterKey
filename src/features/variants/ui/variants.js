import OBR, { isImage } from "@owlbear-rodeo/sdk";

import { MAX_VARIANTS } from "../../../config/constants";
import { setDocumentLanguage, translate } from "../../../i18n/i18n";
import { getSingleSelectedImage } from "../../../shared/selection";
import { initializeTheme } from "../../../shared/theme";
import { getSettings, readSettings } from "../../settings/settings.repository";
import { addVariantFromLibrary } from "../variants.assets";
import { reorderVariant } from "../variants.order";
import {
  applyVariantToToken,
  readVariantState,
  removeVariantFromToken,
} from "../variants.service";
import { setupVariantDragDrop } from "./variants.drag-drop";
import { renderEmpty, renderError, renderLoading, renderVariantsGrid } from "./variants.renderer";

import "./variants.css";

const app = document.querySelector("#app");
let currentLanguage = "en";
let revision = 0;
let playerKey;
let settingsKey;
let gridKey;

function playerSignature(selection, role) {
  return JSON.stringify([selection ?? [], role]);
}

function settingsSignature(settings) {
  return JSON.stringify([settings.language, settings.baseVariantReorderingEnabled]);
}

function t(key, variables = {}) {
  return translate(currentLanguage, key, variables);
}

async function applyVariant(index) {
  const token = await getSingleSelectedImage();

  if (!token) {
    return;
  }

  await applyVariantToToken(token.id, index);
  await refresh();
}

async function removeVariant(index) {
  const token = await getSingleSelectedImage();

  if (!token) {
    return;
  }

  const result = await removeVariantFromToken(token.id, index);

  if (result.status === "active") {
    await OBR.notification.show(t("variants.activeRemoveBlocked"));
    return;
  }

  if (result.status === "base") {
    await OBR.notification.show(t("variants.baseRemoveBlocked"));
    return;
  }

  await refresh();
}

async function addVariant() {
  try {
    const token = await getSingleSelectedImage();

    if (!token) {
      await OBR.notification.show(t("variants.noTokenSelected"));
      return;
    }

    const result = await addVariantFromLibrary(token);

    if (result.status === "limit") {
      await OBR.notification.show(t("variants.limitReached"));
    } else if (result.status === "added") {
      await refresh();
    }
  } catch (error) {
    await reportActionError(error, "variants.addError");
  }
}

async function handleReorder(fromIndex, toIndex) {
  const token = await getSingleSelectedImage();

  if (!token) {
    return;
  }

  const result = await reorderVariant(token.id, fromIndex, toIndex);

  if (result.status === "base") {
    await OBR.notification.show(t("variants.baseReorderBlocked"));
    return;
  }

  await refresh();
}

async function reportActionError(error, key = "variants.actionError") {
  console.warn("[AlterKey Variants] Action failed", error);
  try { await OBR.notification.show(t(key)); }
  catch (notificationError) { console.warn("[AlterKey Variants] Notification failed", notificationError); }
}

async function runAction(action) {
  try { await action(); }
  catch (error) { await reportActionError(error); }
}

function registerUiEvents() {
  document.querySelector("#addVariant")?.addEventListener("click", addVariant);

  document.querySelectorAll(".variant-slot").forEach((button) => {
    button.addEventListener("click", async () => {
      await runAction(() => applyVariant(Number(button.dataset.index)));
    });
  });

  document.querySelectorAll(".remove").forEach((button) => {
    button.addEventListener("click", async (event) => {
      event.stopPropagation();
      await runAction(() => removeVariant(Number(button.dataset.removeIndex)));
    });
  });

  setupVariantDragDrop({ onReorder: (from, to) => runAction(() => handleReorder(from, to)) });
}

async function render() {
  const current = ++revision;
  // Independent SDK requests need not wait for each other.
  const [settings, selection, role] = await Promise.all([
    getSettings(), OBR.player.getSelection(), OBR.player.getRole(),
  ]);
  if (current !== revision) return;
  playerKey = playerSignature(selection, role);
  settingsKey = settingsSignature(settings);
  currentLanguage = settings.language;
  setDocumentLanguage(currentLanguage);
  const images = selection?.length
    ? (await OBR.scene.items.getItems(selection)).filter(isImage) : [];
  if (current !== revision) return;
  const token = images.length === 1 ? images[0] : null;
  if (!token) {
    const key = JSON.stringify(["empty", currentLanguage]);
    if (key !== gridKey) renderEmpty(app, t);
    gridKey = key;
    return;
  }

  // Opening the context menu is read-only. Persist the base/legacy scales
  // when an actual variant operation requires them instead.
  const { variants, activeIndex } = readVariantState(token);
  const canManage = role === "GM";
  const key = JSON.stringify([
    token.id, variants.map(variant => variant.image.url), activeIndex,
    canManage, settingsKey,
  ]);
  if (key === gridKey) return;
  renderVariantsGrid(
    app, variants, activeIndex, MAX_VARIANTS, canManage,
    settings.baseVariantReorderingEnabled, t,
  );
  gridKey = key;
  registerUiEvents();
}

function refresh() {
  const current = revision + 1;
  return render().catch(error => {
    console.warn("[AlterKey Variants] Render failed", error);
    if (current !== revision) return;
    playerKey = settingsKey = gridKey = undefined;
    renderError(app, t);
  });
}

OBR.onReady(async () => {
  renderLoading(app, t);
  OBR.room.onMetadataChange(metadata => {
    const key = settingsSignature(readSettings(metadata));
    if (key !== settingsKey) { settingsKey = key; refresh(); }
  });
  OBR.player.onChange(player => {
    const key = playerSignature(player.selection, player.role);
    if (key !== playerKey) {
      playerKey = key;
      gridKey = undefined;
      renderLoading(app, t);
      refresh();
    }
  });
  await Promise.all([initializeTheme().catch(error => console.warn("[AlterKey Variants] Theme failed", error)), refresh()]);
});
