import { button } from "./library.elements.js";

const NS = "http://www.w3.org/2000/svg";
const paths = {
  pencil: "M12 20h9 M16 4a2.8 2.8 0 0 1 4 4L8 20l-5 1 1-5Z M14 6l4 4",
  copy: "M9 9h11a1 1 0 0 1 1 1v11a1 1 0 0 1-1 1H9a1 1 0 0 1-1-1V10a1 1 0 0 1 1-1Z M4 16H3a1 1 0 0 1-1-1V3a1 1 0 0 1 1-1h12a1 1 0 0 1 1 1v1",
  trash: "M3 6h18 M9 6V3h6v3 M5 6l1 15h12l1-15 M10 10v7 M14 10v7",
  download: "M12 3v12 M7 10l5 5 5-5 M4 16v4a1 1 0 0 0 1 1h14a1 1 0 0 0 1-1v-4",
};

export function iconButton(label, action, id, icon) {
  const node = button("", action, id, "icon-button");
  node.title = label;
  node.setAttribute("aria-label", label);
  const svg = document.createElementNS(NS, "svg");
  for (const [name, value] of Object.entries({
    viewBox: "0 0 24 24", fill: "none", stroke: "currentColor",
    "stroke-width": "1.8", "stroke-linecap": "round", "stroke-linejoin": "round",
    "aria-hidden": "true", focusable: "false",
  })) svg.setAttribute(name, value);
  const path = document.createElementNS(NS, "path");
  path.setAttribute("d", paths[icon]);
  svg.append(path);
  node.append(svg);
  return node;
}
