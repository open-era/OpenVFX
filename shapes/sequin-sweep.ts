import { defineShape } from '../core/define.ts';

// Two registered passes: the punched foil and the light reflected back from its facets.
export const foilRows = defineShape({
  name: 'sequin-foil-rows',
  about: 'Staggered rows of cupped, pierced foil discs with a raked reflection across their faces.',
  params: { columns: 11, rows: 6, pitch: 0.16, drape: 0.06, seed: 1, front: 0, slant: 0.38,
    beam: 0.32, aperture: 0.17, open: 1, reflection: 0, xCenter: 0, xHalf: 1, xMin: -2, xMax: 2 },
  glsl: `vec4 shape(vec2 uv) {
  float ux = p_xCenter + uv.x * p_xHalf;
  float wave = p_drape * sin(4.2 * ux + p_seed);
  vec2 grid = vec2(ux, (uv.y - wave) / 0.88) / p_pitch;
  float row = floor(grid.y + p_rows * 0.5);
  float count = p_columns - mod(row, 2.0);
  float col = floor(grid.x + count * 0.5);
  if (row < 0.0 || row >= p_rows || col < 0.0 || col >= count) return vec4(c0, 0.0);
  vec2 cell = vec2(col + 0.5 - count * 0.5, row + 0.5 - p_rows * 0.5);
  vec2 centre = cell * p_pitch * vec2(1.0, 0.88);
  centre.y += p_drape * sin(4.2 * centre.x + p_seed);
  if (centre.x < p_xMin || centre.x >= p_xMax) return vec4(c0, 0.0);
  float tip = hash21(cell + vec2(p_seed, 3.7));
  float turn = hash21(cell.yx - vec2(2.9, p_seed));
  float reveal = smoothstep(0.0, 0.78, p_open - 0.2 * turn);
  if (reveal < 0.015) return vec4(c0, 0.0);
  float radius = (0.445 + 0.043 * tip) * reveal;
  vec2 q = (grid - cell) / radius;
  q.y *= 1.03 + 0.12 * turn;
  float r = length(q);
  float hole = length(q - vec2(0.0, 0.29)) - p_aperture;
  float edge = max(r - 1.0, -hole);
  float unit = p_pitch * radius;
  float mask = fillw(edge * unit, unit);
  vec2 axis = vec2(cos(5.4 * turn), sin(5.4 * turn));
  float plane = dot(q, axis);
  float facet = smoothstep(-0.12, 0.12, plane + 0.29 * abs(dot(q, vec2(-axis.y, axis.x))));
  float rim = smoothstep(0.76, 0.86, r);
  float facing = 0.5 + 0.5 * dot(q, vec2(-0.6, 0.8));
  float offset = centre.x - p_slant * centre.y - p_front + (tip - 0.5) * p_pitch * 0.74;
  float beam = 1.0 - smoothstep(0.06, 1.18, abs(offset) / p_beam);
  if (p_reflection < 0.5) {
    vec3 foil = mix(c1, c0, 0.06 + 0.68 * facet + 0.16 * turn);
    foil = mix(foil, c2, (0.14 + 0.39 * tip) * (1.0 - facet));
    foil *= 0.44 + 0.23 * tip + 0.24 * facing;
    foil = mix(foil, mix(c1, c2, turn), rim * facing * 0.78);
    return vec4(inked(foil, edge * 0.42), mask);
  }
  // Each tilted cup throws its own narrower stripe back through the wider pool.
  float line = abs(plane * 0.48 + offset / p_beam);
  float flash = 1.0 - smoothstep(0.05, 0.42, line);
  float hot = max(flash, rim * facing) * beam;
  vec3 shine = mix(c0, c1, 0.28 + 0.65 * facet);
  shine = mix(shine, c2, clamp(hot * 1.3 + 0.16 * beam, 0.0, 1.0));
  float cover = beam * (0.83 + 0.17 * flash);
  // A core darkened for a pale backdrop needs a solid reflection, not an additive wash.
  float contrast = 1.0 - smoothstep(0.26, 0.68, 0.3 * c2.r + 0.55 * c2.g + 0.15 * c2.b);
  shine = mix(shine, c2 * 0.36, contrast * beam);
  float glint = (1.0 - smoothstep(0.07, 0.21, line)) * beam;
  shine = mix(shine, (c0 + c1) * 1.8, contrast * glint);
  if (EDGE <= 0.2) cover = step(0.37, cover + 0.11 * facet);
  return vec4(shine, mask * cover);
}`,
});

export const foilStar = defineShape({
  name: 'sequin-star',
  about: 'A sharp four-point catch with a small luminous centre.',
  params: { waist: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) * vec2(1.24, 1.0);
  float ray = max(q.x, q.y);
  float d = min(q.x, q.y) - p_waist * pow(max(0.0, 1.0 - ray), 1.8);
  d = max(d, ray - 0.94);
  float a = max(fillw(d, 0.16), EDGE * 0.65 * halo(length(q), 0.45));
  return vec4(mix(c0, c1, smoothstep(0.1, 0.67, ray)), a);
}`,
});
