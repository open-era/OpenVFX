// Shapes for earth.tumbling-boulder-smoke-trail: a craggy faceted boulder that tumbles end over end,
// its contact shadow, the broken dust ring pushed out along the ground, and the chip fallback for mesh rocks.
import { defineShape } from '../core/define.ts';

/**
 * A heavy chiselled boulder with eight irregular flat planes, a lit crown and a shaded flank, mineral seams and
 * chipped pits. `turn` spins the whole stone and keeps the light overhead, so it reads as tumbling in space.
 * c0 = lit stone face (primary), c1 = shaded rock flank (secondary), c2 = mineral seam and glint (accent).
 */
export const tumblingBoulder = defineShape({
  name: 'tumbling-boulder',
  about: 'A craggy faceted boulder that spins end over end with flat chiselled planes and mineral seams.',
  params: { turn: 0, rough: 0.33, chip: 0.5, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(-p_turn) * uv;
  float s = fract(p_seed + PLAY * 0.731);

  // Irregular chiselled polygon: the intersection of eight jittered half-planes.
  float dRock = -3.0;
  vec2 winNormal = vec2(0.0, 1.0);
  float facet = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float ang = fi * 0.7853982 + (hash21(vec2(fi + 1.7, s * 37.0)) - 0.5) * 0.5;
    vec2 n = vec2(cos(ang), sin(ang));
    float cutRand = hash21(vec2(fi + 11.3, s * 53.0));
    float cut = 0.79 - p_rough * (0.10 + 0.42 * cutRand) - 0.05 * p_chip * step(0.72, cutRand);
    float plane = dot(q, n) - cut;
    if (plane > dRock) { dRock = plane; winNormal = n; facet = fi; }
  }
  float crag = (vnoise(q * 4.8 + s * 13.0) - 0.5) * 0.07 * (0.4 + p_rough);
  float d = dRock + crag;

  // Flat facet shading: the winning plane turns toward the overhead lamp and takes a cel band in flat themes.
  vec2 worldN = rot2(p_turn) * winNormal;
  vec2 lamp = normalize(vec2(-0.52, 0.85));
  float side = dot(worldN, lamp);
  float top = dot(uv / 0.8, lamp);
  float grain = fbm(q * 3.2 + s * 19.0);
  float facetTone = (hash21(vec2(facet + 2.3, s * 29.0)) - 0.5) * 0.26;
  float shade = clamp(0.46 + 0.30 * mix(top, side, 0.62) + (grain - 0.5) * 0.28 + facetTone, 0.0, 1.0);
  float cel = 0.24 * step(0.32, shade) + 0.36 * step(0.56, shade) + 0.40 * step(0.78, shade);
  float lit = mix(smoothstep(0.14, 0.86, shade), cel, 1.0 - EDGE);
  vec3 rock = mix(c1 * 0.84, c0, lit);

  // Chipped pits: small concave bites cut into the face.
  float pits = fillw(length(q - vec2(0.27, 0.24)) - 0.105, 0.11)
             + fillw(length(q - vec2(-0.23, -0.16)) - 0.075, 0.08);
  pits = min(1.0, pits) * p_chip;
  rock = mix(rock, c1 * 0.60, 0.62 * pits);

  // A thin jagged mineral seam across the stone and a few lit flecks, catching c2 sparingly.
  float seamN = vnoise(q * 4.4 + vec2(s * 17.0, -s * 8.0));
  float seam = fillw(abs(seamN - 0.52) - 0.014, 0.07) * smoothstep(-0.04, 0.30, -d);
  rock = mix(rock, c2, 0.42 * seam);
  float glint = smoothstep(0.74, 0.92, fbm(q * 2.4 + s * 31.0)) * lit;
  rock = mix(rock, c2, 0.24 * glint);

  return vec4(inked(rock, d), fillw(d, 0.24));
}`,
});

/** A soft flat contact shadow patch under a boulder resting on the ground. c0 is the shadow colour. */
export const boulderShade = defineShape({
  name: 'boulder-shade',
  about: 'A soft flat contact shadow patch beneath a boulder on the ground.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv * vec2(1.0, 3.6)) - 0.94;
  return vec4(c0, fillw(d, 0.42));
}`,
});

/**
 * A low scalloped burst of dust kicked out flat along the ground from a heavy contact: overlapping dirt lobes in
 * an ellipse wider than deep, torn into wind-blown gaps. `spread` widens it and `breakup` opens gaps.
 * c0 = lit top (core/primary), c1 = body, c2 = shaded underside and grit.
 */
export const groundDust = defineShape({
  name: 'ground-dust',
  about: 'A low scalloped burst of dust kicked out flat along the ground from a heavy contact.',
  params: { spread: 0.4, breakup: 0.45 },
  glsl: `vec4 shape(vec2 uv) {
  float sp = 0.55 + 0.45 * p_spread;
  vec2 q = vec2(uv.x / sp, uv.y * 2.35);
  float n = fbm(uv * 3.1 + vec2(SEED * 13.0, 4.3));
  float lip = (n - 0.5) * 0.16;
  float d = length(q - vec2(-0.34, 0.04)) - (0.17 + lip * 0.6);
  d = min(d, length(q - vec2(0.0, -0.05)) - (0.25 + lip));
  d = min(d, length(q - vec2(0.34, 0.03)) - (0.19 - lip * 0.5));
  d = min(d, length(q - vec2(0.54, -0.02)) - (0.10 - lip * 0.4));
  d = min(d, length(q - vec2(-0.53, -0.03)) - (0.10 + lip * 0.4));
  d = max(d, length(uv) - 0.96);
  float n2 = vnoise(uv * 7.0 + vec2(2.1, SEED * 21.0));
  d += (n2 - 0.5) * 0.055;
  float keep = step(0.20 + 0.30 * p_breakup, fbm(uv * 4.3 + vec2(5.7, SEED * 5.0)));
  vec3 dust = mix(c1, c0, clamp(0.45 + 0.5 * n - 0.55 * q.y + 0.18 * q.x, 0.0, 1.0));
  dust = mix(dust, c2, 0.4 * smoothstep(0.55, 0.9, n) * (1.0 - smoothstep(-0.2, 0.1, q.y)));
  return vec4(inked(dust, d), fillw(d, 0.5) * keep);
}`,
});

/**
 * A billowing bank of smoke: a broad rolling body with smaller lumps on its shoulders and belly, lit from a
 * chosen side and torn into wisps as `age` rises. Used as the volume fallback and for the crash cloud.
 * c0 = lit crest (core), c1 = mid body (primary), c2 = underside shade (secondary).
 */
export const smokeBank = defineShape({
  name: 'smoke-bank',
  about: 'A billowing bank of smoke built from overlapping rolling lobes that tears into wisps as age rises.',
  params: { age: 0.15, light: 2.3, billow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  vec2 q = uv * (1.06 - 0.08 * a);
  q.y -= 0.04 * a;
  float n = fbm(q * 2.8 + vec2(SEED * 13.0, -a * 0.8));
  float edge = (n - 0.5) * (0.16 + 0.10 * p_billow);
  float d = length(q - vec2(0.0, 0.05)) - (0.50 + edge);
  d = min(d, length(q - vec2(-0.38, -0.06)) - (0.34 + edge * 0.8));
  d = min(d, length(q - vec2(0.40, -0.05)) - (0.32 - edge * 0.7));
  d = min(d, length(q - vec2(-0.22, 0.33)) - (0.28 + edge * 0.6));
  d = min(d, length(q - vec2(0.24, 0.30)) - (0.27 - edge * 0.5));
  d = max(d, length(uv) - 0.96);
  float tear = smoothstep(0.22, 0.95, a) * smoothstep(0.40, 0.70, vnoise(q * 4.2 + vec2(3.1, -a * 2.2)));
  d += tear * 0.55;
  vec2 lamp = vec2(cos(p_light), sin(p_light));
  float bulge = (vnoise(q * 3.3 + vec2(2.7, -a * 1.1)) - 0.5) * 0.52 * p_billow;
  float lit = clamp(0.5 + 0.46 * dot(q * vec2(0.92, 1.1), lamp) + bulge + (n - 0.5) * 0.36, 0.0, 1.0);
  float cel = 0.34 * step(0.38, lit) + 0.36 * step(0.64, lit);
  float lvl = mix(smoothstep(0.12, 0.88, lit), cel, 1.0 - EDGE);
  vec3 rgb = mix(c2, c1, clamp(lvl * 1.6, 0.0, 1.0));
  rgb = mix(rgb, c0, smoothstep(0.56, 0.94, lvl));
  return vec4(inked(rgb, d), fillw(d, 0.9));
}`,
});

/** A small angular stone chip, the flat fallback for the tumbling mesh rocks. c0 lit face, c1 underside, c2 glint. */
export const stoneChip = defineShape({
  name: 'stone-chip',
  about: 'A small angular rock chip with a lit face, a shaded underside and a glint.',
  params: { turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(-p_turn) * uv;
  float d = max(abs(q.x) * 1.18 + q.y * 0.42 - 0.78, abs(q.y) * 1.32 + q.x * 0.22 - 0.64);
  d = max(d, dot(q, vec2(0.66, -0.75)) - 0.72);
  d = max(d, dot(q, vec2(-0.55, 0.83)) - 0.80);
  float lit = clamp(0.52 + 0.46 * dot(q, normalize(vec2(-0.5, 0.86))), 0.0, 1.0);
  lit = mix(lit, step(0.48, lit), 1.0 - EDGE);
  vec3 rock = mix(c1 * 0.85, c0, lit);
  rock = mix(rock, c2, 0.32 * smoothstep(0.6, 0.9, lit));
  return vec4(inked(rock, d), fillw(d, 0.3));
}`,
});
