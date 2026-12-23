// A hanging punched tin can with rolled rims, a wire bail handle and luminous cutouts (a concave four-point star
// and two round holes). Drawn in uv -1..1 with y up; the effect swings it about its handle and drives `lit`, `gleam`
// and `flare` so warm light spills over the metal as it sways and dips on each footstep.
import { defineShape } from '../core/define.ts';

export const tinCan = defineShape({
  name: 'tin-can',
  about: 'A hanging tapered tin can with rolled top and bottom rims, a wire bail handle with lugs, two pressed ribs, glowing punched cutouts (a four-point star and two round holes), a rolling metallic sheen and warm light spill around the cutouts.',
  params: {
    /** How strongly the light inside the tin glows and spills over the metal; 0 is an unlit tin. */
    lit: 1,
    /** Where the rolling metallic sheen sits across the can, -1 (left) to 1 (right). */
    gleam: 0,
    /** A brief boost from a footstep hit: brightens the cutouts and the spill around them, 0 to 1. */
    flare: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float heat = clamp(p_lit * (0.75 + 0.5 * p_flare), 0.0, 2.0);

  // Tapered can wall with softly rounded corners.
  float ty = clamp((uv.y + 0.72) / 1.20, 0.0, 1.0);
  float hw = mix(0.47, 0.53, ty);
  vec2 bq = vec2(abs(uv.x) - (hw - 0.07), abs(uv.y + 0.12) - 0.53);
  float dBody = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - 0.07;

  // Rolled rims at the open top and the base.
  float dTopRim = length(vec2(max(abs(uv.x) - 0.47, 0.0), uv.y - 0.46)) - 0.062;
  float dBotRim = length(vec2(max(abs(uv.x) - 0.42, 0.0), uv.y + 0.70)) - 0.058;

  // Wire bail handle arching over the top, with a lug at each end.
  vec2 hp = uv - vec2(0.0, 0.46);
  float dHandle = max(abs(length(hp) - 0.46) - 0.044, -hp.y);
  float dLugs = length(vec2(abs(uv.x) - 0.46, uv.y - 0.47)) - 0.062;

  // Punched cutouts that glow from the light inside: a concave four-point star and two round holes.
  vec2 wp = uv - vec2(0.0, -0.10);
  float dStar = (pow(abs(wp.x) / 0.235, 0.68) + pow(abs(wp.y) / 0.285, 0.68) - 1.0) * 0.22;
  float dDots = length(vec2(abs(uv.x) - 0.36, uv.y + 0.10)) - 0.041;
  float dHole = min(dStar, dDots);

  float dMetal = min(min(dBody, dTopRim), min(dBotRim, min(dHandle, dLugs)));

  // Metal wall shading: deeper at the sides, warmer toward the light inside.
  float side = clamp(abs(uv.x) / 0.53, 0.0, 1.0);
  float up = clamp((uv.y + 0.12) / 0.60, 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(0.58 - 0.5 * side * side + 0.22 * up, 0.0, 1.0));

  // Horizontal ribs pressed into the wall.
  float rib = max(stroke(uv.y - 0.33, 0.016), stroke(uv.y + 0.44, 0.016));
  col = mix(col, c1, 0.6 * rib);

  // Rolling sheen across the curved metal.
  float sheen = exp(-pow(abs((uv.x - p_gleam * 0.62 + 0.14 * uv.y) / 0.105), 2.0));
  col = mix(col, mix(c0, c2, 0.5), 0.5 * sheen);

  // Warm spill from the cutouts lights the metal around them.
  float spill = halo(max(dHole, 0.0), 0.3 + 0.12 * clamp(heat, 0.0, 1.0));
  col = mix(col, c2, clamp(spill * (0.18 + 0.42 * heat), 0.0, 0.8));

  // Rims and handle pick up the hot light along their edges.
  float rimA = fillw(min(dTopRim, dBotRim), 0.16);
  float wireA = fillw(min(dHandle, dLugs), 0.16) * (1.0 - rimA);
  vec3 rimCol = mix(c0, c2, clamp(0.3 + 0.38 * heat, 0.0, 1.0));
  vec3 wireCol = mix(c1, c0, 0.28);
  col = mix(col, rimCol, rimA);
  col = mix(col, wireCol, wireA);

  // Luminous cutout windows, set off by a darker pressed lip so they still read in flat themes.
  vec3 holeCol = mix(c1, c2, clamp(0.3 + 0.7 * heat, 0.0, 1.0));
  float metalA = fill(dMetal);
  float holeA = fillw(dHole, 0.16);
  float lipA = clamp(fillw(dHole - 0.055, 0.18) - holeA, 0.0, 1.0);
  col = mix(col, c1, 0.8 * lipA);
  vec3 outCol = mix(inked(col, dMetal), holeCol, holeA);
  return vec4(outCol, max(metalA, holeA));
}`,
});
