import { defineShape } from '../core/index.ts';

// A plain weave cell shared by the cloth panel and the ink that soaks into it, so the
// thread pattern of the stain lines up with the cloth beneath.
const WEAVE_CELL = `
float weaveCell(vec2 p) {
  vec2 f = fract(p);
  vec2 id = floor(p);
  float alt = mod(id.x + id.y, 2.0);
  float tx = sin(f.x * 3.1415927);
  float ty = sin(f.y * 3.1415927);
  return alt < 0.5 ? tx * (0.5 + 0.5 * ty) : ty * (0.5 + 0.5 * tx);
}
`;

// Lumpy ink contour with up to eight capillary fingers reaching ahead of the rim,
// biased slightly along the warp and weft of the cloth.
const BLOT_OUTLINE = `
float blotRadius(vec2 uv, float grow, float ragged, float fingers, float seed) {
  float ang = atan(uv.y, uv.x + 1e-5);
  vec2 dir = vec2(cos(ang), sin(ang));
  float lump = vnoise(dir * 1.6 + seed) - 0.5;
  float mid = vnoise(dir * 3.7 + seed * 1.7 + 4.3) - 0.5;
  float fine = vnoise(dir * 8.9 + seed * 2.3 + 8.1) - 0.5;
  float rim = 0.74 + (0.15 * lump + 0.07 * mid) * (0.40 + 0.60 * ragged) + 0.018 * fine * ragged;
  float R = rim * grow;
  R += 0.03 * grow * (pow(abs(dir.x), 5.0) + pow(abs(dir.y), 5.0));
  for (int i = 0; i < 8; i++) {
    if (float(i) < fingers) {
      float h1 = hash21(vec2(float(i) + 1.3, seed));
      float h2 = hash21(vec2(float(i) + 6.1, seed + 2.7));
      float fa = h1 * 6.2831853;
      float da = abs(mod(ang - fa + 3.1415927, 6.2831853) - 3.1415927);
      float len = (0.05 + 0.085 * h2) * smoothstep(0.20 + 0.30 * h1, 0.92, grow) * grow * (0.45 + 0.55 * ragged);
      R += len * exp(-(da * da) / (0.010 + 0.011 * h2));
    }
  }
  return min(R, 0.95);
}
`;

// Shunt a pigmented surface into near-black ink unless the game recoloured the ink.
// `wet` keeps the wet film deep and glossy-dark; dried pigment lifts into a dusty matte tone.
const INK_DEEP = `
vec3 inkDeep(vec3 pigment, float wet, float tint) {
  vec3 grey = vec3((pigment.r + pigment.g + pigment.b) * 0.33333);
  vec3 soot = mix(grey, pigment, 0.34) * mix(0.40, 0.10, wet);
  return mix(soot, pigment, tint);
}
`;

export const clothPanel = defineShape({
  name: 'cloth-ink-panel',
  about: 'A hanging panel of woven cloth with soft vertical folds, a sewn hem and a slightly uneven cut edge.',
  params: { fx: 11, fy: 15, off: 0, weave: 0.7, folds: 1, light: 0, hemL: 0, hemR: 0, hemT: 1, hemB: 1, seed: 1 },
  glsl: `${WEAVE_CELL}
vec4 shape(vec2 uv) {
  vec2 e = abs(uv) - 0.830;
  float d = length(max(e, 0.0)) + min(max(e.x, e.y), 0.0) - 0.030;
  d += 0.006 * (vnoise(uv * 6.0 + p_seed) - 0.5);
  float thread = weaveCell(vec2(uv.x * p_fx + p_off, uv.y * p_fy));
  float grainN = vnoise(uv * vec2(p_fx * 0.65, p_fy * 0.65) + p_seed * 1.7) - 0.5;
  float bend = uv.x * (2.4 + 1.8 * p_folds) + 0.55 * uv.y + p_seed * 2.1;
  float roll = sin(bend) + 0.36 * sin(2.0 * bend - 0.6);
  float lit = clamp(0.44 + 0.36 * (-0.55 * uv.x + 0.55 * uv.y) + 0.16 * p_light, 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(0.18 + 0.62 * lit + 0.22 * roll, 0.0, 1.0));
  col = mix(col, c1, clamp((0.34 * (1.0 - thread) + 0.18 * (0.5 - grainN)) * p_weave, 0.0, 0.72));
  col = mix(col, c2, clamp(0.34 * p_weave * thread, 0.0, 0.64));
  col *= 0.80 + 0.16 * roll * p_folds + 0.18 * (lit - 0.5) + 0.10 * p_light;
  float dl = p_hemL > 0.5 ? (uv.x + 0.86) : 9.0;
  float dr = p_hemR > 0.5 ? (0.86 - uv.x) : 9.0;
  float dt = p_hemT > 0.5 ? (0.86 - uv.y) : 9.0;
  float db = p_hemB > 0.5 ? (uv.y + 0.86) : 9.0;
  float hd = min(min(dl, dr), min(dt, db));
  float hem = 1.0 - smoothstep(0.060, 0.085, hd);
  col = mix(col, c2, 0.52 * hem);
  float dash = step(0.28, fract((uv.x + uv.y) * 9.0));
  float stitch = fillw(abs(hd - 0.102) - 0.0085, 0.055) * dash;
  col = mix(col, c1 * 0.66, 0.82 * stitch);
  col = mix(col, c1 * 0.72, 0.34 * (1.0 - smoothstep(0.0, 0.12, -d)));
  return vec4(inked(col, d), fill(d));
}`,
});

export const inkStain = defineShape({
  name: 'cloth-ink-stain',
  about: 'A fresh ink blot soaking into woven cloth: glossy wet at first, drying from its rim inward into a chalky matte stain with a dark tide line.',
  params: { grow: 0, dry: 0, ragged: 0.55, fingers: 5, tide: 0.8, weave: 0.7, matte: 0.85, fx: 11, fxo: 0, fy: 15, seed: 2, tint: 0 },
  glsl: `${WEAVE_CELL}${BLOT_OUTLINE}${INK_DEEP}
vec4 shape(vec2 uv) {
  if (p_grow < 0.004) return vec4(0.0);
  float R = blotRadius(uv, p_grow, p_ragged, p_fingers, p_seed);
  float edge = length(uv) - R;
  float depth = max(-edge, 0.0);
  float dry = clamp(p_dry, 0.0, 1.0);
  float thread = weaveCell(vec2(uv.x * p_fx + p_fxo, uv.y * p_fy));
  float blot = vnoise(uv * 4.6 + p_seed * 1.3) - 0.5;
  float speck = vnoise(uv * 8.5 + p_seed * 2.1 + 3.7);
  float fine = vnoise(uv * 17.0 - p_seed * 1.9) - 0.5;
  float thresh = dry * 1.14 - 0.06 + 0.10 * blot;
  float dryHere = 1.0 - smoothstep(thresh - 0.10, thresh + 0.07, depth);
  float wetHere = 1.0 - dryHere;
  // pigment colouration: deep jewel-like when wet, dusty with the weave standing out when dry
  vec3 wetBody = mix(c0, c1, clamp(0.62 + 0.22 * blot + 0.10 * (1.0 - thread) * p_weave, 0.0, 0.94));
  vec3 dryBody = mix(c0, c1, clamp(0.30 + 0.46 * (1.0 - thread) * p_weave + 0.24 * (0.5 - blot) + 0.16 * p_matte * (speck - 0.5) + 0.10 * p_matte * fine, 0.0, 0.94));
  dryBody = mix(dryBody, c2, clamp(0.30 * p_weave * thread + 0.40 * smoothstep(0.56, 0.90, speck + 0.20 * fine) * p_matte + 0.14 * p_matte * (0.5 - blot), 0.0, 0.66));
  wetBody = mix(wetBody, c2, 0.12 * smoothstep(0.55, 0.90, speck) * p_weave);
  vec3 pigment = mix(dryBody, wetBody, wetHere);
  // the drying front leaves a faint damp ring between matte rim and wet core
  float frontRing = 4.0 * dryHere * wetHere;
  pigment = mix(pigment, c1 * 0.50, 0.28 * frontRing);
  // pigment gathers as a dark tide line at the rim
  float band = 0.11 + 0.11 * p_tide;
  float rimRing = (1.0 - smoothstep(0.006, band, depth)) * p_tide;
  pigment = mix(pigment, c1 * 0.52, clamp(rimRing * (0.34 + 0.52 * dryHere), 0.0, 0.88));
  // wet lip catching the light along the lit edge
  vec2 n0 = normalize(uv + vec2(1e-5));
  float key = dot(n0, vec2(-0.55, 0.835));
  float lip = (1.0 - smoothstep(0.012, 0.095, depth)) * smoothstep(-0.15, 0.80, key) * wetHere;
  vec3 col = inkDeep(pigment, wetHere, p_tint);
  col = mix(col, mix(c0, c2, 0.58), 0.42 * lip);
  return vec4(inked(col, edge), fillw(edge, 0.22));
}`,
});

export const inkGloss = defineShape({
  name: 'cloth-ink-gloss',
  about: 'Curved wet reflections, a hot pin glint and a bright lip crescent on fresh ink that shrink and break apart as the cloth dries.',
  params: { grow: 0, wet: 1, gloss: 1, ragged: 0.55, fingers: 5, seed: 2 },
  glsl: `${BLOT_OUTLINE}
vec4 shape(vec2 uv) {
  if (p_grow < 0.004) return vec4(0.0);
  float R = blotRadius(uv, p_grow, p_ragged, p_fingers, p_seed);
  float d = length(uv) - R;
  float depth = max(-d, 0.0);
  float w = clamp(p_wet, 0.0, 1.0);
  vec2 n0 = normalize(uv + vec2(1e-5));
  float key = dot(n0, vec2(-0.55, 0.835));
  float along = dot(uv, vec2(-0.55, 0.835));
  float across = dot(uv, vec2(-0.835, -0.55));
  float narrow = 0.30 + 0.70 * w;
  vec2 b = vec2(across / (0.11 * p_gloss * narrow + 0.018), (along - 0.11) / (0.25 * narrow + 0.03));
  float sheen = fillw(length(b) - 0.86, 0.11) * 0.62;
  float crescent = fillw(abs(depth - 0.075) - 0.024 * p_gloss * narrow, 0.12) * smoothstep(-0.10, 0.70, key);
  float pin = fillw(length(uv - vec2(-0.19, 0.27)) - 0.062 * p_gloss * narrow, 0.11);
  float pieces = max(sheen, max(crescent, pin));
  float nA = vnoise(uv * 3.4 + PLAY * 7.3) * 0.6 + vnoise(uv * 7.9 - PLAY * 4.1 + SEED * 3.0) * 0.4;
  float cut = mix(1.22, -0.14, w);
  float alive = smoothstep(cut - 0.08, cut + 0.09, nA + 0.16 * smoothstep(-0.2, 0.65, key) * w);
  float m = pieces * alive * fillw(d, 0.22);
  vec3 glint = mix(c0, c1, clamp(0.12 + 0.68 * smoothstep(-0.2, 0.9, key), 0.0, 1.0));
  return vec4(glint, m);
}`,
});

export const inkBead = defineShape({
  name: 'cloth-ink-bead',
  about: 'A small satellite ink drop resting on the cloth that loses its wet glint and turns to a dull matte dot.',
  params: { dry: 0, gloss: 1, wobble: 0.3, seed: 1, tint: 0 },
  glsl: `${INK_DEEP}
vec4 shape(vec2 uv) {
  vec2 n0 = normalize(uv + vec2(1e-5));
  vec2 n = rot2(PLAY * 6.2831853) * n0;
  float s3 = n.y * (3.0 * n.x * n.x - n.y * n.y);
  float s4 = 4.0 * n.x * n.y * (n.x * n.x - n.y * n.y);
  float wob = (0.6 * s3 + 0.4 * s4) * (0.018 + 0.06 * p_wobble);
  float d = length(uv) - (0.74 + wob);
  float depth = max(-d, 0.0);
  float dry = clamp(p_dry, 0.0, 1.0);
  float wet = 1.0 - dry;
  float key = dot(n0, vec2(-0.55, 0.835));
  float grain = vnoise(uv * 9.0 + p_seed * 2.3) - 0.5;
  vec3 pigment = mix(c1, c0, smoothstep(0.0, 0.40, depth));
  pigment = mix(pigment, c2, 0.20 * smoothstep(0.45, 0.85, depth));
  pigment = mix(pigment, c1 * 0.52, (1.0 - smoothstep(0.02, 0.20, depth)) * (0.40 + 0.30 * dry));
  pigment = mix(pigment, c2, clamp((0.5 + grain) * dry * 0.30, 0.0, 0.5));
  vec3 body = inkDeep(pigment, wet, p_tint);
  float glint = fillw(length(uv - vec2(-0.15, 0.18)) - 0.15 * p_gloss * (0.35 + 0.65 * wet), 0.2) * smoothstep(-0.2, 0.75, key) * wet;
  body = mix(body, mix(c0, c2, 0.72), glint * 0.90);
  return vec4(inked(body, d), fillw(d, 0.24));
}`,
});
