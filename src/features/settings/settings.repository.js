import OBR from "@owlbear-rodeo/sdk";

import { SETTINGS_METADATA_KEY } from "../../config/constants";
import { isGM } from "../../shared/permissions";

const SUPPORTED_LANGUAGES = new Set(["en", "pt-BR"]);
const SETTING_KEYS = new Set([
  "mirrorEnabled",
  "variantsEnabled",
  "clipboardEnabled",
  "baseVariantReorderingEnabled",
  "shadowsEnabled",
  "libraryEnabled",
  "language",
]);

const DEFAULT_SETTINGS = {
  mirrorEnabled: true,
  variantsEnabled: true,
  clipboardEnabled: true,
  baseVariantReorderingEnabled: false,
  shadowsEnabled: true,
  libraryEnabled: true,
  language: "en",
};

function normalizeSettings(settings = {}) {
  return {
    mirrorEnabled:
      typeof settings.mirrorEnabled === "boolean"
        ? settings.mirrorEnabled
        : DEFAULT_SETTINGS.mirrorEnabled,
    variantsEnabled:
      typeof settings.variantsEnabled === "boolean"
        ? settings.variantsEnabled
        : DEFAULT_SETTINGS.variantsEnabled,
    clipboardEnabled:
      typeof settings.clipboardEnabled === "boolean"
        ? settings.clipboardEnabled
        : DEFAULT_SETTINGS.clipboardEnabled,
    baseVariantReorderingEnabled:
      typeof settings.baseVariantReorderingEnabled === "boolean"
        ? settings.baseVariantReorderingEnabled
        : DEFAULT_SETTINGS.baseVariantReorderingEnabled,
    shadowsEnabled: typeof settings.shadowsEnabled === "boolean"
      ? settings.shadowsEnabled : DEFAULT_SETTINGS.shadowsEnabled,
    libraryEnabled: typeof settings.libraryEnabled === "boolean"
      ? settings.libraryEnabled : DEFAULT_SETTINGS.libraryEnabled,
    language: SUPPORTED_LANGUAGES.has(settings.language)
      ? settings.language
      : DEFAULT_SETTINGS.language,
  };
}

export function readSettings(metadata) {
  return normalizeSettings(metadata?.[SETTINGS_METADATA_KEY]);
}

export async function getSettings() {
  return readSettings(await OBR.room.getMetadata());
}

async function saveSettings(settings) {
  if (!(await isGM())) {
    throw new Error("Only the GM can change AlterKey settings.");
  }

  await OBR.room.setMetadata({
    [SETTINGS_METADATA_KEY]: normalizeSettings(settings),
  });
}

let pendingUpdate = Promise.resolve();

async function applySetting(key, value) {
  if (!SETTING_KEYS.has(key)) {
    throw new Error(`Unknown AlterKey setting: ${key}`);
  }

  const currentSettings = await getSettings();
  const nextSettings = normalizeSettings({ ...currentSettings, [key]: value });

  await saveSettings(nextSettings);
  return nextSettings;
}

export function updateSetting(key, value) {
  const result = pendingUpdate.then(() => applySetting(key, value));
  pendingUpdate = result.catch(() => {});
  return result;
}
