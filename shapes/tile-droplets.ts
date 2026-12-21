import { defineShape } from '../core/define.ts';

export const dropletSurface = defineShape({
  name: 'droplet-surface',
  about: 'Glazed squares with recessed seams, or interlocking ribs of knitted yarn.',
  params: { tiles: 4, knit: 0, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.333333, 1.0);
  vec2 edge = abs(q) - vec2(1.19, 0.88);
  float border = length(max(edge, vec2(0.0))) + min(max(edge.x, edge.y), 0.0) - 0.06;
  vec2 grid = q * (0.40 * p_tiles) + vec2(0.0, 0.5);
  vec2 tile = fract(grid) - 0.5;
  vec2 corner = abs(tile) - 0.421;
  float seam = length(max(corner, vec2(0.0))) + min(max(corner.x, corner.y), 0.0) - 0.053;
  float slope = (tile.y - tile.x) * 0.5 + 0.5;
  float glaze = 1.0 - smoothstep(0.10, 0.14, abs(tile.x - tile.y * 0.48 + 0.18 + p_drift));
  float fired = step(0.48, hash21(floor(grid)));
  vec3 base = mix(c0, c1, 0.06 + 0.88 * fired);
  base = mix(base, c2, max(glaze, 0.78 * slope * smoothstep(-0.075, -0.03, seam)));
  float grout = max(0.0, 0.27 * PIXEL * p_tiles - 0.026);
  vec3 enamel = mix(c0 * 0.28, base, fillw(seam + grout, 0.11));

  vec2 yarn = q * vec2(8.0, 10.0);
  float row = fract(yarn.y) - 0.5;
  float rib = abs(fract(yarn.x) - 0.5) - 0.24 - row * 0.37;
  float thread = 1.0 - smoothstep(0.02, 0.24, abs(rib));
  float fuzz = hash21(floor(q * 97.0));
  float loopLight = 0.52 + 0.32 * thread + 0.16 * fuzz;
  vec3 yarnColor = mix(c0, c1, 0.27 + 0.43 * thread) * loopLight;
  yarnColor = mix(yarnColor, c2, 0.14 * thread * smoothstep(0.08, 0.42, row));
  vec3 paint = mix(enamel * (0.52 + 0.09 * uv.y), yarnColor * (0.78 + 0.06 * uv.y), p_knit);
  return vec4(inked(paint, border), fillw(border, 0.22));
}`,
});

// The two passes use exactly the same cells. A highlight stays on its lens even with the surface hidden.
const lenses = `
  vec2 grid = uv * vec2(1.333333, 1.0) * p_rows * 0.5;
  vec2 cell = floor(grid);
  vec2 key = cell + vec2(p_seed, -p_seed);
  float a = hash21(key);
  float b = hash21(key + vec2(6.7, 3.2));
  float h = hash21(key + vec2(2.8, 9.3));
  vec2 center = (vec2(a, b) - 0.5) * (0.62 - 0.30 * b);
  vec2 v = fract(grid) - 0.5 - center;
  float live = step(h, p_density) * step(abs(cell.x + 0.5), p_rows * 0.61) * step(abs(cell.y + 0.5), p_rows * 0.44);
  float wave = fract(p_phase + a * 0.31 - (cell.x + cell.y * 0.42) / p_rows);
  float shine = 1.0 - smoothstep(0.0, p_linger, abs(wave - 0.5));
  float radius = p_bead * (0.42 + 0.58 * b) * (1.0 + 0.09 * shine);
  vec2 lens = v / radius;
  lens.y *= 1.04 + 0.19 * a;
`;
const field = { rows: 6, seed: 1, density: 0.68, phase: 0, linger: 0.17, bead: 0.21 };

export const tileBeads = defineShape({
  name: 'tile-beads',
  about: 'Scattered convex beads with a shadow lip, a refracted crescent and a moving pin of light.',
  params: { ...field, cap: 0 },
  glsl: `vec4 shape(vec2 uv) {${lenses}
  float d = length(lens) - 1.0;
  float lip = length(lens - vec2(0.12, -0.17)) - 1.03;
  float rim = smoothstep(0.44, 0.93, length(lens));
  float caustic = smoothstep(0.46, 0.78, length(lens + vec2(-0.14, 0.32))) * (1.0 - smoothstep(0.79, 0.98, length(lens)));
  vec3 water = mix(c0, c1, 0.27 + 0.54 * rim) * (0.68 - 0.19 * lens.y);
  water = mix(water, c2, 0.65 * caustic);
  float pin = length(lens - vec2(-0.31 + 0.13 * shine, 0.41)) - 0.24 - 0.09 * shine;
  // Successive horizontal sections of the same curved lens, from its contact shadow to the pin.
  float contour = p_cap < 0.01 ? min(d, lip) : d + p_cap * p_cap * (1.0 - 0.46 * b);
  if (p_cap < 0.01) return vec4(inked(c1 * 0.23, contour), live * fillw(contour, 0.32));
  if (p_cap > 0.5) water = mix(water, c2, fillw(pin, 0.16));
  return vec4(inked(water, d), live * fillw(contour, 0.29));
}`,
});

export const tileGleams = defineShape({
  name: 'tile-gleams',
  about: 'Four pointed reflections that travel over the wet patch in a loose wave.',
  params: { ...field, flare: 0.32 },
  glsl: `vec4 shape(vec2 uv) {${lenses}
  vec2 ray = abs(v - vec2(-0.24, 0.33) * radius) * vec2(1.22, 1.0);
  float size = p_flare * shine * (0.72 + 0.28 * b);
  float star = ray.x + ray.y + 5.0 * ray.x * ray.y / max(size, 0.001) - size;
  float mask = fillw(star, 0.10) * smoothstep(0.015, 0.06, size);
  vec3 light = mix(mix(c1, c2, 0.48), c0, smoothstep(0.04, 0.31, length(ray))) * 1.35;
  return vec4(light, live * mask);
}`,
});
