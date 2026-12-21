import { defineShape } from '../core/define.ts';

export const taperCup = defineShape({
  name: 'chandelier-taper-cup',
  about: 'A wax taper seated in a wide, fluted drip pan with a turned foot.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    float x = abs(uv.x);
    float wax = max(x - 0.36, abs(uv.y - 0.31) - 0.53);
    float bowl = max(x - 0.89 - 1.25 * (uv.y + 0.12), abs(uv.y + 0.36) - 0.23);
    float rim = max(x - 0.94, abs(uv.y + 0.15) - 0.096);
    float base = length(vec2(uv.x * 0.77, uv.y + 0.66)) - 0.24;
    float d = min(min(wax, base), min(bowl, rim));
    vec3 metal = mix(c1, c0, 0.62 * smoothstep(-0.8, 0.0, uv.y) + 0.34 * (1.0 - x));
    vec3 rgb = mix(metal, c2, 1.0 - smoothstep(0.0, 0.07, rim));
    if (uv.y > -0.06) rgb = mix(c0, c2, smoothstep(-0.3, 0.75, uv.y - uv.x * 0.8));
    return vec4(inked(rgb, d), fill(d));
  }`,
});

export const wickLight = defineShape({
  name: 'chandelier-wick-light',
  about: 'A pear-shaped candle flame with a hot inner tongue and a soft pool of light.',
  params: { bend: 0, height: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float y = (uv.y + 0.33) / p_height;
    float x = uv.x - p_bend * y * y;
    float d = length(vec2(x * (1.45 + 2.5 * y), y - 0.28)) - 0.32;
    float heart = length(vec2(x * 2.1, y - 0.16)) - 0.16;
    vec3 rgb = mix(c0, c1, smoothstep(-0.04, 0.05, heart));
    float aura = EDGE * 0.72 * halo(length(uv), 0.82);
    return vec4(mix(c2, rgb, fillw(d, 0.35)), max(fillw(d, 0.35), aura));
  }`,
});

/** The turned central spindle and hub as [radius, height] around the vertical axis, from its lower finial to the hook. */
export const SPINDLE_PROFILE: readonly (readonly [number, number])[] = [
  [0.000, -2.84],
  [0.060, -2.80],
  [0.105, -2.74],
  [0.075, -2.69],
  [0.130, -2.63],
  [0.240, -2.52],
  [0.300, -2.37],
  [0.295, -2.21],
  [0.160, -2.06],
  [0.085, -1.86],
  [0.072, -1.58],
  [0.080, -1.30],
  [0.095, -1.16],
  [0.150, -1.06],
  [0.200, -0.94],
  [0.215, -0.80],
  [0.190, -0.66],
  [0.155, -0.56],
  [0.095, -0.45],
  [0.055, -0.34],
  [0.042, -0.14],
  [0.052, -0.05],
  [0.000, 0.00],
];
