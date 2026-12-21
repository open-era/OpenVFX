import { defineShape } from '../core/define.ts';

/** A brush nib's wet drop: full rounded nose toward +x, tapering back to a tail toward -x, with a small catchlight. */
export const inkTip = defineShape({
  name: 'retracting-ink-tip',
  about: 'A calligraphic ink drop: rounded at the +x leading nose, tapering to a tail at -x.',
  params: { thick: 0.6, glint: 0.72 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / 0.86;
  float span = sqrt(max(1.0 - q.x * q.x * 0.82, 0.0));
  float bias = mix(0.38, 1.0, smoothstep(-0.95, 0.8, q.x));
  float prof = p_thick * span * bias;
  float d = max(abs(q.y) - prof, (abs(q.x) - 0.96) * 0.9);
  float hi = length((q - vec2(0.3, 0.19)) / vec2(0.32, 0.17));
  vec3 col = mix(c0, c1, clamp(1.0 - hi, 0.0, 1.0) * p_glint);
  float inkD = d * 2.2;
  return vec4(inked(col, inkD), fillw(d, 0.55));
}`,
});

/** A brushy echo ring: uneven thickness and a gentle wobble along the rim. */
export const inkRipple = defineShape({
  name: 'retracting-ink-ripple',
  about: 'A brushy echo ring with uneven thickness and a gentle wobble around its rim.',
  params: { radius: 0.72, width: 0.14, rough: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float weave = 0.6 * sin(a * 3.0 + 0.7) + 0.4 * sin(a * 5.0 - 1.1);
  float wob = 0.032 * p_rough * weave * smoothstep(0.05, 0.6, p_radius);
  float thick = 0.62 + 0.38 * abs(sin(a * 2.0 + 0.9));
  float hw = p_width * 0.5 * mix(1.0, 0.55 + 0.65 * thick, p_rough);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float keep = step(0.75 * px, hw);
  float w = max(hw, 0.75 * px);
  float d = abs(r - p_radius - wob) - w;
  float inkD = d * max(1.0, 0.1 / max(p_width, 1e-4));
  float side = clamp(d / max(2.0 * w, 1e-4) + 0.5, 0.0, 1.0);
  return vec4(inked(mix(c0, c1, side), inkD), fillw(d, 0.35) * keep);
}`,
});
