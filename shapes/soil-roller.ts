import { defineShape } from '../core/define.ts';

// A cross-section with a narrow top plane receding along the drum axle.
export const rolledSoil = defineShape({
  name: 'rolled-soil',
  about: 'A bank of clods that compresses locally into a smooth ribbon of packed soil.',
  params: { half: 1.8, depth: 0.34, loose: 0.46, count: 13, drum: 0.64, front: 0, salt: 1 },
  glsl: `float bankHeight(float x) {
  float g = x * p_count / (2.0 * p_half) + p_salt;
  float broad = vnoise(vec2(g * 0.65, p_salt));
  float rough = vnoise(vec2(g * 2.2, p_salt + 5.2));
  float grain = vnoise(vec2(g * 5.1, p_salt));
  float loose = 0.24 + 0.46 * broad + 0.28 * rough + 0.12 * grain;
  return p_loose * loose * smoothstep(0.0, 0.91 * p_drum, x - p_front);
}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(p_half + 0.5 * p_drum, 1.04);
  vec2 axle = vec2(0.86, 0.27) * p_drum;
  p += 0.5 * axle;
  float h = bankHeight(clamp(p.x, -p_half, p_half));
  float behind = bankHeight(clamp(p.x - axle.x, -p_half, p_half)) + axle.y;
  float rim = p.y - h;
  float along = clamp(rim / axle.y, 0.0, 1.0);
  float x = p.x - along * axle.x;
  float left = -p_half - p.x + axle.x * clamp((p.y - bankHeight(-p_half)) / axle.y, 0.0, 1.0);
  float sideDepth = clamp((p.x - p_half) / axle.x, 0.0, 1.0);
  float right = p.x - p_half - axle.x;
  float edge = max(left, right);
  float coarse = vnoise(vec2(p.x * 9.0, p_salt));
  float bottom = sideDepth * axle.y - p.y - p_depth * (0.80 + 0.18 * coarse);
  float d = max(max(edge, bottom), p.y - max(h, behind));
  float packedBed = 1.0 - smoothstep(0.0, p_drum * 0.68, x - p_front);
  vec2 grid = vec2(x * p_count / (2.0 * p_half), (p.y + 0.06) * 6.0);
  grid.x += 0.43 * floor(grid.y) + p_salt;
  vec2 cell = fract(grid) - 0.5;
  float rnd = hash21(floor(grid));
  cell.y += (rnd - 0.5) * 0.63 * cell.x;
  float chip = max(abs(cell.x) * 0.9 + 0.46 * abs(cell.y), abs(cell.y));
  float facet = 1.0 - smoothstep(0.29, 0.37, chip + 0.18 * rnd);
  float face = clamp(0.20 + 0.38 * p.y / p_depth + 0.23 * coarse, 0.0, 0.68);
  vec3 soil = mix(c1, c0, face) * (0.58 + 0.28 * coarse);
  soil = mix(soil, mix(c1, c0, rnd) * (0.64 + 0.27 * step(0.04, cell.y)), facet * (0.92 - 0.63 * packedBed));
  float seam = 1.0 - smoothstep(0.012, 0.035, abs(rim + 0.036));
  soil *= 1.0 - 0.36 * seam;
  float streak = smoothstep(0.76, 0.92, vnoise(vec2(x * 2.0, along * 16.0 + p_salt)));
  vec3 top = mix(c0, c2, 0.25 + 0.32 * facet) * (0.72 + 0.25 * rnd);
  top = mix(top, mix(c0, c2, 0.23 + 0.46 * streak) * 0.90, packedBed);
  top = mix(top, c2, 0.62 * (1.0 - smoothstep(0.0, 0.025, abs(rim))));
  float topEdge = rim - sideDepth * axle.y;
  soil *= 1.0 - 0.33 * smoothstep(0.0, 0.04, sideDepth);
  vec3 col = mix(soil, top, smoothstep(-0.014, 0.008, topEdge));
  return vec4(inked(col, d * 2.0), fillw(d, 0.18));
}`,
});

export const packingDrum = defineShape({
  name: 'packing-drum',
  about: 'A heavy cylinder with a polished barrel, a bolted turning end plate and a rigid tow arm.',
  params: { turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(1.82, 1.59) + vec2(0.43, 0.135);
  vec2 q = p / vec2(0.8, 1.0);
  vec2 axis = vec2(1.075, 0.27);
  float t = clamp(dot(q, axis) / dot(axis, axis), 0.0, 1.0);
  vec2 side = q - axis * t;
  float barrel = length(side) - 1.0;
  float r = length(q);
  float facing = clamp(dot(q, normalize(vec2(-axis.y, axis.x))), -1.0, 1.0);
  float lightBand = smoothstep(-0.94, 0.78, facing);
  vec3 steel = mix(c1 * 0.48, c0, lightBand);
  steel = mix(steel, c2, 0.85 * (1.0 - smoothstep(0.06, 0.17, abs(facing - 0.49))));
  steel *= 1.0 - 0.34 * smoothstep(0.78, 0.84, facing);
  float farRim = length(q - axis);
  steel = mix(steel, c1 * 0.58, smoothstep(0.9, 0.94, farRim) * step(0.85, t));
  float theta = atan(q.y, q.x + 0.0001) + p_turn;
  vec3 plate = mix(c0, c2, clamp(0.32 + 0.44 * q.y - 0.22 * q.x, 0.0, 1.0));
  plate = mix(plate, c1 * 0.46, 1.0 - smoothstep(0.72, 0.77, r));
  plate = mix(plate, mix(c0, c1, 0.36), 1.0 - smoothstep(0.59, 0.63, r));
  float bolts = length(vec2(r - 0.48, sin(theta * 3.0) * 0.17));
  plate = mix(plate, c2, 1.0 - smoothstep(0.058, 0.084, bolts));
  float stamp = max(abs(r - 0.853) - 0.059, 0.55 - cos(theta));
  plate = mix(plate, c1, 1.0 - smoothstep(0.0, 0.022, stamp));
  plate = mix(plate, c1 * 0.36, smoothstep(0.91, 0.98, r));
  vec3 col = mix(steel, plate, 1.0 - smoothstep(0.985, 1.01, r));
  vec2 arm = vec2(-1.14, 1.17);
  float a = clamp(dot(p, arm) / dot(arm, arm), 0.0, 1.0);
  float bar = length(p - a * arm) - 0.14;
  float hub = length(p) - 0.26;
  float mount = min(bar, hub);
  vec3 paint = mix(c2, c1 * 0.32, smoothstep(-0.064, -0.025, mount));
  paint = mix(paint, c1, 1.0 - smoothstep(0.105, 0.14, length(p)));
  col = mix(col, paint, 1.0 - smoothstep(-0.02, 0.005, mount));
  float d = min(barrel, mount);
  return vec4(inked(col, d), fillw(d, 0.28));
}`,
});
