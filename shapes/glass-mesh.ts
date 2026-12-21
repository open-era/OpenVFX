import { defineShape } from '../core/define.ts';

/** A round metal outlet rim holding a diamond wire sieve, with one bright gleam circling the rim each period. */
export const glassMesh = defineShape({
  name: 'glass-mesh',
  about: 'A round metal outlet rim framing a diamond wire sieve, with a bright gleam circling the rim.',
  params: { cells: 9, wire: 0.052, rim: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float gleam = pow(max(0.0, cos(ang - 6.2831853 * U)), 12.0);
  float outer = 0.95;
  float rw = 0.055 + 0.075 * p_rim;
  float mid = outer - rw * 0.5;
  float inner = outer - rw;
  float dRim = abs(r - mid) - rw * 0.5;
  // Rolled metal rim: lit from the upper left, darker at both edges, with a gleam travelling round it.
  vec3 steel = mix(c1, c0, clamp(0.42 + 0.5 * (uv.x * 0.45 - uv.y * 0.75), 0.0, 1.0));
  steel = mix(steel, c1 * 0.5, smoothstep(0.55, 1.0, abs(r - mid) / max(rw * 0.5, 1e-4)));
  steel = mix(steel, c2, 0.1 + 0.78 * gleam);
  // Diamond wire grid clipped inside the rim.
  float sp = inner * 2.0 / max(p_cells, 1.0);
  vec2 g = vec2(uv.x + uv.y, uv.x - uv.y) * 0.70710678;
  vec2 cell = abs(fract(g / sp + 0.5) - 0.5) * sp;
  float dWire = max(min(cell.x, cell.y) - p_wire * 0.5, r - (inner + 0.015));
  float wireGleam = pow(max(0.0, cos(ang - 6.2831853 * (U - 0.08))), 10.0);
  vec3 wire = mix(c1, c0, 0.22 + 0.3 * (uv.y * 0.5 + 0.5));
  wire = mix(wire, c2, 0.65 * wireGleam);
  vec4 rimOut = vec4(inked(steel, dRim), fill(dRim));
  float aWire = fillw(dWire, max(p_wire, 0.02));
  vec3 col = mix(wire, rimOut.rgb, rimOut.a);
  return vec4(col, max(aWire, rimOut.a));
}`,
});
