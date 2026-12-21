import { defineShape } from '../core/define.ts';

export const mistPane = defineShape({
  name: 'mist-pane',
  about: 'A transparent bevel and two oblique reflected window lights on a pane.',
  params: { rim: 0.022, reveal: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.855, 0.69);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.055;
  float cut = abs(uv.x - 0.53 * uv.y + 0.08) - 1.46 * p_reveal;
  float edge = stroke(d, p_rim);
  float lip = stroke(d + 1.7 * p_rim, 0.32 * p_rim);
  float slope = uv.x - 0.53 * uv.y;
  float shine = max(stroke(slope + 0.82, 0.055), stroke(slope + 0.71, 0.018));
  shine = max(shine, stroke(slope - 0.88, 0.024));
  shine *= fillw(d + 0.065, 0.08);
  vec3 bevel = mix(c0, c1, 0.5 + 0.5 * sin(5.0 * uv.x + 3.0 * uv.y));
  vec3 col = mix(bevel, c2, max(lip, shine));
  float a = EDGE > 0.2 ? max(edge, max(lip * 0.78, shine * 0.38)) : max(edge, max(lip, shine));
  float mask = a * fillw(cut, 0.06);
  return vec4(col, EDGE > 0.2 ? mask : step(0.5, mask));
}`,
});

export const prismBreath = defineShape({
  name: 'prism-breath',
  about: 'A rolling front of coloured vapour that flattens into a mottled film against glass.',
  params: { phase: 0, contact: 0, veil: 1, curl: 1, bands: 1, spectrum: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_contact;
  vec2 seed = vec2(13.0, 7.0) * p_phase;
  vec2 air = uv - vec2(0.16 * sin(3.14 * t), 0.80 * (1.0-t));
  vec2 flow = air * vec2(2.6, 3.8) + seed;
  float eddy = fbm(flow + vec2(0.72 * t, -t));
  float grain = fbm(flow * 2.3 + vec2(eddy * 2.8, 0.75 * t));
  float warp = (eddy - 0.5) * 0.48 + (grain - 0.5) * 0.25;
  vec2 scale = vec2(0.44 + 0.58 * t, 0.31 + 0.47 * t);
  float d = length(air / scale) - 0.91 - warp * p_curl * 1.35;
  float pane = max(abs(uv.x) - 0.889, abs(uv.y) - 0.72);
  d = max(d, 5.0 * (pane - 0.22 * (1.0 - t)));
  d = max(d, 5.0 * (max(abs(uv.x), abs(uv.y)) - 0.946));
  d += (1.0 - p_veil) * (1.42 + 0.42 * grain);
  float x = (uv.x + 0.32 * air.y + warp * p_curl + 0.23 * sin(4.2 * air.y + eddy * 3.0)) * p_bands;
  float tint = 0.5 + 0.5 * sin(3.6 * x + 1.8 * (1.0 - t));
  vec3 col = mix(mix(c0, c1, smoothstep(0.0, 0.53, tint)), c2, smoothstep(0.51, 1.0, tint));
  // Disperse the theme's own light about the neutral axis. Explicit palettes keep their exact hues.
  float turn = p_spectrum * (3.7 * x + 0.6);
  vec3 axis = normalize(vec3(1.0));
  col = max(vec3(0.0), col * cos(turn) + cross(axis, col) * sin(turn) + axis * dot(axis, col) * (1.0 - cos(turn)));
  float haze = (1.0 - smoothstep(-0.55, 0.15, d)) * (0.44 + 0.55 * grain);
  float solidMask = fillw(d + 0.12, 0.18);
  return vec4(inked(col, d * 1.8), EDGE > 0.2 ? haze : solidMask);
}`,
});

export const prismDew = defineShape({
  name: 'prism-dew',
  about: 'Tiny lenses anchored to the cold surface, with lower caustics and offset glints.',
  params: { cells: 9, phase: 0, wet: 1, bead: 1, dry: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 grid = uv * p_cells * 0.5 + vec2(3.51, 5.72) * p_phase;
  vec2 cell = floor(grid);
  float n = hash21(cell + 3.7);
  vec2 jitter = vec2(hash21(cell + 1.8), hash21(cell + 7.2)) - 0.5;
  vec2 local = fract(grid) - 0.5 - jitter * 0.34;
  vec2 center = uv - local * 2.0 / p_cells;
  float reach = length((center - vec2(0.0, 0.18)) * vec2(0.84, 1.02));
  float arrival = 0.61 * reach + 0.24 * n + 0.08;
  float grow = smoothstep(arrival, arrival + 0.21, p_wet);
  grow *= 1.0 - smoothstep(0.0, 0.51, p_dry - 0.42 * n);
  float r = (0.092 + 0.16 * n * n) * p_bead * grow;
  if (r < 0.006 || abs(center.x) > 0.79 || abs(center.y) > 0.60 || reach > 0.79) return vec4(0.0);
  vec2 v = local / r;
  v.y *= 0.93 - 0.16 * n;
  float d = length(v) - 1.0;
  float shine = fillw(length(v - vec2(-0.30, 0.33)) - 0.28, 0.24);
  float pool = smoothstep(0.18, 0.8, -v.y);
  vec3 col = mix(c0, c1, 1.0 - smoothstep(0.67, 0.85, length(v)));
  col = mix(col, c2, max(shine, 0.84 * pool));
  return vec4(inked(col, d * 0.21), fillw(d, 0.35));
}`,
});
