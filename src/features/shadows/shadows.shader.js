import { MASK_SIZE } from "./shadows.mask.js";

// Five 4-bit alpha values fit exactly in a 32-bit float (20 bits).
export function packMaskRow(alpha, row) {
  return Array.from({ length: 6 }, (_, group) => {
    let packed = 0;
    for (let column = 0; column < 5; column++) {
      packed += alpha[row * MASK_SIZE + group * 5 + column] * 16 ** column;
    }
    return packed;
  });
}

// Keep the program identical for every silhouette. Only the uniforms change.
export function createMaskUniforms(alpha) {
  return Array.from({ length: MASK_SIZE }, (_, row) => {
    const [a, b, c, d, e, f] = packMaskRow(alpha, row);
    return [
      { name: `maskRow${row}A`, value: { x: a, y: b, z: c } },
      { name: `maskRow${row}B`, value: { x: d, y: e, z: f } },
    ];
  }).flat();
}

export function createShadowShader() {
  const declarations = Array.from({ length: MASK_SIZE }, (_, row) =>
    `uniform vec3 maskRow${row}A;\nuniform vec3 maskRow${row}B;`,
  ).join("\n");
  const rows = Array.from({ length: MASK_SIZE }, (_, row) =>
    `  if (row < ${row + 0.5}) return bank < 0.5 ? maskRow${row}A : maskRow${row}B;`,
  ).join("\n");
  return `
${declarations}
uniform vec2 groundAnchor;
uniform vec2 bodySize;
uniform vec2 orientation;
uniform vec2 lightRotation;
uniform float shadowLength;
uniform float shadowOpacity;
uniform float softness;
uniform float contactEnabled;

float3 rowData(float row, float bank) {
${rows}
  return float3(0.0);
}

float maskPixel(float x, float y) {
  if (x < 0.0 || y < 0.0 || x >= 30.0 || y >= 30.0) return 0.0;
  float group = floor(x / 5.0);
  float bank = floor(group / 3.0);
  float slot = group - bank * 3.0;
  float3 chunks = rowData(y, bank);
  float value = slot < 0.5 ? chunks.x : (slot < 1.5 ? chunks.y : chunks.z);
  float digit = floor(value / exp2(4.0 * (x - group * 5.0)));
  return (digit - 16.0 * floor(digit / 16.0)) / 15.0;
}

float silhouette(float2 uv) {
  // Outside the padded mask all four bilinear samples are zero.
  if (uv.x < -0.15 || uv.y < -0.15 || uv.x > 1.15 || uv.y > 1.15) return 0.0;
  if (orientation.x < 0.0) uv.x = 1.0 - uv.x;
  if (orientation.y < 0.0) uv.y = 1.0 - uv.y;
  // Map the silhouette into the padded portion of the mask.
  float2 pixel = uv * 24.0 + float2(2.5);
  float2 base = floor(pixel);
  float2 f = fract(pixel);
  float a = mix(maskPixel(base.x, base.y), maskPixel(base.x + 1.0, base.y), f.x);
  float b = mix(maskPixel(base.x, base.y + 1.0), maskPixel(base.x + 1.0, base.y + 1.0), f.x);
  return mix(a, b, f.y);
}

half4 main(float2 coord) {
  // The projected shadow is independent of the token's horizontal flip.
  float2 d = coord - groundAnchor;
  float w = max(bodySize.x, 1.0);
  float h = max(bodySize.y, 1.0);
  float2 projected = float2(d.x * lightRotation.x + d.y * lightRotation.y,
                            -d.x * lightRotation.y + d.y * lightRotation.x);
  float depth = projected.y / (h * 0.31 * shadowLength);
  float across = (projected.x - depth * h * 0.52 * shadowLength) / (w * 0.78);
  float2 uv = float2(across + 0.5, 1.0 - depth);
  if (shadowOpacity <= 0.0) return half4(0.0);
  float shadowAlpha = silhouette(uv);
  if (softness > 0.30 && uv.x > -0.2 && uv.x < 1.2 && uv.y > -0.2 && uv.y < 1.2) {
    float spread = (softness - 0.30) * 0.08;
    shadowAlpha = (shadowAlpha * 2.0 + silhouette(uv + float2(spread, 0.0))
      + silhouette(uv - float2(spread, 0.0)) + silhouette(uv + float2(0.0, spread))
      + silhouette(uv - float2(0.0, spread))) / 6.0;
  } else if (softness < 0.30) {
    shadowAlpha = mix(shadowAlpha, smoothstep(0.25, 0.75, shadowAlpha), (0.30 - softness) / 0.30);
  }
  shadowAlpha *= min(1.0, mix(0.49, 0.20, clamp(depth, 0.0, 1.0)) * shadowOpacity);
  float2 feet = d / float2(max(w * 0.31, 1.0), max(h * 0.075, 1.0));
  float contact = exp(-dot(feet, feet) * 1.65) * min(1.0, 0.39 * shadowOpacity) * contactEnabled;
  float alpha = 1.0 - (1.0 - shadowAlpha) * (1.0 - contact);
  return half4(0.0, 0.0, 0.0, clamp(alpha, 0.0, 1.0));
}`;
}
