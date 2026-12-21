import { defineShape } from '../core/define.ts';

// The flagstone's solid body for the 3D floor view: an octagonal prism (right, away, up) matching
// the chipped slab above it. Local stone half-size is 1, so the mesh size scales with the drawing;
// the ring sits just inside the drawn chip outline and the side walls drop from the top face to the floor.
const SLAB_RING: readonly (readonly [number, number])[] = [
  [0.745, 0.640], [-0.745, 0.640], [-0.855, 0.530], [-0.855, -0.560],
  [-0.745, -0.670], [0.745, -0.670], [0.855, -0.560], [0.855, 0.530],
];
export const flagstoneSlabTop = 0.19;
function slabSolid(): { kind: 'custom'; positions: number[]; indices: number[] } {
  const ring = SLAB_RING, n = ring.length;
  const positions: number[] = [];
  for (const [x, y] of ring) positions.push(x, y, flagstoneSlabTop);
  for (const [x, y] of ring) positions.push(x, y, 0);
  const indices: number[] = [];
  for (let i = 1; i < n - 1; i++) indices.push(0, i, i + 1);
  for (let i = 1; i < n - 1; i++) indices.push(n, n + i + 1, n + i);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n;
    indices.push(i, n + i, n + j, i, n + j, j);
  }
  return { kind: 'custom', positions, indices };
}
export const flagstoneSlab = slabSolid();

export const rubbingStone = defineShape({
  name: 'rubbing-stone',
  about: 'Chipped flagstone with a bevel, mineral flecks and split seams.',
  params: { grain: 22, salt: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float grit = vnoise(uv * p_grain + p_salt);
  float chip = (vnoise(uv * 12.0 + p_salt) - 0.5) * 0.061 + (grit - 0.5) * 0.019;
  float edge = max(max(a.x - 0.932, abs(uv.y + 0.015) - 0.72),
                   0.71 * (a.x + abs(uv.y + 0.015) - 1.50)) + chip;
  float face = max(max(a.x - 0.90, abs(uv.y - 0.019) - 0.648),
                   0.71 * (a.x + abs(uv.y - 0.019) - 1.418)) + chip;
  float grain = hash21(floor((uv + p_salt) * p_grain * 1.5));
  float vein = abs(uv.x - 0.31 * uv.y + 0.024 * sin(uv.y * 32.0) + chip * 1.8) - 0.584;
  float crack = min(abs(vein), abs(uv.x + 0.36 * uv.y - 0.87 - chip * 2.0));
  vec3 base = mix(c0, c1, 0.18 + 0.16 * grit);
  vec3 rock = base * (0.51 + 0.28 * grit + 0.14 * step(0.88, grain));
  rock = mix(rock, c2, 0.36 * step(0.81, grit));
  rock *= 1.0 - 0.68 * fillw(crack - 0.009, 0.015);
  vec3 side = mix(base * 0.34, mix(base, c2, 0.30), step(0.55, uv.y - 0.28 * uv.x));
  return vec4(inked(mix(side, rock, fillw(face, 0.05)), edge * 2.0), fillw(edge, 0.1));
}`,
});

export const creasedLetter = defineShape({
  name: 'creased-letter',
  about: 'A handwritten sheet with a dog-ear and a pair of ridges pushed out to its edges.',
  params: { reach: 0.3, curl: 1, height: 0.5, lines: 5, salt: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float ridge = x - p_reach - 0.038 * sin(uv.y * 6.0 + p_salt + uv.x);
  float loose = smoothstep(-0.08, 0.12, ridge) * p_curl;
  float crest = (1.0 - smoothstep(0.0, 0.14, abs(ridge))) * p_curl;
  float wave = loose * sin(18.0 * x + 3.0 * uv.y + p_salt) * 0.037;
  vec2 q = vec2(uv.x, uv.y - wave - 0.073 * crest - loose * (x - 0.54) * 0.31);
  float halfPage = 0.735 - loose * (0.059 + 0.027 * sin(q.y * 6.3));
  float dog = (q.x + q.y - halfPage - p_height + 0.122) * 0.707;
  float d = max(max(x - halfPage, abs(q.y) - p_height), dog);
  float shadow = max(x - halfPage - 0.012, abs(q.y + 0.031 + 0.066 * loose) - p_height);
  shadow = max(shadow, dog - 0.03);
  float shade = 1.0 - smoothstep(0.18, 0.55, max(c0.g, c0.r));
  vec3 sheet = mix(c0, c1, 0.11 + 0.11 * loose + 0.11 * q.y + 0.55 * shade);
  vec3 writing = c2 * (0.53 - 0.28 * shade);
  sheet *= 1.0 - 0.29 * crest - 0.15 * loose * cos(18.0 * x + 3.0 * uv.y + p_salt);
  sheet = mix(sheet, c1, 0.52 * fillw(abs(ridge + 0.045) - 0.009, 0.022) * min(1.0, crest));
  vec2 text = vec2(q.x + 0.56, (0.53 - q.y / p_height) * p_lines / 0.94);
  float row = floor(text.y);
  float len = 0.65 + 0.44 * hash21(vec2(row, p_salt));
  float pen = abs(fract(text.y) - 0.49 + 0.065 * sin(65.0 * text.x)) - 0.104;
  float words = step(0.0, row) * (1.0 - step(p_lines, row)) * step(0.0, text.x) * step(text.x, len);
  words *= step(0.12, fract(5.1 * text.x + row * 0.31));
  float rule = max(abs(q.y - p_height * 0.705) - 0.012, abs(q.x + 0.31) - 0.25);
  float seal = length(q - vec2(0.52, -0.67 * p_height));
  sheet = mix(sheet, writing, 0.69 * words * fillw(pen * 0.105, 0.009));
  sheet = mix(sheet, writing, 0.87 * max(fillw(rule, 0.02), fillw(abs(seal - 0.056) - 0.013, 0.02)));
  float flap = max(halfPage - 0.125 - q.x, p_height - 0.125 - q.y);
  sheet = mix(sheet, c1 * 0.82, fillw(flap, 0.04));
  float paper = fillw(d, 0.07);
  return vec4(mix(c2 * 0.24, inked(sheet, d * 3.5), paper), max(paper, fillw(shadow, 0.08)));
}`,
});

export const pressingHand = defineShape({
  name: 'pressing-hand',
  about: 'Back of a hand, four spreading fingers, opposing thumb and a striped cuff.',
  params: { side: 1, press: 1, fan: 1 },
  glsl: `float digit(vec2 q, vec2 a, vec2 b, float r) {
  vec2 v = b - a;
  float t = clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0);
  return length(q - a - v * t) - r * (1.0 - 0.16 * t);
}
float roundedBox(vec2 q, vec2 h, float r) {
  vec2 d = abs(q) - h + r;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_side, uv.y);
  q.x /= 0.93 + p_press * 0.09;
  float palm = roundedBox(q - vec2(0.0, -0.036), vec2(0.315 + 0.08 * q.y, 0.315), 0.129);
  float wrist = roundedBox(q + vec2(0.0, 0.405), vec2(0.215, 0.235), 0.093);
  float hand = min(palm, wrist);
  float nails = 1.0;
  float knuckle = 1.0;
  for (int i = 0; i < 4; i++) {
    float j = float(i) - 1.5;
    float h = 0.765 - 0.066 * (j + 0.5) * (j + 0.5) - 0.038 * max(-j, 0.0);
    vec2 root = vec2(j * 0.157, 0.171 - 0.031 * j);
    vec2 tip = vec2(j * (0.166 + 0.054 * p_fan * p_press), h);
    float radius = 0.084 - 0.009 * max(j, 0.0);
    hand = min(hand, digit(q, root, tip, radius));
    nails = min(nails, roundedBox(q - tip + vec2(0.0, 0.022), vec2(0.043, 0.058), 0.032));
    knuckle = min(knuckle, roundedBox(q - mix(root, tip, 0.46), vec2(0.043, 0.011), 0.009));
  }
  vec2 thumb = vec2(-0.489 - 0.074 * p_press, 0.139 + 0.052 * p_press);
  hand = min(hand, digit(q, vec2(-0.167, -0.17), thumb, 0.116));
  nails = min(nails, length(q - thumb - vec2(0.016, -0.014)) - 0.057);
  float cuff = roundedBox(q + vec2(0.0, 0.605), vec2(0.267, 0.17), 0.035);
  float d = min(hand, cuff);
  vec3 skin = mix(c0, c1, 0.13 + 0.12 * sin(q.x * 7.0) + 0.22 * (1.0 - smoothstep(-0.43, 0.04, q.y)));
  skin = mix(skin, c2, 0.59 * fillw(nails, 0.042));
  skin *= 1.0 - 0.24 * fillw(knuckle, 0.014);
  skin *= 0.69 + 0.31 * fillw(hand + 0.036, 0.03);
  vec3 fabric = mix(c1 * 0.61, c2, 0.84 * fillw(abs(q.y + 0.525) - 0.025, 0.026));
  vec3 col = mix(skin, fabric, fillw(cuff, 0.042));
  float contact = length(vec2(q.x, (q.y + 0.124) * 0.83)) - 0.342 - (1.0 - p_press) * 0.065;
  float body = fillw(d, 0.055);
  return vec4(mix(c1 * 0.32, inked(col, d * 2.4), body), max(body, fillw(contact, 0.06)));
}`,
});
