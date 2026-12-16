import { SHADOW_RANGES, shadowMode } from "../shadows.config.js";

function range(key, config, t) {
  const [min, max] = SHADOW_RANGES[key];
  return `<label class="shadow-range">
    <span>${t(`shadows.${key}`)} <output data-output="${key}">${formatValue(key, config[key])}</output></span>
    <input type="range" data-control="${key}" min="${min}" max="${max}" step="1" value="${config[key]}">
  </label>`;
}

function formatValue(key, value) {
  return `${value}${key === "direction" ? "°" : "%"}`;
}

export function renderEditor(app, { tokenId, state, config, t }) {
  const mode = tokenId ? shadowMode(state) : "global";
  const editable = !tokenId || mode === "individual";
  app.innerHTML = `
    <header><h1>${t("shadows.title")}</h1><p>${t(tokenId ? "shadows.tokenSubtitle" : "shadows.sceneSubtitle")}</p></header>
    ${tokenId ? `<label class="mode">${t("shadows.mode")}
      <select id="shadow-mode">${["disabled", "global", "individual"].map(value =>
        `<option value="${value}" ${mode === value ? "selected" : ""}>${t(`shadows.${value}`)}</option>`).join("")}</select>
    </label>` : ""}
    <fieldset ${editable ? "" : "disabled"}>
      ${Object.keys(SHADOW_RANGES).map(key => range(key, config, t)).join("")}
      <label class="contact"><input type="checkbox" data-control="contact" ${config.contact ? "checked" : ""}> ${t("shadows.contact")}</label>
    </fieldset>
    <p class="hint">${t(!editable ? (mode === "disabled" ? "shadows.disabledHint" : "shadows.globalHint") : "shadows.previewHint")}</p>
    <p id="shadow-status" role="status"></p>
    <footer>
      <button id="shadow-reset" ${editable ? "" : "disabled"}>${t("shadows.reset")}</button>
      <div class="actions"><button id="shadow-cancel">${t("shadows.cancel")}</button><button id="shadow-save" class="primary">${t("shadows.save")}</button></div>
    </footer>`;
}

export function updateOutput(input) {
  const output = input.parentElement.querySelector("output");
  if (output) output.value = formatValue(input.dataset.control, input.value);
}
