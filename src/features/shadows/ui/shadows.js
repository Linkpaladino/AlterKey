import OBR from "@owlbear-rodeo/sdk";
import { setDocumentLanguage, translate } from "../../../i18n/i18n";
import { initializeTheme } from "../../../shared/theme";
import { observePanel, observeParentAction } from "../../../shared/panels.js";
import { getSettings, readSettings } from "../../settings/settings.repository";
import { DEFAULT_SHADOW, effectiveShadow, setShadowMode } from "../shadows.config.js";
import {
  readSceneShadow,
  readTokenShadow,
  requireShadowEditor,
  saveSceneShadow,
  saveTokenShadow,
  SHADOW_POPOVER_ID
} from "../shadows.settings.js";
import { createDraftSession } from "./shadows.session.js";
import { renderEditor, updateOutput } from "./shadows.renderer.js";
import { observeShadowHeight } from "./shadows.size.js";
import "./shadows.css";

const app = document.querySelector("#app");
const releasePanel = observePanel(SHADOW_POPOVER_ID);
const tokenId = new URLSearchParams(location.search).get("token");
let language = "en";
let global, state, session, stopHeight;
let valid = true;
let busy = false;
const t = (key) => translate(language, key);
const currentConfig = () => tokenId ? effectiveShadow(state, global) : global;
const payload = () => tokenId ? { tokenId, state } : { global };

function render() {
  renderEditor(app, { tokenId, state, config: currentConfig(), t });
}

function editConfig(patch) {
  if (tokenId) state = { ...state, individual: { ...currentConfig(), ...patch } };
  else global = { ...global, ...patch };
  session.change();
}

function setStatus(key) {
  const status = app.querySelector("#shadow-status");
  if (status) status.textContent = t(key);
  else app.textContent = t(key);
}

async function finish(save) {
  if (busy) return;
  busy = true;
  app.querySelectorAll("button, input, select").forEach(el => { el.disabled = true; });
  try {
    if (save) {
      if (!valid) throw new Error("Scene changed");
      if (tokenId) await saveTokenShadow(tokenId, state, () => valid);
      else await saveSceneShadow(global, () => valid);
    }
    // If saving succeeds, the shared metadata replaces the local draft.
    await session?.close().catch(console.warn);
    releasePanel();
    await OBR.popover.close(SHADOW_POPOVER_ID);
    dispose();
  } catch (error) {
    console.warn("[AlterKey Shadows] Editor", error);
    if (global && (!tokenId || state)) render();
    setStatus("shadows.saveError");
  } finally { busy = false; }
}

app.addEventListener("input", (event) => {
  const input = event.target;
  if (!valid || busy || !input.dataset.control) return;
  const key = input.dataset.control;
  editConfig({ [key]: key === "contact" ? input.checked : Number(input.value) });
  updateOutput(input);
});
app.addEventListener("change", (event) => {
  if (!valid || busy || event.target.id !== "shadow-mode") return;
  state = setShadowMode(state, event.target.value, global);
  render();
  session.change();
});
app.addEventListener("click", (event) => {
  if (event.target.id === "shadow-cancel") void finish(false);
  if (!valid || busy) return;
  if (event.target.id === "shadow-save") void finish(true);
  if (event.target.id === "shadow-reset") { editConfig(DEFAULT_SHADOW); render(); }
});

function dispose() {
  if (!valid) return false;
  valid = false;
  stopHeight?.();
  window.removeEventListener("pagehide", dispose);
  return true;
}

function invalidate() {
  if (!dispose()) return;
  void session?.close().catch(console.warn);
  releasePanel();
  void OBR.popover.close(SHADOW_POPOVER_ID).catch(console.warn);
}

window.addEventListener("pagehide", dispose, { once: true });

OBR.onReady(async () => {
  try {
    if (!tokenId) observeParentAction(OBR.action, invalidate);
    await initializeTheme();
    language = (await getSettings()).language;
    setDocumentLanguage(language);
    OBR.scene.onReadyChange((ready) => {
      if (!ready) invalidate();
    });
    OBR.player.onChange((player) => {
      if (player.role !== "GM") invalidate();
    });
    OBR.room.onMetadataChange(metadata => { if (!readSettings(metadata).shadowsEnabled) invalidate(); });
    await requireShadowEditor();
    global = readSceneShadow(await OBR.scene.getMetadata());
    if (tokenId) {
      const [token] = await OBR.scene.items.getItems([tokenId]);
      if (token?.type !== "IMAGE" || token.layer !== "CHARACTER") throw new Error("Missing token");
      state = readTokenShadow(token);
    }
    if (!valid) return;
    session = createDraftSession(payload);
    render();
    session.start();
  } catch (error) {
    console.warn("[AlterKey Shadows] Editor", error);
    if (!valid) return;
    app.textContent = t("shadows.openError");
    const close = document.createElement("button");
    close.id = "shadow-cancel"; close.textContent = t("shadows.cancel"); app.append(close);
  } finally {
    if (valid) stopHeight = observeShadowHeight(app, SHADOW_POPOVER_ID);
  }
});
