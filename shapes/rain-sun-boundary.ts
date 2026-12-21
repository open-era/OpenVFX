import { defineShape } from '../core/define.ts';

// Each half uses the same local x: zero at the weather front, one at the outer edge.
export const rainShelf = defineShape({
  name: 'rain-shelf',
  about: 'A bank of overlapping cloud lobes cut off at the edge of the shower.',
  params: { drift: 0, depth: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 sky = uv * 1.12;
  float x = (1.0 - sky.x) * 0.5;
  vec2 q = vec2(x, sky.y);
  float d = max(abs(q.y - 0.64) - 0.046 * p_depth, x - 0.887);
  float rim = 1.0;
  for (int i = 0; i < 6; ++i) {
    float k = float(i);
    float f = k * 0.176 + 0.012 * sin(p_drift + k);
    float h = sin(f * 3.14159);
    float r = (0.10 + 0.06 * h + 0.025 * cos(k * 4.1 + p_drift)) * p_depth;
    vec2 a = q - vec2(f, 0.645 + 0.065 * h);
    d = min(d, length(a * vec2(1.19, 1.0)) - r);
    rim = min(rim, length((a - vec2(-0.03, 0.065)) * vec2(1.19, 1.0)) - r);
  }
  float cut = max(-x, x - 0.985);
  float bank = max(cut, d);
  float shade = smoothstep(-0.065, 0.025, rim);
  vec3 rgb = mix(c0, c1, 0.22 + 0.55 * shade);
  rgb = mix(rgb, c2, 0.44 * smoothstep(0.72, 0.9, q.y));
  float veil = max(max(cut, q.y - 0.66), -q.y - 0.8);
  float mist = EDGE * (0.13 + 0.23 * x + 0.1 * q.y) * (1.0 - smoothstep(0.63, 0.99, x));
  float cover = fillw(bank, 0.14);
  return vec4(mix(c0, inked(rgb, bank * 3.0), cover), max(cover, fillw(veil, 0.06) * mist));
}`,
});

export const dryShafts = defineShape({
  name: 'dry-shafts',
  about: 'A fan of sunbeams with a straight inner cut and softly receding ends.',
  params: { drift: 0, spread: 1, strength: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 sky = uv * 1.12;
  float x = (sky.x + 1.0) * 0.5;
  float drop = 0.52 - sky.y;
  float arc = (x - 0.58) / max(0.04, drop + 0.03);
  float lanes = (arc / p_spread + 0.045 * sin(p_drift)) * 5.4;
  float cell = floor(lanes + 0.5);
  float w = 0.23 + 0.1 * cos(cell * 2.36 + p_drift);
  float span = 1.28 + 0.15 * cos(cell * 3.7 + p_drift);
  float beam = (abs(lanes - cell) - w * (0.44 + 0.56 * EDGE) * p_strength) * (drop + 0.03) / 5.4;
  float cut = max(max(-x, x - 0.98), max(-drop, drop - span));
  float end = smoothstep(0.04, 0.28, drop) * (1.0 - smoothstep(0.38, 0.97, abs(arc)));
  float mask = fillw(max(beam, cut), 0.08);
  float light = (0.19 + 0.48 * mask) * (1.0 - smoothstep(0.32, 1.44, drop)) * p_strength;
  float a = EDGE > 0.2 ? light * fillw(cut, 0.08) * end : mask * step(0.5, end);
  // A grazing shaft runs flush against the rain, then widens towards the ground.
  float lip = (0.032 + 0.058 * (0.68 - sky.y)) * p_strength;
  float edge = max(max(-x, x - lip), max(sky.y - 0.65, -0.8 - sky.y));
  float feather = 1.0 - smoothstep(0.08, 1.0, x / max(lip, 0.001));
  float fringe = fillw(edge, 0.04) * (EDGE > 0.2 ? 0.16 + 0.44 * feather : 1.0);
  vec3 tint = mix(c0, c1, 0.36 * (1.0 - smoothstep(0.1, 1.5, drop)));
  return vec4(mix(tint, c0, fringe), max(a, fringe));
}`,
});

export const sunSpokes = defineShape({
  name: 'sun-spokes',
  about: 'Short rounded sun rays alternating with long ones around a clear disc.',
  params: { phase: 0, rays: 12 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv) * 1.32;
  float a = (atan(uv.y, uv.x) + p_phase) * p_rays / 6.2831853;
  float n = floor(a + 0.5);
  float angle = (a - n) * 6.2831853 / p_rays;
  float tip = 0.80 + 0.1 * cos(n * 3.14159);
  vec2 q = r * vec2(cos(angle), sin(angle));
  q.x -= clamp(q.x, 0.59, tip);
  float d = length(q) - 0.049;
  return vec4(inked(mix(c0, c1, smoothstep(0.6, 0.98, r)), d * 2.4), fillw(d, 0.14));
}`,
});
