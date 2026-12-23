import { defineShape } from '../core/define.ts';

/**
 * A low mound of charred coals with glowing seams and slowly breathing ember hearts.
 * c0 is the charred crust, c1 the warm ember body and halo, c2 the incandescent seams.
 * The layout comes from PLAY; the breathing uses whole cycles over U, so a loop closes cleanly.
 */
export const coalBed = defineShape({
  name: 'fat-coal-bed',
  about: 'A low mound of charred coals with glowing seams and pulsing ember hearts.',
  params: { heat: 1, breathe: 1, grain: 1 },
  glsl: `float lump(vec2 q, vec2 c, vec2 r) {
  vec2 d = (q - c) / r;
  return (length(d) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  float seed = fract(PLAY * 17.31) * 29.0;
  float inside = 1.0 - smoothstep(0.8, 1.0, max(abs(uv.x), abs(uv.y)));
  float wobble = (vnoise(uv * 2.2 + seed) - 0.5) * 0.26 + (vnoise(uv * 5.6 + seed + 4.1) - 0.5) * 0.11;
  float crest = (vnoise(vec2(uv.x * 3.1 + seed * 0.7, 0.4)) - 0.5) * 0.16 * smoothstep(-0.1, 0.55, uv.y);
  float left = lump(uv, vec2(-0.4, -0.02), vec2(0.4, 0.38));
  float right = lump(uv, vec2(0.4, -0.05), vec2(0.4, 0.36));
  float middle = lump(uv, vec2(0.02, 0.02), vec2(0.46, 0.46));
  float mound = min(left, min(right, middle)) + wobble + crest - 0.04;
  vec2 warp = vec2(vnoise(uv * 2.2 + seed + 1.3), vnoise(uv * 2.2 + seed + 8.7)) - 0.5;
  vec2 gp = (uv + warp * p_grain * 0.2) * vec2(3.0, 3.4) + vec2(seed * 0.53, seed * 0.27);
  vec2 cell = floor(gp);
  vec2 f = fract(gp);
  float d1 = 9.0;
  float d2 = 9.0;
  vec2 cid = cell;
  for (int j = -1; j <= 1; ++j) {
    for (int i = -1; i <= 1; ++i) {
      vec2 g = vec2(float(i), float(j));
      vec2 id = cell + g;
      vec2 key = mod(id + seed, 64.0);
      vec2 rnd = vec2(hash21(key + 2.3), hash21(key + 13.7));
      vec2 diff = g + 0.16 + 0.68 * rnd - f;
      float dist = length(diff);
      float closer = step(dist, d1);
      d2 = mix(min(d2, dist), d1, closer);
      d1 = mix(d1, dist, closer);
      cid = mix(cid, id, closer);
    }
  }
  vec2 ckey = mod(cid + seed, 64.0);
  float warmth = hash21(ckey + 5.1);
  float seamW = 0.085 + 0.045 * hash21(ckey + 9.4);
  float seam = 1.0 - smoothstep(0.015, seamW, d2 - d1);
  float cycle = 1.0 + step(0.56, hash21(ckey + 3.3));
  float breath = 0.74 + 0.26 * cos(6.2831853 * (U * cycle + warmth));
  float heat = clamp(p_heat * (0.42 + 0.72 * warmth) * mix(1.0, breath, clamp(p_breathe, 0.0, 1.0)), 0.0, 1.4);
  float facet = vnoise(uv * 9.5 + ckey * 0.7);
  float rough = (vnoise(uv * 21.0 + seed) - 0.5) * 0.2;
  vec3 charred = mix(c0 * 0.24, c0, clamp(0.08 + 0.55 * facet, 0.0, 1.0));
  float heart = (1.0 - smoothstep(0.12, 0.5, d1 + rough)) * smoothstep(0.52, 0.92, warmth + 0.16 * facet);
  float lip = (1.0 - smoothstep(0.03, 0.16, abs(d1 - 0.6 + rough))) * 0.5;
  float glow = clamp(seam * 0.95 + heart * 0.78 + lip * 0.5, 0.0, 1.0) * clamp(heat, 0.0, 1.2);
  vec3 emberCol = mix(c1, c2, smoothstep(0.22, 0.86, heat + 0.22 * heart));
  vec3 col = mix(charred, emberCol, clamp(glow, 0.0, 1.0));
  col = mix(col, c1, clamp(0.18 * heat * (1.0 - d1), 0.0, 0.45));
  float body = fill(mound) * inside;
  vec3 painted = inked(col, mound);
  float aura = EDGE * 0.22 * clamp(p_heat, 0.0, 1.4) * halo(max(mound, 0.0), 0.14) * inside;
  float cover = max(body, aura);
  return vec4(mix(c1, painted, clamp(body / max(cover, 0.0001), 0.0, 1.0)), cover);
}`,
});

/**
 * A grease flare licking up from a drop that struck the coals: ragged outer tongue, hot inner tongue and a bright
 * foot at the impact. c0 is the outer flame, c1 the inner tongue, c2 the hot heart and soft bloom.
 * U drives the rapid flicker while the effect's alpha curve keeps the layer visible only during its flare.
 */
export const greaseFlare = defineShape({
  name: 'fat-grease-flare',
  about: 'A licking grease flare with a ragged outer tongue, hot core and faint bloom.',
  params: { flicker: 1, lean: 0 },
  glsl: `float flameTongue(vec2 q, float cx, float hw, float top, float rag) {
  vec2 v = q - vec2(cx, 0.0);
  float h = clamp((v.y + 0.95) / (top + 0.95), 0.0, 1.0);
  float w = hw * pow(max(1.0 - h, 0.0), 0.58) * (0.5 + 0.62 * h);
  float d = abs(v.x) - w + rag;
  return max(d, max(v.y - top, -(v.y + 0.95)));
}
vec4 shape(vec2 uv) {
  float seed = fract(PLAY * 23.7) * 19.0;
  float flick = U * 26.0 * p_flicker;
  vec2 q = uv;
  float rise = clamp((q.y + 0.95) / 1.9, 0.0, 1.0);
  q.x += (0.13 * sin(q.y * 4.2 + flick + seed) + 0.05 * sin(q.y * 7.7 - flick * 1.4 + seed)) * (0.2 + 0.8 * rise);
  q.x -= p_lean * q.y * 0.35;
  float ragged = (vnoise(vec2(q.x * 5.5 + seed, q.y * 4.2 - flick * 0.65)) - 0.5) * 0.24 * clamp(p_flicker, 0.2, 1.5);
  float dMain = flameTongue(q, 0.03 * sin(q.y * 3.1 + flick + seed), 0.95, 0.93, ragged);
  float sideTop = 0.22 + 0.1 * sin(flick * 0.7 + seed * 1.7);
  float dLeft = flameTongue(q, -0.56 - 0.07 * sin(flick * 0.8 + seed), 0.42, sideTop, ragged * 0.8);
  float dRight = flameTongue(q, 0.58 + 0.06 * sin(flick * 0.6 + seed * 2.1), 0.4, sideTop * 0.85, ragged * 0.8);
  float dSide = min(dLeft, dRight);
  float d = min(dMain, dSide);
  float isSide = step(dSide, dMain);
  float ch = clamp((q.y + 0.7) / 1.2, 0.0, 1.0);
  float cenv = 0.46 * pow(max(1.0 - ch, 0.0), 0.72) * (0.5 + 0.55 * ch);
  float dCore = abs(q.x - 0.05 * p_lean) - cenv + ragged * 0.45;
  dCore = max(dCore, max(q.y - 0.5, -(q.y + 0.8)));
  float core = fillw(dCore, 0.2);
  float spot = fillw(length(vec2(q.x * 1.3, q.y + 0.68)) - 0.3, 0.18);
  float dHeart = abs(q.x - 0.05 * p_lean) - cenv * 0.42 + ragged * 0.3;
  dHeart = max(dHeart, max(q.y + 0.02, -(q.y + 0.72)));
  float heart = fillw(dHeart, 0.16);
  vec3 base = mix(c0, c2, isSide);
  vec3 col = mix(base, c1, clamp(core * 0.92 + heart * 0.9 + spot * 0.9, 0.0, 1.0));
  float edgeFade = 1.0 - smoothstep(0.78, 0.95, max(abs(uv.x), abs(uv.y)));
  float flame = fill(d) * edgeFade;
  vec3 painted = inked(col, d);
  float bloom = EDGE * 0.5 * halo(max(d, 0.0), 0.17) * edgeFade;
  float cover = max(flame, bloom);
  return vec4(mix(c2, painted, clamp(flame / max(cover, 0.0001), 0.0, 1.0)), cover);
}`,
});
