import { defineShape } from '../core/define.ts';

export const channelSnow = defineShape({
  name: 'star-channel-snow',
  about: 'A split in a noisy television raster widens along ragged tracking lines.',
  params: { seed: 0, rows: 120, stretch: 1.5, rate: 12, opening: 0, bars: 0, tint: 0 },
  glsl: `vec4 shape(vec2 uv) {
    float tick = floor(T * p_rate);
    float y = floor(uv.y * p_rows * 0.5);
    vec2 shift = vec2(51.0 * p_seed, mod(tick, 61.0));
    float lag = hash21(vec2(y, shift.x + shift.y));
    float tear = hash21(vec2(floor(y * 0.2), shift.x));
    float seam = abs(uv.y + 0.09 * (p_seed - 0.5)) + 0.16 * (lag - 0.5) + 0.12 * (tear - 0.5) - p_opening;
    float cover = smoothstep(-0.045, 0.055, seam);
    float roll = abs(fract(uv.y * 0.69 + tick * 0.026 + p_seed) - 0.5);
    if (p_bars > 0.5) {
      float line = 0.2 * mod(y, 2.0) + 0.46 * (1.0 - smoothstep(0.015, 0.11, roll));
      float lock = (1.0 - smoothstep(0.0, 0.056, abs(seam))) * (0.35 + 0.65 * lag);
      return vec4(mix(c1 * 0.08, mix(c0, c2, lag), lock), max(line * cover, lock));
    }
    float x = floor(uv.x * ASPECT * p_rows * 0.5 / p_stretch + lag * 13.0);
    float grain = hash21(mod(vec2(x,y), 211.0) + shift);
    float signal = clamp(0.83 * grain + 0.17 * lag + 0.16 * (tear - 0.5), 0.0, 1.0);
    vec3 dye = mix(mix(c1, c0, smoothstep(0.1, 0.54, signal)), c2, smoothstep(0.54, 0.9, signal));
    vec3 grey = vec3(max(max(dye.r, dye.g), dye.b));
    vec3 phosphor = mix(c0, c2, step(0.5, lag));
    vec3 stained = mix(phosphor, c1, step(0.6, grain)) * (0.3 + 0.7 * signal);
    return vec4(mix(mix(grey, dye, 0.09) * (0.05 + 0.94 * signal), stained, p_tint), cover);
  }`,
});

export const starChannel = defineShape({
  name: 'star-channel-sky',
  about: 'A tilted belt of light and perspective planes of distant points and near diffraction stars.',
  params: { seed: 0, depth: 1, density: 4, size: 1, travel: 0, pulse: 0, tint: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 ray = uv * vec2(ASPECT, 1.0);
    if (p_depth < 0.5) {
      vec2 strip = vec2(ray.x, ray.y - 0.43 * ray.x + 0.31 * (p_seed - 0.5));
      float knots = vnoise(strip * vec2(3.0, 6.0) + p_seed * 35.0);
      float ribbon = 1.0 - smoothstep(0.0, 0.52, abs(strip.y + 0.24 * (knots - 0.5)));
      vec3 band = mix(c0, c2, smoothstep(0.22, 0.78, knots));
      vec3 belt = band * (0.045 + 0.24 * knots * knots);
      vec3 sky = mix(c1 * 0.072 + belt * ribbon, mix(c1, band, 0.22 + 0.66 * ribbon) * (0.46 + 0.24 * knots * ribbon), p_tint);
      return vec4(sky, 1.0);
    }
    // Intersect a view ray with each star plane as the eye advances after sync.
    float z = p_depth - p_travel;
    vec2 grid = ray * z * p_density + vec2(13.0, 29.0) * (p_seed + p_depth);
    vec2 cell = floor(grid);
    vec2 offset = vec2(hash21(cell), hash21(cell + 7.2));
    float rank = hash21(cell + 19.8);
    vec2 d = abs(fract(grid) - 0.5 - (offset - 0.5) * 0.64) / (z * p_density);
    float flicker = 0.86 + 0.14 * sin(p_pulse * (1.0 + offset.y) + 31.0 * rank);
    float nearPlane = 1.0 - step(2.0, p_depth);
    float r = max(PIXEL * 0.49, p_size * (0.007 + 0.021 * rank * rank) * flicker / z);
    float dist = length(d);
    float point = fillw(dist - r, r);
    float bright = smoothstep(0.59, 0.91, rank) * nearPlane;
    float crossDist = max(d.x, d.y) * 0.24 + min(d.x, d.y) * 1.7;
    float rays = fillw(crossDist - r, r) * bright * (1.0 - smoothstep(0.16, 0.32, dist * z * p_density));
    float glow = halo(dist, r * 3.3) * EDGE * 0.65;
    vec3 colour = mix(c0, c1, offset.x);
    colour = mix(colour, c2, point * (0.26 + 0.55 * bright));
    colour /= max(0.45, max(colour.r, max(colour.g, colour.b)));
    float keep = mix(1.0, smoothstep(0.77, 0.98, rank), (1.0 - nearPlane) * smoothstep(0.003, 0.017, PIXEL));
    return vec4(colour, max(max(point, rays), glow) * (0.5 + 0.5 * rank) * flicker * keep);
  }`,
});
