import { favoriteName, favoriteCategory, variantCount } from "../library.catalog.js";
import { renderCard } from "./library.card.js";
import { element } from "./library.elements.js";

const BATCH_SIZE = 32;
const jobs = new WeakMap();

function signature(record, confirmId) {
  return JSON.stringify([favoriteName(record), favoriteCategory(record),
    variantCount(record), record.snapshot.image?.url, confirmId === record.id]);
}

// Keep existing cards when their visible data is unchanged; construct large
// result sets in small batches so input and scrolling can paint between them.
export function renderFavoriteList(list, records, t, confirmId, emptyKey) {
  const previous = jobs.get(list);
  if (previous?.frame !== undefined) cancelAnimationFrame(previous.frame);
  const cards = new Map();
  for (const node of Array.from(list.children)) {
    if (node.dataset.id) cards.set(node.dataset.id, node);
    else node.remove();
  }
  const desired = new Set(records.map(record => record.id));
  for (const [id, node] of cards) {
    if (!desired.has(id)) { node.remove(); cards.delete(id); }
  }
  const job = { frame: undefined };
  jobs.set(list, job);
  if (!records.length) {
    list.append(element("p", t(emptyKey), "hint empty"));
    return;
  }
  let index = 0;
  function batch() {
    if (jobs.get(list) !== job || !list.isConnected) return;
    const end = Math.min(index + BATCH_SIZE, records.length);
    for (; index < end; index++) {
      const record = records[index];
      const key = signature(record, confirmId);
      let card = cards.get(record.id);
      if (card?.dataset.renderKey !== key) {
        const fresh = renderCard(record, t, confirmId);
        fresh.dataset.renderKey = key;
        if (list.dataset.locked === "true") {
          fresh.querySelectorAll("button").forEach(button => { button.disabled = true; });
        }
        if (card) card.replaceWith(fresh);
        card = fresh;
      }
      const at = list.children[index] ?? null;
      if (card !== at) list.insertBefore(card, at);
    }
    job.frame = index < records.length ? requestAnimationFrame(batch) : undefined;
  }
  batch();
}

export function cancelFavoriteList(list) {
  const job = jobs.get(list);
  if (job?.frame !== undefined) cancelAnimationFrame(job.frame);
  jobs.delete(list);
}
