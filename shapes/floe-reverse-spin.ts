// Ice floe shapes for ice.floe-reverse-spin: a thick angular ice plate and the broken water ripples under its ring.
import { defineShape } from '../core/define.ts';

/**
 * An irregular six-sided ice slab with a faceted top face, a chipped corner, a bright bevel edge,
 * frost cracks and a shaded side wall. Asymmetric under half a turn so its spin direction reads clearly.
 */
export const floeReversePlate = defineShape({
  name: 'floe-reverse-plate',
  about: 'A thick angular ice floe plate with lit facets, a bright bevel corner, cracks and a shaded side wall.',
  thin: '',
  params: {
    /** Shape variation 0..1: moves the corners, facets and crack path so each floe looks different. */
    seed: 0.35,
    /** Visible slab thickness in uv units (the shaded side wall below the top face). */
    thick: 0.17,
    /** Position of the sweeping sheen band across the top face, -1.2..1.2. */
    glint: 0,
    /** Strength of the frost crack lines, 0..1. */
    crack: 1,
    /** Placed the facet ridge, 0..1. */
    facet: 0.5,
  },
  glsl: `float edgeSide(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  return e.x * (p.y - a.y) - e.y * (p.x - a.x);
}
float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float polySide(vec2 p, vec2 a, vec2 b) {
  vec2 e = b - a;
  return -edgeSide(p, a, b) / max(length(e), 1e-5);
}
float floeSdf(vec2 p, vec2 v0, vec2 v1, vec2 v2, vec2 v3, vec2 v4, vec2 v5) {
  float d = polySide(p, v0, v1);
  d = max(d, polySide(p, v1, v2));
  d = max(d, polySide(p, v2, v3));
  d = max(d, polySide(p, v3, v4));
  d = max(d, polySide(p, v4, v5));
  d = max(d, polySide(p, v5, v0));
  return d;
}
vec4 shape(vec2 uv) {
  float s = fract(p_seed * 0.37 + 0.19);
  float s2 = fract(p_seed * 0.71 + 0.43);
  // Six irregular angular corners around the centre, counter-clockwise, one corner chipped short.
  float pix = step(0.002, PIXEL);
  float a0 = 0.2 + 1.2 * s;
  float a1 = a0 + 0.98 + 0.12 * fract(s2 * 4.3);
  float a2 = a1 + 1.0 + 0.14 * fract(s * 6.1);
  float a3 = a2 + 1.02 + 0.12 * fract(s2 * 7.7);
  float a4 = a3 + 0.96 + 0.12 * fract(s * 9.1);
  float a5 = a4 + 0.98 + 0.12 * fract(s2 * 10.3);
  float rad0 = 0.78 + 0.02 * s2;
  float rad1 = 0.64 + 0.07 * fract(s * 3.1);
  float rad2 = 0.80 - 0.05 * fract(s * 5.7);
  float rad3 = 0.55 + 0.09 * fract(s2 * 6.3);
  float rad4 = 0.74 - 0.05 * fract(s * 8.9);
  float rad5 = 0.62 + 0.09 * fract(s2 * 9.3);
  vec2 v0 = vec2(cos(a0), sin(a0)) * rad0;
  vec2 v1 = vec2(cos(a1), sin(a1)) * rad1;
  vec2 v2 = vec2(cos(a2), sin(a2)) * rad2;
  vec2 v3 = vec2(cos(a3), sin(a3)) * rad3;
  vec2 v4 = vec2(cos(a4), sin(a4)) * rad4;
  vec2 v5 = vec2(cos(a5), sin(a5)) * rad5;

  float hh = clamp(p_thick, 0.04, 0.32);
  vec2 qTop = uv - vec2(0.0, hh * 0.45);
  vec2 qBot = uv + vec2(0.0, hh * 0.55);
  float dTop = floeSdf(qTop, v0, v1, v2, v3, v4, v5);
  float dBot = floeSdf(qBot, v0, v1, v2, v3, v4, v5);
  float dAll = min(dTop, dBot);
  float topMask = fillw(dTop, 0.34);
  float body = fillw(dAll, 0.34);

  // Faceted top face: two ridge planes split it into differently lit ice panes.
  vec2 n1 = vec2(0.78, 0.63);
  vec2 n2 = vec2(-0.52, 0.85);
  float fw = mix(0.028, 0.085, pix);
  float f1 = smoothstep(-fw, fw, dot(qTop, n1) - (0.03 + 0.16 * (p_facet - 0.5) + 0.05 * s2));
  float f2 = smoothstep(-fw, fw, dot(qTop, n2) - (-0.09 + 0.08 * s));
  vec3 face = mix(c0, c1, 0.42 * f1 * (1.0 - f2));
  face = mix(face, c2, 0.52 * f1 * f2 + 0.18 * (1.0 - f1) * f2);
  // Bright bevel wedge hugging the first edge.
  float e0 = polySide(qTop, v0, v1);
  float bevel = smoothstep(-0.20, -0.11, e0);
  face = mix(face, c2, 0.72 * bevel);
  // Sweeping sheen across the panes.
  float sheen = 1.0 - smoothstep(0.0, mix(0.17, 0.32, pix), abs(dot(qTop, vec2(0.74, 0.67)) - p_glint));
  face = mix(face, c2, 0.52 * sheen);
  // Frost cracks radiating from near the centre to three corners.
  vec2 cA = vec2(0.02 - 0.12 * s, 0.04 + 0.10 * s2);
  vec2 cB = mix(v3, cA, 0.36);
  vec2 cC = mix(v1, cA, 0.30);
  vec2 cD = mix(v4, cA, 0.46);
  float crackD = min(min(segDist(qTop, cA, cB), segDist(qTop, cC, cA)), segDist(qTop, cD, cA));
  float crackLine = stroke(crackD, 0.020) * clamp(p_crack, 0.0, 1.0) * (1.0 - pix);
  face = mix(face, c1, 0.78 * crackLine);
  // Thin frosty rim on the top edge.
  float rim = stroke(abs(dTop), 0.026) * (1.0 - pix);
  face = mix(face, c2, 0.58 * rim);

  // Shaded side wall below the top face, with vertical ice striations.
  float wallMask = fillw(dBot, 0.34) * (1.0 - topMask);
  float stripes = 0.5 + 0.5 * sin(qBot.x * 9.0 + s * 17.0 + qBot.y * 3.0);
  vec3 wall = mix(c1, c0, 0.24 + 0.26 * stripes);
  wall = mix(wall, c2, 0.42 * smoothstep(-0.26, -0.15, dBot));

  vec3 col = mix(wall, face, topMask);
  float aura = EDGE * 0.34 * (1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)))) * halo(max(dAll, 0.0), 0.17);
  float a = max(body, aura);
  return vec4(inked(col, dAll), a);
}`,
});

/**
 * Broken ripple rings and inner swirl arcs in the water around the floes. The layer's own quad stays
 * unrotated; the pattern turns inside through p_turn and p_phase so the quad stays a clean bound.
 */
export const floeReverseWake = defineShape({
  name: 'floe-reverse-wake',
  about: 'Broken water ripple rings and inner swirl arcs that turn with the ring of drifting ice floes.',
  thin: '',
  params: {
    /** Radius of the floe ring as a share of the quad half-size. */
    orbit: 0.55,
    /** Perspective squash of the water plane, matching the ring's vertical flatness. */
    squash: 1,
    /** Rotation of the whole ripple pattern in radians. */
    turn: 0,
    /** Phase of the gaps and highlights drifting round the rings, in radians. */
    phase: 0,
    /** Strength of the ripple bands, 0..1.5; 0 draws nothing. */
    strength: 1,
    /** Half-width of the ripple bands in uv units. */
    thick: 0.016,
    /** Number of broken segments around the outer ripple ring. */
    arms: 3,
    /** Phase seed 0..1 that shifts gaps and sheen. */
    seed: 0.5,
  },
  glsl: `float gapCut(float v) {
  return EDGE < 0.2 ? step(0.15, v) : smoothstep(-0.02, 0.28, v);
}
vec4 shape(vec2 uv) {
  float strength = clamp(p_strength, 0.0, 1.5);
  if (strength <= 0.001) return vec4(0.0);
  float s = p_seed;
  vec2 q = rot2(p_turn) * vec2(uv.x, uv.y / clamp(p_squash, 0.22, 1.0));
  float r = length(q);
  float ang = atan(q.y, q.x);
  float wmul = 0.45 + 0.55 * min(strength, 1.4);
  float amul = EDGE > 0.2 ? min(strength, 1.0) : 1.0;
  float minW = PIXEL * 1.5;
  float border = (1.0 - smoothstep(0.9, 1.0, max(abs(uv.x), abs(uv.y))));
  vec3 outC = vec3(0.0);
  float outA = 0.0;
  float sheen = pow(0.5 + 0.5 * cos(ang - p_phase * 1.4 + s * 5.0), 5.0);

  // Outer broken ripple ring that rides under the circle of floes.
  float wob = 0.013 * sin(ang * p_arms + p_phase + s * 6.0);
  float ringD = abs(r - p_orbit - wob);
  float gap = gapCut(sin(ang * p_arms + p_phase + s * 3.0 + r * 4.0));
  float c1a = clamp(stroke(ringD, max(p_thick * (0.55 + 0.6 * gap) * wmul, minW)) * gap * amul, 0.0, 1.0);
  vec3 t1 = mix(c0, c1, 0.32 + 0.22 * sin(ang * 2.0 + s * 4.0));
  t1 = mix(t1, c2, 0.60 * sheen);
  outC = t1 * c1a;
  outA = c1a;

  // Thin echo ripple just inside the ring.
  float ring2 = abs(r - (p_orbit - p_thick * 2.6) - wob * 0.7);
  float gap2 = gapCut(sin(ang * (p_arms + 1.0) - p_phase + s * 5.0));
  float c2a = clamp(stroke(ring2, max(p_thick * 0.55 * wmul, minW * 0.85)) * gap2 * amul * 0.55, 0.0, 1.0) * (EDGE > 0.2 ? 1.0 : 0.0);
  vec3 t2 = mix(c1, c0, 0.42 + 0.25 * sheen);
  outC = t2 * c2a + outC * (1.0 - c2a);
  outA = c2a + outA * (1.0 - c2a);

  // Inner swirl arcs winding round the open water at the centre.
  float inner = r - p_orbit * 0.5;
  float swirlGap = gapCut(sin(ang * 2.0 - p_phase + s * 4.0 + r * 3.5));
  float c3a = clamp(stroke(abs(inner + 0.012 * sin(ang * 3.0 + p_phase)), max(p_thick * 0.72 * wmul, minW)) * swirlGap * amul * 0.72, 0.0, 1.0);
  vec3 t3 = mix(c2, c0, 0.35 + 0.3 * sheen);
  outC = t3 * c3a + outC * (1.0 - c3a);
  outA = c3a + outA * (1.0 - c3a);

  outA *= border;
  outC *= border;
  if (outA < 0.004) return vec4(0.0);
  return vec4(outC / max(outA, 0.001), clamp(outA, 0.0, 1.0));
}`,
});
