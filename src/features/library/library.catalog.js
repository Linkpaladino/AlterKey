import { VARIANTS_METADATA_KEY } from "../../config/constants.js";

export const MAX_NAME = 100;
export const MAX_CATEGORY = 60;

export function favoriteName(record) {
  return record.name?.trim() || record.snapshot.name || "";
}

export function favoriteCategory(record) {
  return record.category?.trim() || "";
}

export function normalizeDetails(name, category) {
  if (typeof name !== "string" || typeof category !== "string" ||
      name.trim().length > MAX_NAME || category.trim().length > MAX_CATEGORY) {
    throw new Error("Invalid favorite details");
  }
  return { name: name.trim(), category: category.trim() };
}

const searchKey = value => value.normalize("NFD").replace(/\p{M}/gu, "").toLowerCase();

export function filterFavorites(records, query, category) {
  const term = searchKey(query.trim());
  return records.filter(record => (category === null || favoriteCategory(record) === category) &&
    searchKey(`${favoriteName(record)} ${record.snapshot.name || ""} ${favoriteCategory(record)}`).includes(term));
}

export function listCategories(records) {
  return [...new Set(records.map(favoriteCategory).filter(Boolean))].sort((a, b) => a.localeCompare(b));
}

export function variantCount(record) {
  const variants = record.snapshot.metadata?.[VARIANTS_METADATA_KEY];
  return Array.isArray(variants) && variants.length ? variants.length : 1;
}
