// Shapes for ice.pebble-frost: rounded river pebbles whose faces freeze as a frost front creeps across them,
// the ragged frost sheet that spreads over the ground between them, and the twinkling sparkles on the frozen patch.
import { defineShape } from '../core/index.ts';

/**
 * One waterworn pebble seen from above. c0 is the shaded stone, c1 the lit face and rime body, c2 the pale crystal
 * facets, ridge and flecks. `frost` sweeps the rime across the face on a ragged diagonal; below 1 the bare stone still
 * shows on the far side.
 */
export const pebbleIce = defineShape({
  name: 'pebble-ice',
  about:
    'A rounded river pebble that frosts over: c0 shaded stone, c1 lit face and rime, c2 pale frost facets and flecks. ' +
    'height flattens the oval, tilt turns it, grain varies its shape and seams, frost 0..1 is how far the rime has crept.',
  params: { height: 0.74, tilt: 0, grain: 0, frost: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_tilt) * uv;
  q.y /= p_height;
  float k = p_grain + PLAY * 2.0;
  q.x += 0.12 * sin(k) * q.y * q.y;
  q.y += 0.07 * cos(k * 2.7) * q.x + 0.06 * sin(4.0 * q.x + k);
  float r = length(q * (1.0 - 0.17 * q.y * q.yx));
  float d = (r - 0.8) * p_height;
  float z = sqrt(max(0.0, 1.0 - r * r / 0.64));
  vec3 n = normalize(vec3(q.x, q.y, z * 0.72));
  float key = dot(n, normalize(vec3(-0.5, 0.76, 0.66)));
  float light = smoothstep(-0.55, 1.0, key);
  if (EDGE < 0.2) light = floor(clamp(light, 0.0, 1.0) * 4.0 + 0.5) * 0.25;
  float sand = vnoise(q * 13.0 + k) - 0.5;

  // Bare stone: darker c0 in shade stepping up to c1 on the lit shoulder, with curved mineral seams.
  vec3 face = mix(c0, c1, 0.22 + 0.46 * light);
  vec3 stone = mix(c0 * 0.38, face, light) * (0.84 + 0.12 * sin(k * 3.0) + 0.1 * sand);
  float seam = q.y + 0.3 * q.x + 0.17 * sin(3.2 * q.x + k) + 0.04 * sand;
  float band = stroke(seam - 0.34 * cos(k), 0.05) + 0.55 * stroke(seam - 0.34 * cos(k) - 0.1, 0.018);
  stone = mix(stone, c0 * 0.58, 0.45 * band);
  float sheen = smoothstep(0.55, 0.98, light) * (0.4 + 0.6 * sand);
  stone = mix(stone, c1, 0.3 * clamp(sheen, 0.0, 1.0));

  // The frost front creeps diagonally over the face, its edge ragged with grain.
  float fn = vnoise(q * 4.4 + vec2(k * 1.7, -k));
  float axis = q.x * 0.76 + q.y * 0.42 + 0.24 * (fn - 0.5);
  float reach = mix(-1.2, 1.2, p_frost);
  float edgeF = axis - reach;
  float frost = (1.0 - smoothstep(-0.1, 0.1, edgeF));
  if (EDGE < 0.2) frost = step(0.0, -edgeF);

  // Rime: pale c1-to-c2 facets with needle crystals, still showing the stone shading underneath.
  float fern = vnoise(q * 8.5 + k * vec2(1.0, -1.0)) - 0.5;
  float needle = pow(abs(fract((q.x * 2.1 + q.y * 1.35 + 0.42 * fern) * 2.7) - 0.5) * 2.0, 4.0);
  float facet = clamp(0.22 + 0.34 * light + 0.28 * fern, 0.0, 1.0);
  if (EDGE < 0.2) facet = floor(facet * 3.0 + 0.5) / 3.0;
  vec3 rime = mix(c1, c2, facet);
  rime = mix(c0 * 0.9, rime, 0.2 + 0.8 * light);
  rime = mix(rime, c2, 0.6 * needle);
  stone = mix(stone, rime, frost);
  float ridge = stroke(edgeF, 0.13) * (0.35 + 0.65 * p_frost);
  stone = mix(stone, c2, 0.9 * ridge);
  float fleck = pow(vnoise(q * 21.0 + k * 3.1), 7.0) * frost;
  stone = mix(stone, c2, 0.75 * fleck);
  return vec4(inked(stone, d), fillw(d, 0.25));
}`,
});

/**
 * The sheet of rime creeping across the ground from the first pebble. c0 is the deep frost, c1 the body of the film,
 * c2 the crystal ferns and the bright edge riding the front.
 */
export const frostBed = defineShape({
  name: 'pebble-frost-bed',
  about:
    'A lobed ground frost sheet with a bright advancing rim and fern crystals behind it. radius is the sheet as a share ' +
    'of the quad, front 0..1 how far it has spread, arms and rough its outline, soft 1 for a see-through film.',
  params: { radius: 0.94, front: 0.5, arms: 5, rough: 0.55, phase: 0, soft: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float R = p_radius;
  float n = fbm(uv * 3.4 + vec2(PLAY * 9.0 + p_phase, PLAY * 4.0)) - 0.5;
  float lobe = pow(0.5 + 0.5 * cos(p_arms * ang + PLAY * 6.2831853 + p_phase), 3.0);
  float young = 1.0 - smoothstep(0.0, 0.85, p_front);
  float rf = p_front * R * (0.72 + (0.26 + 0.2 * young) * lobe + p_rough * 0.3 * n);
  rf = min(rf, R * 0.995);
  float dFront = r - rf;
  float inBed = fill(dFront);
  float depth = smoothstep(0.0, 0.38 * R, -dFront);
  float tex = fbm(vec2(r * 4.6 / max(R, 0.1), ang * 1.7) + PLAY * 6.0);
  float fern = pow(0.5 + 0.5 * cos(p_arms * 2.0 * ang + 2.6 * tex + PLAY * 6.28 + p_phase), 3.0);
  float tone = clamp(0.08 + 0.3 * tex + 0.12 * fern, 0.0, 1.0);
  float fernLine = clamp(0.26 * smoothstep(0.45, 0.85, tex) * (0.4 + 0.6 * depth) + 0.85 * fern * (0.35 + 0.65 * young), 0.0, 1.0);
  if (EDGE < 0.2) {
    tone = floor(tone * 3.0 + 0.5) / 3.0;
    fernLine = step(0.46, fernLine);
  }
  vec3 film = mix(c0, c1, tone);
  film = mix(film, c1, fernLine);
  float rim = stroke(dFront, 0.12) * (0.4 + 0.6 * p_front);
  film = mix(film, c1, rim);
  float a = inBed * mix(1.0, 0.42 + 0.3 * depth, p_soft);
  return vec4(inked(film, dFront), max(a, inBed * rim));
}`,
});

/**
 * A grid of four-point stars scattered over the frozen patch. Each cell of the grid has one star at a hashed spot with
 * its own phase; a star lights up and twinkles only once the frost front has passed it.
 */
export const sparkleField = defineShape({
  name: 'pebble-sparkles',
  about:
    'A field of twinkling four-point sparkles: c0 the hot heart, c1 the rays, c2 the inner tips. grid is stars along ' +
    'each side, front 0..1 reveals them in step with the frost, cycles is how many times they pulse, size their reach.',
  params: { radius: 0.94, front: 0.5, grid: 4, cycles: 4, size: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float g = max(p_grid, 1.0);
  float cs = 2.0 / g;
  vec2 cell = clamp(floor((uv + 1.0) / cs), vec2(0.0), vec2(g - 1.0));
  float h1 = hash21(cell + floor(PLAY * 29.0) + p_phase);
  float h2 = hash21(cell + 7.31 + floor(PLAY * 17.0));
  float h3 = hash21(cell + 13.7);
  vec2 centre = (cell + 0.5) * cs - 1.0 + (vec2(h1, h2) - 0.5) * cs * 0.5;
  float rc = length(centre) / max(p_radius, 0.01);
  float inZone = step(rc, 0.92);
  float awake = smoothstep(rc + 0.02, rc + 0.12, p_front);
  if (EDGE < 0.2) awake = step(rc + 0.05, p_front);
  float ph = fract(U * p_cycles + h3 * 3.0);
  float pulse = pow(max(0.0, cos((ph - 0.5) * 6.2831853)), 4.0);
  float grow = 1.0 + 0.45 * pulse;
  vec2 local = (uv - centre) * grow / max(p_size * 0.2 * (0.58 + 0.55 * h1), 0.008);
  local = rot2(0.3 + h2 * 1.3) * local;
  vec2 v = abs(local);
  float s = pow(v.x + 0.015, 0.58) + pow(v.y + 0.015, 0.58) - 1.0;
  float edgeD = s * 0.36;
  float shade = EDGE < 0.2 ? 1.0 : (0.42 + 0.58 * pulse);
  float a = fillw(edgeD, 0.2) * inZone * awake * shade;
  vec3 col = mix(c2, c1, fillw(length(v) - 0.72, 0.18));
  col = mix(col, c0, fillw(length(v) - 0.44, 0.22));
  return vec4(col, a);
}`,
});
