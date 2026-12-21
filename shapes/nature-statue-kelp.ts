import { defineShape } from '../core/define.ts';

/** A weathered votive head cut in planes, with a stepped plinth and shell crown. */
export const tideIdol = defineShape({
  name: 'tide-idol',
  about: 'Stone effigy with blind eyes, a fluted gorget and a scallop diadem.',
  params: { grain: 1, stone: 0.8, crown: 1 },
  glsl: `float slab(vec2 v, vec2 h) {
  vec2 q = abs(v) - h;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0);
}
vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float lightSide = step(uv.x, 0.0);
  float grit = vnoise(uv * 28.0 + p_grain);
  float grain = vnoise(uv * 9.0 + p_grain);
  float base = min(slab(uv + vec2(0.0, 0.82), vec2(0.52, 0.067)),
                   slab(uv + vec2(0.0, 0.705), vec2(0.445, 0.062)));
  float column = max(abs(y + 0.50) - 0.19, x - 0.344 + 0.085 * (y + 0.5));
  float d = min(base, column);
  float ridge = cos(uv.x * 54.0);
  float value = 0.33 + 0.24 * lightSide + 0.15 * ridge;
  if (base < 0.0) {
    value = 0.46 + 0.16 * lightSide - 0.18 * step(0.39, x);
    value += 0.29 * step(-0.023, base) * step(0.0, sin((y + 0.82) * 26.0));
  }
  float shoulders = max(max(abs(y + 0.244) - 0.137, x - 0.54 - (y + 0.31) * 0.49), y + 0.032 + x * 0.33);
  float neck = slab(uv - vec2(0.0, 0.044), vec2(0.206, 0.223));
  d = min(d, min(neck, shoulders));
  if (min(neck, shoulders) < 0.0) {
    value = 0.305 + 0.18 * lightSide + 0.2 * step(0.18, x);
    float folds = y + 0.30 - 0.77 * x;
    value -= 0.19 * step(0.5, cos(folds * 42.0));
    value += 0.16 * step(-0.039, shoulders) * step(0.22, x);
  }
  float ears = length((vec2(x,y) - vec2(0.298, 0.303)) * vec2(1.0, 0.54)) - 0.069;
  if (ears < 0.0) value = 0.26 + 0.36 * step(-0.024, ears);
  d = min(d, ears);
  float jaw = max(abs(y - 0.335) - 0.313, max(x - 0.316, x - 0.1 - (y - 0.022) * 0.88));
  jaw = max(jaw, x - 0.25 - (0.65 - y) * 0.55);
  d = min(d, jaw);
  if (jaw < 0.0) {
    value = 0.61 + 0.16 * lightSide - 0.22 * step(0.21 + (y - 0.32) * 0.19, x);
    value -= 0.14 * step(y, 0.27 - x * 0.64);
    float brow = y - 0.43 - 0.19 * x;
    value -= 0.32 * fillw(max(abs(brow + 0.042) - 0.04, abs(x - 0.158) - 0.11), 0.09);
    float lid = y - 0.353 - 1.8 * (x - 0.152) * (x - 0.152);
    value += 0.25 * fillw(max(abs(lid + 0.026) - 0.024, abs(x - 0.157) - 0.084), 0.07);
    value *= 1.0 - 0.87 * fillw(max(abs(lid) - 0.015, abs(x - 0.157) - 0.091), 0.055);
    if (x < 0.077 - 0.18 * (y - 0.233) && y > 0.211 && y < 0.46) value = 0.38 + 0.59 * lightSide;
    value -= 0.37 * fillw(max(abs(y - 0.213) - 0.013, x - 0.078), 0.05);
    value -= 0.49 * fillw(max(abs(y - 0.129 + 0.12 * x) - 0.012, x - 0.096), 0.05);
    value += 0.17 * fillw(max(abs(y - 0.091) - 0.018, x - 0.069), 0.05);
  }
  vec2 fan = vec2(uv.x, (y - 0.54) / p_crown + 0.094);
  float flute = cos(atan(fan.x, max(0.01, fan.y)) * 16.0);
  float shell = max(length(fan) - 0.387 - 0.031 * flute, 0.545 - y);
  float band = slab(uv - vec2(0.0, 0.56), vec2(0.36, 0.043));
  d = min(d, min(shell, band));
  if (shell < 0.0) value = 0.44 + 0.24 * flute + 0.13 * lightSide;
  if (band < 0.0) value = 0.38 + 0.38 * step(0.55, y) - 0.18 * step(0.29, x);
  if (x + abs(y - 0.56) * 0.67 < 0.077) value = 0.29 + 0.59 * lightSide;
  value = clamp(value + 0.15 * (grain - 0.5) + 0.115 * (grit - 0.5), 0.02, 1.0);
  vec3 rock = mix(mix(c1, c0, smoothstep(0.31, 0.59, value)), c2, smoothstep(0.52, 0.76, value));
  float tone = rock.r * 0.26 + rock.g * 0.61 + rock.b * 0.13;
  float relief = mix(tone, max(tone, value), 0.68);
  rock = mix(rock, vec3(relief), p_stone);
  rock *= 0.25 + 0.8 * value;
  d += 0.013 * (grit - 0.52);
  return vec4(inked(rock, d * 2.6), fillw(d, 0.18));
}`,
});
