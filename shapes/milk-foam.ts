import { defineShape } from '../core/define.ts';

/** A wet milky ring left on the floor where a raft of milk foam has slumped. */
export const milkPuddle = defineShape({
  name: 'milk-puddle',
  about: 'A spreading pool of pale milk with a bright wet rim and small froth specks round its edge.',
  params: { grow: 0.3, wet: 1, rim: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float ragged = 0.034 * sin(ang * 7.0 + p_phase * 17.0) + 0.020 * sin(ang * 13.0 - p_phase * 9.0);
  float poolR = mix(0.42, 0.9, clamp(p_grow, 0.0, 1.0)) + ragged;
  float pool = r - poolR;
  // Wet milky film: pale near the middle, turning to the deeper wet shade toward the rim.
  vec3 body = mix(c0, c1, clamp(0.1 + 0.42 * r / max(poolR, 0.05), 0.0, 1.0));
  // Little froth specks round the wet edge.
  vec2 g = uv * 6.5 + vec2(p_phase * 7.0, p_phase * 3.0);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5 - (vec2(hash21(cell + 1.3), hash21(cell + 4.1)) - 0.5) * 0.55;
  float h = hash21(cell + 9.7);
  float speck = fillw(length(f) - 0.1 - 0.11 * h, 0.22) * step(0.48, h) * smoothstep(0.48, 0.84, r / max(poolR, 0.05));
  body = mix(body, c2, 0.6 * speck * p_wet);
  // Bright wet rim, and the faint ring where the foot of the heap stood.
  float rim = fillw(abs(r - (poolR - 0.08)) - 0.035, 0.2);
  body = mix(body, c1, 0.75 * rim * p_rim);
  float inner = fillw(abs(r - poolR * 0.66) - 0.02, 0.18);
  body = mix(body, c2, 0.38 * inner * p_rim);
  return vec4(inked(body, pool * 1.8), fillw(pool, 0.5));
}`,
});

/** The plump body of a heap of milk foam: the flat projection that stands under the froth. */
export const milkMound = defineShape({
  name: 'milk-mound',
  about: 'A rounded heap of pale milk foam covered in small dimpled cells with a shaded foot.',
  params: { drain: 0, crumble: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y + 0.15, uv.x);
  float line = -0.78 + 0.03 * sin(uv.x * 8.0 + p_phase * 11.0);
  vec2 q = uv - vec2(0.0, -0.06);
  float wob = (0.028 * sin(ang * 6.0 + p_phase * 19.0) + 0.016 * sin(ang * 11.0 - p_phase * 7.0)) * (0.5 + 1.6 * p_crumble);
  float dome = length(q * vec2(1.06, 1.0)) - 0.84 + wob;
  float d = max(dome, line - uv.y);
  // Small packed cells give the surface its frothy grain.
  vec2 g = vec2(uv.x, uv.y * 1.15) * 7.0 + vec2(p_phase * 9.0, p_phase * 4.0);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5 - (vec2(hash21(cell + 2.3), hash21(cell + 6.1)) - 0.5) * 0.42;
  float h = hash21(cell + 4.7);
  float radius = 0.30 + 0.10 * h;
  float dimple = length(f) - radius;
  float inside = fillw(dimple, 0.3);
  float rr = length(f) / max(radius, 0.01);
  float shade = smoothstep(0.5, 1.0, rr);
  float glint = fillw(length(f - vec2(-0.10, 0.12)) - (0.07 + 0.05 * h), 0.25) * inside;
  float lit = clamp(1.0 - (uv.y - line) * 0.74 - uv.x * 0.22 + 0.10 * sin(uv.x * 3.0), 0.0, 1.0);
  vec3 body = mix(c1, c0, clamp(0.3 + 0.7 * lit, 0.0, 1.0));
  body = mix(body, c1, 0.3 * inside * shade);
  body = mix(body, c0, 0.16 * inside * (1.0 - shade));
  body = mix(body, c2, 0.72 * glint);
  // Slumping creases down the face as the heap drains.
  float crease = fillw(abs(uv.x + 0.13 * sin(uv.y * 5.0 + p_phase * 8.0)) - 0.028, 0.25);
  body = mix(body, c1, 0.4 * crease * p_drain * smoothstep(-0.15, 0.5, uv.y));
  return vec4(inked(body, d * 1.5), fillw(d, 0.35));
}`,
});

/** A packed cap of milk-foam bubbles that drains downward and breaks apart cell by cell. */
export const milkFroth = defineShape({
  name: 'milk-froth',
  about: 'A cluster of glossy froth cells that slide down as they drain and pop away in scattered gaps as the foam crumbles.',
  params: { drain: 0, crumble: 0, cells: 4.6, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 g = uv * p_cells;
  vec2 base = floor(g);
  float best = 4.0;
  vec2 dir = vec2(0.0);
  float rad = 0.0;
  for (int i = 0; i < 4; i++) {
    vec2 id = base + vec2(float(i % 2), float(i / 2));
    float h1 = hash21(id + vec2(7.1, 3.3) + p_phase * 17.0);
    float h2 = hash21(id + vec2(1.7, 9.2) + p_phase * 7.0);
    vec2 off = vec2(hash21(id + vec2(3.1, 0.7) + p_phase * 11.0), hash21(id + vec2(5.7, 2.9) + p_phase * 5.0)) - 0.5;
    vec2 c = id + 0.5 + 0.6 * off;
    // Cells slide down and inward as the froth drains.
    c.y -= 0.55 * p_drain * (0.35 + 0.65 * h2);
    c.x *= 1.0 - 0.1 * p_drain;
    // Cells pop away in scattered order as the foam crumbles.
    float edge = 1.0 - p_crumble * 1.25;
    float gone = smoothstep(edge, edge + 0.2, h1);
    float radius = (0.25 + 0.15 * h2) * (1.0 - 0.22 * p_drain) * (1.0 - gone);
    vec2 delta = g - c;
    float d = length(delta) - radius;
    if (d < best) { best = d; dir = delta / max(radius, 1e-3); rad = radius; }
  }
  // The round patch of froth: cells stay inside it while the foam body shrinks away as it crumbles.
  float ang = atan(uv.y, uv.x);
  float wob = 0.04 * sin(ang * 5.0 + p_phase * 23.0) + 0.024 * sin(ang * 9.0 - p_phase * 13.0);
  float shapeR = 0.85 - 0.12 * p_drain;
  float region = length(uv * vec2(0.96, 1.02)) - shapeR + wob;
  float cell = max(best, region);
  float body = length(uv * vec2(0.96, 1.02)) - shapeR * (1.0 - 0.9 * smoothstep(0.08, 0.92, p_crumble)) + wob * (1.0 + 1.5 * p_crumble);
  float d = min(cell, body);
  float inside = (1.0 - smoothstep(-0.02, 0.025, cell));
  float grain = hash21(floor(g * 1.6) + p_phase * 31.0);
  vec3 foam = mix(c1, c0, clamp(0.2 + 0.22 * uv.y + 0.12 * grain, 0.0, 1.0));
  float r = length(dir);
  float key = dot(dir, vec2(-0.48, 0.78));
  vec3 film = mix(c1, c0, clamp(0.66 + 0.42 * key - 0.34 * r, 0.0, 1.0));
  film = mix(film, c1, 0.62 * smoothstep(0.74, 1.0, r));
  float arc = fillw(abs(r - 0.62) - 0.085, 0.22) * smoothstep(0.1, 0.7, key);
  float glint = fillw(length(dir - vec2(-0.32, 0.44)) - 0.13, 0.22);
  film = mix(film, c2, 0.9 * max(arc, glint));
  vec3 col = mix(foam, film, inside);
  return vec4(inked(col, d * 1.7), fillw(d, 0.3));
}`,
});
