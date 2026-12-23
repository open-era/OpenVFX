// A block of stone that is carved down to a bust, for the sculpture effect.
import { defineShape } from '../core/define.ts';

/**
 * A rough stone block that is cut away toward a head and shoulders. `reveal` runs from 0 (the whole block) to 1 (the
 * finished bust, cut out of the block); `depth` is how strongly the carved form is shaded (0 flat, 1 fully rounded);
 * `rough` chips the outline; `fresh` brightens the faces cut most recently. c0 is the stone, c1 its shadow side and
 * veins, c2 the bright cut faces and highlights.
 */
export const stoneBust = defineShape({
  name: 'stone-bust',
  about: 'A block of stone cut away toward a head and shoulders: reveal 0 is the block, 1 the bust. Shaded by depth, chipped by rough.',
  params: { reveal: 0, depth: 1, rough: 0.5, fresh: 1 },
  thin: '',
  glsl: `float sdBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
float sdEll(vec2 p, vec2 r) {
  float k0 = length(p / r);
  float k1 = length(p / (r * r));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float bust(vec2 q0) {
  vec2 p = q0 * 0.78;
  float head = sdEll(p - vec2(0.02, 0.34), vec2(0.30, 0.38));
  float nose = length((p - vec2(0.33, 0.28)) * vec2(1.0, 1.5)) - 0.075;
  float chin = sdEll(p - vec2(0.13, 0.07), vec2(0.17, 0.15));
  float neck = sdBox(p - vec2(0.04, -0.12), vec2(0.14, 0.22));
  float shoulders = sdEll(p - vec2(0.0, -0.72), vec2(0.88, 0.46));
  float d = smin(head, nose, 0.06);
  d = smin(d, chin, 0.08);
  d = smin(d, neck, 0.10);
  return smin(d, shoulders, 0.14) / 0.78;
}
vec4 shape(vec2 uv) {
  vec2 bx = vec2(0.80, 0.93);
  float dBox = sdBox(uv, bx);
  float dB = bust(uv);
  float offset = 0.72 * (1.0 - p_reveal);
  float dE = dB - offset;
  float chip = (vnoise(uv * 9.0 + PLAY * 40.0) - 0.5) * 0.07 * p_rough + (vnoise(uv * 23.0 + 7.0) - 0.5) * 0.03 * p_rough;
  float d = max(dBox, dE) + chip;

  // Surface: the stone, with veins running across it.
  float v = fbm(vec2(uv.x * 1.2 + uv.y * 2.4, uv.y * 0.6 - uv.x * 0.5) * vec2(1.0, 3.0) + vec2(PLAY * 20.0, 3.0));
  float vein = 1.0 - smoothstep(0.0, 0.045, abs(v - 0.5));
  float side = clamp(0.5 - 0.5 * dot(uv, normalize(vec2(-0.6, 0.8))), 0.0, 1.0);
  vec3 col = mix(c0, c1, clamp(vein * 0.5 + side * 0.45, 0.0, 1.0));

  // The carved form: faces turned from the light are in shadow, the ones that face it catch it.
  float e = 0.025;
  vec2 g = vec2(bust(uv + vec2(e, 0.0)) - bust(uv - vec2(e, 0.0)), bust(uv + vec2(0.0, e)) - bust(uv - vec2(0.0, e)));
  g = g / max(length(g), 1e-4);
  float lit = dot(g, normalize(vec2(-0.55, 0.8)));
  float inside = 1.0 - smoothstep(-0.02, 0.09, dB);
  float rim = smoothstep(0.0, 0.3, -dB);
  float form = inside * (1.0 - rim) * lit;
  float dome = inside * smoothstep(-0.34, -0.02, dB) * (0.5 - 0.5 * lit);
  float formed = smoothstep(0.35, 1.0, p_reveal);
  col = mix(col, c2, clamp(form * 0.8, 0.0, 1.0) * p_depth * formed);
  col = mix(col, c1, clamp(dome * 0.9, 0.0, 1.0) * p_depth * formed);
  // The cheek and the brow catch a little more light.
  col = mix(col, c2, 0.35 * p_depth * formed * (1.0 - smoothstep(0.0, 0.17, length((uv - vec2(0.15, 0.28)) * vec2(1.0, 1.3)))));

  // Fresh cuts: bright faces with chisel hatching, where the stone was most recently taken away.
  float cutBand = smoothstep(-0.16, -0.01, dE) * smoothstep(-0.02, 0.1, dE - dBox);
  float hatch = 0.5 + 0.5 * sin((uv.x * 0.8 + uv.y) * 70.0);
  col = mix(col, c2, clamp(cutBand * (0.45 + 0.4 * hatch), 0.0, 1.0) * p_fresh);

  return vec4(inked(col, d), fill(d));
}`,
});
