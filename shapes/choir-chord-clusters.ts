// Custom shapes for aura.choir-chord-clusters: a gathered harmonic cluster core with petal lobes,
// and a chord wave of three harmonic rings expanding from a cluster.
import { defineShape } from '../core/define.ts';

/** A gathered cluster core with a harmonic petal bloom; pulses with the chord beat. */
export const chordCluster = defineShape({
  name: 'chord-cluster',
  about: 'A gathered chord cluster: c0 outer petals, c1 inner bloom, c2 hot core.',
  params: {
    /** Base reach of the bloom in the shape\'s own uv units. */
    radius: 0.54,
    /** Number of harmonic petal lobes (rounded to 2..6). */
    lobes: 3,
    /** Petal rotation in radians. */
    spin: 0,
    /** How tightly the petals draw together and the core brightens, 0..1. */
    tight: 0.8,
    /** Strength of the soft halo on soft themes. */
    bloom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.32;
  float r = length(q);
  float ang = atan(q.y, q.x);
  float lobes = clamp(floor(p_lobes + 0.5), 2.0, 6.0);
  float petal = pow(0.5 + 0.5 * cos((ang - p_spin) * lobes), 1.6);
  float reach = p_radius * (0.9 + 0.28 * p_tight + 0.2 * petal);
  float d = r - reach;
  float coreR = p_radius * (0.34 + 0.16 * p_tight);
  float dCore = r - coreR;
  float haloR = p_radius * 0.62;
  float a = max(fill(d), EDGE * 0.55 * p_bloom * halo(max(d, 0.0), haloR));
  float rr = clamp(r / max(reach, 1e-4), 0.0, 1.0);
  vec3 body = mix(c1, c0, smoothstep(0.2, 0.95, rr));
  float hot = fill(dCore);
  body = mix(body, c2, clamp(hot * 0.92 + (1.0 - rr) * 0.35, 0.0, 1.0));
  return vec4(inked(body, d / 1.32), a);
}`,
});

/** Three harmonic rings (a chord) expanding outward and thinning to nothing. */
export const chordWave = defineShape({
  name: 'chord-wave',
  about: 'Three harmonic rings expanding from a cluster: c0 outer, c1 middle, c2 inner.',
  params: {
    /** Radius of the outer ring in the shape\'s own uv units. */
    radius: 0.32,
    /** Full width of the outer ring; 0 draws nothing. */
    width: 0.06,
    /** Strength of the soft glow on soft themes. */
    bloom: 1,
  },
  glsl: `float ringCover(float d, float hw) {
  float show = step(0.0008, hw) * step(0.7 * PIXEL, hw);
  float line = stroke(d, hw);
  float glowA = EDGE * 0.45 * p_bloom * halo(max(abs(d) - hw, 0.0), hw + 0.045);
  return max(line, glowA) * show;
}
vec4 shape(vec2 uv) {
  vec2 q = uv * 1.15;
  float r = length(q);
  float w = max(p_width, 0.0) * 0.5;
  float r1 = p_radius;
  float r2 = p_radius * 0.68;
  float r3 = p_radius * 0.40;
  float hw1 = w;
  float hw2 = w * 0.78;
  float hw3 = w * 0.58;
  float d1 = r - r1;
  float d2 = r - r2;
  float d3 = r - r3;
  float a1 = ringCover(d1, hw1);
  float a2 = ringCover(d2, hw2);
  float a3 = ringCover(d3, hw3);
  float a = max(a1, max(a2, a3));
  if (a <= 0.002) return vec4(0.0);
  float sum = a1 + a2 + a3;
  vec3 col = (c0 * a1 + c1 * a2 + c2 * a3) / max(sum, 1e-4);
  float dSel = d1;
  float hwSel = hw1;
  if (a2 >= a1 && a2 >= a3) { dSel = d2; hwSel = hw2; }
  if (a3 >= a1 && a3 >= a2) { dSel = d3; hwSel = hw3; }
  float inkD = (abs(dSel) - hwSel) * max(1.0, 0.12 / max(hwSel, 1e-4));
  return vec4(inked(col, inkD / 1.15), a);
}`,
});
