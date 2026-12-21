import { defineShape } from '../core/define.ts';

// The flat wall and its lifted skin share the same block print in wall coordinates.
const print = `vec3 blockPrint(vec2 q) {
  vec2 tile = q * vec2(1.0, 0.78) * p_repeat;
  float band = abs(fract(tile.x) - 0.5);
  vec2 b = abs(fract(tile + vec2(0.0, 0.5)) - 0.5);
  float lattice = abs(b.x + b.y - 0.5);
  float leaf = length((b - vec2(0.103, 0.084)) * vec2(1.0, 1.4));
  float bud = abs(b.x * 1.8 + abs(b.y - 0.19)) - 0.105;
  float sprig = max(fillw(leaf - 0.092, 0.1), fillw(bud, 0.12));
  vec3 paper = mix(c1, c0, 0.52 + 0.17 * cos(6.28318 * tile.x));
  float silk = fillw(band - 0.129, 0.12);
  paper = mix(paper, c2, silk * 0.54);
  paper = mix(paper, c1 * 0.63, max(fillw(lattice - 0.025, 0.07), sprig));
  float thread = max(fillw(abs(band - 0.454) - 0.019, 0.04), fillw(length(b) - 0.066, 0.08));
  return mix(paper, c2, thread * 0.9);
}`;

export const wallpaper = defineShape({
  name: 'star-tear-wallpaper',
  about: 'A diamond and leaf print with a double selvage and rough torn ends.',
  params: { repeat: 3.6 },
  glsl: `${print}
vec4 shape(vec2 uv) {
  float rough = vnoise(vec2(uv.x * 33.0, sign(uv.y) + PLAY));
  float edge = abs(uv.x) - 0.9;
  float d = max(edge, abs(uv.y) - 0.82 + 0.085 * rough - 0.055 * uv.x);
  vec3 cloth = blockPrint(uv);
  cloth = mix(cloth, c1 * 0.43, fillw(-edge - 0.067, 0.08));
  cloth = mix(cloth, c2, fillw(abs(edge + 0.036) - 0.01, 0.035));
  return vec4(inked(cloth, d * 2.6), fillw(d, 0.12));
}`,
});

export const blister = defineShape({
  name: 'star-tear-blister',
  about: 'A raised print on a spherical cap splits into curled teeth around a recessed star field.',
  params: { repeat: 3.6, x: 0, y: 0, radius: 0.45, swell: 0.5, split: 0, curl: 0.16, stars: 5, phase: 0 },
  glsl: `${print}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001) + p_phase;
  float seam = abs(fract((9.0 * a + sin(5.0 * a)) / 6.2831853) * 2.0 - 1.0);
  float tip = seam * 0.183 + 0.049 * cos(a * 4.0) + 0.023 * sin(21.0 * a);
  float aperture = p_split * (0.585 + tip);
  float lip = p_curl * p_split * (1.42 - 1.13 * seam) * (0.84 + 0.16 * sin(5.0 * a));
  float cut = r - aperture;
  float cap = (0.22 + 0.6 * p_swell) * (1.0 - p_split);
  float edge = r - max(cap, aperture + lip);
  float z = sqrt(max(0.0, 1.0 - dot(uv, uv) / max(0.001, cap * cap)));
  vec3 normal = normalize(vec3(uv, cap * z + 0.001));
  float key = dot(normal, vec3(-0.55, 0.63, 0.54));
  vec2 q = vec2(p_x, p_y) + uv * p_radius * (1.0 - 0.38 * z * p_swell);
  vec3 front = blockPrint(q) * (0.66 + 0.52 * key);
  front = mix(front, c2, 0.62 * smoothstep(0.83, 0.99, key));
  float fold = clamp(cut / max(0.001, lip), 0.0, 1.0);
  vec3 back = mix(c1 * 0.34, c2, smoothstep(0.0, 0.56, fold));
  back = mix(back, c0 * 0.53, smoothstep(0.56, 1.0, fold));
  front = mix(front, back, smoothstep(0.03, 0.46, p_split));
  vec3 sky = c1 * 0.074 + c0 * 0.035;
  float mist = abs(uv.y - 0.43 * uv.x + 0.12 * sin(5.0 * uv.x + p_phase));
  sky += mix(c1, c0, 0.36) * 0.32 * halo(mist, 0.36);
  vec2 grid = uv * p_stars + p_phase;
  vec2 cell = floor(grid);
  float n = hash21(cell);
  vec2 point = (fract(grid) - 0.5) - 0.57 * (vec2(n, hash21(cell + 2.1)) - 0.5);
  float twinkle = 0.75 + 0.25 * sin(T * 7.0 + 33.0 * n);
  float dotSize = max(0.067 + 0.09 * n, 0.48 * PIXEL * p_stars);
  float pin = fillw((length(point) - dotSize * twinkle) / p_stars, 0.04);
  sky += mix(c0, c2, n) * (1.4 * pin + 0.41 * halo(length(point), 0.225)) * twinkle;
  vec2 ray = abs(uv - vec2(0.14 * cos(p_phase), 0.12));
  float star = pow(sqrt(ray.x * 1.28) + sqrt(ray.y), 2.0);
  sky += c2 * (fillw(star - 0.34 - 0.05 * sin(T * 6.0), 0.12) + 0.58 * halo(length(ray), 0.23));
  float hole = fillw(cut, 0.08) * smoothstep(0.01, 0.08, p_split);
  return vec4(inked(mix(front, sky, hole), edge * 3.0), fillw(edge, 0.13));
}`,
});
