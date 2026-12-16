import { backupMenu } from "./library.backup.ui.js";
import { filterFavorites, listCategories } from "../library.catalog.js";
import { renderFavoriteList } from "./library.results.js";
import { element, button, option } from "./library.elements.js";

export function mountLibrary(app, t) {
  const header = element("header");
  const title = element("h1", t("library.title"));
  const toolbar = element("div", "", "toolbar");
  toolbar.append(button(t("library.saveSelected"), "save-selected", "", "primary"), button(t("library.refresh"), "refresh"), button(t("library.close"), "close"));
  const hint = element("p", t("library.localHint"), "hint");
  const filters = element("div", "", "filters");
  const search = element("input");
  search.type = "search";
  search.id = "library-search";
  search.placeholder = t("library.search");
  search.setAttribute("aria-label", t("library.search"));
  const category = element("select");
  category.id = "library-category";
  category.setAttribute("aria-label", t("library.category"));
  filters.append(search, category);
  const status = element("p", "", "hint");
  status.id = "library-status";
  status.setAttribute("role", "status");
  header.append(title, hint, toolbar, filters, status);
  const body = element("main", "", "library-body");
  const editor = element("section", "", "editor");
  editor.hidden = true;
  const summary = element("p", "", "summary");
  const list = element("div", "", "favorites");
  body.append(backupMenu(t), editor, summary, list);
  app.replaceChildren(header, body);
}

export function renderCategories(app, records, t) {
  const select = app.querySelector("#library-category");
  const previous = select.value;
  select.replaceChildren(option(t("library.allCategories"), "all"), option(t("library.uncategorized"), "category:"));
  for (const category of listCategories(records)) select.append(option(category, `category:${category}`));
  select.value = [...select.options].some(item => item.value === previous) ? previous : "all";
}

export function renderResults(app, records, t, confirmId) {
  const search = app.querySelector("#library-search").value;
  const value = app.querySelector("#library-category").value;
  const filtered = filterFavorites(records, search, value === "all" ? null : value.slice(9));
  const list = app.querySelector(".favorites");
  app.querySelector(".summary").textContent = t("library.resultCount", { count: filtered.length, total: records.length });
  renderFavoriteList(list, filtered, t, confirmId, records.length ? "library.noResults" : "library.empty");
}
