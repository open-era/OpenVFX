import { defineShape } from '../core/define.ts';

/** Two offset rectangular lattices give the nearest centre of a hexagonal cell. */
export const waxCell = defineShape({
  name: 'wax-cell',
  about: 'A spiral of six-sided wax cups with rolled lips and recessed wells, or the honey inside them.',
  params: { wall: 0.2, honey: 0, depth: 0.5, grain: 0.5, count: 19, spread: 1.24, bearing: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 axis = vec2(cos(p_bearing), sin(p_bearing));
  vec2 fieldPos = vec2(dot(uv, axis), dot(uv, vec2(-axis.y, axis.x))) * 5.36;
  vec2 pitch = vec2(2.0, 3.4641016);
  vec2 evenCell = floor(fieldPos / pitch + 0.5) * pitch;
  vec2 oddCell = (floor(fieldPos / pitch) + 0.5) * pitch;
  vec2 cell = distance(fieldPos, evenCell) < distance(fieldPos, oddCell) ? evenCell : oddCell;
  float row = cell.y / 1.7320508;
  float col = (cell.x - row) * 0.5;
  float shell = floor(0.5 + max(abs(row), max(abs(col), abs(col + row))));
  // In the first two shells the vertices and edge midpoints are evenly spaced in angle.
  float phase = fract(atan(cell.y, cell.x + 0.0001) / 6.2831853 + 1.0);
  float rank = shell < 0.5 ? 0.0 : 1.0 + 3.0 * shell * (shell - 1.0) + mod(floor(phase * 6.0 * shell + 0.5), 6.0 * max(shell, 1.0));
  float order = rank / (p_count - 1.0);
  float grain = hash21(cell + vec2(7.0, p_grain * 11.0));
  float age = T - p_spread * order;
  float remaining = 2.42 - 0.32 * order - T;
  float swell = clamp(age / (0.26 + 0.1 * grain), 0.0, 1.0);
  float size = (1.0 - pow(1.0 - swell, 3.0)) * smoothstep(0.0, 0.32, remaining);
  if (rank >= p_count || size < 0.01) return vec4(0.0);
  vec2 p = (fieldPos - cell) / size;
  vec2 q = abs(p);
  float slope = dot(q, vec2(0.5, 0.8660254));
  float seam = max(0.12 - abs(slope - q.x), 0.0);
  float h = max(slope, q.x) + seam * seam / 0.48;
  float wax = vnoise(p * 4.2 + grain * 10.0) - 0.5;
  float edge = h - 1.008 + 0.022 * wax;
  float shine = dot(p, vec2(-0.48, 0.76));
  float wall = max(p_wall, min(0.29, PIXEL * 5.36));
  float bevel = (edge + wall) / wall;
  if (p_honey > 0.0) {
    if (mod(rank, 3.0) > 0.5 && grain < 0.78) return vec4(0.0);
    float amount = p_honey * (0.79 + 0.21 * grain) * (1.0 - wall) * smoothstep(0.09, 0.33, age);
    if (amount < 0.01) return vec4(0.0);
    vec2 bead = p / amount;
    float pool = mix(h / amount, length(bead), 0.53) - 0.94 + 0.03 * wax;
    float lens = smoothstep(-0.8, 0.0, pool) * 0.65 + 0.24 * shine;
    vec3 syrup = mix(c0, c1, clamp(lens, 0.0, 1.0));
    float glint = length((bead - vec2(-0.29, 0.44)) * vec2(0.62, 1.24)) - 0.165;
    syrup = mix(syrup, c2, 0.87 * fillw(glint * 0.1, 0.016));
    return vec4(inked(syrup, pool * 1.5), fillw(pool * amount * size / 5.36, 0.05));
  }
  float lip = smoothstep(-0.12, 0.23, bevel) * (1.0 - smoothstep(0.74, 1.05, bevel));
  float shade = smoothstep(-0.48, 0.02, edge + wall + shine * 0.16 * p_depth);
  vec3 well = mix(c0, c1, clamp(0.32 + p_depth * (0.28 + 0.36 * shine) + 0.14 * wax, 0.0, 1.0));
  well *= 1.0 - p_depth * (0.32 + 0.34 * shade + 0.21 * shine);
  vec3 rim = mix(c0, c2, clamp(0.23 + 0.26 * shine + 0.13 * wax + 0.45 * (1.0 - swell), 0.0, 0.86));
  rim *= 0.76 + 0.24 * lip;
  vec3 waxColor = mix(well, rim, smoothstep(-0.14, 0.1, bevel));
  return vec4(inked(waxColor, edge * 1.7), fillw(edge * size / 5.36, 0.06));
}`,
});
