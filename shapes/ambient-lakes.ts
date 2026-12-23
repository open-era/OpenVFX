// Shapes for the still lake: a window onto a sky, a far shore and the water that holds them upside down.
// All three layers read the same numbers, so the shore, the sky and the reflection always line up.
import { defineShape } from '../core/define.ts';

/** The rounded window the scene is seen through; negative inside. */
const WINDOW = `float windowD(vec2 uv) { return length(max(abs(uv) - vec2(0.84), 0.0)) - 0.08; }`;

/** Height of the far treeline above the horizon at x, and the sun's place. */
const LAND = `float ridge(float x) {
  return p_trees * (0.06 + 0.1 * vnoise(vec2(x * 5.0, 1.3)) + 0.06 * vnoise(vec2(x * 19.0, 4.1)));
}
vec2 sunAt() { return vec2(0.28, p_horizon + 0.05 + p_sun * 0.55); }
float dim() { return mix(0.4, 1.0, smoothstep(0.0, 0.7, p_sun)); }`;

/** The sky above the horizon at a point, with the sun in it: c0 at the horizon, c1 at the top, c2 the sun. */
const SKY = `vec3 skyAt(vec2 q, float wide) {
  float t = clamp((q.y - p_horizon) / (0.95 - p_horizon), 0.0, 1.0);
  vec3 col = mix(c0 * 0.8, c1 * 0.75, pow(t, 0.5)) * dim();
  vec2 s = sunAt();
  float d = length(q - s);
  float glowA = EDGE * 0.6 * halo(d, 0.5 * wide);
  col = mix(col, c2 * 0.85, clamp(glowA, 0.0, 0.8));
  return mix(col, c2, fillw(d - 0.17, 0.12));
}`;

const PARAMS = { horizon: 0, clarity: 0.8, sun: 0.5, trees: 1, ripple: 1, mode: 0 };

/** The sky and its sun above the horizon (mode 0), the water below it (mode 1), or the shore and its mirror (mode 2). */
export const lakeScene = defineShape({
  name: 'lake-scene',
  about: 'A window onto a lake: sky (c0 horizon, c1 top, c2 sun) above p_horizon, the water mirroring it below, or the dark shore and its reflection.',
  params: PARAMS,
  glsl: `${WINDOW}
${LAND}
${SKY}
vec4 shape(vec2 uv) {
  float dw = windowD(uv);
  float win = fillw(dw, 0.05);
  bool above = uv.y > p_horizon;
  if (p_mode < 0.5) {
    if (!above) return vec4(0.0);
    float a = win * fillw(p_horizon - uv.y, 0.05);
    return vec4(inked(skyAt(uv, 1.0), dw), a);
  }
  if (p_mode < 1.5) {
    if (above) return vec4(0.0);
    float depth = clamp((p_horizon - uv.y) / (p_horizon + 0.9), 0.0, 1.0);
    float k = 6.2831853;
    float wob = (1.0 - 0.8 * p_clarity) * p_ripple * 0.03 * sin(uv.y * 38.0 + U * k * 4.0 + uv.x * 3.0);
    vec2 m = vec2(uv.x + wob, 2.0 * p_horizon - uv.y);
    vec3 col = skyAt(m, 1.4) * mix(0.55, 0.9, p_clarity);
    float deep = smoothstep(0.0, 1.0, depth);
    col = mix(col, c1 * 0.6 * dim(), deep * (1.0 - 0.3 * p_clarity));
    float band = 0.5 + 0.5 * sin(uv.y * 70.0 - U * k * 3.0 + uv.x * 5.0);
    float glitter = EDGE * p_ripple * (1.0 - p_clarity) * 0.5 * band * (1.0 - smoothstep(0.0, 0.35, abs(uv.x - 0.28))) * dim();
    col = mix(col, c2, clamp(glitter, 0.0, 0.7));
    return vec4(inked(col, dw), win);
  }
  // The shore: a dark treeline on the horizon and, upside down, on the water.
  float yy = above ? uv.y : 2.0 * p_horizon - uv.y;
  float wob = above ? 0.0 : (1.0 - 0.8 * p_clarity) * p_ripple * 0.03 * sin(uv.y * 38.0 + U * 6.2831853 * 4.0 + uv.x * 3.0);
  float h = ridge(uv.x + wob);
  float d = yy - (p_horizon + h);
  float body = fillw(d, 0.04) * fillw(p_horizon - yy, 0.02) * win;
  float keep = above ? 1.0 : mix(0.4, 0.9, p_clarity);
  vec3 col = c0 * (above ? 0.55 : 0.4);
  return vec4(inked(col, dw), body * keep);
}`,
});
