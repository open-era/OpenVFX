import { defineShape } from '../core/define.ts';

// The tile centres, dirt in the seams and film of rinse water share one footprint.
const patch = `
float poolBorder(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.9, 0.9 - 0.9 / p_columns) + 0.036;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.036;
}
vec2 poolGrid(vec2 uv) {
  return (uv + vec2(0.9, 0.9 - 0.9 / p_columns)) * (p_columns / 1.8);
}`;

const edge = `
float poolEdge(vec2 uv) {
  float y = uv.y + p_salt;
  return uv.x - p_front - p_slant * uv.y + 0.126 * uv.y * uv.y
    + 0.028 * sin(11.0 * y) + 0.042 * (vnoise(vec2(y * 29.0, p_salt)) - 0.5);
}`;

export const poolGlaze = defineShape({
  name: 'pool-tile-glaze',
  about: 'Glazed ceramic squares with recessed mortar and a sloping window reflection.',
  params: { columns: 6, joint: 0.052, salt: 1 },
  glsl: `${patch}
vec4 shape(vec2 uv) {
  float rim = poolBorder(uv);
  vec2 grid = poolGrid(uv);
  vec2 tile = fract(grid) - 0.5;
  vec2 bevel = abs(tile) - (0.43 - p_joint);
  float d = length(max(bevel, 0.0)) + min(max(bevel.x, bevel.y), 0.0) - 0.07;
  float dye = hash21(floor(grid) + p_salt);
  float poolLight = 0.5 + 0.5 * sin(9.0 * uv.x + 13.0 * uv.y + 2.4 * sin(6.0 * uv.y + 4.0 * U) + p_salt);
  vec3 body = mix(c1, c0, 0.21 + 0.56 * dye + 0.12 * tile.y + 0.1 * poolLight);
  body *= 0.72 + 0.24 * dye + 0.1 * tile.y;
  float side = tile.y - tile.x;
  float lip = smoothstep(-0.085, -0.022, d);
  body *= 1.0 - 0.39 * lip;
  body = mix(body, c2, 0.68 * lip * smoothstep(0.03, 0.28, side));
  float pane = uv.x - 0.52 * uv.y + 0.045 * tile.x + 0.06 * dye;
  float shine = 1.0 - smoothstep(0.052, 0.085, abs(pane + 0.36));
  shine += 0.75 * (1.0 - smoothstep(0.01, 0.027, abs(pane + 0.21)));
  body = mix(body, c2, 0.52 * shine + 0.12 * smoothstep(0.1, 0.38, tile.y));
  vec3 grout = mix(c2, c0, 0.14) * (0.73 + 0.27 * smoothstep(0.0, p_joint, d));
  vec3 col = mix(grout, body, fillw(d * 1.8 / p_columns, 0.065));
  return vec4(inked(col, 2.4 * rim), fillw(rim, 0.12));
}`,
});

export const poolSludge = defineShape({
  name: 'pool-tile-sludge',
  about: 'Pitted mineral deposits and clumps of dirt caught in the grout ahead of the wipe.',
  params: { columns: 6, salt: 1, front: 0, slant: 0.28, soil: 0.68 },
  glsl: `${patch}${edge}
vec4 shape(vec2 uv) {
  vec2 q = uv + p_salt;
  vec2 cell = abs(fract(poolGrid(uv)) - 0.5);
  float seam = smoothstep(0.37, 0.49, max(cell.x, cell.y));
  float stain = 0.55 * vnoise(q * 5.4) + 0.3 * vnoise(q * 14.0) + 0.15 * vnoise(q * 39.0);
  float sand = hash21(floor(uv * 64.0) + p_salt);
  float deposit = stain + 0.21 * seam + 0.18 * (sand - 0.5);
  float d = max(poolBorder(uv), -poolEdge(uv));
  float holes = (0.61 - 0.52 * p_soil - deposit) * 0.16;
  vec3 mud = mix(c0, c1, smoothstep(0.26, 0.75, stain));
  mud = mix(mud, vec3(dot(mud, vec3(0.3333))), 0.52);
  mud *= (0.57 - 0.44 * deposit) * (0.63 + 0.37 * sand);
  mud = mix(mud, c2, 0.17 * step(0.94, sand) * (1.0 - seam));
  return vec4(inked(mud, 3.0 * d), fillw(max(d, holes), 0.018));
}`,
});

export const poolSuds = defineShape({
  name: 'pool-wipe-suds',
  about: 'A rolling line of suds with scalloped bubbles and thin wet trails on the clean side.',
  params: { columns: 6, salt: 1, front: 0, slant: 0.28, froth: 0.12 },
  glsl: `${patch}${edge}
vec4 shape(vec2 uv) {
  float x = poolEdge(uv);
  float row = uv.y * 9.0 + p_salt;
  float r = hash21(vec2(floor(row), p_salt));
  vec2 local = vec2(x - p_froth * (r - 0.52), (fract(row) - 0.5) / 9.0);
  float bead = length(local) - p_froth * (0.23 + 0.24 * r);
  float wet = vnoise(vec2(uv.y * 24.0, p_salt));
  float lip = abs(x + 0.14 * p_froth) - p_froth * (0.22 + 0.22 * wet);
  float tail = max(x, -x - p_froth * (0.55 + 1.15 * wet * wet));
  float d = max(poolBorder(uv) - 0.024, min(min(lip, bead), tail));
  vec3 water = mix(c1, c0, smoothstep(-p_froth * 1.7, 0.0, x));
  water = mix(water, c2, max(fillw(lip, 0.08), fillw(bead, 0.08)));
  water = mix(water, c0, fillw(bead + 0.016, 0.04) * 0.62);
  return vec4(water, fillw(d, 0.07));
}`,
});
