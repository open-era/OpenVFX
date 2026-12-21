import { defineShape } from '../core/define.ts';

/** The tapered body of a standing incense stick, lit from the left with a charred upper end. */
export const incenseStick = defineShape({
  name: 'incense-stick',
  about: 'A slender tapered incense stick with faint bamboo nodes, a highlight and a charred upper end.',
  params: { char: 0.15, light: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float y = (uv.y + 0.92) / 1.84;
  float node = 0.075 * exp(-(y - 0.35) * (y - 0.35) * 460.0)
             + 0.075 * exp(-(y - 0.68) * (y - 0.68) * 460.0);
  float halfW = mix(0.62, 0.44, y) + node;
  float d = max(abs(uv.x) - halfW, max(uv.y - 0.92, -0.92 - uv.y));
  float across = clamp(-uv.x / max(halfW, 0.001), -1.0, 1.0);
  float lit = smoothstep(-0.85, 0.72, across);
  vec3 body = mix(c1, c0, lit);
  float sheen = smoothstep(0.50, 0.95, across);
  body = mix(body, c2, sheen * 0.55 * p_light);
  float charred = smoothstep(1.0 - p_char - 0.03, 1.0 - p_char + 0.015, y);
  body = mix(body, mix(c1, c0, 0.12), charred * 0.82);
  float dust = vnoise(vec2(uv.x * 32.0 + PLAY * 7.0, y * 15.0)) - 0.5;
  body = mix(body, c2, smoothstep(0.28, 0.62, dust + 0.18 * lit) * 0.14);
  return vec4(inked(body, d), fillw(d, 0.62));
}`,
});

/** A ragged fragile cap of pale ash at the incense tip that breaks away from the top as crumble rises. */
export const ashCap = defineShape({
  name: 'ash-cap',
  about: 'A ragged fragile cap of pale ash around an incense tip that breaks away from the top as crumble rises.',
  params: { crumble: 0, rough: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.26;
  float seed = PLAY * 9.0;
  float x = q.x / 0.92;
  float y01 = clamp((q.y + 0.92) / 1.84, 0.0, 1.0);
  float lump = vnoise(vec2(x * 4.5 + seed, y01 * 4.0 + 1.7)) - 0.5;
  float grit = vnoise(vec2(x * 16.0 + seed * 2.0, y01 * 16.0)) - 0.5;
  float ragged = vnoise(vec2(x * 6.0 + seed, y01 * 5.0 + 5.3)) - 0.5;
  float halfW = 0.92 * (mix(0.84, 0.48, y01) + p_rough * (0.8 * lump + 0.3 * grit));
  float top = 0.86 - p_crumble * 1.95 - p_rough * 1.5 * (ragged + 0.5);
  float bot = -0.9 + p_rough * 0.35 * (vnoise(vec2(x * 7.0 + seed + 3.0, 1.3)) - 0.5);
  float d = max(max(abs(q.x) - halfW, q.y - top), bot - q.y);
  d += p_rough * 0.3 * (vnoise(vec2(x * 8.0 + seed, y01 * 9.0 + 4.0)) - 0.5);
  float du = d / 1.26;
  float lit = smoothstep(-0.9, 0.7, -q.x / max(halfW, 0.05));
  vec3 ash = mix(c1, c0, lit);
  float ridge = smoothstep(0.2, 0.68, lump + 0.45 * grit + 0.2 * y01);
  ash = mix(ash, c2, ridge * 0.58);
  float plates = vnoise(vec2(x * 3.0 + seed, y01 * 11.0)) - 0.5;
  ash = mix(ash, c1, smoothstep(0.26, 0.48, plates) * 0.45);
  ash *= 0.9 + 0.2 * smoothstep(0.0, 0.6, y01);
  return vec4(inked(ash, du), fillw(du, 0.7));
}`,
});

/** A low conical mound of fine ash with flared slopes, a ragged crest and scattered powder grains. */
export const ashMound = defineShape({
  name: 'ash-mound',
  about: 'A conical mound of fine ash with flared slopes, a ragged crest and scattered powder grains.',
  params: { rough: 0.12, lean: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.1;
  float seed = PLAY * 13.0;
  float x = q.x / 0.94;
  float shift = p_lean * (1.0 - abs(x)) * (1.0 - abs(x));
  float lump = vnoise(vec2(x * 5.0 + seed, 2.3)) - 0.5;
  float grit = vnoise(vec2(x * 27.0 + seed * 2.1, 6.7)) - 0.5;
  float s = abs(x - shift);
  float flank = max(0.0, 1.0 - s) * (1.0 - 0.12 * s);
  float roundTop = smoothstep(0.0, 0.14, s);
  float prof = mix(1.0, flank, roundTop);
  prof += p_rough * (1.15 * lump + 0.38 * grit) * smoothstep(0.0, 0.16, 1.0 - s);
  prof = clamp(prof, 0.0, 1.02);
  float top = -0.94 + 1.86 * prof;
  float foot = -0.94 + 0.05 * x * x + p_rough * (0.5 * lump + 0.25 * grit);
  float ratio = SIZE.x / max(SIZE.y, 0.001);
  float d = max(max(abs(q.x) - 0.94, (q.y - top) * ratio), (foot - q.y) * ratio);
  float du = d / 1.1;
  float depth = max(0.0, top - q.y);
  float lit = clamp(0.56 + 0.42 * q.x + 0.16 * prof - 0.22 * depth + 0.20 * lump, 0.0, 1.0);
  vec3 ash = mix(c0, c1, smoothstep(0.14, 0.86, lit));
  float crest = (1.0 - smoothstep(0.0, 0.62, depth)) * smoothstep(0.03, 0.35, prof);
  ash = mix(ash, c2, crest * 0.64);
  float dusting = smoothstep(0.56, 0.86, vnoise(vec2(x * 9.0 + seed, q.y * 6.0 + 2.0)) + 0.22 * lit);
  ash = mix(ash, c2, dusting * 0.22);
  vec2 grid = vec2(x * 14.0 + seed, q.y * 13.0);
  grid.x += floor(grid.y) * 0.53;
  vec2 cell = floor(grid);
  float r = hash21(cell);
  vec2 local = fract(grid) - 0.5 + 0.2 * vec2(r - 0.5, hash21(cell + 5.0) - 0.5);
  float speck = (1.0 - smoothstep(0.18, 0.34, length(local))) * step(0.68, r);
  ash = mix(ash, mix(c2, c0, step(0.9, r)), speck * 0.65);
  float drift = vnoise(vec2(x * 2.6 + seed, q.y * 7.0 + 1.1)) - 0.5;
  ash *= 1.0 + 0.13 * drift;
  ash = mix(ash, c1, 0.30 * (1.0 - smoothstep(0.0, 0.2, q.y - foot)));
  return vec4(inked(ash, du * 1.15), fillw(du, 0.32));
}`,
});
