// A floor grid drawn on the ground that shudders around a moving crate: the lines bend and twitch in a band around
// the crate's contact point, glow hot under it, leave a lit skid trail behind it, and a pressure ring runs outward
// across the floor. Ground coordinates are the quad's uv: x right, y away. Colours come from c0, c1 and c2 only.
import { defineShape } from '../core/define.ts';

/** Shared floor maths: grid spacing, edge mask, the shudder warp and the heat field around the crate. */
const FLOOR = `
// Grid lines sit at k / cgS() in uv, so cgS() is the number of cells across half the floor patch.
float cgS() { return max(p_cells * 0.5, 1.0); }
// Distance in uv to the nearest grid line along one axis.
float cgLineD(float c) {
  float s = cgS();
  return abs(fract(c * s + 0.5) - 0.5) / s;
}
// Soft square rim of the floor patch: lines are thinned to nothing before the quad edge so flat styles stay clean.
float cgEdge(vec2 uv) {
  return (1.0 - smoothstep(0.74, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.74, 0.96, abs(uv.y)));
}
// Localized bend and twitch of the floor around the crate; returns the offset added to uv before reading the grid.
vec2 cgWarp(vec2 uv) {
  float dx = uv.x - p_front;
  float rx = max(p_reach, 1e-3);
  float ry = rx * 1.32;
  float near = exp(-(dx * dx) / (rx * rx)) * exp(-(uv.y * uv.y) / (ry * ry));
  float lane = exp(-(dx * dx) / (rx * rx * 2.4)) * exp(-(uv.y * uv.y) / (ry * ry * 0.8));
  float zone = max(near, 0.7 * lane);
  float a = p_amp * p_shake * zone;
  float lineX = floor(uv.x * cgS() + 0.5);
  float lineY = floor(uv.y * cgS() + 0.5);
  float tr = T * 44.0 * p_rate;
  // Three frequencies per axis: a quick shiver over a slower kink, with a phase of its own per grid line.
  float jx = sin(uv.y * 19.0 + tr * 1.21 + lineX * 2.7 + SEED * 6.2831) * 0.55
           + sin(uv.y * 33.0 - tr * 0.83 + lineX * 1.3) * 0.30
           + sin(uv.y * 7.0 + tr * 0.47 + lineX * 4.1) * 0.15;
  float jy = sin(uv.x * 23.0 - tr * 1.13 + lineY * 2.3 + SEED * 6.2831) * 0.50
           + sin(uv.x * 13.0 + tr * 0.71 + lineY * 3.7) * 0.35
           + sin(uv.x * 5.0 - tr * 0.41 + lineY * 1.9) * 0.15;
  // The lines are also shoved a little ahead of the crate as its weight presses down on them.
  float shove = 0.6 * a;
  return vec2(a * jx * 0.72 + shove, a * jy * 0.72);
}
// How hot the floor is at uv: under the crate, on the pressure ring, and along the skid trail behind it.
float cgHeat(vec2 uv) {
  float rx = max(p_reach, 1e-3);
  float r = length(vec2(uv.x - p_front, uv.y / 0.74));
  float contact = exp(-(r * r) / (rx * rx * 0.42));
  float ring = exp(-pow(abs((r - p_wave) / (rx * 0.62)), 2.0)) * smoothstep(0.0, 0.12, p_wave);
  float behind = p_front - uv.x;
  float trail = step(0.0, behind) * exp(-behind / max(p_trail, 1e-3)) * exp(-(uv.y * uv.y) / (rx * rx * 0.3));
  return clamp(clamp(contact * 1.08 + ring * 0.82 + trail * 0.78, 0.0, 1.5) * p_power, 0.0, 1.6);
}
`;

const LINE_PARAMS = {
  cells: 8, width: 0.016, front: 0, wave: 0, amp: 0.04, shake: 0, reach: 0.4, trail: 0.5, power: 1, on: 1, rate: 1, bloom: 1,
};
const NODE_PARAMS = {
  cells: 8, node: 0.03, front: 0, wave: 0, amp: 0.04, shake: 0, reach: 0.4, trail: 0.5, power: 1, on: 1, rate: 1, bloom: 1, spark: 0.6,
};

/** The grid lines on the floor, bending and lighting up around the moving crate. */
export const crateGridLines = defineShape({
  name: 'crate-grid-lines',
  about: 'A floor grid whose lines shudder and light up around a sliding crate, with a hot contact patch and a skid trail.',
  params: LINE_PARAMS,
  glsl: `${FLOOR}
vec4 shape(vec2 uv) {
  float edge = cgEdge(uv);
  vec2 q = uv + cgWarp(uv);
  float dX = cgLineD(q.x);
  float dY = cgLineD(q.y);
  float s = cgS();
  float idX = floor(q.x * s + 0.5);
  float idY = floor(q.y * s + 0.5);
  float major = dX < dY ? 1.0 - step(0.5, mod(abs(idX), 2.0)) : 1.0 - step(0.5, mod(abs(idY), 2.0));
  float d = min(dX, dY);
  float hot = cgHeat(uv);
  float wl = p_width * (0.82 + 0.44 * major) * (0.62 + 0.95 * hot) * edge * p_on;
  float vis = step(0.25 * p_width, wl);
  float line = stroke(d, wl) * vis;
  float soft = smoothstep(0.18, 0.55, EDGE);
  float glow = soft * 0.34 * p_bloom * halo(d, 0.04 + 0.055 * hot) * (0.2 + 0.8 * min(hot, 1.0)) * edge * p_on;
  vec3 col = mix(mix(c0, c1, major), c2, clamp(hot * 0.7 - 0.1, 0.0, 1.0));
  return vec4(col, max(line, glow));
}`,
});

/** The crossings of the floor grid: they twitch with the lines and flare near the crate. */
export const crateGridNodes = defineShape({
  name: 'crate-grid-nodes',
  about: 'The grid crossings of a jittering floor: small marks that flare under a sliding crate and twinkle in its wake.',
  params: NODE_PARAMS,
  glsl: `${FLOOR}
vec4 shape(vec2 uv) {
  float edge = cgEdge(uv);
  vec2 q = uv + cgWarp(uv);
  float s = cgS();
  vec2 g = q * s;
  vec2 cell = floor(g + 0.5);
  float d = length(g - cell) / s;
  float hot = cgHeat(uv);
  float id = hash21(cell + SEED * 17.0);
  float tw = pow(max(sin(T * (7.0 + 9.0 * p_rate) + id * 6.2831), 0.0), 3.0);
  float lift = clamp(hot * 0.62 + tw * p_spark * (0.18 + 0.42 * hot), 0.0, 1.2);
  float rn = p_node * (0.45 + 0.58 * lift) * edge * p_on;
  float body = fillw(d - rn, 0.24) * step(0.25 * p_node, rn);
  float soft = smoothstep(0.18, 0.55, EDGE);
  float glow = soft * 0.42 * p_bloom * halo(max(d - rn, 0.0), 0.05 + 0.035 * lift) * clamp(0.15 + 0.85 * lift, 0.0, 1.0) * edge * p_on;
  vec3 col = mix(c0, c1, clamp(lift, 0.0, 1.0));
  col = mix(col, c2, clamp(hot * 0.9 - 0.4, 0.0, 0.8));
  return vec4(col, max(body, glow));
}`,
});

/** The contact pressure on the floor under the crate: a hot pool and rings travelling outward. */
export const cratePressure = defineShape({
  name: 'crate-pressure',
  about: 'A hot contact pool with expanding ripple rings on the floor beneath a pushed crate.',
  params: { pool: 0.44, ringW: 0.07, phase: 0, on: 1, heat: 1, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float soft = smoothstep(0.18, 0.55, EDGE);
  float on = step(0.001, p_on);
  float strength = clamp(0.35 + 0.65 * p_heat, 0.0, 1.0);
  // Contact pool under the crate.
  float poolR = p_pool * (0.68 + 0.32 * p_heat) * p_on;
  float pd = r - poolR;
  float poolFill = fill(pd) * on;
  float poolGlow = soft * 0.36 * p_bloom * halo(max(pd, 0.0), 0.26) * clamp(0.35 + 0.65 * p_heat, 0.0, 1.0) * on;
  vec3 pcol = mix(c0, c2, clamp(1.0 - r / max(poolR, 1e-3), 0.0, 1.0) * clamp(p_heat, 0.0, 1.0));
  float pa = max(poolFill, poolGlow);
  // Three staggered rings expand from the contact point and thin out as they travel.
  float ringA = 0.0;
  vec3 ringCol = c1;
  for (int i = 0; i < 3; i++) {
    float rr = fract(p_phase + float(i) / 3.0) * 0.92 + 0.04;
    float life = min(rr / 0.12, 1.0) * (1.0 - smoothstep(0.52, 0.92, rr));
    float rw = p_ringW * (0.42 + 0.58 * (1.0 - rr)) * life * p_on * strength;
    float rd = r - rr;
    float vis = step(0.25 * p_ringW * strength, rw);
    float line = stroke(rd, rw) * vis;
    float glow = soft * 0.32 * p_bloom * halo(max(abs(rd) - rw, 0.0), rw * 2.4 + 0.02) * life * p_on * strength;
    float a = max(line, glow);
    if (a > ringA) {
      ringA = a;
      ringCol = mix(c1, c2, clamp((1.0 - rr) * p_heat * 0.8 + p_heat * 0.25, 0.0, 1.0));
    }
  }
  if (ringA > pa) return vec4(ringCol, ringA);
  return vec4(pcol, pa);
}`,
});
