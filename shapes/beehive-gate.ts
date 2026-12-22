import { defineShape } from '../core/define.ts';

// The dark arched mouth of a beehive: a hollow doorway with a lit inner lip and faint comb rings down its throat.
// Painted with c0 (shaded throat), c1 (warm lip) and c2 (comb rings), all roles a recolour reaches.
export const hiveDoor = defineShape({
  name: 'hive-door',
  about: 'The dark arched mouth of a hive, deepest down its throat with a honey-lit inner lip.',
  params: { arch: 0.9, lip: 0.28, bottom: 0.92 },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x);
  float dRect = max(max(ax - p_arch, uv.y - 0.02), -uv.y - p_bottom);
  float dTop = length(vec2(uv.x, uv.y - 0.02)) - p_arch;
  float d = min(dRect, dTop);
  float inside = fill(d);
  float band = 1.0 - smoothstep(0.0, p_lip, -d);
  float solid = 1.0 - step(0.2, EDGE);
  float lipK = mix(band, step(0.5, band), solid);
  vec3 col = mix(c0 * 0.42, c1, clamp(lipK * 0.86, 0.0, 1.0));
  col = mix(col, c2, 0.10 * mix(band, 0.0, solid));
  return vec4(inked(col, d), inside);
}`,
});

// The flash at a hive entrance on rejection: a hexagonal honeycomb panel filled with light, cell rims bright, and
// a bold denied cross drawn across it in the hot centre colour c2. c0 body, c1 cell rims, c2 flash and cross.
// In soft themes the panel glows and blooms; in flat themes it is a solid inked hexagon with crisp rims and cross.
export const honeycombGate = defineShape({
  name: 'beehive-gate',
  about: 'A glowing hexagonal honeycomb door panel flashing with a bold denied cross across its face.',
  params: { cells: 1.8, rim: 0.038, bar: 0.13, power: 1, bloom: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x);
  float ay = abs(uv.y);
  float hd = max(ax, 0.5 * ax + 0.8660254 * ay);
  float dPanel = hd - 0.78;
  if (dPanel > 0.3) return vec4(0.0);
  float edgeMask = 1.0 - smoothstep(0.9, 0.995, max(ax, ay));
  // Pointy-top honeycomb lattice: nearest of two interleaved rectangular sublattices.
  float span = (p_cells + 0.5) * 1.7320508 + 0.42;
  vec2 pt = uv * span;
  vec2 grid = vec2(1.7320508, 3.0);
  vec2 pa = mod(pt + grid * 0.5, grid) - grid * 0.5;
  vec2 pb = pt - vec2(0.8660254, 1.5);
  vec2 pb2 = mod(pb + grid * 0.5, grid) - grid * 0.5;
  vec2 h = dot(pa, pa) < dot(pb2, pb2) ? pa : pb2;
  float hexd = max(abs(h.x), 0.5 * abs(h.x) + 0.8660254 * abs(h.y));
  float dRim = (hexd - 0.8660254) / span;
  float rimLine = stroke(dRim, p_rim);
  // Bold denied cross: two diagonal bars through the centre, trimmed inside the hexagon.
  float diag = min(abs(uv.x - uv.y), abs(uv.x + uv.y)) * 0.70710678;
  float dCross = max(diag - p_bar, dPanel + 0.07);
  float crossCov = fillw(dCross, 0.14);
  float core = clamp(1.0 - hd / 0.78, 0.0, 1.0);
  float pulse = clamp(p_power, 0.0, 1.0);
  float panel = fillw(dPanel, 0.85);
  float rimIn = max(rimLine, stroke(dPanel + 0.04, 0.026)) * step(dPanel, -0.015);
  float solid = step(EDGE, 0.2);
  float hot = smoothstep(0.38, 0.98, core) * (0.08 + 0.2 * pulse);
  vec3 softCol = mix(c0, c2, hot);
  softCol = mix(softCol, c1, clamp(rimIn, 0.0, 1.0));
  softCol = mix(softCol, c2, clamp(crossCov + 0.26 * halo(max(dCross, 0.0), 0.07) * pulse, 0.0, 1.0));
  vec3 flatCol = mix(mix(c0, c1, step(0.5, rimIn)), c2, step(0.5, crossCov));
  vec3 col = mix(softCol, flatCol, solid);
  col = inked(col, dPanel);
  float glow = EDGE * 0.45 * p_bloom * pulse * max(halo(max(dPanel, 0.0), 0.17), 0.55 * halo(abs(dPanel), 0.09) * panel);
  float baseA = panel * mix(0.86 + 0.14 * pulse, 1.0, solid);
  return vec4(col, clamp(max(baseA, glow), 0.0, 1.0) * edgeMask);
}`,
});
