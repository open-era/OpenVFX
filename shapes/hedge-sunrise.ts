import { defineShape } from '../core/define.ts';

export const gardenHalo = defineShape({
  name: 'garden-halo',
  about: 'A broad aureole with a narrow sunbow and alternating shafts of light.',
  params: { rays: 14, phase: 0, spread: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001) + p_phase;
  float teeth = pow(0.5 + 0.5 * cos(a * p_rays), 4.0);
  float tip = 0.62 + 0.27 * teeth * (0.78 + 0.22 * cos(a * 3.0));
  float rays = fillw(r - tip, 0.13) * smoothstep(0.52, 0.64, r);
  float bow = stroke(r - 0.50, 0.027 + p_spread * 0.027);
  float light = halo(r, 0.48 + p_spread * 0.19) * (1.0 - smoothstep(0.68, 0.98, r));
  float veil = EDGE > 0.2 ? light : fillw(r - 0.435, 0.3);
  float beam = EDGE > 0.2 ? rays * (1.0 - smoothstep(0.59, 0.94, r)) : rays;
  vec3 paint = mix(c1, c0, 1.0 - smoothstep(0.29, 0.73, r));
  paint = mix(paint, c2, bow);
  return vec4(paint, max(max(veil, bow), beam));
}`,
});

export const boxwood = defineShape({
  name: 'garden-boxwood',
  about: 'Sheared shrubs with rounded shoulders, layers of paired leaves and a backlit crown.',
  params: { seed: 0, trim: 0.4, light: 0.6, face: 1, sun: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 local = uv * 1.28;
  vec2 q = local * vec2(ASPECT, 1.0);
  float x = abs(local.x);
  float shoulder = smoothstep(0.35, 0.57, x) * p_trim;
  float notch = 0.10 * smoothstep(0.77, 0.85, x);
  float crown = 0.21 + shoulder - notch;
  vec2 grid = q * vec2(4.1, 5.4) + vec2(p_seed, 0.0);
  grid.x += 0.44 * floor(grid.y);
  vec2 cell = floor(grid);
  float h = hash21(cell);
  vec2 leaf = fract(grid) - 0.5;
  leaf.y += (h - 0.5) * 0.28;
  leaf.y -= (step(0.5, h) - 0.5) * leaf.x * 1.2;
  float blade = fillw((abs(leaf.x) * 0.56 + length(leaf * vec2(0.52, 1.65)) - 0.45) * 0.13, 0.035);
  float fringe = vnoise(vec2(q.x * 9.0, p_seed)) * 0.13 + vnoise(vec2(q.x * 24.0, p_seed)) * 0.055;
  float top = crown + fringe - 0.09 - q.y;
  float side = (0.945 - x) * ASPECT + 0.07 * (vnoise(vec2(q.y * 12.0, p_seed)) - 0.5);
  vec2 edge = vec2(side, min(top, q.y + 0.86));
  float shoot = q.x * 2.55 + p_seed;
  float bud = hash21(vec2(floor(shoot), p_seed));
  vec2 pair = vec2(abs(fract(shoot) - 0.5) * 0.39, -top + 0.05 - 0.056 * bud);
  float petal = length(vec2((pair.x - 0.077) * 0.69, pair.y - pair.x * 0.6)) - 0.064;
  float twig = max(pair.x - 0.035, abs(pair.y + 0.052) - 0.087);
  float sprig = max(min(petal, twig), max(-side + 0.13, pair.x - 0.15));
  float d = min(sprig, length(max(0.16 - edge, 0.0)) - 0.16);
  float sky = 1.0 - smoothstep(0.01, 0.32, top);
  float glint = p_light * (1.0 - 0.62 * smoothstep(0.03, 0.94, abs(local.x - p_sun)));
  float patches = vnoise(q * 4.1 + vec2(p_seed));
  float value = 0.26 + 0.33 * patches + 0.19 * q.y + 0.22 * sky;
  vec3 shade = mix(c0, c1, 0.14 + 0.43 * patches + blade * h * 0.29) * value * p_face;
  float catchLight = glint * (sky * (0.30 + 0.67 * blade) + blade * step(0.69, h) * 0.32);
  vec3 paint = mix(shade, c2, clamp(catchLight, 0.0, 1.0));
  return vec4(inked(paint, d * 1.8), fillw(d, 0.10));
}`,
});
