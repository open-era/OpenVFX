import { defineShape } from '../core/define.ts';

/** Two pressure strokes share the same pool at the turn. T continues after the first period. */
export const inkCheckmark = defineShape({
  name: 'ink-checkmark',
  about: 'A brush tick with capillary edges, mottled dry pigment and a shrinking wet reflection.',
  params: {
    nib: 0.125, knee: -0.23, depth: 0.54, tip: 0.62, bow: 0.06, write: 0.38,
    dry: 0.9, bleed: 0.16, gloss: 0.6, tooth: 0.5, hand: 0.5, passId: 0,
  },
  glsl: `
// Signed distance, time of deposition, transverse coordinate and local nib radius.
vec4 brushLeg(vec2 v, vec2 a, vec2 b, float start, float span, float bend, float up, float head) {
  vec2 axis = b - a;
  vec2 normal = normalize(vec2(-axis.y, axis.x));
  float t = clamp(dot(v - a, axis) / dot(axis, axis), 0.0, clamp((head - start) / span, 0.0, 1.0));
  vec2 q = v - a - axis * t - normal * (4.0 * t * (1.0 - t) * bend);
  float radius = p_nib * mix(0.64 + 0.48 * t + 0.14 * sin(3.14159 * t),
                             1.12 - 0.36 * t - 0.68 * smoothstep(0.52, 1.0, t), up);
  float d = length(q) - radius;
  if (head < start) d += 3.0;
  return vec4(d, start + span * t, dot(q, normal), radius);
}
vec4 shape(vec2 uv) {
  vec2 a = vec2(-0.73, 0.035 + (p_hand - 0.5) * 0.14);
  vec2 b = vec2(p_knee, -p_depth);
  vec2 c = vec2(0.86, p_tip);
  float head = clamp(T / p_write, 0.0, 1.0);
  vec4 down = brushLeg(uv, a, b, 0.0, 0.34, p_bow * 0.54, 0.0, head);
  vec4 rise = brushLeg(uv, b, c, 0.34, 0.66, p_bow, 1.0, head);
  vec4 s = down.x < rise.x ? down : rise;
  vec2 paper = uv + vec2(7.7 * p_hand, 3.1 * p_hand);
  float grain = vnoise(paper * 88.0);
  float cloud = vnoise(paper * 12.0);
  float age = max(0.0, T - s.y * p_write);
  float dry = smoothstep(0.06, 1.0, age / p_dry + 0.32 * (cloud - 0.5));
  float edge = p_nib * p_tooth * (0.18 * (grain - 0.5) + 0.11 * (cloud - 0.5));
  float d = s.x + edge + p_nib * 0.32 * (1.0 - smoothstep(0.0, 0.09, head));
  float across = s.z / max(s.w, 0.005);
  if (p_passId < 0.5) {
    float rim = d - min(p_nib, s.w * 1.6) * p_bleed * (0.36 + 0.64 * dry) * (0.55 + grain);
    return vec4(inked(mix(c0, c1, cloud * 0.36) * 0.45, rim * 2.4), fillw(rim, 0.13));
  }
  if (p_passId < 1.5) {
    float pool = smoothstep(0.38, 1.0, abs(across)) * 0.57 + 0.26 * (1.0 - cloud);
    float streak = smoothstep(0.05, 0.87, across) * (0.55 + 0.25 * grain);
    vec3 dye = mix(mix(c0, c1, pool), c2, streak);
    float matte = 0.78 + p_tooth * (0.28 * (grain - 0.5) + 0.15 * (cloud - 0.5));
    return vec4(dye * mix(0.57, matte, dry), fillw(d, 0.095));
  }
  // A liquid ridge breaks into beads before the paper goes completely matte.
  float wet = 1.0 - dry;
  float ridge = abs(across - 0.29 - 0.26 * (cloud - 0.5));
  float band = p_gloss * (0.33 + 0.86 * cloud + 0.1 * grain) * wet;
  float glint = max(d + s.w * 0.24, (ridge - band) * s.w);
  glint = max(glint, (dry - 0.48 - 0.48 * cloud) * 0.2);
  float shine = (1.0 - smoothstep(0.03, 0.24, ridge)) * smoothstep(0.3, 0.63, cloud);
  float bead = length(uv - b - vec2(-0.13, -0.47) * p_nib) / p_nib;
  float beadEdge = bead - 0.39 * wet;
  glint = min(glint, max(d, beadEdge * p_nib));
  shine = max(shine, 1.0 - smoothstep(0.05, 0.28, bead));
  return vec4(mix(c0, c1, shine * 0.94), fillw(glint, 0.055) * step(0.02, wet));
}`,
});
