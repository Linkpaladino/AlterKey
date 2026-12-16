// Defaults reproduce the approved Stage 2 projection and alpha values.
export const DEFAULT_SHADOW = Object.freeze({
  direction: 31, length: 65, opacity: 55, softness: 30, offset: 0, contact: true,
});
export const SHADOW_RANGES = Object.freeze({
  direction: [0, 360], length: [5, 100], opacity: [0, 100],
  softness: [0, 100], offset: [-20, 20],
});

export function normalizeShadow(value) {
  const result = { ...DEFAULT_SHADOW };
  for (const [key, [min, max]] of Object.entries(SHADOW_RANGES)) {
    if (typeof value?.[key] === "number" && Number.isFinite(value[key])) {
      result[key] = Math.max(min, Math.min(max, Math.round(value[key])));
    }
  }
  if (typeof value?.contact === "boolean") result.contact = value.contact;
  return result;
}

export function normalizeTokenShadow(value) {
  return {
    enabled: value?.enabled === true,
    mode: value?.mode === "individual" ? "individual" : "global",
    individual: value?.individual ? normalizeShadow(value.individual) : null,
  };
}

export function shadowMode(state) {
  return state.enabled ? state.mode : "disabled";
}

export function setShadowMode(state, mode, global) {
  if (mode === "disabled") return { ...state, enabled: false };
  if (mode !== "global" && mode !== "individual") return state;
  return {
    ...state, enabled: true, mode,
    individual: mode === "individual" ? state.individual ?? normalizeShadow(global) : state.individual,
  };
}

export function effectiveShadow(state, global) {
  return state.mode === "individual" ? normalizeShadow(state.individual ?? global) : normalizeShadow(global);
}
