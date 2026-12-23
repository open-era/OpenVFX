import { defineShape } from '../core/define.ts';

/** The pillar post under a lamp head, shaped to match the 3D column mesh in the flat projection. */
export const lampPillar = defineShape({
  name: 'twin-lamp-pillar',
  about: 'A stout tapered lamp pillar with a flared foot and a banded capital.',
  params: { lit: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float shaftHalf = 0.72 + 0.10 * (-y);
  float shaft = max(x - shaftHalf, abs(y) - 0.86);
  float foot = max(x - 0.90, abs(y + 0.85) - 0.08);
  float cap = max(x - 0.88, abs(y - 0.80) - 0.085);
  float d = min(shaft, min(foot, cap));
  float side = clamp(x / 0.94, 0.0, 1.0);
  vec3 body = mix(c0, c1, side * side * 0.85);
  float groove = clamp(fillw(abs(y - 0.66) - 0.026, 0.06) + fillw(abs(y + 0.68) - 0.026, 0.06), 0.0, 1.0);
  body = mix(body, c1, groove * 0.8);
  float shine = fillw(abs(x - 0.24) - 0.045, 0.1) * (1.0 - smoothstep(0.55, 0.80, y)) * smoothstep(-0.74, -0.56, y);
  body = mix(body, c2, shine * (0.35 + 0.65 * clamp(p_lit, 0.0, 1.0)));
  return vec4(inked(body, d), fillw(d, 0.24));
}`,
});

/** A lantern head: peaked roof, eave and base plate, glass pane with a cross of bars, and a finial. */
export const lampHead = defineShape({
  name: 'twin-lamp-head',
  about: 'A caged lantern housing with a peaked roof and finial, its glass brightening with lit.',
  params: { lit: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float gw = 0.40 + 0.07 * (y + 0.46);
  float pane = max(x - gw, max(-0.46 - y, y - 0.32));
  float roof = max(x - 0.68 * (0.84 - y) / 0.52, max(0.32 - y, y - 0.84));
  float eave = max(x - 0.58, abs(y - 0.34) - 0.045);
  float base = max(x - 0.52, abs(y + 0.52) - 0.072);
  float finial = length(vec2(x, y - 0.855)) - 0.048;
  float d = min(min(pane, roof), min(min(eave, base), finial));
  float lit = clamp(p_lit, 0.0, 1.0);
  vec3 dimGlass = mix(c0, c1, 0.32);
  vec3 hotGlass = mix(c1, c2, 0.82);
  vec3 glass = mix(dimGlass, hotGlass, pow(lit, 1.25));
  float core = 1.0 - smoothstep(0.0, 0.44, length(vec2(uv.x * 1.15, y - 0.02)));
  glass = mix(glass, mix(c2, c1, 0.25), core * lit * 0.6);
  float paneMask = fillw(pane, 0.26);
  float bars = clamp(max(fillw(x - 0.19, 0.07), fillw(abs(y - 0.08) - 0.030, 0.06)), 0.0, 1.0);
  vec3 frame = mix(c0, c1, clamp(0.35 + 0.45 * (1.0 - abs(uv.x) / 0.62), 0.0, 1.0));
  frame = mix(frame, c2, fillw(abs(x - 0.30) - 0.035, 0.07) * (0.25 + 0.4 * lit));
  vec3 col = mix(frame, glass, paneMask);
  col = mix(col, frame, bars * paneMask * 0.85);
  return vec4(inked(col, d), fillw(d, 0.24));
}`,
});

/** A round halo around a lamp head: soft falloff in lit themes, a hard rimmed disc in flat ones. */
export const lampHalo = defineShape({
  name: 'twin-lamp-halo',
  about: 'A round glow around a lamp head, with a hard rimmed disc body in flat themes.',
  params: { radius: 0.95, soft: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float f = clamp(1.0 - r / max(p_radius, 0.05), 0.0, 1.0);
  vec3 softCol = mix(c0, c1, clamp(f * 1.5, 0.0, 1.0));
  softCol = mix(softCol, c2, pow(f, 1.6));
  float softA = pow(f, 1.5);
  float d = r - 0.86;
  vec3 flatCol = mix(c0, c1, smoothstep(0.10, 0.68, f));
  flatCol = mix(flatCol, c2, smoothstep(0.55, 0.95, f));
  vec3 col = mix(inked(flatCol, d), softCol, p_soft);
  float a = mix(fill(d), softA, p_soft);
  return vec4(col, a);
}`,
});

/** A light pool on the ground beneath one lamp. */
export const lampPool = defineShape({
  name: 'twin-lamp-pool',
  about: 'A ground light pool that is a soft falloff in lit themes and a rimmed ellipse in flat ones.',
  params: { radius: 0.95, soft: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float f = clamp(1.0 - r / max(p_radius, 0.05), 0.0, 1.0);
  vec3 softCol = mix(c0, c1, clamp(f * 1.45, 0.0, 1.0));
  softCol = mix(softCol, c2, pow(f, 1.7));
  float softA = pow(f, 1.4);
  float d = r - 0.88;
  float ring = abs(r - 0.79) - 0.065;
  vec3 flatCol = mix(c0, c1, smoothstep(0.08, 0.60, f));
  flatCol = mix(flatCol, c2, smoothstep(0.48, 0.88, f));
  flatCol = mix(flatCol, c1, fillw(ring, 0.07) * 0.75);
  vec3 col = mix(inked(flatCol, d), softCol, p_soft);
  float a = mix(fill(d), softA, p_soft);
  return vec4(col, a);
}`,
});

/** The wide ground patch where the two lamps' light overlaps and blends. */
export const blendPool = defineShape({
  name: 'twin-lamp-blend-pool',
  about: 'A wide ground ellipse of mixed light between two lamps, hottest down its centre line.',
  params: { radius: 0.95, soft: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float f = clamp(1.0 - r / max(p_radius, 0.05), 0.0, 1.0);
  float band = exp(-uv.y * uv.y * 5.0) * clamp(1.0 - abs(uv.x), 0.0, 1.0);
  float softA = max(pow(f, 1.5), 0.65 * band * f);
  vec3 softCol = mix(c0, c1, clamp(f * 1.3 + 0.5 * band, 0.0, 1.0));
  softCol = mix(softCol, c2, pow(f, 1.9) * 0.95);
  float d = r - 0.88;
  vec3 flatCol = mix(c0, c1, smoothstep(0.08, 0.62, f));
  flatCol = mix(flatCol, c2, smoothstep(0.46, 0.88, f));
  flatCol = mix(flatCol, c2, fillw(abs(uv.y) - 0.085, 0.09) * 0.8 * f);
  vec3 col = mix(inked(flatCol, d), softCol, p_soft);
  float a = mix(fill(d), softA, p_soft);
  return vec4(col, a);
}`,
});

/** The upright column of blended light between the two lamp heads (the ordinary fallback of the haze volume). */
export const blendMist = defineShape({
  name: 'twin-lamp-blend-mist',
  about: 'An upright lens of mixed light between two lamps, soft in lit themes and a solid rimmed lens in flat ones.',
  params: { radius: 0.95, soft: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float f = clamp(1.0 - r / max(p_radius, 0.05), 0.0, 1.0);
  float core = exp(-(uv.x * uv.x * 2.6 + uv.y * uv.y * 1.6));
  float softA = max(pow(f, 1.35), 0.65 * core * f);
  vec3 softCol = mix(c2, c1, clamp(f * 1.2 + 0.55 * core, 0.0, 1.0));
  softCol = mix(softCol, c0, pow(clamp(core, 0.0, 1.0), 1.2) * 0.95);
  float d = r - 0.88;
  vec3 flatCol = mix(c2, c1, smoothstep(0.06, 0.58, f));
  flatCol = mix(flatCol, c0, smoothstep(0.42, 0.86, f));
  flatCol = mix(flatCol, c0, fillw(length(vec2(uv.x * 0.75, uv.y * 0.6)) - 0.30, 0.16) * 0.8);
  vec3 col = mix(inked(flatCol, d), softCol, p_soft);
  float a = mix(fill(d), softA, p_soft);
  return vec4(col, a);
}`,
});
