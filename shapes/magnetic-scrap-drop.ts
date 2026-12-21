import { defineShape } from '../core/define.ts';

/** Suspended lifting magnet with a striped shoe and a live coil indicator. */
export const scrapHoist = defineShape({
  name: 'scrap-hoist',
  about: 'Twin slings support a chamfered electromagnet with hazard bands and a charge lamp.',
  params: { power: 1 },
  glsl: `vec4 shape(vec2 point) {
  vec2 uv = point * 1.28;
  vec2 q = vec2(abs(uv.x), uv.y);
  float rope = max(abs(q.x + q.y * 0.72 - 0.54) - 0.042, abs(q.y - 0.39) - 0.36);
  float hook = max(q.x - 0.065, abs(q.y - 0.82) - 0.16);
  float pin = length(vec2(uv.x, (q.y - 0.66) * 0.72)) - 0.125;
  float lid = max(q.x - 0.67 + max(q.y + 0.09, 0.0) * 0.75, abs(q.y + 0.12) - 0.28);
  float foot = max(q.x - 0.91 + 0.5 * max(abs(q.y + 0.59) - 0.15, 0.0), abs(q.y + 0.59) - 0.27);
  float d = min(min(rope, min(hook, pin)), min(lid, foot));
  vec3 paint = mix(c1 * 0.52, c0, step(0.0, q.x + q.y * 0.72 - 0.54));
  if (pin < 0.0) paint = mix(c1 * 0.35, c2, step(-0.067, pin));
  if (lid < 0.0) {
    paint = mix(c1 * 0.56, c0, step(-0.21, q.y));
    if (q.y > 0.065) paint = c2;
    if (abs(q.x - 0.45) < 0.078 && abs(q.y + 0.085) < 0.135) paint = c1 * 0.44;
  }
  if (foot < 0.0) {
    float stripe = step(0.48, fract(3.45 * (uv.x - 0.48 * uv.y)));
    paint = mix(c1 * 0.32, c2, stripe);
    if (q.y > -0.415 || q.y < -0.73) paint = c1 * 0.46;
    if (q.y < -0.78) paint = mix(c0 * 0.55, c2, p_power);
  }
  float lamp = length(vec2(uv.x, (q.y + 0.17) * 0.72));
  if (lamp < 0.25) paint = c1 * 0.32;
  if (lamp < 0.195) paint = mix(c0 * 0.42, c2, p_power);
  return vec4(inked(paint, d * 1.7), fillw(d, 0.17));
}`,
});

const steel = `vec4 stock(vec2 uv, float profile) {
  vec2 q = abs(uv);
  float d = max(max(q.x - 0.91, q.y - 0.47), q.x + q.y - 1.22);
  float hole = length(vec2(q.x - 0.595, uv.y)) - 0.148;
  float edge = uv.y - 0.23;
  if (profile > 1.5) {
    d = max(q.y, dot(q, vec2(0.8660254, 0.5))) - 0.77;
    hole = length(uv) - 0.36;
    edge = max(uv.y, 0.5 * uv.y - 0.866 * uv.x) - 0.55;
  } else if (profile > 0.5) {
    d = max(max(q.x - 0.9, q.y - 0.72), min(uv.x + 0.37, uv.y + 0.16));
    hole = length(vec2(uv.x - 0.58, uv.y + 0.44)) - 0.125;
    edge = max(uv.y - 0.52, min(uv.y + 0.32, uv.x + 0.37));
  }
  d = max(d, -hole);
  vec3 metal = mix(c0, c1 * 0.52, step(0.13, -uv.y));
  metal = mix(metal, c2, step(0.0, edge));
  if (hole < 0.085) metal = c1 * 0.35;
  return vec4(inked(metal, d * 1.25), fillw(d, 0.29));
}`;

export const scrapStock = defineShape({
  name: 'scrap-stock',
  about: 'A cut steel profile with a lit bevel and through holes.',
  params: { profile: 0 },
  glsl: `${steel}
vec4 shape(vec2 uv) {
  return stock(uv * 1.38, p_profile);
}`,
});

// All resting pieces share one surface. Only the newly released load needs separate transforms.
export const scrapHeap = defineShape({
  name: 'scrap-heap',
  about: 'Two overlapping rows of steel stock with a raised centre.',
  params: { twist: 0.1 },
  glsl: `${steel}
vec4 shape(vec2 uv) {
  vec2 point = uv * vec2(2.24, 0.98);
  vec4 heap = vec4(0.0);
  for (int j = 0; j < 2; j++) {
    float row = float(j);
    for (int i = 0; i < 8; i++) {
      float f = float(i) / 3.5 - 1.0;
      float seed = float(i) + 8.0 * row + p_twist;
      float tilt = sin(seed * 3.8);
      vec2 centre = vec2(f * (1.25 + row * 0.29), 0.17 - 0.37 * row - (1.0 - row) * 0.34 * abs(f));
      centre += 0.047 * vec2(tilt, cos(seed * 1.47));
      vec2 local = rot2(tilt * 0.62 + 0.21 * f) * (point - centre) / (0.376 + 0.034 * cos(seed));
      vec4 piece = stock(local, mod(float(i) + row, 3.0));
      vec3 shade = piece.rgb * (0.73 + 0.17 * row + 0.1 * tilt);
      heap = vec4(mix(heap.rgb, shade, piece.a), max(heap.a, piece.a));
    }
  }
  return heap;
}`,
});
