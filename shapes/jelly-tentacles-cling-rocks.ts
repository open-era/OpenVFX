// Shapes for water.jelly-tentacles-cling-rocks: a scalloped jellyfish bell above the boulder, the boulder's own
// faceted stone (the fallback where no solid mesh is drawn), and the glowing grip pool on the ground beneath it.
import { defineShape } from '../core/define.ts';

/** A side view of the bell: a lit dome over a scalloped glowing lip, with radial canals and a soft inner light. */
export const clingBell = defineShape({
  name: 'cling-bell',
  about: 'A scalloped jellyfish bell with a glowing rolled lip, inner light and soft radial canals that contracts as it clings.',
  params: { flutes: 8, charge: 0.25, squish: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x /= 1.0 - 0.11 * p_squish;
  q.y /= 1.0 - 0.14 * p_squish;
  float xn = q.x / 0.84;
  float dEll = (length(vec2(xn, (q.y - 0.08) / 0.74)) - 1.0) * 0.74;
  float fold = cos(3.14159265 * p_flutes * xn);
  float lipY = -0.30 + 0.14 * xn * xn - 0.06 * fold;
  float d = max(dEll, lipY - q.y);
  // inner luminous belly
  float inner = (length(vec2(q.x / 0.60, (q.y - 0.14) / 0.50)) - 1.0) * 0.50;
  float core = (1.0 - smoothstep(-0.10, 0.06, inner)) * (0.30 + 0.70 * p_charge);
  // soft radial canals fanning from the crown down to the lips
  float can = abs(sin(3.14159265 * p_flutes * 0.5 * xn + 0.5 * q.y + 0.3));
  float canal = (1.0 - smoothstep(0.0, 0.30, can)) * smoothstep(-0.30, 0.20, q.y);
  // bright rolled margin just inside the scalloped lip
  float m = q.y - lipY;
  float margin = smoothstep(-0.01, 0.025, m) * (1.0 - smoothstep(0.07, 0.15, m));
  float crown = 1.0 - smoothstep(0.0, 0.06, abs(dEll + 0.08));
  vec2 gp = (q - vec2(-0.34, 0.46)) * vec2(1.7, 3.0);
  float glint = 1.0 - smoothstep(0.25, 1.0, length(gp));
  vec3 skin = mix(c1, c0, clamp(0.20 + 0.82 * smoothstep(-0.45, 0.58, q.y) + 0.16 * p_charge, 0.0, 1.0));
  vec3 col = mix(skin, c2, clamp(0.42 * core + 0.20 * canal + 0.34 * crown * p_charge, 0.0, 1.0));
  col = mix(col, c2, clamp(0.92 * margin + 0.68 * glint, 0.0, 1.0));
  col = mix(col, mix(c0, c2, 0.35 + 0.65 * p_charge), 0.45 * p_charge * (1.0 - smoothstep(-0.55, -0.25, q.y + 0.5 * xn * xn)));
  float film = EDGE > 0.2 ? mix(0.86, 1.0, clamp(max(margin, core * 0.75 + 0.2 * p_charge), 0.0, 1.0)) : 1.0;
  return vec4(inked(col, d), fillw(d, 0.26) * film);
}`,
});

/** A faceted boulder resting on the ground: lit crown, shaded base, chipped pits and a thin mineral seam. */
export const clingRock = defineShape({
  name: 'cling-rock',
  about: 'A faceted boulder that rests on the ground with a lit crown, shaded base and a thin mineral seam.',
  params: { turn: 0, rough: 0.32, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(-p_turn) * uv;
  float s = fract(p_seed + PLAY * 0.631);
  float dRock = -3.0;
  vec2 winN = vec2(0.0, 1.0);
  float facet = 0.0;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float ang = fi * 0.8976 + (hash21(vec2(fi + 2.3, s * 41.0)) - 0.5) * 0.55;
    vec2 n = vec2(cos(ang), sin(ang));
    float cutR = hash21(vec2(fi + 7.1, s * 53.0));
    float cut = 0.82 - p_rough * (0.10 + 0.38 * cutR);
    float plane = dot(q, n) - cut;
    if (plane > dRock) { dRock = plane; winN = n; facet = fi; }
  }
  float crag = (vnoise(q * 5.2 + s * 11.0) - 0.5) * 0.08;
  float d = max(dRock + crag, -(uv.y + 0.80));
  vec2 worldN = rot2(p_turn) * winN;
  vec2 lamp = normalize(vec2(-0.48, 0.86));
  float side = dot(worldN, lamp);
  float top = dot(uv / 0.82, lamp);
  float grain = fbm(q * 3.1 + s * 17.0);
  float tone = (hash21(vec2(facet + 3.7, s * 29.0)) - 0.5) * 0.24;
  float shade = clamp(0.42 + 0.32 * mix(top, side, 0.58) + (grain - 0.5) * 0.26 + tone, 0.0, 1.0);
  float cel = 0.24 * step(0.32, shade) + 0.34 * step(0.56, shade) + 0.42 * step(0.78, shade);
  float lit = mix(smoothstep(0.14, 0.86, shade), cel, 1.0 - EDGE);
  vec3 rock = mix(c1 * 0.80, c0, lit);
  float seamN = vnoise(q * 4.5 + vec2(s * 15.0, -s * 9.0));
  float seam = fillw(abs(seamN - 0.50) - 0.016, 0.07) * smoothstep(-0.05, 0.28, -d);
  rock = mix(rock, c2, 0.42 * seam);
  float glint = smoothstep(0.74, 0.92, fbm(q * 2.5 + s * 23.0)) * lit;
  rock = mix(rock, c2, 0.22 * glint);
  return vec4(inked(rock, d), fillw(d, 0.24));
}`,
});

/** A glowing pool on the ground beneath the rock: dark contact shade, soft light, grip rings and radial ticks. */
export const clingGrip = defineShape({
  name: 'cling-grip',
  about: 'A glowing pool on the ground beneath a rock with a dark contact shade, soft light and expanding grip rings.',
  params: { spread: 0.2, weight: 0.6, pool: 0.6, rays: 10 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float hard = EDGE <= 0.2 ? 1.0 : 0.0;
  // dark contact shade under the boulder
  float shade = fillw(r - 0.62, 0.66);
  // soft pool of bioluminescent light around the base
  float pool = pow(clamp(1.0 - r / 0.98, 0.0, 1.0), 2.2) * p_pool;
  // two expanding grip rings
  float rad1 = 0.26 + 0.66 * p_spread;
  float w1 = 0.095 * p_weight;
  float on = step(0.02, p_weight);
  float ring1 = stroke(r - rad1, w1) * on;
  float ring2 = stroke(r - (0.12 + 0.46 * p_spread), w1 * 0.7) * on * 0.7;
  float sheen = halo(abs(r - rad1), 0.16) * on * 0.5;
  // radial grip ticks around the pool rim
  float ang = atan(uv.y, uv.x);
  float ticks = (1.0 - smoothstep(0.06, 0.24, abs(sin(0.5 * p_rays * ang))))
    * smoothstep(0.44, 0.58, r) * (1.0 - smoothstep(0.82, 0.94, r));
  // soft palette: deep contact shade, glowing pool, bright rings
  vec3 deep = c0 * 0.28;
  vec3 col = mix(deep, c1, clamp(pool * 1.0 + 0.30 * ticks * p_pool + sheen * 0.8, 0.0, 1.0));
  col = mix(col, c2, clamp(ring1 * 0.9 + 0.55 * ring2, 0.0, 1.0));
  float softA = max(shade * 0.55, max(pool * 0.85, max(ring1 * 0.8, ring2 * 0.6) + 0.30 * ticks * p_pool));
  softA = clamp(softA, 0.0, 1.0) * fillw(r - 0.94, 0.9);
  // flat palette: a solid accent pool with bright rings and ticks
  vec3 flatCol = mix(c1 * 0.80, c1, clamp(0.35 + 0.65 * pool, 0.0, 1.0));
  flatCol = mix(flatCol, c2, clamp(ring1 + 0.70 * ring2 + 0.40 * ticks * step(0.05, p_pool), 0.0, 1.0));
  vec3 outCol = mix(col, flatCol, hard);
  float a = mix(softA, fillw(r - 0.92, 1.0), hard) * step(0.001, p_pool + p_weight);
  return vec4(inked(outCol, r - 0.92), a);
}`,
});
