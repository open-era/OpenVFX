import { defineShape } from '../core/define.ts';

// The face sits above centre to leave room for the threaded pressure fitting.
export const dialCase = defineShape({
  name: 'pressure-dial-case',
  about: 'Turned steel bezel, recessed face and threaded inlet below the glass.',
  params: { rim: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0, 0.09);
  float r = length(q);
  float neck = max(abs(q.x) - 0.134, abs(q.y + 0.917) - 0.128);
  float nut = max(abs(q.x) + 0.6 * max(abs(q.y + 0.881) - 0.042, 0.0) - 0.208, abs(q.y + 0.881) - 0.079);
  float d = min(r - 0.825, min(nut, neck));
  float shine = dot(q, vec2(-0.59, 0.81));
  float metal = 0.34 + 0.4 * shine + 0.35 * smoothstep(0.49, 0.56, abs(shine));
  vec3 col = mix(c0 * 0.45, c1, 0.54 + q.x * 1.9);
  col = mix(col, c2, 0.65 * fillw(abs(q.x + 0.095) - 0.024, 0.05));
  col *= 1.0 - 0.57 * max(step(q.y, -0.96) * step(0.5, fract(24.0*q.y)), stroke(nut, 0.014));
  vec3 steel = mix(c0, c1, clamp(metal, 0.0, 1.0));
  steel = mix(steel, c2, 0.85 * stroke(r - 0.779, 0.021) * smoothstep(-0.4, 0.6, shine));
  steel *= 1.0 - 0.65 * stroke(r - 0.798, 0.013);
  col = mix(col, steel, fillw(r - 0.825, 0.1));
  float glass = r - (0.825 - p_rim);
  col = mix(col, c0 * 0.22, fillw(glass - 0.028, 0.09));
  col = mix(col, mix(c0, c1, 0.14 + 0.12 * shine) * (0.46 - 0.19 * r), fillw(glass, 0.08));
  return vec4(inked(col, d * 1.8), fillw(d, 0.12));
}`,
});

export const dialScale = defineShape({
  name: 'pressure-dial-graduations',
  about: 'An open scale with long index strokes, a limit sector and a low datum plate.',
  params: { radius: 0.685, count: 8, limit: 1.2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - vec2(0.0, 0.09)) / p_radius;
  float r = length(q);
  float a = atan(q.x, q.y + 0.00001);
  float n = (a + 2.31) * p_count / 4.62;
  float rad = 4.62 / p_count;
  float major = abs(fract(n + 0.5) - 0.5) * rad * r;
  float minor = abs(fract(n * 4.0 + 0.5) - 0.5) * rad * r * 0.25;
  float tick = max(major - max(0.035, PIXEL), abs(r - 0.724) - 0.125);
  float fine = max(minor - 0.011, abs(r - 0.788) - 0.056);
  float arc = abs(r - 0.903) - 0.028;
  float band = max(min(min(tick, fine), arc), abs(a) - 2.335);
  float plate = max(abs(q.x) - 0.29, abs(q.y + 0.555) - 0.075);
  float slots = max(abs(abs(q.x) - 0.13) - 0.067, abs(q.y + 0.555) - 0.027);
  float d = min(band, max(plate, -slots));
  vec3 col = mix(mix(c0, c2, 0.42), c1, step(p_limit, a)) * 1.32;
  col = mix(col, c2, max(step(0.86, r) * step(a, p_limit), step(plate, 0.0)));
  return vec4(col, fillw(d, 0.055));
}`,
});

export const dialHand = defineShape({
  name: 'pressure-dial-hand',
  about: 'Tapered pointer with a counterweight and a turned centre pin.',
  params: { angle: 0.84, radius: 0.685, width: 0.065 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - vec2(0.0, 0.09)) / p_radius;
  vec2 axis = vec2(sin(p_angle), cos(p_angle));
  float x = dot(q, vec2(axis.y, -axis.x));
  float y = dot(q, axis);
  float r = length(q);
  float hand = max(abs(x) - p_width * (1.0 - y), abs(y - 0.25) - 0.54);
  float d = min(r - 0.146, hand);
  vec3 col = mix(c0, c1, step(0.0, x) * 0.42) * 1.38;
  col = mix(col, c2 * 0.46, fillw(r - 0.146, 0.08));
  col = mix(col, c1, fillw(r - 0.095, 0.07));
  col = mix(col, c2, fillw(r - 0.045, 0.04));
  return vec4(col, fillw(d, 0.08));
}`,
});

export const dialMist = defineShape({
  name: 'pressure-dial-mist',
  about: 'Cold vapour blooms across glass from the coupling, then evaporates from the centre outwards.',
  params: { radius: 0.685, wet: 0, dry: 0, grain: 3, phase: 0, density: 0.92 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - vec2(0.0, 0.09)) / p_radius;
  vec2 st = q * p_grain + vec2(7.3, 11.9) * p_phase;
  float cloud = 0.65 * vnoise(st) + 0.25 * vnoise(st * 2.5) + 0.1 * vnoise(st * 6.0);
  float edge = 0.78 * (cloud - 0.5);
  float grow = length((q + vec2(0.22, 0.76)) * vec2(0.76, 1.0)) + edge + 0.62 - 2.98 * p_wet;
  float clear = p_dry * 2.5 - 0.58 - length(q - vec2(0.18, 0.13)) + edge;
  float front = max(grow, clear);
  float rim = length(q) - 0.99;
  float body = 1.0 - smoothstep(-0.42, 0.29, front);
  float mist = p_density * body * (0.68 + 0.48 * cloud);
  vec3 col = mix(c0, c1, smoothstep(0.08, 0.88, cloud));
  col = mix(col, c2, 0.42 * smoothstep(0.56, 0.96, length(q)));
  if (EDGE <= 0.2) {
    col = mix(c0, c1, 0.38 * step(0.42, cloud) + 0.43 * step(0.59, cloud));
    col *= 0.8 + 0.2 * step(0.42, cloud);
    mist = fillw(front + 0.9 * (0.92 - p_density), 0.09);
  }
  return vec4(col, fillw(rim, 0.08) * mist);
}`,
});

export const dialBeads = defineShape({
  name: 'pressure-dial-beads',
  about: 'Condensate lenses with crescent shadows and pin lights that linger on the glass.',
  params: { radius: 0.685, count: 5, phase: 0, size: 0.18, wet: 0, dry: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - vec2(0.0, 0.09)) / p_radius;
  vec2 grid = q * p_count + vec2(4.1, 7.7) * p_phase;
  vec2 tile = floor(grid);
  float h = hash21(tile + 4.7);
  vec2 ctr = vec2(h, hash21(tile + 7.1)) * 0.49 + 0.255;
  vec2 pos = q - (fract(grid) - ctr) / p_count;
  vec2 p = (fract(grid) - ctr) * vec2(1.0, 0.84);
  float born = 0.43 * length((pos + vec2(0.22, 0.76)) * vec2(0.76, 1.0));
  float evap = 0.27 + 0.38 * length(pos - vec2(0.18, 0.13)) + 0.17 * h;
  float life = smoothstep(born, born + 0.24, p_wet) * (1.0 - smoothstep(evap, evap + 0.11, p_dry));
  float rad = p_size * life * (0.35 + 0.65 * h) * step(length(pos), 0.92);
  float d = length(p) - rad;
  vec3 col = mix(c0 * 0.48, c1 * 1.45, smoothstep(-0.1, 0.08, -p.y));
  col = mix(col, c2 + c1 * 0.75, fillw(length(p - rad * vec2(-0.3, 0.34)) - 0.43 * rad, 0.06));
  return vec4(col, step(0.01, rad) * fillw(d / p_count, 0.04) * fillw(length(q) - 0.975, 0.05));
}`,
});
