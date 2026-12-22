import { defineShape } from '../core/index.ts';

// The shared standing silhouette: quad coordinates run x -1..1 across the shoulders,
// y -1..1 from the soles to the crown. Drawn once for the figure and once for the dust film over it.
const FIGURE = `
float limb(vec2 q, vec2 a, vec2 b, float ra, float rb) {
  vec2 ab = b - a;
  float t = clamp(dot(q - a, ab) / dot(ab, ab), 0.0, 1.0);
  return length(q - a - t * ab) - mix(ra, rb, t);
}
float figureSdf(vec2 uv) {
  vec2 u = uv * 1.10;
  vec2 q = vec2(abs(u.x), u.y);
  float head = length((u - vec2(0.0, 0.795)) * vec2(1.0, 0.86)) - 0.112;
  float neck = limb(u, vec2(0.0, 0.685), vec2(0.0, 0.595), 0.060, 0.076);
  float coatHalf = 0.195 + 0.135 * (1.0 - smoothstep(0.48, 0.62, u.y))
    - 0.092 * (1.0 - smoothstep(0.07, 0.43, u.y)) + 0.146 * (1.0 - smoothstep(-0.46, 0.02, u.y));
  float hem = -0.555 + 0.022 * sin(u.x * 26.0 + 0.7) + 0.011 * sin(u.x * 57.0);
  float coat = max(q.x - coatHalf, max(u.y - 0.615, hem - u.y));
  float arms = limb(q, vec2(0.255, 0.535), vec2(0.355, 0.045), 0.079, 0.056);
  float hands = length((q - vec2(0.362, -0.02)) * vec2(1.0, 1.35)) - 0.055;
  float legs = limb(q, vec2(0.108, -0.46), vec2(0.118, -0.905), 0.084, 0.072);
  float boots = length((q - vec2(0.14, -0.912)) * vec2(1.0, 2.5)) - 0.082;
  return min(min(min(head, neck), min(coat, arms)), min(min(hands, legs), boots));
}
`;

export const paleFigure = defineShape({
  name: 'pale-figure',
  about: 'A standing figure in a long coat, arms hanging at its sides, head slightly bowed.',
  params: {},
  glsl: `${FIGURE}
vec4 shape(vec2 uv) {
  float d = figureSdf(uv);
  float side = smoothstep(-0.42, 0.46, uv.x);
  float depth = 1.0 - smoothstep(0.05, 0.62, uv.y);
  float fold = 0.5 + 0.5 * sin(uv.x * 30.0 + uv.y * 5.0);
  // c0 is the deep coat body, c1 the lit side, c2 the rim light.
  vec3 body = mix(c0, c1, 0.08 + 0.32 * side + 0.10 * depth);
  body = mix(body, c0, 0.25 * fold * (1.0 - depth));
  float rim = smoothstep(-0.075, 0.0, d);
  body = mix(body, c2, rim * 0.8);
  return vec4(inked(body, d * 1.15), fillw(d, 0.32));
}`,
});

export const paleDustCoat = defineShape({
  name: 'pale-dust-coat',
  about: 'A chalky film of pale dust creeping up a standing figure, led by a bright powdery front.',
  params: { front: 0, coverage: 1, grit: 1, rim: 1, fuzz: 1 },
  glsl: `${FIGURE}
vec4 shape(vec2 uv) {
  float d = figureSdf(uv);
  float sd = fract(PLAY * 17.31) * 9.0;
  float prog = clamp(p_front * p_coverage, 0.0, 1.0);
  float wob = (vnoise(vec2(uv.x * 4.4 + sd, p_front * 5.5)) - 0.5) * 0.19;
  wob += (vnoise(vec2(uv.x * 11.0 - sd, uv.y * 5.0 + p_front * 4.0)) - 0.5) * 0.075;
  float climb = mix(-1.16, 1.30, prog) + wob * smoothstep(0.0, 0.22, prog) * (1.0 - smoothstep(0.84, 1.0, prog));
  float edgeY = climb + (vnoise(vec2(uv.x * 9.0 + sd, uv.y * 9.0)) - 0.5) * 0.075;
  float cover = fillw(uv.y - edgeY, 0.32);
  if (cover <= 0.0) return vec4(0.0);
  float body = fillw(d, 0.30);
  float n = fbm(vec2(uv.x * 5.1 + sd, uv.y * 5.1 - p_front * 0.55));
  float grain = vnoise(uv * (17.0 + 9.0 * p_grit) + vec2(sd, 0.0));
  // c0 is the dust film's shaded body, c1 the pale powder, c2 its gritty flecks.
  vec3 film = mix(c0, c1, 0.36 + 0.5 * smoothstep(0.25, 0.72, n));
  film = mix(film, c2, clamp(0.32 * grain * p_grit + 0.14 * smoothstep(0.62, 0.86, n)
    + 0.14 * (1.0 - smoothstep(0.26, 0.52, n)), 0.0, 1.0));
  float ledge = max(edgeY - uv.y, 0.0);
  float crest = exp(-ledge * (6.0 + 5.0 * p_rim)) * p_rim;
  vec3 col = mix(film, c1, clamp(crest * 0.95 + 0.1 * grain * p_grit, 0.0, 1.0));
  col = inked(col, d * 1.1);
  float soft = smoothstep(0.1, 0.35, EDGE);
  float haloA = soft * p_fuzz * 0.55 * halo(max(d, 0.0), 0.085) * smoothstep(0.0, 0.024, d) * cover;
  float aheadA = soft * p_fuzz * 0.42 * exp(-max(uv.y - edgeY, 0.0) * 13.0) * body * (1.0 - cover);
  float filmA = body * cover;
  vec3 pale = mix(c0, c1, 0.55);
  vec3 rgb = mix(pale, col, clamp(filmA, 0.0, 1.0));
  float glowA = clamp(haloA + aheadA, 0.0, 1.0);
  float a = filmA + glowA * (1.0 - filmA);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});

export const paleDustGround = defineShape({
  name: 'pale-dust-ground',
  about: 'A soft pool of pale powder spread around the feet, grainy and uneven.',
  params: { radius: 0.82, width: 0.15, ragged: 0.55, grain: 1.15 },
  glsl: `vec4 shape(vec2 uv) {
  float sd = fract(PLAY * 11.7 + SEED * 3.1) * 8.0;
  float ang = atan(uv.y, uv.x);
  float wob = vnoise(vec2(ang * 2.6 + sd, 1.7)) - 0.5;
  float r = length(uv) + wob * 0.20 * p_ragged;
  float n = fbm(uv * (3.2 + 1.6 * p_grain) + sd);
  float grit = vnoise(uv * (20.0 + 10.0 * p_grain) + sd);
  float flatMode = 1.0 - smoothstep(0.15, 0.25, EDGE);
  // Granular powder: soft themes let thin dust show through, flat themes cut hard holes.
  float grainMask = mix(0.42 + 0.58 * smoothstep(0.24, 0.62, n), step(0.33, n), flatMode);
  float dPool = r - p_radius + (n - 0.5) * 0.14 * p_ragged;
  float dEdge = max(abs(uv.x), abs(uv.y)) - 0.92;
  float dShape = max(dPool, dEdge);
  float body = fillw(dShape, 0.52) * grainMask;
  float ring = fillw(abs(r - p_radius * 0.84) - p_width * 0.75, 0.4);
  vec3 col = mix(c0, c1, 0.22 + 0.6 * smoothstep(0.24, 0.68, n));
  col = mix(col, c2, clamp(0.45 * grit * p_grain, 0.0, 1.0));
  col = mix(col, c1, ring * 0.55);
  return vec4(inked(col, dShape), body);
}`,
});

// Billowing dust veil that hugs the figure: the volume's ordinary fallback and its 3D box silhouette.
// It uses the same figureSdf so the cloud always frames the same standing body.
export const paleDustVeil = defineShape({
  name: 'pale-dust-veil',
  about: 'A torn veil of pale dust wrapping a standing figure, thinning and breaking up as it ages.',
  params: { age: 0.3, relief: 1 },
  glsl: `${FIGURE}
vec4 shape(vec2 uv) {
  float dFig = figureSdf(uv);
  float a = clamp(p_age, 0.0, 1.0);
  float sd = fract(PLAY * 13.7) * 8.0;
  float n = fbm(vec2(uv.x * 3.6 + sd, uv.y * 3.1 - a * 1.2));
  float n2 = vnoise(vec2(uv.x * 8.0 - sd, uv.y * 7.0 + a * 1.6));
  float height = 0.72 + 0.45 * smoothstep(-0.95, 0.15, uv.y) - 0.30 * smoothstep(0.55, 0.98, uv.y);
  float flatMode = 1.0 - smoothstep(0.15, 0.25, EDGE);
  // Flat themes paint opaque shapes, so the veil stays wispier and torn there to keep the figure readable.
  float reach = (0.24 + 0.20 * n + 0.08 * n2) * height * (1.0 - 0.45 * a) * mix(1.0, 0.6, flatMode);
  float d = dFig - reach * p_relief;
  float torn = mix(mix(0.2, 0.56, a), mix(0.34, 0.6, a), flatMode);
  d = max(d, (torn - n) * 0.55 * p_relief);
  d = max(d, max(abs(uv.x), abs(uv.y)) - 0.96);
  float shade = smoothstep(0.2, 0.64, n);
  vec3 rgb = mix(c2, c1, 0.25 + 0.4 * shade);
  rgb = mix(rgb, c0, 0.25 + 0.55 * smoothstep(0.45, 0.8, n2));
  return vec4(inked(rgb, d), fillw(d, 0.55));
}`,
});
