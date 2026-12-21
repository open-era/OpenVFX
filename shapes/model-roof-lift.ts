import { defineShape } from '../core/define.ts';

// The footprint projects (x,z) to (x + 0.23*z, 0.48*z). Keep the near
// corners fixed across all three drawings so the eaves sit on the walls.
export const modelShell = defineShape({
  name: 'model-shell',
  about: 'A miniature facade with mullioned windows, a door and a projecting plinth.',
  params: { wall: 0.23, windows: 4 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * 0.66 - 0.15);
  float z = clamp((q.x - 0.513) / 0.23 - 0.9, -0.9, 0.9);
  float front = 0.48 * z;
  float rear = min(0.432, (q.x + 0.72) * (0.48 / 0.23));
  float y = q.y - front;
  float d = max(abs(q.x) - 0.927, max(q.y - rear, -y - p_wall));
  float base = max(abs(q.x) - 0.957, max(q.y - rear + p_wall - 0.03, -y - p_wall - 0.057));
  vec3 paint = mix(c0, c1, 0.15 + 0.32 * smoothstep(-p_wall, 0.0, y));
  if (q.x > 0.513) paint = c1 * 0.75;
  if (y < -p_wall + 0.022 || abs(q.x) > 0.927) paint = c1 * 0.48;
  float x = q.x + 0.207;
  float level = -y / p_wall;
  float pane = abs(fract((abs(x) - 0.11) / 0.59 * p_windows) - 0.5);
  if (abs(x) > 0.11 && abs(x) < 0.70 && pane < 0.32 && abs(level - 0.46) < 0.28) {
    paint = c1 * 0.38;
    if (pane < 0.25 && pane > 0.03 && abs(level - 0.46) < 0.20) paint = c2;
  }
  if (abs(x) < 0.092 && level > 0.17 && level < 1.0) {
    paint = c1 * 0.42;
    if (abs(x) < 0.068 && level > 0.26) paint = c2;
    if (length(vec2(x - 0.038, y + p_wall * 0.63)) < 0.014) paint = c1;
  }
  if (q.x > 0.53 && q.x < 0.91 && abs(level - 0.46) < 0.24 && abs(fract((q.x - 0.53) * 7.895) - 0.5) < 0.28) paint = c2 * 0.78;
  float edge = min(d, base);
  return vec4(inked(paint, edge * 2.6), fillw(edge, 0.13));
}`,
});

export const modelRooms = defineShape({
  name: 'model-rooms',
  about: 'A cutaway bedroom, dining nook and lounge with door gaps and raised partitions.',
  params: { split: -0.1, daylight: 1, rug: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float z = uv.y;
  float x = uv.x - 0.23 * z;
  float d = max(abs(x) - 0.72, (abs(z) - 0.9) * 0.48);
  float a = (x + 0.67) / (p_split + 0.67);
  float b = (x - p_split) / (0.67 - p_split);
  vec3 floorPaint = mix(c1, c0, 0.29 + 0.07 * fract(z * 6.0));
  if (x < p_split) {
    floorPaint = mix(c1, c2, 0.37);
    // Bedstead, folded cover and two pillows.
    if (abs(a - 0.48) < 0.36 && abs(z - 0.28) < 0.47) floorPaint = c1 * 0.46;
    if (abs(a - 0.48) < 0.31 && abs(z - 0.29) < 0.40) {
      floorPaint = z > 0.39 ? c1 : c0;
      if (abs(z - 0.32) < 0.055) floorPaint = c2;
      if (abs(z - 0.54) < 0.102 && abs(abs(a - 0.48) - 0.145) < 0.118) floorPaint = c2;
    }
    if (abs(a - 0.48) < 0.35 && abs(z + 0.55) < p_rug) floorPaint = c0 * 0.72;
  } else if (z > 0.04) {
    vec2 seat = vec2((b - 0.53) * 0.78, (z - 0.46) * 0.66);
    vec2 chair = abs(seat) - vec2(0.185, 0.105);
    if (max(abs(chair.x), abs(chair.y)) < 0.062) floorPaint = c1 * 0.42;
    if (max(abs(chair.x), abs(chair.y)) < 0.046) floorPaint = c2;
    if (length(seat) < 0.153) floorPaint = c1 * 0.45;
    if (length(seat - vec2(0.0, 0.026)) < 0.137) floorPaint = c0;
    if (length(seat - vec2(0.0, 0.026)) < 0.044) floorPaint = c2;
  } else {
    floorPaint = mix(c1, c2, 0.22);
    if (abs(b - 0.47) < 0.31 && abs(z + 0.57) < p_rug) floorPaint = c0;
    float sofa = abs(b - 0.51);
    if (sofa < 0.35 && abs(z + 0.274) < 0.155) floorPaint = c1 * 0.39;
    if (sofa < 0.335 && abs(z + 0.25) < 0.116) floorPaint = c0;
    if (sofa < 0.246 && abs(z + 0.291) < 0.077) floorPaint = sofa > 0.014 ? c2 : c1;
    if (abs(sofa - 0.29) < 0.04 && abs(z + 0.291) < 0.098) floorPaint = c0 * 0.78;
    if (abs(b - 0.49) < 0.17 && abs(z + 0.59) < 0.08) floorPaint = c1;
  }
  float wall = min(0.72 - abs(x), 0.48 * (0.9 - abs(z)));
  if (abs(z + 0.36) > 0.16) wall = min(wall, abs(x - p_split) + 0.016);
  if (x > p_split && abs(b - 0.22) > 0.115) wall = min(wall, abs(z - 0.04) * 0.48 + 0.013);
  if (wall < 0.081) floorPaint *= 0.57;
  if (wall < 0.052) floorPaint = c2;
  vec3 paint = floorPaint * mix(0.46, 1.0, p_daylight);
  return vec4(inked(paint, d * 3.8), fillw(d, 0.1));
}`,
});

export const modelRoof = defineShape({
  name: 'model-roof',
  about: 'A removable pitched roof with overlapping tile courses, a gable and a raised lifting grip.',
  params: { courses: 5, grip: 0.18, seam: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * 0.605 + 0.03);
  float v = (q.y + 0.46) / 0.78;
  float shift = min(-0.22 + 0.275 * v, 0.055) + max(0.0, (q.y - 0.32) * 1.18);
  float edge = q.x - shift;
  float roof = max(abs(edge) - 0.75, max(-0.46 - q.y, q.y - 0.46));
  float underside = max(0.43 * (-0.46 + (q.x - 0.53) * 2.09 - q.y) - 0.029,
    max(q.x - 0.97, max(0.53 - q.x, q.y - 0.46)));
  float eave = max(abs(q.x + 0.22) - 0.75, abs(q.y + 0.49) - 0.048);
  float d = min(min(roof, underside), eave);
  float row = v * p_courses;
  float seam = abs(fract(edge * 5.0 + 0.5 * floor(row) + p_seam) - 0.5);
  vec3 paint = mix(c0, c1, 0.12 + 0.32 * fract(row));
  float joint = max(0.035, min(0.105, PIXEL * 2.5));
  float overlap = max(0.105, min(0.24, PIXEL * 0.605 * p_courses / 0.78));
  if (fract(row) < overlap || seam < joint) paint *= 0.55;
  if (q.y > 0.32) paint = c1;
  if (roof > 0.0 && q.y > -0.46) paint = mix(c1, c2, 0.24);
  if (abs(q.y - 0.32) < 0.031 || q.y < -0.438 || abs(edge) > 0.713 && roof <= 0.0) paint = c2;
  if (q.y < -0.49) paint = c1 * 0.61;
  vec2 h = vec2(abs(q.x - 0.055), q.y - 0.456);
  float handle = min(max(abs(h.x - p_grip), abs(h.y) - 0.112), max(h.x - p_grip, abs(h.y - 0.112))) - 0.041;
  if (handle < 0.0) paint = h.y > 0.105 ? c2 : c1 * 0.43;
  d = min(d, handle);
  return vec4(inked(paint, d * 2.4), fillw(d, 0.1));
}`,
});
