import { defineShape } from '../core/define.ts';

/** A silk-wrapped pod. turn scrolls the spiral wraps; tear splits it down a jagged seam into two drifting halves. */
export const tumblingCocoon = defineShape({
  name: 'tumbling-cocoon',
  about: 'A silk-wrapped cocoon pod with spiral ridges and a soft highlight; tear splits it open along a jagged seam.',
  params: { turn: 0, tear: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Jagged seam down the middle: each side slides apart as tear rises.
  float jag = 0.07 * sin(uv.y * 11.0 + SEED * 7.0) + 0.035 * sin(uv.y * 22.0 - 1.3);
  float side = uv.x >= jag ? 1.0 : -1.0;
  float keep = side > 0.0 ? uv.x - jag : jag - uv.x;
  vec2 q = uv;
  q.x -= side * p_tear * 0.56;
  q.y += p_tear * 0.07;
  // Ovoid pod profile: rounded base, tapered pointed top.
  float prof = 0.52 * pow(max(0.0, 1.0 - q.y * q.y / 0.74), 0.72) * (1.0 + 0.08 * q.y);
  prof *= 1.0 - 0.40 * smoothstep(0.34, 0.86, q.y);
  float d = max(abs(q.x) - prof, abs(q.y) - 0.86);
  d = max(d, -keep);
  // Spiral silk wraps sweeping round the pod, plus a fine thread grain.
  float wrap = 0.68 * sin(q.y * 7.5 + q.x * 2.6 + p_turn) + 0.32 * sin(q.y * 15.0 - q.x * 4.2 + p_turn * 1.6 + 1.4);
  float grain = sin(q.y * 41.0 + q.x * 9.0 + 4.0 * vnoise(q * 6.0 + SEED * 17.0));
  float nx = clamp(q.x / max(prof, 0.08), -1.0, 1.0);
  float shade = 0.56 - 0.34 * nx - 0.24 * q.y + 0.16 * wrap + 0.04 * grain;
  float s = 0.05 + EDGE * 0.12;
  vec3 rgb = mix(c2, c1, smoothstep(0.14 - s, 0.44 + s, shade));
  rgb = mix(rgb, c0, smoothstep(0.68 - s, 0.95 + s, shade));
  rgb = mix(rgb, c2, 0.42 * (1.0 - smoothstep(-0.5, 0.3, wrap)) * (1.0 - smoothstep(0.45, 0.82, shade)));
  // The split seam brightens as the pod opens.
  rgb = mix(rgb, c0, 0.65 * p_tear * (1.0 - smoothstep(0.02, 0.14, abs(uv.x - jag))));
  return vec4(inked(rgb, d), fillw(d, 0.72));
}`,
});

/** A faceted silk-shell chip, the flat fallback mark for tumbling shell chunks. */
export const cocoonShell = defineShape({
  name: 'cocoon-shell',
  about: 'A jagged silk-shell shard; the flat fallback mark for tumbling shell chunks.',
  params: { spin: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ca = cos(SEED * 6.2831853 + p_spin);
  float sa = sin(SEED * 6.2831853 + p_spin);
  vec2 q = vec2(ca * uv.x - sa * uv.y, sa * uv.x + ca * uv.y);
  float d = max(abs(q.x) * 0.78 + abs(q.y) - 0.56, abs(q.y) * 0.82 + abs(q.x) - 0.62);
  float shade = 0.55 - 0.35 * q.x - 0.30 * q.y;
  vec3 rgb = mix(c2, c1, smoothstep(0.15, 0.55, shade));
  rgb = mix(rgb, c0, smoothstep(0.66, 0.95, shade));
  return vec4(inked(rgb, d * 1.6), fillw(d, 0.65));
}`,
});
