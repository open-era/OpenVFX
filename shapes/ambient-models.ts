// Shapes for a model railway bend lit by headlamps: the curved track with glossy rails, and a lamp's beam.
// Everything here is measured in the effect's units (through SIZE, the quad's half-size), so a bend keeps its real
// radius whatever the size of the quad round it.
import { defineShape } from '../core/define.ts';

/**
 * A bend of track: two rails and the sleepers between them, on a circle round a centre of curvature at (0, cy) in units
 * from the quad's middle. The bend is `bend` radians wide, symmetrical about 12 o'clock, and a headlamp runs round it
 * clockwise (left to right over the top). Up to three lamps are given by their angle and strength (`a0` and `e0` and so
 * on); the rails ahead of each lamp, out to `reach`, flash with its light. c0 is the rails, c1 their sheen and c2 the
 * sleepers.
 */
export const trackBend = defineShape({
  name: 'track-bend',
  about: 'A curved model railway: two rails and sleepers round a centre, with a sheen on the rails ahead of up to three lamps.',
  params: {
    radius: 1.6, gauge: 0.5, cy: -1.5, bend: 1.7, ties: 14, rail: 0.05, reach: 0.7, sheen: 1,
    a0: 0, e0: 0, a1: 0, e1: 0, a2: 0, e2: 0, solid: 0, zoom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  // zoom follows the layer's own size curve (grow open, shut), so the track scales with its quad and is never cut off by it.
  float S = SIZE.x / max(p_zoom, 0.02);
  vec2 q = uv * S - vec2(0.0, p_cy);
  float r = length(q);
  float a = atan(q.y, q.x);
  float aS = 1.5707963 + 0.5 * p_bend;
  float aE = 1.5707963 - 0.5 * p_bend;
  float ac = clamp(a, aE, aS);
  vec2 dir = vec2(cos(ac), sin(ac));
  float pw = max(p_rail, 1.5 * PIXEL * S);
  float dIn = length(q - (p_radius - 0.5 * p_gauge) * dir) - 0.5 * pw;
  float dOut = length(q - (p_radius + 0.5 * p_gauge) * dir) - 0.5 * pw;
  float dRail = min(dIn, dOut);
  // Sleepers: evenly spaced across the track, the first and the last at the ends of the bend.
  float n = max(floor(p_ties + 0.5), 2.0);
  float step1 = p_bend / (n - 1.0);
  float k = clamp(floor((aS - a) / step1 + 0.5), 0.0, n - 1.0);
  float at = aS - k * step1;
  float tw = max(0.5 * p_rail * 1.3, 1.5 * PIXEL * S);
  float dTie = max(abs(r - p_radius) - 0.5 * p_gauge * 1.3, abs(r * sin(a - at)) - tw);
  // Light on the rails: ahead of each lamp (clockwise means a falling angle) it fades over 'reach' units of track.
  float lit = 0.0;
  float reach = max(p_reach, 0.05);
  float ds0 = (p_a0 - ac) * p_radius;
  float ds1 = (p_a1 - ac) * p_radius;
  float ds2 = (p_a2 - ac) * p_radius;
  lit += p_e0 * step(0.0, ds0) * exp(-ds0 / reach);
  lit += p_e1 * step(0.0, ds1) * exp(-ds1 / reach);
  lit += p_e2 * step(0.0, ds2) * exp(-ds2 / reach);
  lit = clamp(lit * p_sheen, 0.0, 1.0);
  float railA = fillw(dRail / S, 0.5 * pw / S);
  float bloom = EDGE * (0.25 + 0.6 * lit) * halo(max(dRail, 0.0) / S, 0.05 + 0.5 * pw / S);
  float tieA = fillw(dTie / S, tw / S) * mix(0.85, 1.0, p_solid) * step(0.5, cos(a - at));
  vec3 railCol = mix(c0, c1, lit);
  vec3 tieCol = mix(c2, c1, 0.45 * lit);
  float a1 = max(railA, bloom);
  vec3 col = mix(tieCol, railCol, step(tieA, a1));
  return vec4(col, max(a1, tieA));
}`,
});

/** Unlit sleeper or rail-web slice beneath `trackBend` to give the railway bend real 3D height without extra sheen bloom. */
export const trackBase = defineShape({
  name: 'track-base',
  about: 'A lower unlit slice of curved model railway sleepers or rail webs for 3D depth.',
  params: {
    radius: 1.6, gauge: 0.5, cy: -1.5, bend: 1.7, ties: 14, rail: 0.05, part: 1, shade: 0.65, solid: 0, zoom: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float S = SIZE.x / max(p_zoom, 0.02);
  vec2 q = uv * S - vec2(0.0, p_cy);
  float r = length(q);
  float a = atan(q.y, q.x);
  float aS = 1.5707963 + 0.5 * p_bend;
  float aE = 1.5707963 - 0.5 * p_bend;
  float ac = clamp(a, aE, aS);
  vec2 dir = vec2(cos(ac), sin(ac));
  float pw = max(p_rail, 1.5 * PIXEL * S);
  float dIn = length(q - (p_radius - 0.5 * p_gauge) * dir) - 0.5 * pw;
  float dOut = length(q - (p_radius + 0.5 * p_gauge) * dir) - 0.5 * pw;
  float dRail = min(dIn, dOut);
  float n = max(floor(p_ties + 0.5), 2.0);
  float step1 = p_bend / (n - 1.0);
  float k = clamp(floor((aS - a) / step1 + 0.5), 0.0, n - 1.0);
  float at = aS - k * step1;
  float tw = max(0.5 * p_rail * 1.3, 1.5 * PIXEL * S);
  float dTie = max(abs(r - p_radius) - 0.5 * p_gauge * 1.3, abs(r * sin(a - at)) - tw);
  float showTies = step(p_part, 1.5);
  float showRails = step(1.5, p_part);
  float railA = fillw(dRail / S, 0.5 * pw / S) * showRails;
  float tieA = fillw(dTie / S, tw / S) * mix(0.85, 1.0, p_solid) * step(0.5, cos(a - at)) * showTies;
  vec3 col = mix(c2, c0, step(tieA, railA));
  return vec4(col * p_shade, max(railA, tieA));
}`,
});

/**
 * A lamp's beam: a wedge from the middle of the quad along +x, widening and fading with distance. Soft styles get a smooth
 * cone; flat styles (`solid` 1) have no see-through paint, so there it is the outline of the cone and its centre ray,
 * thinning out with distance. c0 is the beam, c1 its hot root.
 */
export const lampBeam = defineShape({
  name: 'lamp-beam',
  about: 'A cone of lamplight from the centre along +x: soft and fading, or as thin solid rays in flat styles.',
  params: { spread: 0.35, start: 0.03, power: 1.5, solid: 0, line: 0.035 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = abs(uv.y);
  float t = clamp(x, 0.0, 1.0);
  float half1 = p_start + p_spread * t;
  float inBeam = step(0.0, x);
  if (p_solid > 0.5) {
    float lw = max(p_line * (1.0 - t), 1.2 * PIXEL);
    float dEdge = abs(y - half1) - lw;
    float dMid = y - lw * 0.8;
    float d = min(dEdge, dMid);
    float gone = step(t, 0.97);
    return vec4(mix(c0, c1, 1.0 - t), fill(d) * inBeam * gone);
  }
  float s = y / half1;
  float cone = 1.0 - smoothstep(0.55, 1.0, s);
  float fade = pow(max(1.0 - t, 0.0), p_power);
  float root = (1.0 - smoothstep(0.0, 0.35, t));
  return vec4(mix(c0, c1, root * 0.8), cone * fade * inBeam * 0.55);
}`,
});
