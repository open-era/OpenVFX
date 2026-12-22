// Two sets of antlers, one from each side, that meet and interlock in the middle. Each set is a beam that rises and
// bows, with a row of curved tines along it. The right set is the left one mirrored, with its tines half a step
// along, so tines of one pass between tines of the other where the beams cross.
import { defineShape } from '../core/define.ts';

export const antlerPair = defineShape({
  name: 'antler-pair',
  about:
    'Two interlocking sets of antlers meeting at the centre. c0 is the left set, c1 the right set, c2 the bone-pale ' +
    'tips. gap pulls the two sets apart sideways (0 is fully locked, 0.7 is wide apart; the pair spans 1.75 quad half-sizes); tines is how many tines each set has.',
  params: {
    /** How far apart the two sets are, in quad half-size units. 0 is locked. */
    gap: 0,
    /** Tines on each set, 1 to 6, rounded. */
    tines: 4,
    /** Thickness of the beams, in quad half-size units (the tines are thinner). */
    width: 0.09,
    /** Tine length multiplier. */
    reach: 1,
    /** A sideways shudder of the whole locked pair, in quad half-size units. */
    shiver: 0,
    /** How far the right set sits below the left: the sets rake past each other. */
    rake: 0.1,
    /** Which antler set to draw: 0 for both, 1 for left only, 2 for right only. */
    side: 0,
  },
  thin: 'width',
  glsl: `
// Distance to a tapered segment, and how far along it the nearest point is.
vec2 antSeg(vec2 p, vec2 a, vec2 b, float ra, float rb) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return vec2(length(pa - ba * h) - mix(ra, rb, h), h);
}
// A point on the left set's beam, t from 0 (base) to 1 (tip).
vec2 antBeam(float t) {
  return vec2(-0.92 + 1.12 * t, -0.62 + 0.5 * t + 0.16 * sin(t * 3.14159));
}
// The nearest part of one set of antlers: x is the distance, y how far toward its tip that part lies (0..1).
// phase moves the tines along the beam, by a share of the tine spacing.
vec2 antlerSet(vec2 p, float phase) {
  float n = clamp(floor(p_tines + 0.5), 1.0, 6.0);
  vec2 best = vec2(1e3, 0.0);
  for (int k = 0; k < 7; k++) {
    float t0 = float(k) / 7.0;
    float t1 = float(k + 1) / 7.0;
    vec2 s = antSeg(p, antBeam(t0), antBeam(t1), p_width * mix(1.0, 0.5, t0), p_width * mix(1.0, 0.5, t1));
    s.y = mix(t0, t1, s.y);
    best = s.x < best.x ? s : best;
  }
  for (int i = 0; i < 6; i++) {
    float on = step(float(i) + 0.5, n);
    float spot = (float(i) + 0.5 + phase) / n;
    float t = 0.14 + 0.78 * clamp(spot, 0.0, 1.0);
    vec2 a = antBeam(t);
    float len = p_reach * (0.95 - 0.35 * t) * (1.0 + 0.2 * sin(float(i) * 2.3));
    vec2 d1 = normalize(vec2(0.3 + 0.35 * t, 1.0));
    vec2 d2 = normalize(vec2(0.8, 1.0));
    vec2 b = a + d1 * len * 0.6;
    vec2 c = b + d2 * len * 0.45;
    float w = p_width * 0.62;
    vec2 s1 = antSeg(p, a, b, w, w * 0.8);
    vec2 s2 = antSeg(p, b, c, w * 0.8, w * 0.22);
    s1.y = 0.4 + 0.3 * s1.y;
    s2.y = 0.7 + 0.3 * s2.y;
    s1.x = mix(1e3, s1.x, on);
    s2.x = mix(1e3, s2.x, on);
    best = s1.x < best.x ? s1 : best;
    best = s2.x < best.x ? s2 : best;
  }
  return best;
}
vec4 shape(vec2 uv) {
  // The pair is drawn at 1/1.75 of the quad so that the sets can start well apart without running off its edge.
  vec2 q = uv * 1.75 + vec2(p_shiver, 0.0);
  vec2 l = antlerSet(q + vec2(p_gap, 0.0), 0.0);
  vec2 r = antlerSet(vec2(-q.x + p_gap, q.y + p_rake), 0.5);
  float isL = p_side > 1.5 ? 0.0 : (p_side > 0.5 ? 1.0 : step(l.x, r.x));
  float d = p_side > 1.5 ? r.x : (p_side > 0.5 ? l.x : min(l.x, r.x));
  float tip = mix(r.y, l.y, isL);
  vec3 col = mix(mix(c1, c0, isL), c2, 0.75 * smoothstep(0.5, 0.95, tip));
  float inkD = d * 2.5;
  return vec4(inked(col, inkD), fillw(d / 1.75, p_width * 1.1));
}`,
});
