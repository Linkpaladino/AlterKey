import OBR from "@owlbear-rodeo/sdk";

import { setDocumentLanguage, translate } from "../../../i18n/i18n";
import { initializeTheme } from "../../../shared/theme";
import { observePanel, observeParentAction } from "../../../shared/panels.js";
import { getSettings, readSettings } from "../../settings/settings.repository";
import { LIBRARY_POPOVER_ID } from "../library.panel.js";
import { createFavoritesRuntime } from "../library.runtime.js";
import { listCategories } from "../library.catalog.js";
import { mountLibrary, renderCategories, renderResults } from "./library.renderer.js";
import { handleBackupAction, syncBackupConfirm } from "./library.backup.ui.js";
import { cancelFavoriteList } from "./library.results.js";
import { renderEditor } from "./library.editor.js";
import { observeLibraryHeight } from "./library.size.js";

import "./library.css";
import "./library.cards.css";

const app = document.querySelector("#app");
let service, records = [], confirmId, busy = false, valid = true;
let language = "en";
const t = (key, variables) => translate(language, key, variables);
let searchTimer, stopHeight;
function results() {
  clearTimeout(searchTimer);
  renderResults(app, records, t, confirmId);
}
const releasePanel = observePanel(LIBRARY_POPOVER_ID);
const close = () => { releasePanel(); return OBR.popover.close(LIBRARY_POPOVER_ID); };
const editor = record => renderEditor(app.querySelector(".editor"), record, listCategories(records), t);

function status(key, variables) {
  const node = app.querySelector("#library-status");
  if (node) node.textContent = key ? t(key, variables) : "";
}

async function refresh() {
  records = await service.list();
  confirmId = undefined;
  if (valid) { editor(); renderCategories(app, records, t); results(); }
}

function lock(value) {
  const list = app.querySelector(".favorites");
  if (list) list.dataset.locked = String(value);
  app.querySelectorAll("button, input, select").forEach(node => { node.disabled = value; });
  if (!value) syncBackupConfirm(app);
}

app.addEventListener("input", event => {
  if (event.target.id === "library-search" && !busy) {
    confirmId = undefined;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => { if (valid) results(); }, 100);
  }
});
app.addEventListener("change", event => {
  if (event.target.id === "library-category" && !busy) { confirmId = undefined; results(); }
});
app.addEventListener("click", async event => {
  const button = event.target.closest("button[data-action]");
  if (!button || busy || !valid || !service) return;
  const { action, id } = button.dataset;
  if (action === "confirm" || action === "cancel") {
    confirmId = action === "confirm" ? id : undefined;
    results(); return;
  }
  if (action === "edit" || action === "cancel-edit") {
    editor(action === "edit" ? records.find(record => record.id === id) : undefined);
    return;
  }
  busy = true;
  lock(true);
  status();
  try {
    await handleBackupAction({ action, id, app, service, refresh, status, valid: () => valid });
    if (action === "close") { await close(); dispose(); }
    if (action === "refresh") await refresh();
    if (action === "insert") { await service.insert(id); if (valid) status("library.inserted"); }
    if (action === "delete") { await service.remove(id); await refresh(); }
    if (action === "duplicate") { await service.duplicate(id); await refresh(); if (valid) status("library.duplicated"); }
    if (action === "save-selected") { await service.saveSelected(); await refresh(); if (valid) status("library.saved"); }
    if (action === "save-edit") {
      await service.edit(id, app.querySelector("#favorite-name").value, app.querySelector("#favorite-category").value, app.querySelector("#replace-snapshot").checked);
      await refresh(); if (valid) status("library.detailsSaved");
    }
  } catch (error) {
    console.warn("[AlterKey Library] Panel", error);
    if (valid) status(error.message?.startsWith("Select exactly") ? "library.selectOne" : "library.storageError");
  } finally {
    busy = false;
    if (valid) lock(false);
  }
});

function dispose() {
  if (!valid) return false;
  valid = false;
  clearTimeout(searchTimer);
  cancelFavoriteList(app.querySelector(".favorites"));
  stopHeight?.();
  window.removeEventListener("pagehide", dispose);
  return true;
}

function invalidate() {
  if (!dispose()) return;
  app.replaceChildren();
  void close().catch(console.warn);
}

window.addEventListener("pagehide", dispose, { once: true });

OBR.onReady(async () => {
  try {
    observeParentAction(OBR.action, invalidate);
    await initializeTheme();
    const settings = await getSettings();
    language = settings.language;
    setDocumentLanguage(language);
    OBR.scene.onReadyChange(ready => { if (!ready) invalidate(); });
    OBR.player.onChange(player => { if (player.role !== "GM") invalidate(); });
    OBR.room.onMetadataChange(metadata => { if (!readSettings(metadata).libraryEnabled) invalidate(); });
    if (!settings.libraryEnabled) invalidate();
    if (!valid) return;
    mountLibrary(app, t);
    busy = true;
    lock(true);
    service = createFavoritesRuntime();
    await refresh();
  } catch (error) {
    console.warn("[AlterKey Library] Initialization", error);
    if (valid) { mountLibrary(app, t); renderCategories(app, [], t); results(); status("library.storageError"); }
  } finally {
    busy = false;
    if (valid) {
      lock(false);
      stopHeight = observeLibraryHeight(app, LIBRARY_POPOVER_ID);
    }
  }
});
