import { boundedPositive, validGridDpi } from "../../shared/geometry-limits.js";
import { DEFAULT_SHADOW, normalizeShadow } from "./shadows.config.js";

export function getShadowGeometry(token, bounds, sceneDpi, settings = DEFAULT_SHADOW) {
  const config = normalizeShadow(settings);
  if (!validGridDpi(sceneDpi) || !validGridDpi(token.grid.dpi)) throw new Error("Invalid grid DPI");
  const factor = sceneDpi / token.grid.dpi;
  const sx = token.scale.x * factor;
  const sy = token.scale.y * factor;
  const width = (bounds.right - bounds.left) * token.image.width * Math.abs(sx);
  const height = (bounds.bottom - bounds.top) * token.image.height * Math.abs(sy);
  if (![width, height].every(boundedPositive)) {
    throw new Error("Invalid token size");
  }
  const footX = (bounds.left + bounds.right) / 2 * token.image.width;
  const footY = (sy < 0 ? bounds.top : bounds.bottom) * token.image.height;
  const x = (footX - token.grid.offset.x) * sx;
  const y = (footY - token.grid.offset.y) * sy;
  const angle = token.rotation * Math.PI / 180;
  const anchor = {
    x: token.position.x + x * Math.cos(angle) - y * Math.sin(angle),
    y: token.position.y + x * Math.sin(angle) + y * Math.cos(angle) + height * config.offset / 100,
  };
  // Standalone effects start at their top-left, not their center.
  // Preserve the tested default rectangle; rotate/expand bounds for other projections.
  const delta = (config.direction - DEFAULT_SHADOW.direction) * Math.PI / 180;
  const length = config.length / DEFAULT_SHADOW.length;
  const c = Math.cos(delta), s = Math.sin(delta);
  const corners = [];
  for (const depth of [-0.22, 1.22]) {
    for (const across of [-0.68, 0.68]) {
      const px = depth * height * 0.52 * length + across * width;
      const py = depth * height * 0.31 * length;
      corners.push({ x: px * c - py * s, y: px * s + py * c });
    }
  }
  const left = Math.max(width * 0.8 + height * 0.1, -Math.min(...corners.map(p => p.x)) + 2);
  const top = Math.max(height * 0.25, -Math.min(...corners.map(p => p.y)) + 2);
  const right = Math.max(width * 0.8 + height * 1.2, Math.max(...corners.map(p => p.x)) + 2);
  const bottom = Math.max(height * 0.9, Math.max(...corners.map(p => p.y)) + 2);
  const effectWidth = Math.ceil(left + right), effectHeight = Math.ceil(top + bottom);
  const position = { x: anchor.x - left, y: anchor.y - top };
  if (![effectWidth, effectHeight].every(boundedPositive) ||
      ![anchor.x, anchor.y, position.x, position.y].every(Number.isFinite)) {
    throw new Error("Shadow exceeds safe geometry limits");
  }
  return {
    anchor,
    localAnchor: { x: left, y: top },
    bodySize: { x: width, y: height },
    orientation: { x: Math.sign(sx), y: Math.sign(sy) },
    // Extra margin keeps the contact shadow and the soft cast edges in bounds.
    width: effectWidth,
    height: effectHeight,
    position,
  };
}
