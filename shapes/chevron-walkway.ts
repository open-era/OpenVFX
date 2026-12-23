import { defineShape } from '../core/define.ts';

// Row shader helpers. Positions are in units of the chevron half-width across the lane, centred on the walkway.
// Chevrons sit at (k - (n-1)/2) * pitch along x, with per-play jitter from PLAY so two plays differ.
const rowGlsl = `
float chevronShift(float k) {
  return hash21(vec2(k + 1.0, floor(PLAY * 97.0) + 3.0)) - 0.5;
}
float chevronLit(float k, float start, float sweep, float hold, float tail, float n) {
  float on = start + sweep * k / max(n - 1.0, 1.0) + sweep * 0.06 * chevronShift(k + 5.0);
  float age = T - on;
  return smoothstep(0.0, 0.075, age) * (1.0 - smoothstep(hold, hold + tail, age));
}
vec3 chevronAt(vec2 q, float k, float pitch, float n) {
  float cx = (k - (n - 1.0) * 0.5) * pitch;
  float s = 1.0 + 0.06 * chevronShift(k + 23.0);
  float y = q.y - 0.045 * chevronShift(k + 11.0);
  return vec3((q.x - cx) / s, y / s, k);
}
vec3 chevronCell(vec2 q, float pitch, float n) {
  float k = clamp(floor(q.x / pitch + n * 0.5), 0.0, n - 1.0);
  return chevronAt(q, k, pitch, n);
}
float rowSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 0.000001), 0.0, 1.0);
  return length(pa - ba * h);
}
float chevronSd(vec2 p, float ax, float arm) {
  vec2 tip = vec2(ax, 0.0);
  return min(rowSeg(p, tip, vec2(-ax, arm)), rowSeg(p, tip, vec2(-ax, -arm)));
}`;

/** A steel walkway guide strip with a chamfered edge, a groove and a line of rivets. */
export const railGuide = defineShape({
  name: 'chevron-walkway-rail',
  about: 'A long steel guide strip with chamfered ends, a centre groove and rivets spaced along it.',
  params: { ticks: 11 },
  glsl: `vec4 shape(vec2 uv) {
  float body = max(abs(uv.y) - 0.7, abs(uv.x) - (0.93 - 0.38 * abs(uv.y)));
  float wx = uv.x * ASPECT;
  float pitch = max(2.0 * ASPECT / max(p_ticks, 1.0), 0.6);
  float cell = wx / pitch;
  float offset = (cell - floor(cell + 0.5)) * pitch;
  float rivet = length(vec2(offset, uv.y * 1.35)) - 0.32;
  float shade = clamp(0.5 + 0.5 * uv.y, 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.12 + 0.42 * shade);
  float groove = abs(uv.y) - 0.13;
  col = mix(col, c1 * 0.55, fillw(groove, 0.18) * 0.75);
  col = mix(col, c2, fillw(rivet, 0.2));
  col = mix(col, c1 * 0.5, fillw(rivet + 0.11, 0.12) * 0.8);
  return vec4(inked(col, body), fillw(body, 0.42));
}`,
});

/** The cast bezels of a whole row of floor chevrons, in one draw: metal frames, recessed channels and end bolts. */
export const chevronHousing = defineShape({
  name: 'chevron-walkway-housing',
  about: 'A row of cast industrial chevron bezels with recessed light channels, bevel highlights and end bolts.',
  params: { rowX: 4.2, rowY: 1.12, pitch: 1.8, count: 5, ax: 0.34, arm: 0.86, gauge: 0.145, rim: 0.07 },
  glsl: `${rowGlsl}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_rowX, uv.y * p_rowY);
  vec3 cell = chevronCell(q, p_pitch, p_count);
  float sd = chevronSd(cell.xy, p_ax, p_arm);
  float outer = sd - (p_gauge + p_rim);
  float well = sd - p_gauge;
  float top = clamp(0.5 + 0.34 * cell.y - 0.22 * cell.x, 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.1 + 0.4 * top);
  col = mix(col, c0 * 0.35, fillw(well, 0.24));
  float bevel = abs(outer + 0.035) - 0.026;
  col = mix(col, c2, fillw(bevel, 0.14) * 0.65);
  float bolt = min(length(cell.xy - vec2(-p_ax, p_arm)), length(cell.xy - vec2(-p_ax, -p_arm))) - 0.115;
  col = mix(col, c2, fillw(bolt, 0.16));
  col = mix(col, c0 * 0.38, fillw(bolt + 0.05, 0.1));
  return vec4(inked(col, outer), fillw(outer, 0.26));
}`,
});

/** The lit diffuser strips of the whole row, each igniting in sequence, in one draw. */
export const chevronLamp = defineShape({
  name: 'chevron-walkway-lamp',
  about: 'Glowing chevron diffuser strips along a walkway that light one after another from the first to the last.',
  params: { rowX: 4.2, rowY: 1.12, pitch: 1.8, count: 5, ax: 0.34, arm: 0.86, gauge: 0.145, cells: 6,
    start: 0.14, sweep: 0.85, hold: 0.6, tail: 0.26 },
  glsl: `${rowGlsl}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_rowX, uv.y * p_rowY);
  vec3 cell = chevronCell(q, p_pitch, p_count);
  float lit = chevronLit(cell.z, p_start, p_sweep, p_hold, p_tail, p_count);
  if (lit <= 0.0005) return vec4(0.0);
  float sd = chevronSd(cell.xy, p_ax, p_arm);
  float th = p_gauge * 0.78;
  float t = abs(cell.y) / p_arm;
  float seg = abs(fract(t * p_cells) - 0.5);
  float gap = smoothstep(0.43, 0.48, seg);
  if (EDGE < 0.2) {
    float live = step(0.5, lit);
    float thin = max(lit, 0.001);
    vec3 col = mix(c2, c0, fillw(sd - th * 0.62 * thin, 0.26));
    col = mix(col, c1, fillw(sd - th * 0.36 * thin, 0.22));
    col = mix(col, col * 0.52, gap * 0.5);
    return vec4(col, fillw(sd - th * thin, 0.3) * live);
  }
  vec3 col = mix(c2, c0, fillw(sd - th * 0.74, 0.28));
  col = mix(col, c1, fillw(sd - th * 0.44, 0.24));
  col = mix(col, col * 0.52, gap * 0.5);
  return vec4(col, fillw(sd - th, 0.3) * lit);
}`,
});

/** The pools of floor light thrown by the whole row of lit chevrons, in one draw. */
export const chevronSpill = defineShape({
  name: 'chevron-walkway-spill',
  about: 'Chevron-shaped pools of light cast on the floor around each lit chevron, soft in soft styles and crisp in flat ones.',
  params: { rowX: 5.4, rowY: 2.18, pitch: 1.8, count: 5, ax: 0.34, arm: 0.86, pool: 0.43, reach: 1.23,
    start: 0.14, sweep: 0.85, hold: 0.6, tail: 0.26 },
  thin: '',
  glsl: `${rowGlsl}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_rowX, uv.y * p_rowY);
  if (EDGE < 0.2) {
    vec3 cell = chevronCell(q, p_pitch, p_count);
    float lit = chevronLit(cell.z, p_start, p_sweep, p_hold, p_tail, p_count);
    float live = step(0.5, lit);
    float thin = max(lit, 0.001);
    float sd = chevronSd(cell.xy, p_ax, p_arm);
    float outer = sd - p_pool * thin;
    float mid = sd - (p_pool - 0.085) * thin;
    float inner = sd - p_pool * 0.45 * thin;
    vec3 col = mix(c1, c0, fillw(mid, 0.16));
    col = mix(col, c2, fillw(inner, 0.16));
    return vec4(col, fillw(outer, 0.14) * live);
  }
  float u = q.x / p_pitch + (p_count - 1.0) * 0.5;
  float raw = floor(u);
  float kA = clamp(raw, 0.0, p_count - 1.0);
  float kB = clamp(raw + 1.0, 0.0, p_count - 1.0);
  vec3 cA = chevronAt(q, kA, p_pitch, p_count);
  vec3 cB = chevronAt(q, kB, p_pitch, p_count);
  float dup = step(0.5, abs(kB - kA));
  float sdA = chevronSd(cA.xy, p_ax, p_arm);
  float sdB = chevronSd(cB.xy, p_ax, p_arm);
  float litA = chevronLit(kA, p_start, p_sweep, p_hold, p_tail, p_count);
  float litB = chevronLit(kB, p_start, p_sweep, p_hold, p_tail, p_count);
  float wA = clamp(1.0 - sdA / p_reach, 0.0, 1.0) * litA;
  float wB = clamp(1.0 - sdB / p_reach, 0.0, 1.0) * litB * dup;
  float f = max(wA, wB);
  vec3 col = mix(c1, c0, smoothstep(0.05, 0.82, f));
  col = mix(col, c2, smoothstep(0.72, 1.0, f));
  float edge = (1.0 - smoothstep(0.94, 1.0, max(abs(uv.x), abs(uv.y))));
  return vec4(col, (pow(max(wA, 0.0), 1.6) + pow(max(wB, 0.0), 1.6)) * edge);
}`,
});
