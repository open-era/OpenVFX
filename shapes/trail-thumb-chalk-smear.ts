import { defineShape } from '../core/define.ts';

// Keep the tooth of the surface stationary as the leading edge passes over it.
export const rubbedChalk = defineShape({
  name: 'rubbed-chalk',
  about: 'Raked powder with a dense heel, parallel skips and the whorl left at lift-off.',
  params: { reach: 2.6, pad: 0.48, bend: 0.2, head: 0, grit: 0.5, clear: 0, muted: 1, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float x = q.x + 0.5 * p_reach;
  float s = clamp(x / p_reach, 0.0, p_head);
  float y = (q.y - p_bend * 4.0 * s * (1.0 - s)) / p_pad;
  vec2 edge = vec2((x - s * p_reach) / p_pad, y);
  vec2 paper = q / p_pad + vec2(p_seed, PLAY);
  float tooth = vnoise(paper * 19.0);
  float grit = hash21(floor(paper * 43.0));
  float furrow = vnoise(vec2(paper.x * 1.9, 28.0 * y + p_seed));
  float rake = vnoise(vec2(paper.x * 0.57, y * 11.0 + PLAY));
  float pressure = 1.05 - 0.28 * s + 0.12 * sin(5.4 * s);
  float grain = 0.38 * tooth + 0.27 * grit + 0.35 * furrow;
  float boundary = length(edge) - pressure + (0.5 - rake) * 0.39 + (0.54 - grain) * (0.4 + p_grit);
  float wear = p_clear * (1.5 + s + 0.6 * (1.0 - tooth));
  float skipped = 0.08 + p_grit * 0.24 + 0.1 * abs(y) + 0.09 * s - grain;
  float distanceToChalk = max(boundary + wear, (skipped + wear * 0.46) * 1.5);
  vec2 pad = vec2((x - p_head * p_reach) / p_pad, y);
  float ridges = sin(29.0 * length(pad * vec2(0.81, 1.0) + vec2(0.14 * y * y, 0.06)) + tooth);
  float padMask = 1.0 - smoothstep(0.4, 0.87, length(pad));
  float whorl = padMask * ridges;
  distanceToChalk = mix(distanceToChalk, max(boundary + wear - 0.12, wear - 0.28 - 0.34 * ridges + 0.17 * (0.5 - grit)), padMask);
  float light = clamp(0.59 - 0.49 * s + (grain - 0.5) * 0.8 + 0.24 * rake + 0.49 * whorl, 0.0, 1.0);
  vec3 paint = mix(mix(c1, c0, smoothstep(0.0, 0.62, light)), c2, smoothstep(0.56, 1.0, light));
  float value = 0.5 * (max(paint.r, max(paint.g, paint.b)) + min(paint.r, min(paint.g, paint.b)));
  paint = mix(paint, vec3(value * (0.69 + 0.22 * light)), p_muted);
  float d = distanceToChalk * p_pad / SIZE.x;
  return vec4(inked(paint, d * 4.0), fillw(d, 0.075));
}`,
});

export const chalkThumb = defineShape({
  name: 'chalk-thumb',
  about: 'A bent thumb with a broad nail, cuticle, knuckle folds and a chalked tip.',
  params: { press: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 2.22;
  q.x += 0.075 * q.y * q.y;
  float tip = clamp(q.y, -1.35, 0.7);
  float breadth = 0.71 + 0.12 * smoothstep(-0.6, 0.6, tip) + 0.12 * p_press;
  float d = length(vec2(q.x / breadth, (q.y - tip) / 0.86)) - 1.0;
  float curve = q.y - 0.15 * q.x * q.x;
  float folds = max(stroke(curve + 0.39, 0.052), stroke(curve + 0.55 + q.x * 0.08, 0.031));
  float side = smoothstep(-0.84, 0.36, -q.x) * (1.0 - 0.36 * smoothstep(0.5, 1.0, abs(q.x)));
  vec3 skin = mix(c1, c0, 0.31 + 0.66 * side);
  skin = mix(skin, c1, folds * (1.0 - smoothstep(0.17, 0.61, abs(q.x))));
  vec2 n = vec2(q.x + 0.05, q.y - 0.65 + 0.19 * q.x * q.x);
  vec2 b = abs(n) - vec2(0.27, 0.25);
  float nail = length(max(b, vec2(0.0))) + min(max(b.x,b.y),0.0) - 0.29;
  skin = mix(skin, c1, fillw(nail - 0.085, 0.085));
  vec3 enamel = mix(c0, c2, 0.59 + 0.34 * smoothstep(-0.45, 0.55, n.y));
  enamel = mix(enamel, c2, fillw(length((n - vec2(-0.31, 0.13)) * vec2(2.1, 0.78)) - 0.135, 0.1));
  skin = mix(skin, enamel, fillw(nail, 0.17));
  float dust = smoothstep(1.24, 1.55, q.y + 0.19 * vnoise(q * 13.0));
  skin = mix(skin, c2, dust);
  float cuff = 1.0 - smoothstep(1.15, 2.1, -q.y + 0.27 * vnoise(q * 8.0));
  return vec4(inked(skin, d * 0.39), fill(d * 0.39) * (EDGE < 0.2 ? step(0.5, cuff) : cuff));
}`,
});
