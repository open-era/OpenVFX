import { defineShape } from '../core/index.ts';

/** A folded garment collar with a deep U neck opening and two rounded front lobes. */
export const collarBand = defineShape({
  name: 'collar-ribbon-band',
  about: 'A folded garment collar with a dipped neck opening, two rounded front lobes and a pressed centre seam.',
  params: { spread: 0.94, dip: 0.68 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0, 0.18);
  float ox = abs(q.x) / p_spread;
  float oy = abs(q.y) / 0.6;
  float outerK = pow(pow(abs(ox), 4.0) + pow(oy, 4.0), 0.25);
  float dOuter = (outerK - 1.0) * 0.55;
  vec2 n = uv - vec2(0.0, 0.86);
  float neck = length(vec2(n.x / 0.48, n.y / p_dip)) - 1.0;
  float dNeck = neck * 0.36;
  float d = max(dOuter, -dNeck);
  float shade = clamp(0.5 + 0.35 * smoothstep(-0.5, 0.65, uv.y) + 0.15 * smoothstep(0.0, 0.9, abs(uv.x)), 0.0, 1.0);
  vec3 cloth = mix(c1, c0, shade);
  float rim = halo(max(dNeck, 0.0), 0.12);
  cloth = mix(cloth, c2, clamp(rim * 0.6, 0.0, 1.0));
  float outerRim = halo(max(-dOuter, 0.0), 0.09);
  cloth = mix(cloth, c2, clamp(outerRim * 0.32, 0.0, 1.0));
  float seam = fillw(abs(uv.x) - 0.02, 0.035);
  cloth = mix(cloth, c1, clamp(seam * 0.45, 0.0, 1.0));
  return vec4(inked(cloth, d), fill(d));
}`,
});

/** A small wrapped silk knot with a folded band across it. */
export const bowKnot = defineShape({
  name: 'collar-ribbon-knot',
  about: 'A pinched silk bow knot with a diagonal wrap band and a bright crest.',
  params: { pinch: 0.14, band: 0.22 },
  glsl: `vec4 shape(vec2 uv) {
  float waist = 1.0 - p_pinch * uv.y * uv.y;
  float k = length(vec2(uv.x / (0.86 * waist), uv.y / 0.72)) - 1.0;
  float d = k * 0.55;
  vec2 r = vec2(uv.x * 0.94 + uv.y * 0.34, -uv.x * 0.34 + uv.y * 0.94);
  float band = 1.0 - smoothstep(p_band * 0.7, p_band, abs(r.x));
  float edge = 1.0 - smoothstep(0.0, 0.055, abs(abs(r.x) - p_band));
  float light = smoothstep(-0.8, 0.75, uv.y * 0.8 - uv.x * 0.4);
  vec3 cloth = mix(c1, c0, light);
  cloth = mix(cloth, c2, clamp(band * 0.45 + edge * 0.3, 0.0, 1.0));
  float spot = halo(length(uv - vec2(-0.26, 0.18)) - 0.12, 0.12);
  cloth = mix(cloth, c2, clamp(spot * 0.5, 0.0, 1.0));
  return vec4(inked(cloth, d), fill(d));
}`,
});
