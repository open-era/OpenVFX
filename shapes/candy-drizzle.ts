import { defineShape } from '../core/define.ts';

/**
 * Landed candy pieces scattered on the floor: little rods and beads in the three layer colours, thinned toward the
 * rim of the footprint. A hashed cell grid draws at most one piece per cell so no loop is needed.
 */
export const candyScatter = defineShape({
  name: 'candy-scatter',
  about: 'A scatter of tiny landed candy pieces and beads over a floor patch, thinning toward its rim.',
  params: { seed: 0, pieces: 0.62, size: 0.05, cell: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  // Round coordinates on the floor: one unit is the quad's half-height, so pieces stay round in the scene.
  vec2 q = uv * vec2(ASPECT, 1.0);
  // Hashed cell grid; wrap the cell before hashing so precision holds on every GPU.
  vec2 g = q / max(p_cell, 0.01) + vec2(p_seed * 23.1, p_seed * 41.7);
  vec2 cell = floor(g);
  vec2 cc = mod(cell, 32.0) + vec2(p_seed * 13.7, p_seed * 29.3);
  vec2 c = (fract(g) - 0.5) * p_cell;
  float h0 = hash21(cc + 1.7);
  float h1 = hash21(cc + 7.3);
  float h2 = hash21(cc + 13.9);
  float h3 = hash21(cc + 21.1);
  float h4 = hash21(cc + 33.7);
  // Thin out toward the rim of the footprint and keep clear of the quad border.
  float rim = 1.0 - 0.6 * smoothstep(0.16, 0.94, length(uv));
  float border = 1.0 - smoothstep(0.84, 0.99, max(abs(uv.x), abs(uv.y)));
  float presence = step(h0, p_pieces * rim * border);
  // Offset inside the cell, kept away from the cell edge so a piece is never cut by a cell boundary.
  vec2 d = c - (vec2(h1, h2) - 0.5) * p_cell * 0.3;
  // A little rod (sprinkle) or a round bead, chosen per cell.
  float a = h3 * 6.2831853;
  vec2 dir = vec2(cos(a), sin(a));
  float halfLen = p_size * (0.5 + 0.42 * h4);
  float rad = p_size * (0.17 + 0.11 * h2);
  float along = clamp(dot(d, dir), -halfLen, halfLen);
  float dRod = length(d - dir * along) - rad;
  float dBead = length(d) - rad * 1.65;
  float dP = mix(dBead, dRod, step(0.44, h4));
  // To uv units so the theme's edge softness and pixel snapping work at the quad's scale.
  float dUv = dP / max(ASPECT, 1.0);
  float s = clamp(p_size * 0.45 / max(ASPECT, 1.0), 0.012, 0.12);
  float pick = hash21(cc + 51.3);
  vec3 col = mix(mix(c0, c1, step(0.36, pick)), c2, step(0.68, pick));
  return vec4(col, fillw(dUv, s) * presence);
}`,
});
