import { defineShape } from '../core/define.ts';

// An intact frozen brick seen from the front-left: bevelled front face, skewed top and right end face,
// frosted rind, crystal facets, a hairline crack and an optional broken corner.
export const iceBrick = defineShape({
  name: 'dockside-ice-brick',
  about: 'A rectangular ice brick with a frosted top, bevel, crystal facets and a broken corner.',
  params: { bevel: 0.036, chip: 0.2, facet: 0.65, rind: 0.55, seed: 0.3, sheen: 2.0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 fq = abs(uv - vec2(0.0, -0.31)) - vec2(0.72, 0.51);
  float dFront = length(max(fq, 0.0)) + min(max(fq.x, fq.y), 0.0);
  float ty = clamp((uv.y - 0.20) / 0.34, 0.0, 1.0);
  float dTop = max(abs(uv.x - 0.12 * ty) - 0.72, abs(uv.y - 0.37) - 0.17);
  float sxf = clamp((uv.x - 0.72) / 0.12, 0.0, 1.0);
  float dSide = max(max(0.72 - uv.x, uv.x - 0.84), max(-0.82 + 0.34 * sxf - uv.y, uv.y - (0.20 + 0.34 * sxf)));
  float d = min(min(dFront, dTop), dSide) - p_bevel;
  float bite = length(uv - vec2(-0.68, 0.30)) - (-0.05 + 0.24 * p_chip);
  d = max(d, -bite);
  float mTop = fillw(dTop - dFront, 0.1) * fillw(dTop - dSide, 0.1);
  float mSide = fillw(dSide - dFront, 0.1) * fillw(dSide - dTop, 0.1);

  float fy = clamp((uv.y + 0.82) / 1.02, 0.0, 1.0);
  float fx = clamp((uv.x + 0.72) / 1.44, 0.0, 1.0);
  float grain = vnoise(uv * vec2(4.4, 5.6) + vec2(p_seed * 3.1, p_seed * 1.7));
  vec3 front = mix(c0, c0 * 0.55, clamp(0.10 + 0.34 * (1.0 - fy) + 0.14 * fx + 0.12 * (1.0 - grain), 0.0, 0.70));
  float facet = vnoise(vec2(uv.x * 2.3 + p_seed * 5.0, uv.y * 3.1 - p_seed * 2.0));
  front = mix(front, c2, 0.26 * p_facet * smoothstep(0.55, 0.84, facet));
  front = mix(front, c1, 0.20 * p_facet * (1.0 - smoothstep(0.16, 0.48, facet)));
  float frost = vnoise(uv * 10.5 + p_seed * 4.0);
  front = mix(front, c2, 0.16 * smoothstep(0.60, 0.86, frost));
  float cx = 0.26 * sin(uv.y * 6.5 + p_seed * 8.0) + (p_seed - 0.5) * 0.5;
  float crk = fillw(abs(uv.x - cx) - 0.016, 0.028) * smoothstep(-0.80, -0.60, uv.y) * (1.0 - smoothstep(0.02, 0.20, uv.y));
  front = mix(front, c2, 0.82 * crk);
  float s = uv.x * 0.55 + uv.y * 0.75;
  float live = smoothstep(-1.55, -1.25, p_sheen) * (1.0 - smoothstep(0.85, 1.15, p_sheen));
  front = mix(front, c2, 0.58 * live * fillw(abs(s - p_sheen) - 0.065, 0.10));
  front = mix(front, c2, 0.46 * live * fillw(abs(s - p_sheen + 0.17) - 0.016, 0.038));
  front = mix(front, c2, 0.32 * (1.0 - fillw(dFront + 0.03 + 0.05 * p_rind, 0.13)));
  front = mix(front, c2, 0.38 * fillw(abs(uv.y - 0.155) - 0.022, 0.05) * fillw(abs(uv.x) - 0.64, 0.12));
  front = mix(front, c2, 0.75 * fillw(bite - 0.085, 0.12) * fillw(-bite, 0.03) * step(0.03, p_chip));

  vec3 top = mix(c0, c2, 0.06 + 0.52 * ty);
  top = mix(top, c0 * 0.5, 0.60 * (1.0 - smoothstep(0.0, 0.10, ty)));
  top = mix(top, c2, 0.30 * smoothstep(0.55, 0.85, frost));

  float sv = clamp((uv.y + 0.82 - 0.34 * sxf) / 1.02, 0.0, 1.0);
  vec3 side = mix(c0 * 0.5, c0, 0.10 + 0.35 * sv);
  side = mix(side, c1, 0.14 * (1.0 - sv));
  side = mix(side, c2, 0.36 * smoothstep(0.80, 1.0, sv));

  vec3 col = mix(front, top, mTop);
  col = mix(col, side, mSide);
  return vec4(inked(col, d), fillw(d, 0.42));
}`,
});

// A timber dock deck lying flat on the ground: cross-beam front edge, planks running back, scarf joints,
// nails, grain, frost along the back and ends, and a frost mat spreading under the pile.
export const dockDeck = defineShape({
  name: 'dockside-dock-deck',
  about: 'A planked timber dock with a front cross beam, iron nails, frost on the edges and a growing frost mat.',
  params: { planks: 9, frost: 0.55, spread: 0, seed: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float dDeck = max(abs(uv.x) - 0.94, abs(uv.y) - 0.86);
  float px = clamp((uv.x + 0.94) / 1.88, 0.0, 1.0);
  float pu = px * p_planks;
  float pi = floor(pu);
  float pf = fract(pu);
  float ph = hash21(vec2(pi + 2.0, p_seed * 9.0 + 1.0));
  float pw = 1.88 / p_planks;
  float seam = min(pf, 1.0 - pf) * pw;
  float seamM = fillw(seam - 0.020, 0.05);
  float grain = vnoise(vec2(pu * 2.1 + ph * 7.0, uv.y * 1.7 + ph * 5.0));
  float streak = vnoise(vec2(pu * 5.8 + ph * 3.0, uv.y * 0.85 + ph * 11.0));
  vec3 col = mix(c1, c0, clamp(0.52 + 0.30 * ph + 0.24 * (grain - 0.5) + 0.16 * (streak - 0.5) + 0.12 * (uv.y + 0.86) / 1.72, 0.0, 1.0));
  col = mix(col, c0 * 0.38, 0.86 * seamM);
  float joint = fillw(abs(uv.y - (-0.42 + 0.86 * ph)) - 0.013, 0.04);
  col = mix(col, c0 * 0.5, 0.7 * joint);
  float nx = (pf - 0.5) * pw;
  float nail = min(length(vec2(nx, uv.y + 0.48)), length(vec2(nx, uv.y - 0.56))) - 0.024;
  col = mix(col, c0 * 0.30, fillw(nail, 0.08));
  float lip = fillw(uv.y + 0.64, 0.07);
  vec3 beam = mix(c1, c0, 0.52 + 0.30 * vnoise(vec2(uv.x * 2.2 + p_seed * 3.0, uv.y * 3.6)));
  beam = mix(beam, c0 * 0.36, 0.7 * fillw(uv.y + 0.83, 0.08));
  beam = mix(beam, c2, 0.30 * fillw(abs(uv.y + 0.66) - 0.024, 0.06));
  col = mix(col, beam, lip);
  float fn = vnoise(uv * 5.2 + p_seed * 3.0);
  float band = max(smoothstep(0.56, 0.85, uv.y), smoothstep(0.74, 0.93, abs(uv.x)));
  float rimFrost = clamp(band * (0.45 + 0.7 * fn) + 0.28 * (fn - 0.52), 0.0, 1.0) * p_frost;
  col = mix(col, c2, 0.76 * rimFrost);
  vec2 fc = (uv - vec2(0.0, 0.03)) / vec2(0.80, 0.60);
  float fr = length(fc);
  float fwob = 0.16 * vnoise(uv * vec2(3.2, 4.6) + p_seed * 5.0);
  float grow = p_spread;
  col = mix(col, c0 * 0.4, 0.62 * (1.0 - smoothstep(0.15, 1.02, fr + 0.25 * (1.0 - grow))) * (0.3 + 0.7 * grow));
  float mat = (1.0 - smoothstep(grow * 1.02 - 0.14, grow * 1.02 + 0.14, fr + fwob)) * smoothstep(0.0, 0.14, grow);
  vec3 rime = mix(c2, c1, 0.08 + 0.20 * fn);
  col = mix(col, rime, 0.74 * mat);
  float matRim = fillw(abs(fr - grow * 0.97) - 0.05, 0.13) * smoothstep(0.05, 0.25, grow);
  col = mix(col, c2, 0.42 * matRim);
  return vec4(inked(col, dDeck), fillw(dDeck, 0.5));
}`,
});

// A broken ring of frost thrown out over the deck where a brick lands.
export const frostRing = defineShape({
  name: 'dockside-frost-ring',
  about: 'A cracked ring of frost with a thin inner echo and a bright crystalline core.',
  params: { breaks: 0.45, seed: 0.4, width: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float wob = 0.07 * vnoise(vec2(a * 2.6 + p_seed * 5.0, r * 3.4 + p_seed * 2.0));
  float band = abs(r - 0.64 - wob) - (0.045 + 0.11 * p_width);
  float spoke = vnoise(vec2(a * 4.4 + p_seed * 7.0, p_seed * 3.0));
  float cut = (spoke - 0.44 - 0.22 * p_breaks) * 0.22;
  float d = max(band, cut);
  float inner = abs(r - 0.40 - wob * 0.5) - 0.022;
  float cut2 = (vnoise(vec2(a * 6.5 + p_seed * 9.0 + 4.0, 1.3)) - 0.40 - 0.2 * p_breaks) * 0.2;
  float dd = min(d, max(inner, cut2));
  float hot = fillw(abs(r - 0.64 - wob) - (0.018 + 0.05 * p_width), 0.08);
  vec3 col = mix(c0, c1, 0.12 + 0.30 * (1.0 - smoothstep(0.42, 0.86, r)));
  col = mix(col, c2, 0.72 * hot);
  return vec4(inked(col, dd), fillw(dd, 0.26));
}`,
});

// A four-point ice sparkle.
export const iceGlint = defineShape({
  name: 'dockside-ice-glint',
  about: 'A four-point ice reflection with a bright diamond centre.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float star = (q.x + q.y + 6.5 * q.x * q.y - 0.90) * 0.42;
  float d = min(star, length(uv) - 0.15);
  vec3 col = mix(c1, c0, fillw(length(uv) - 0.12, 0.12));
  col = mix(col, c2, fillw(length(uv) - 0.055, 0.06));
  return vec4(col, fillw(d, 0.24));
}`,
});

// A timber piling with a rope lashing and a cap of snow; the ordinary-shape fallback for the 3D piling.
export const dockPost = defineShape({
  name: 'dockside-dock-post',
  about: 'An upright timber piling with grain, a rope lashing and snow on its cap.',
  params: { cap: 1, grain: 0.5, seed: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv - vec2(0.0, -0.10)) - vec2(0.42, 0.80);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.05;
  float g = vnoise(vec2(uv.x * 5.5 + p_seed * 4.0, uv.y * 1.3 + p_seed * 6.0));
  vec3 col = mix(c1, c0, clamp(0.30 + 0.36 * g + 0.24 * (uv.x + 0.46), 0.0, 1.0));
  col = mix(col, c1 * 0.7, 0.6 * smoothstep(-0.15, 0.35, uv.x));
  float rope = fillw(abs(uv.y + 0.16) - 0.05, 0.12);
  float tw = fract(uv.x * 6.5 + uv.y * 11.0 + p_seed);
  vec3 ropeCol = mix(c1 * 0.55, c0, 0.30 + 0.5 * smoothstep(0.35, 0.65, tw));
  col = mix(col, ropeCol, rope);
  col = mix(col, c1 * 0.35, 0.75 * fillw(abs(uv.y + 0.085) - 0.016, 0.04));
  col = mix(col, c1 * 0.35, 0.75 * fillw(abs(uv.y + 0.235) - 0.016, 0.04));
  float snowD = max(abs(uv.x) - 0.455, 0.50 + 0.07 * sin(uv.x * 10.0 + p_seed * 4.0) - uv.y);
  col = mix(col, c2, fillw(snowD, 0.22) * p_cap);
  col = mix(col, c2, 0.35 * smoothstep(0.75, 1.0, uv.y / 0.72) * p_cap);
  return vec4(inked(col, d), fillw(d, 0.42));
}`,
});
