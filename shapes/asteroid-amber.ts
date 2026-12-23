// Shapes for cosmic.asteroid-turns-amber: the cold faceted asteroid body, the amber heat crust that spreads across
// its sunlit face, the warm bloom behind it, the cool starlight rim on its shadow limb and the heat veil fallback.
import { defineShape } from '../core/define.ts';

/** The shared eight-half-plane rock silhouette: returns the signed distance (negative inside) in uv, and its facet. */
const ROCK_POLYGON = `vec2 q = rot2(-p_turn) * uv;
  float s = fract(p_seed + PLAY * 0.731);
  float dRock = -3.0;
  vec2 winNormal = vec2(0.0, 1.0);
  float facet = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float ang = fi * 0.7853982 + (hash21(vec2(fi + 1.7, s * 37.0)) - 0.5) * 0.44;
    vec2 n = vec2(cos(ang), sin(ang));
    float cutRand = hash21(vec2(fi + 11.3, s * 53.0));
    float cut = 0.80 - p_rough * (0.08 + 0.40 * cutRand);
    float plane = dot(q, n) - cut;
    if (plane > dRock) { dRock = plane; winNormal = n; facet = fi; }
  }
  float crag = (vnoise(q * 5.2 + s * 13.0) - 0.5) * 0.055 * (0.4 + p_rough);
  float d = dRock + crag;
  vec2 sun = normalize(vec2(-0.60, 0.72));
  vec2 worldN = rot2(p_turn) * winNormal;
  vec3 n3 = normalize(vec3(worldN, 0.46));
  vec3 sun3 = normalize(vec3(-0.52, 0.64, 0.56));
  float lam = clamp(dot(n3, sun3), 0.0, 1.0);
  float faceSun = clamp(0.5 + 0.62 * dot(uv / 0.72, sun), 0.0, 1.0);`;

/**
 * A craggy faceted asteroid held in cold starlight, turning slowly in space while the sun stays fixed at the upper
 * left. Shares its silhouette with amberCrust so the amber heating layer fits exactly over this stone.
 * c0 = lit stone (primary), c1 = shaded flank (secondary), c2 = warm sun glint (gold).
 */
export const sunlitRock = defineShape({
  name: 'sunlit-rock',
  about: 'A craggy faceted asteroid in cold starlight, sunlit from the upper left while it slowly turns in space.',
  params: { rough: 0.36, turn: 0, seed: 0.35, cool: 0.55, glint: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  ${ROCK_POLYGON}
  float grain = fbm(q * 3.4 + s * 19.0);
  float facetTone = (hash21(vec2(facet + 2.3, s * 29.0)) - 0.5) * 0.26;
  float shade = clamp(0.34 + 0.36 * lam + 0.10 * dot(worldN, sun) + (grain - 0.5) * 0.26 + facetTone, 0.0, 1.0);
  float cel = 0.24 * step(0.28, shade) + 0.34 * step(0.52, shade) + 0.42 * step(0.76, shade);
  float lit = mix(smoothstep(0.10, 0.86, shade), cel, 1.0 - EDGE);
  float dim = 1.0 - 0.36 * p_cool;
  vec3 rock = mix(c1 * dim * 0.82, c0 * dim, lit);

  // Shallow filled craters and pits catching shadow on the lit side.
  float pit = (1.0 - smoothstep(0.055, 0.11, length(q - vec2(0.24, 0.19))));
  pit = max(pit, (1.0 - smoothstep(0.04, 0.085, length(q - vec2(-0.19, -0.15)))));
  pit = max(pit, (1.0 - smoothstep(0.03, 0.065, length(q - vec2(-0.04, 0.32)))));
  rock = mix(rock, c1 * 0.46, 0.42 * pit * (0.35 + 0.65 * lit));

  // A thin warm glint along the sunward facets and limb before the heat front arrives.
  float glint = smoothstep(0.52, 0.95, faceSun) * (0.25 + 0.75 * lam);
  rock = mix(rock, c2, 0.34 * p_glint * glint);

  return vec4(inked(rock, d), fillw(d, 0.26));
}`,
});

/**
 * The amber heat crust that spreads over the asteroid's sunlit face: amber where the front has passed, hottest on
 * sun-facing facets and the sunward limb, transparent where the stone is still cold. Shares the rock silhouette.
 * c0 = amber body (gold), c1 = hot core and bloom (core), c2 = warm mid tone (primary).
 */
export const amberCrust = defineShape({
  name: 'amber-crust',
  about: 'An amber heat crust spreading from the sunward limb across an asteroid face, glowing hottest on sun-facing facets.',
  params: { rough: 0.36, turn: 0, seed: 0.35, front: 0.6, warm: 1, bloom: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  ${ROCK_POLYGON}
  float signal = faceSun * (0.64 + 0.36 * lam) + (vnoise(q * 4.6 + s * 41.0) - 0.5) * 0.26;
  float thr = 1.12 - p_front * 1.46;
  float heat = smoothstep(thr - 0.18, thr + 0.14, signal);
  // Flat styles: a hard stepped front and cel bands instead of a soft gradient.
  float stepFront = step(thr + 0.06, signal);
  float frontMask = mix(heat, stepFront, 1.0 - EDGE);

  // Hotness: hottest on the sunward limb and the facets facing the sun.
  float hot = clamp(p_warm * (0.20 + 0.62 * heat) * (0.36 + 0.64 * faceSun) * (0.50 + 0.50 * lam), 0.0, 1.0);
  float band = 0.34 * step(0.22, hot) + 0.33 * step(0.48, hot) + 0.33 * step(0.74, hot);
  float tone = mix(hot, band, 1.0 - EDGE);
  // Keep the rock's facet shading inside the heated crust so it still reads as stone, not a flat ball.
  float faceShade = 0.58 + 0.32 * lam + 0.08 * dot(worldN, sun);
  vec3 amber = mix(c0, c2, 0.24 * (1.0 - lam)) * faceShade;
  amber = mix(amber, c1, 0.50 * smoothstep(0.64, 0.99, tone) * (0.45 + 0.55 * faceSun));
  amber += c1 * (p_bloom * 0.22 * hot * hot * faceSun);

  return vec4(amber, frontMask * fillw(d, 0.26));
}`,
});

/**
 * The warm bloom of heated light around the sunlit side: a soft radial falloff in soft styles, stepped colour rings
 * on a solid disc in flat ones.
 * c0 = hot inner light (core), c1 = warm outer glow (gold).
 */
export const sunHalo = defineShape({
  name: 'sun-halo',
  about: 'A soft warm bloom of heated light, stepped into flat colour rings in flat styles.',
  params: { radius: 0.94, power: 2.1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv) / max(p_radius, 0.05);
  float x = clamp(1.0 - r, 0.0, 1.0);
  float softA = pow(x, p_power) * 0.8;
  float flatA = step(0.14, x);
  vec3 colSoft = mix(c1, c0, clamp(x * 1.5, 0.0, 1.0));
  vec3 colFlat = mix(c1, c0, step(0.40, x));
  float hard = 1.0 - EDGE;
  return vec4(mix(colSoft, colFlat, hard), mix(softA, flatA, hard));
}`,
});

/**
 * The cool starlight rim hugging the shadowed limb of the asteroid, with a faint outer dust glow shed into space.
 * Shares the rock silhouette so it sits exactly on the limb, strongest on the side opposite the sun.
 * c0 = cool rim light (accent), c1 = dimmer dust glow (secondary).
 */
export const coldRim = defineShape({
  name: 'cold-rim',
  about: 'A cool starlight rim and faint outer dust glow hugging the shadowed limb of an asteroid.',
  params: { rough: 0.36, turn: 0, seed: 0.35, width: 0.075 },
  glsl: `vec4 shape(vec2 uv) {
  ${ROCK_POLYGON}
  vec2 dir = uv / max(length(uv), 1e-4);
  float toward = dot(dir, normalize(vec2(0.62, -0.74)));
  float crescent = smoothstep(0.02, 0.72, toward);
  float rag = (fbm(q * 5.0 + s * 17.0) - 0.5) * 0.05;
  float band = abs(d + 0.02 + rag) - p_width * 0.5 * (0.45 + 0.75 * crescent);
  float line = fillw(band, 0.2) * crescent;
  float dust = halo(max(band, 0.0), 0.09) * 0.45 * crescent;
  // The rim and its outer dust glow stay strictly inside the quad: both fade to zero before uv reaches 1.
  float r = length(uv);
  float edgeKeep = 1.0 - smoothstep(0.84, 0.95, r);
  float flatKeep = step(r, 0.93);
  float softA = clamp(line + dust, 0.0, 1.0) * edgeKeep;
  float flatA = fillw(band, 0.2) * step(0.16, crescent) * flatKeep;
  vec3 col = mix(c1, c0, clamp(0.4 + 0.6 * crescent * (1.0 - smoothstep(0.0, 0.12, band)), 0.0, 1.0));
  return vec4(col, mix(softA, flatA, 1.0 - EDGE));
}`,
});

/**
 * A soft wisp of heated vapour lifting off the sunlit rock face: the ordinary-shape fallback of the heat volume.
 * c0 = hot highlight (core), c1 = warm body (primary), c2 = cool shading (secondary).
 */
export const heatVeil = defineShape({
  name: 'heat-veil',
  about: 'A soft wisp of heated vapour lifting off a hot surface, settling into a flat blob in flat styles.',
  params: { rise: 0.4, wisp: 0.5, heat: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.y -= p_rise * 0.45;
  float n = fbm(q * 2.6 + vec2(sin(T * 0.7 + SEED * 9.0) * 0.3, -T * 0.8 + SEED * 13.0));
  float r = length(q * vec2(1.0 / (0.72 + 0.16 * n), 1.0 / (0.74 + 0.22 * p_wisp * n)));
  float mask = 1.0 - r;
  float softA = smoothstep(-0.05, 0.62, mask + (n - 0.5) * 0.3) * 0.62;
  float flatA = step(0.26, mask + (n - 0.5) * 0.25);
  // Keep the wisp fading out well before the edge of its quad.
  float rEdge = length(uv);
  float softKeep = 1.0 - smoothstep(0.74, 0.94, rEdge);
  float flatKeep = step(rEdge, 0.9);
  float a = mix(softA * softKeep, flatA * flatKeep, 1.0 - EDGE) * p_heat;
  vec3 col = mix(c1, c0, clamp(mask * 1.35 + 0.05, 0.0, 1.0));
  col = mix(c2, col, smoothstep(0.0, 0.45, mask + 0.12));
  return vec4(col, a);
}`,
});
