// Defensive ceilings for imported values and derived render geometry.
// These are AlterKey safeguards, not Owlbear SDK limits.
export const MAX_GEOMETRY = 1_000_000;
export const MIN_GRID_DPI = 0.001;
export const MAX_GRID_SPAN = 10_000;

export const boundedNumber = value => Number.isFinite(value) && Math.abs(value) <= MAX_GEOMETRY;
export const boundedPositive = value => boundedNumber(value) && value > 0;
export const boundedVector = value => value !== null && typeof value === "object" &&
  !Array.isArray(value) && boundedNumber(value.x) && boundedNumber(value.y);
export const validGridDpi = value => boundedPositive(value) && value >= MIN_GRID_DPI;

export function validImageSpan(image, grid, scale = { x: 1, y: 1 }) {
  return Boolean(image && grid) && boundedPositive(image.width) && boundedPositive(image.height) &&
    validGridDpi(grid.dpi) && boundedVector(grid.offset) && boundedVector(scale) &&
    [image.width * Math.abs(scale.x) / grid.dpi,
      image.height * Math.abs(scale.y) / grid.dpi].every(value => Number.isFinite(value) && value <= MAX_GRID_SPAN);
}
