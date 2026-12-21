import { defineShape } from '../core/define.ts';

/** Track coordinates are on the ground. Each coat uses the same bend and focal plane. */
export const trackPaint = defineShape({
  name: 'track-paint-focus',
  about: 'Curving lane paint, starting boxes and a two-row finish stripe resolving out of soft focus.',
  params: { coat: 0, lanes: 4, bend: 0.12, weight: 0.017, blur: 0.1, focus: 0, stripe: 0.09, stagger: 0.1, finish: -0.17, clear: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float x = uv.x - p_bend * (y * y + 0.42 * y - 0.15);
  float span = 0.66;
  float pitch = 2.0 * span / p_lanes;
  float lane = clamp(floor((x + span) / pitch), 0.0, p_lanes - 1.0);
  float s = x + span - (lane + 0.5) * pitch;
  float edge = abs(x) - span;
  float dy = y - p_finish;
  float sharp = smoothstep(0.0, 1.0, p_focus - 0.16 * y);
  float blur = p_blur * (1.0 - sharp);
  float w = max(p_weight * (1.0 + 0.25 * sharp), 0.52 * PIXEL);
  float d;
  vec3 paint;
  if (p_coat < 0.5) {
    float divider = abs(abs(s) - 0.5 * pitch) - w;
    float border = abs(edge) - 1.38 * w;
    float kerb = max(abs(edge - 3.8 * w) - 1.12 * w, abs(fract(y * 4.5 + 0.25) - 0.5) / 4.5 - 0.073);
    float separation = EDGE < 0.2 ? min(blur * 0.27, 1.1 * w) : 0.0;
    d = min(min(divider, border), kerb + separation);
    paint = mix(c0, c1, smoothstep(0.0, 2.0 * w, edge));
    paint = mix(paint, c2, 0.54 * sharp * (1.0 - smoothstep(0.0, w, abs(divider + w))));
  } else if (p_coat < 1.5) {
    // One open-backed grid box per lane, offset down the straight, and a directional chevron.
    float t = dy - 0.51 - p_stagger * (lane / (p_lanes - 1.0) - 0.5);
    float boxWidth = max(0.17 * pitch, 0.34 * pitch - 0.8 * w - blur * 0.24);
    float boxTop = max(abs(s) - boxWidth, abs(t) - w);
    float legs = max(abs(abs(s) - boxWidth) - w, abs(t + 0.055) - 0.055);
    float arrow = max(abs(dy + 0.30 + 0.86 * abs(s)) * 0.76 - 1.35 * w, abs(s) - pitch * 0.27);
    d = min(min(boxTop, legs), arrow);
    paint = mix(c0, c1, smoothstep(-0.20, 0.21, dy));
    paint = mix(paint, c2, 0.25 * sharp * (1.0 - smoothstep(-w, 0.0, d)));
  } else {
    float cell = 2.0 * span / floor(2.0 * span / p_stripe + 0.5);
    vec2 tile = vec2((x + span) / cell, dy / cell);
    float pattern = mod(floor(tile.x) + floor(tile.y), 2.0);
    vec2 local = abs(fract(tile) - 0.5) * cell;
    float contrast = smoothstep(0.0, 0.002 + blur, 0.5 * cell - max(local.x, local.y));
    float check = mix(0.5, pattern, contrast * sharp);
    float stripe = abs(dy) - cell;
    float rule = abs(stripe - 2.25 * w) - 0.61 * w;
    d = max(min(stripe, rule), edge - w);
    paint = mix(mix(c0, c1, check), c2, smoothstep(0.0, w, stripe));
  }
  d = max(d, abs(y) - 0.84);
  // In cel styles a wide solid band splits into its fine paint strokes instead of fading through grey.
  float closure = max(abs(dy) - p_clear * 1.15, abs(x) - 0.9 * smoothstep(0.0, 0.26, p_clear));
  float crisp = fillw(max(d, closure), 0.045);
  float diffuse = (1.0 - smoothstep(-blur, 1.32 * blur + 0.001, d)) * (0.57 + 0.43 * sharp);
  float a = mix(crisp, diffuse, smoothstep(0.0, 0.025, blur));
  if (EDGE < 0.2) {
    float spread = p_coat < 0.5 ? 0.27 : 0.15;
    a = fillw(max(d - blur * spread, closure), 0.04);
    paint = mix(c1, paint, 0.62 + 0.38 * sharp);
  }
  return vec4(paint, a);
}`,
});
