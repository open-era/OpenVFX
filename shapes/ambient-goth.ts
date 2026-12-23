// Shapes for the club haze: a rig of narrow beams that sweep, and the outlines of dancers they pick out.
// Both read the same four numbers (count, angle, width, sweeps), so the dancers are lit exactly where the beams are.
import { defineShape } from '../core/define.ts';

/** One hash from a small number. */
const HASH = `float hsh(float n) { return fract(sin(n * 91.3458) * 47453.5453); }`;

/**
 * The rig: beam i hangs from the top edge, leans toward the middle and swings by `angle` radians, once per period
 * for each of `sweeps` (whole numbers, so the loop closes). x, y: the source; z, w: the direction.
 */
const RAY = `vec4 beamRay(float i) {
  float n = max(p_count, 1.0);
  float x = ((i + 0.5) / n * 2.0 - 1.0) * 0.86;
  float side = mod(i, 2.0) * 2.0 - 1.0;
  float a = -x * 0.3 + p_angle * side * sin(6.2831853 * (U * p_sweeps + hsh(i + 1.7)));
  return vec4(x, 1.08, sin(a), -cos(a));
}
float beamHalf(float along) { return p_width * (0.008 + 0.018 * max(along, 0.0)); }`;

/** How much of a point the beams touch, 0..1; r widens a beam to the size of what it lights. */
const LIT = `float beamLit(vec2 q, float r) {
  float best = 0.0;
  for (int k = 0; k < 6; k++) {
    float i = float(k);
    vec4 ray = beamRay(i);
    vec2 v = q - ray.xy;
    float along = dot(v, ray.zw);
    float perp = v.x * ray.w - v.y * ray.z;
    float hw = beamHalf(along);
    float on = step(i + 0.5, p_count) * step(0.0, along);
    best = max(best, on * (1.0 - smoothstep(hw * 0.5, hw * 2.2 + r, abs(perp))));
  }
  return best;
}`;

/** Narrow white beams from a rig above, brighter toward the floor where the haze is thick. */
export const clubBeams = defineShape({
  name: 'club-beams',
  about: 'Narrow beams hanging from the top edge of the quad and sweeping, in c0 along the axis and c1 at the edge.',
  params: { count: 4, angle: 0.35, width: 1, sweeps: 1, floor: -0.58 },
  glsl: `${HASH}
${RAY}
${LIT}
vec4 shape(vec2 uv) {
  vec3 col = vec3(0.0);
  float sum = 0.0;
  float cover = 0.0;
  float solidTheme = 1.0 - step(0.2, EDGE);
  for (int k = 0; k < 6; k++) {
    float i = float(k);
    vec4 ray = beamRay(i);
    vec2 v = uv - ray.xy;
    float along = dot(v, ray.zw);
    float perp = v.x * ray.w - v.y * ray.z;
    float hw = max(beamHalf(along), 0.75 * PIXEL);
    float d = abs(perp) - hw;
    float end = p_floor - 0.06 * hsh(i + 5.3);
    float inside = fillw(-along, 0.05) * fillw(end - uv.y, 0.05);
    float haze = mix(0.35, 1.0, smoothstep(0.9, end, uv.y));
    float shimmer = 0.78 + 0.22 * sin(6.2831853 * (U * 2.0 + along * 1.4 + hsh(i)));
    float body = fillw(d, 0.03);
    float bloom = EDGE * 0.45 * halo(max(d, 0.0), hw * 3.0 + 0.03);
    float edgeFade = (1.0 - smoothstep(0.8, 1.0, uv.y)) * (1.0 - smoothstep(0.82, 0.98, abs(uv.x)));
    float a = max(body, bloom) * edgeFade * inside * mix(haze * shimmer, 1.0, solidTheme) * step(i + 0.5, p_count);
    float core = 1.0 - clamp(abs(perp) / hw, 0.0, 1.0);
    col += mix(c1, c0, core * core) * a;
    sum += a;
    cover = max(cover, a);
  }
  return vec4(col / max(sum, 0.0001), cover);
}`,
});

/** Distance to a line segment. */
const SEG = `float seg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  return length(pa - ba * clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0));
}`;

/** Outlines of dancers on the floor, drawn only where a beam touches them. */
export const dancerOutlines = defineShape({
  name: 'dancer-outlines',
  about: 'Head-and-shoulder outlines of dancers with raised arms, drawn in c0 where the beams of club-beams touch them; c1 tints their inside.',
  params: { count: 4, angle: 0.35, width: 1, sweeps: 1, dancers: 5, size: 1, sway: 1, line: 1 },
  glsl: `${HASH}
${RAY}
${LIT}
${SEG}
vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  float hit = 0.0;
  float line = 0.0;
  float body = 0.0;
  for (int k = 0; k < 8; k++) {
    float i = float(k);
    float on = step(i + 0.5, p_dancers);
    float z = hsh(i + 9.0);
    float x0 = ((i + 0.5) / max(p_dancers, 1.0) * 2.0 - 1.0) * 0.8 + (hsh(i + 3.0) - 0.5) * 0.1;
    float h = 0.3 * p_size * mix(0.78, 1.08, z);
    float feet = mix(-0.3, -0.66, z);
    float beat = sin(6.2831853 * (U * (1.0 + mod(i, 2.0)) + hsh(i + 6.0)));
    float x = x0 + 0.02 * p_sway * beat;
    float y = feet + 0.015 * p_sway * abs(beat);
    float arm = 0.2 * h * (1.0 + 0.5 * p_sway * beat);
    float dHead = length(uv - vec2(x, y + h * 0.88)) - h * 0.1;
    float dBody = seg(uv, vec2(x, y + h * 0.1), vec2(x, y + h * 0.62)) - h * 0.1;
    float dArmL = seg(uv, vec2(x - h * 0.08, y + h * 0.6), vec2(x - h * 0.24, y + h * 0.9 + arm)) - h * 0.035;
    float dArmR = seg(uv, vec2(x + h * 0.08, y + h * 0.6), vec2(x + h * 0.24, y + h * 0.9 - arm)) - h * 0.035;
    float d = min(min(dHead, dBody), min(dArmL, dArmR));
    float lit = beamLit(vec2(x, y + h * 0.5), h * 0.3);
    float vis = on * mix(step(0.35, lit), mix(0.12, 1.0, lit), soft);
    float lw = max(0.006 * p_line * (1.0 + 0.8 * (1.0 - soft)), 0.75 * PIXEL);
    line = max(line, vis * stroke(d, lw));
    body = max(body, vis * fillw(d, 0.04) * soft * 0.22 * lit);
    hit = max(hit, vis);
  }
  float a = max(line, body);
  return vec4(mix(c1, c0, line), a * step(0.01, hit));
}`,
});
