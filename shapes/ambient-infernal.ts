// Shapes for infernal ground: a river of lava between plates of black crust.
import { defineShape } from '../core/define.ts';

/**
 * A seam of lava seen from above: a glowing band that winds across the quad and pulses as the current passes. `waves` is
 * how many bends the seam has, `flow` how many pulses pass along it each layer period (a whole number, so the loop
 * closes). c0 is the lava, c1 its white-hot streaks, c2 the cooling edges.
 */
export const lavaSeam = defineShape({
  name: 'lava-seam',
  about: 'A winding band of glowing lava with hot pulses travelling along it.',
  params: { amp: 0.12, width: 0.3, waves: 2, flow: 1, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float cy = p_amp * sin(6.2831853 * (0.5 * p_waves * x) + 0.7) + 0.5 * p_amp * sin(6.2831853 * (0.5 * p_waves * 1.7 * x) + 2.1);
  float pulse = 0.5 + 0.5 * sin(6.2831853 * (p_flow * U - 0.75 * x));
  float end = (1.0 - smoothstep(0.82, 1.0, abs(x)));
  float half_ = 0.5 * p_width * (0.75 + 0.45 * pulse) * end;
  float dy = abs(uv.y - cy);
  float d = dy - half_;
  float across = clamp(dy / max(half_, 0.001), 0.0, 1.0);
  float hot = (1.0 - across) * (0.3 + 0.7 * pulse);
  vec3 rgb = mix(c0, c1, hot * hot);
  rgb = mix(rgb, c2, smoothstep(0.5, 1.0, across) * 0.85);
  float a = max(fill(d), EDGE * 0.55 * p_bloom * halo(max(d, 0.0), p_width * 1.2 + 0.05) * end);
  return vec4(inked(rgb, d), a);
}`,
});

/**
 * A row of plates of black crust beside a seam, `count` of them side by side. `side` is 1 for a row above the seam, -1
 * for one below; the seam edge is the row's near edge. As the current passes (`flow` times each layer period, each
 * plate a little after the one before; `late` delays the whole row) a plate lifts on its seam edge, showing its hot
 * underside, then cools into a glowing ridge and drops back. `lift` and `heat` scale how far and how hot. c0 is the
 * crust, c1 the white-hot underside, c2 the warm edge and the ridge.
 */
export const lavaPlates = defineShape({
  name: 'lava-plates',
  about: 'A row of crust plates that each lift on the seam edge, showing a hot underside, and cool into a glowing ridge as the current passes.',
  params: { side: 1, count: 5, flow: 1, late: 0, lift: 1, heat: 0.8, rough: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * p_side) * 1.08;
  float cell = (q.x * 0.5 + 0.5) * p_count;
  float idx = clamp(floor(cell), 0.0, p_count - 1.0);
  float lx = (fract(cell) - 0.5) * 2.0 * (p_count / max(p_count, 1.0));
  // This plate's moment: when the current reaches it, as a share of a period.
  float w = fract(p_flow * U - (idx + p_late) / p_count + 1.0);
  float up = smoothstep(0.0, 0.12, w) * (1.0 - smoothstep(0.12, 0.32, w));
  float lift = p_lift * up;
  float heat = p_heat * smoothstep(0.0, 0.14, w) * (1.0 - smoothstep(0.14, 0.14 + 0.6 * p_heat + 0.1, w));
  float seed = idx * 3.7 + SEED * 13.0 + PLAY * 5.0;
  float edgeJag = (vnoise(vec2(lx * 2.5, seed)) - 0.5) * 0.12 * p_rough;
  float topJag = (vnoise(vec2(lx * 2.0, seed + 7.0)) - 0.5) * 0.1 * p_rough;
  float edge = -0.8 + 0.5 * lift + edgeJag;
  float dx = abs(lx + 0.04 * sin(q.y * 3.0 + seed)) - 0.88;
  float d = max(dx, max(edge - q.y, q.y - (0.85 + topJag)));
  float dHot = max(abs(lx) - 0.8, max(-0.8 - q.y, q.y - edge));
  float hotBand = fill(dHot) * step(0.0001, lift);
  float ridge = (1.0 - smoothstep(0.0, 0.3, q.y - edge)) * heat;
  float warm = (1.0 - smoothstep(0.0, 0.8, q.y - edge)) * 0.4;
  vec3 crust = mix(c0, c2, warm);
  crust = mix(crust, c2, clamp(ridge, 0.0, 1.0) * 0.9);
  vec3 rgb = mix(crust, mix(c1, c2, 0.3), hotBand);
  // The plates sit side by side in one quad: the gaps between them are the seams of the crust.
  return vec4(inked(rgb, d), max(fill(d), hotBand) * step(abs(q.x), 1.0));
}`,
});
