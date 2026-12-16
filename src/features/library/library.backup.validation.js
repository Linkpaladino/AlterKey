import { EXTENSION_ID, VARIANTS_METADATA_KEY, ACTIVE_VARIANT_METADATA_KEY, MAX_VARIANTS } from "../../config/constants.js";
import { SHADOW_RANGES } from "../shadows/shadows.config.js";
import { MAX_NAME, MAX_CATEGORY } from "./library.catalog.js";
import { validAttachment, validAttachmentList } from "./library.attachments.validation.js";

import { boundedNumber, boundedPositive, boundedVector, validGridDpi, validImageSpan } from "../../shared/geometry-limits.js";

const shadowKey = `${EXTENSION_ID}/shadow`;
const object = value => value !== null && typeof value === "object" && !Array.isArray(value);
const number = value => typeof value === "number" && Number.isFinite(value);
const string = (value, max = 16000) => typeof value === "string" && value.length <= max;
const vector = boundedVector;
const positive = boundedPositive;
const optional = (value, check) => value === undefined || check(value);
const boolean = value => typeof value === "boolean";
const fail = () => { throw new Error("Invalid library backup"); };

// Bound recursion and reject prototype-mutating keys anywhere in the input.
export function validateJson(value, depth = 0) {
  if (depth > 32) fail();
  if (Array.isArray(value)) { for (const child of value) validateJson(child, depth + 1); return; }
  if (object(value)) {
    for (const [key, child] of Object.entries(value)) {
      if (["__proto__", "constructor", "prototype"].includes(key)) fail();
      validateJson(child, depth + 1);
    }
  } else if (value !== null && !string(value, 1000000) && !number(value) && !boolean(value)) fail();
}

function image(value) {
  if (!object(value) || !string(value.url, 16384) || !positive(value.width) || !positive(value.height) || !string(value.mime, 100)) return false;
  try {
    const url = new URL(value.url);
    return ["https:", "http:"].includes(url.protocol) && !url.username && !url.password && /^(image|video)\//.test(value.mime);
  } catch { return false; }
}
const grid = value => object(value) && validGridDpi(value.dpi) && vector(value.offset);
const variant = value => object(value) && string(value.name) && image(value.image) && grid(value.grid) && optional(value.scale, vector) && validImageSpan(value.image, value.grid, value.scale);

function shadow(value) {
  return object(value) && boolean(value.enabled) && optional(value.mode, v => ["global", "individual"].includes(v)) &&
    optional(value.individual, v => v === null || (object(v) && Object.entries(SHADOW_RANGES).every(([key, [min, max]]) =>
      optional(v[key], n => number(n) && n >= min && n <= max)) && optional(v.contact, boolean)));
}

function metadata(value) {
  if (!object(value) || Object.keys(value).some(key => ![shadowKey, VARIANTS_METADATA_KEY, ACTIVE_VARIANT_METADATA_KEY].includes(key))) return false;
  const variants = value[VARIANTS_METADATA_KEY], active = value[ACTIVE_VARIANT_METADATA_KEY];
  return optional(variants, v => Array.isArray(v) && v.length <= MAX_VARIANTS && v.every(variant)) &&
    optional(active, v => Number.isInteger(v) && v >= 0 && v < Math.max(1, variants?.length ?? 0)) && optional(value[shadowKey], shadow);
}

function richText(value) {
  return Array.isArray(value) && value.every(node => object(node) &&
    (string(node.text) ? optional(node.bold, boolean) && optional(node.italic, boolean) :
      ["bulleted-list", "numbered-list", "heading-one", "heading-two", "list-item", "paragraph"].includes(node.type) && richText(node.children)));
}
const textSize = value => value === "AUTO" || (boundedNumber(value) && value >= 0);
function text(value) {
  return object(value) && string(value.plainText) && richText(value.richText) && ["PLAIN", "RICH"].includes(value.type) &&
    object(value.style) && Object.values(value.style).every(v => boundedNumber(v) || string(v)) && textSize(value.width) && textSize(value.height);
}

const attachmentChecks = { image, grid, text, string, validImageSpan };
export function validateLibraryAttachment(attachment) {
  try { validateJson(attachment); return validAttachment(attachment, attachmentChecks); }
  catch { return false; }
}
export function validateLibraryAttachments(snapshot) {
  return validAttachmentList(snapshot, attachmentChecks);
}

export function validateRecord(record) {
  const s = record?.snapshot;
  if (!object(record) || !string(record.id, 128) || !record.id.trim() || !number(record.createdAt) ||
      !optional(record.updatedAt, number) || !optional(record.name, v => string(v, MAX_NAME)) ||
      !optional(record.category, v => string(v, MAX_CATEGORY)) || !object(s) || s.version !== 1 ||
      !image(s.image) || !grid(s.grid) || !string(s.name) || !text(s.text) || !["LABEL", "TEXT"].includes(s.textItemType) ||
      !vector(s.scale) || !validImageSpan(s.image, s.grid, s.scale) || !boundedNumber(s.rotation) || !boolean(s.visible) || !boolean(s.locked) || !metadata(s.metadata) || !validateLibraryAttachments(s) ||
      !optional(s.description, string) || !optional(s.disableHit, boolean) || !optional(s.disableAutoZIndex, boolean) ||
      !optional(s.disableAttachmentBehavior, v => Array.isArray(v) && v.every(x => ["VISIBLE", "SCALE", "ROTATION", "POSITION", "DELETE", "LOCKED", "COPY"].includes(x)))) fail();
  return record;
}
