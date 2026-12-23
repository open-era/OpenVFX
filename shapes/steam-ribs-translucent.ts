// Shapes for ambient.steam-ribs-translucent: the billowing steam bank that is the ordinary fallback of the
// ray-marched volume, and the glossy wet sheen the passing steam leaves on the floor under the rib row.
import { defineShape } from '../core/define.ts';

/** Noise that drifts along the bank; `swirl` scales the curls, `drift` the speed of travel. */
export const steamBank = defineShape({
  name: 'steam-bank',
  about: 'A thick, billowing bank of steam that tears into trailing wisps along its ragged edges.',
  params: {
    /** How strongly the billows curl and churn (0.2 to 2). */
    swirl: 1,
    /** How fast the noise drifts along the bank (0 to 2). */
    drift: 1,
    /** Per-play phase offset (0..1). */
    phase: 0,
    /** How bulky and billowy the bank is (0.4 to 1.6). */
    dense: 1,
  },
  glsl: `float sbLobe(vec2 p, vec2 c, float r) { return length(p - c) - r; }
vec4 shape(vec2 uv) {
  float hard = EDGE < 0.2 ? 1.0 : 0.0;
  float t = T * (0.55 + 0.45 * p_drift) + p_phase * 9.0;
  float sw = clamp(p_swirl, 0.15, 2.2);
  float bulk = 0.82 + 0.11 * clamp(p_dense, 0.0, 1.6);
  vec2 cu = uv / bulk;
  // billowing bank of overlapping lobes, rolling gently as it sweeps
  float wob = 0.05 * sin(t * 1.3 + cu.x * 2.1);
  float d = sbLobe(cu, vec2(-0.5, -0.26 + wob), 0.26);
  d = min(d, sbLobe(cu, vec2(-0.26, 0.02 - wob), 0.36));
  d = min(d, sbLobe(cu, vec2(0.05, 0.15 + wob * 0.8), 0.41));
  d = min(d, sbLobe(cu, vec2(0.36, 0.03 - wob), 0.36));
  d = min(d, sbLobe(cu, vec2(0.58, -0.22 + wob), 0.24));
  d = min(d, sbLobe(cu, vec2(0.17, -0.31), 0.29));
  d = min(d, sbLobe(cu, vec2(-0.14, -0.33), 0.28));
  float n = fbm(cu * 1.9 + vec2(-0.55 * t, 0.22 * t) + 3.1);
  d += (n - 0.48) * (0.13 + 0.09 * sw);
  d *= bulk;
  float lit = clamp(0.5 - 0.5 * (cu.y - 0.02) + 0.65 * (n - 0.48), 0.0, 1.0);
  float s = 0.055 + EDGE * 0.22;
  vec3 rgb = mix(c0, c1, smoothstep(0.18 - s, 0.52 + s, lit));
  rgb = mix(rgb, c2, smoothstep(0.68 - s, 0.92 + s, lit));
  float body = fillw(d, 0.9);
  // soft wispy fringe in soft themes only; flat themes keep one clean inked silhouette
  float fringe = (1.0 - hard) * halo(max(d, 0.0), 0.22) * smoothstep(0.38, 0.78, n) * 0.62;
  float edge = max(abs(uv.x), abs(uv.y));
  float mask = mix((1.0 - smoothstep(0.84, 0.99, edge)), step(edge, 0.96), hard);
  return vec4(inked(rgb, d), max(body, fringe) * mask);
}
`,
});

/** A glossy wet patch that spreads along the floor behind the steam front and breaks into beads as it dries. */
export const wetSheen = defineShape({
  name: 'wet-sheen',
  about: 'A glossy patch of condensation that spreads along the floor behind the steam and breaks into bright beads as it dries.',
  params: {
    /** How far the wet front has spread along the row, 0..1. */
    front: 0.5,
    /** How much the puddle has dried back into broken beads, 0..1. */
    dry: 0,
    /** Per-play phase offset (0..1). */
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float hard = EDGE < 0.2 ? 1.0 : 0.0;
  float t = T;
  float n = fbm(vec2(uv.x * 2.6 + p_phase * 11.0, uv.y * 3.2 + 4.0));
  float n2 = vnoise(vec2(uv.x * 7.5 - t * 0.45 + p_phase * 5.0, uv.y * 4.2 + 1.7));
  float rr = length(uv * vec2(0.92, 1.32));
  float front = p_front * 2.5 - 1.25;
  float wet = mix(1.0 - smoothstep(front - 0.42, front + 0.08, uv.x), step(uv.x, front), hard);
  float dry = clamp(p_dry, 0.0, 1.0);
  // separate wet puddles with floor showing between them, shrinking back to beads as they dry
  float pud = n + 0.34 * (0.62 - rr);
  float thresh = 0.55 + dry * 0.48;
  float d = max(rr - 0.72 + (n - 0.48) * 0.5, thresh - pud);
  float keep = mix(fillw(d, 0.7), step(0.0, -d), hard);
  // glossy streaks running in depth, like the reflection of upright ribs on wet boards
  float streak = smoothstep(0.5, 0.86, n2);
  float gleam = smoothstep(0.72, 0.92, n + 0.36 * streak);
  vec3 rgb = mix(c1, c0, 0.28 + 0.56 * streak);
  rgb = mix(rgb, c2, gleam * 0.8);
  return vec4(inked(rgb, d), keep * wet);
}
`,
});
