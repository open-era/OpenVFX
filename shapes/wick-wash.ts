import { defineShape } from '../core/define.ts';

/** A wetting front and the two darker tide lines it leaves behind on the paper. */
export const wickWash = defineShape({
  name: 'wick-wash',
  about: 'Pigment fans out along uneven fibres, pools at the wet edge and dries in islands.',
  params: { front: 0.7, bleed: 1, dry: 0, grain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 paper = uv + vec2(PLAY * 8.0, 4.0 * SEED);
  float r = length(uv);
  vec2 fibre = uv / max(0.13, r);
  float forks = vnoise(8.0 * fibre + paper * 3.0);
  float pool = fbm(paper * 4.4 + 0.48 * forks);
  float grit = vnoise(69.0 * paper);
  float wet = (pool - 0.5) * 0.44 + (forks - 0.5) * 0.14 + (grit - 0.5) * 0.035;
  float reach = r - p_bleed * clamp(wet, -0.18, 0.18) * smoothstep(0.0, 0.55, r);
  float edge = reach - p_front;
  float stain = fbm(8.5 * paper + fibre * 0.6);
  float erosion = p_dry - (0.07 + 0.44 * stain + 0.76 * r + 0.07 * grit);
  float d = max(edge, erosion);
  float tide = abs(reach - p_front * 0.69 + (stain - 0.5) * 0.16);
  float line = 1.0 - smoothstep(0.006, 0.045, tide);
  float rim = 1.0 - smoothstep(0.015, 0.105, abs(edge));
  float pigment = clamp(0.48 + (stain - 0.5) * 1.8 + p_grain * (grit - 0.5) * 0.34, 0.0, 1.0);
  float flow = clamp(pigment + 0.38 * line - 0.6 * rim, 0.0, 1.0);
  if (EDGE < 0.2) flow = floor(flow * 3.99) / 3.0;
  vec3 paint = mix(c0, c1, flow);
  paint = mix(paint, c2, smoothstep(0.45, 0.9, pool + 0.24 * line) * (1.0 - rim));
  float opacity = EDGE < 0.2 ? 1.0 : min(1.0, 0.38 + pigment * 0.46 + rim * 0.49 + line * 0.18);
  return vec4(inked(paint, d * 2.7), fillw(d, 0.23) * opacity);
}`,
});

/** The foot stays on the same spot as the tip bends and peels into smaller tongues. */
export const wickTongue = defineShape({
  name: 'wick-tongue',
  about: 'An upright brush flame with a forked tip and a hot teardrop at its foot.',
  params: { bend: 0, flick: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float h = clamp((y + 0.8) / 1.65, 0.0, 1.0);
  float x = uv.x - h * (p_bend + 0.21 * sin(h * 7.3 + p_flick));
  float belly = 0.94 - 0.82 * h;
  float body = length(vec2(x / belly, (y - 0.015) / 0.83)) - 1.0;
  float left = length(vec2((x + 0.53 + 0.34 * y) / 0.21, (y + 0.13) / 0.54)) - 1.0;
  float right = length(vec2((x - 0.61 - 0.37 * y) / 0.18, (y + 0.24) / 0.45)) - 1.0;
  float d = min(body * belly, min(left * 0.21, right * 0.18));
  float heart = length(vec2((x + 0.065) / max(0.07, 0.51 - 0.53 * h), (y + 0.34) / 0.46)) - 1.0;
  vec3 flame = mix(c0, c1, smoothstep(-0.31, -0.03, d));
  flame = mix(flame, c2, fillw(heart * 0.28, 0.27));
  return vec4(inked(flame, d), fillw(d, 0.46));
}`,
});
