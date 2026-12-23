import { defineShape } from '../core/define.ts';

export const bareSoil = defineShape({
  name: 'bare-soil',
  about: 'Round patch of freshly stripped soil with broken tilled furrows, a crumbled rim and a shallow root socket.',
  params: { radius: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x + 1e-4);
  float grit = vnoise(uv * 6.0 + vec2(11.0, 4.0) + 17.0 * SEED);
  float fine = vnoise(uv * 15.0 + vec2(3.0, 8.0) + 7.0 * SEED);
  float r = length(uv) + 0.06 * (grit - 0.5) + 0.025 * sin(5.0 * ang + 2.0 + 1.7 * SEED);
  float d = r - p_radius;
  // crumbled bank around the rim
  float bank = smoothstep(0.66, 0.88, r);
  // broken tilled furrow arcs, lighter than full rings
  float arcs = 0.5 + 0.5 * sin(r * 24.0 - 1.2 + 2.2 * sin(2.0 * ang + 0.7 + SEED));
  arcs *= smoothstep(0.2, 0.5, r) * (1.0 - smoothstep(0.62, 0.88, r));
  float clod = floor(5.0 * fine) / 5.0;
  vec3 earth = mix(c0, c1, 0.2 + 0.24 * arcs + 0.44 * bank * (0.5 + 0.5 * clod));
  earth = mix(earth, c2, 0.1 + 0.58 * clod * smoothstep(0.24, 0.86, r));
  // shallow pale root socket at the centre where the head sat
  float socket = length(uv - vec2(0.0, 0.02)) - (0.17 + 0.04 * sin(3.0 * ang + 0.7));
  float sock = fillw(socket, 0.12);
  earth = mix(earth, mix(c1, c2, 0.45), 0.78 * sock);
  // small specks of loose loam
  float speck = smoothstep(0.62, 0.74, vnoise(uv * 19.0 + 31.0 * SEED));
  earth = mix(earth, c2, 0.35 * speck * smoothstep(0.2, 0.8, r));
  return vec4(inked(earth, d), fillw(d, 0.24));
}`,
});

export const lettuceHead = defineShape({
  name: 'lettuce-head',
  about: 'Round butterhead lettuce rosette: overlapping ruffled leaf cups around a crinkled pale heart, over a cut stalk foot and short root.',
  params: { ruffle: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0, 0.06);
  float ang = atan(q.y, q.x + 1e-4);
  float turn = ang / 6.2831853;
  // round butterhead body, wider than tall, with soft ruffled lobes on the rim
  float rr = length(vec2(q.x / 0.9, q.y / 0.84));
  float ruffle = 0.028 * sin(7.0 * ang + 0.6 + 1.1 * SEED) + 0.016 * sin(11.0 * ang + 2.1) + 0.007 * sin(17.0 * ang);
  float r = rr + ruffle * smoothstep(0.4, 0.95, rr) * p_ruffle;
  float d = r - 0.86;
  // flat cut base of the stalk
  float cutY = -0.72 - 0.035 * cos(uv.x * 11.0 + 1.0 + SEED);
  d = max(d, cutY - uv.y);

  // overlapping wrapped leaf cups from the outer dark leaves to the pale heart
  float wav = 0.016 * sin(3.0 * ang + 1.3 + 2.0 * SEED) + 0.01 * sin(4.0 * ang + 0.4);
  float band = fract((r + wav * smoothstep(0.22, 0.9, r)) * 3.2 + 0.2);
  float edge = 1.0 - smoothstep(0.0, 0.14, band);
  float sheen = smoothstep(0.14, 0.58, band);
  float heartMask = 1.0 - smoothstep(0.22, 0.52, r);
  float outer = smoothstep(0.58, 0.88, r);
  vec3 leaf = mix(c0, c1, 0.1 + 0.44 * edge + 0.32 * outer);
  leaf = mix(leaf, c2, 0.14 * sheen + 0.34 * heartMask * (0.5 + 0.5 * sheen));
  // short ribs on the outer leaves only, not a fan to the stalk
  float ribF = fract(turn * 7.0 + 0.03 * sin(4.0 * ang));
  float ribD = min(ribF, 1.0 - ribF);
  float ribBand = smoothstep(0.45, 0.6, r) * (1.0 - smoothstep(0.72, 0.86, r));
  leaf = mix(leaf, c2, 0.26 * (1.0 - smoothstep(0.0, 0.06, ribD)) * ribBand);
  // crinkled tight heart in the middle
  float crinkle = 0.5 + 0.5 * sin(22.0 * r + 2.5 * ang + 3.0 * SEED);
  leaf = mix(leaf, mix(c2, c0, 0.3), heartMask * (0.24 + 0.36 * crinkle));
  // pale stalk foot
  float foot = length(vec2(uv.x / 0.25, (uv.y + 0.68) / 0.14)) - 1.0;
  float footFill = fillw(foot * 0.14, 0.1);
  leaf = mix(leaf, mix(c2, c0, 0.22), 0.92 * footFill);
  // short root below the cut
  float rootW = 0.045 * (1.0 - clamp((-0.72 - uv.y) / 0.16, 0.0, 1.0));
  float rootD = max(abs(uv.x - 0.035 * sin(21.0 * uv.y)) - rootW, max(uv.y + 0.88, -0.59 - uv.y));
  float rootFill = fillw(rootD, 0.07);
  d = min(d, rootD);
  leaf = mix(leaf, c2, 0.85 * rootFill);
  return vec4(inked(leaf, d), fillw(d, 0.15));
}`,
});

export const wrapperLeaves = defineShape({
  name: 'wrapper-leaves',
  about: 'A pair of broad ruffled wrapper leaves standing upright from the sides of the stalk and splaying open as they loosen.',
  params: { open: 0.7, flut: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float d = 2.0;
  vec3 col = c0;
  for (int i = 0; i < 2; i++) {
    float s = i == 0 ? -1.0 : 1.0;
    vec2 q = uv - vec2(0.13 * s, -0.58);
    float a = s * (p_open + 0.05 * p_flut * sin(6.0 * p_flut + s));
    vec2 axis = vec2(sin(a), cos(a));
    vec2 perp = vec2(axis.y, -axis.x);
    float u1 = dot(q, axis) / 0.9;
    float v1 = dot(q, perp);
    float t = clamp(u1, 0.0, 1.0);
    float wave = 0.045 * sin(10.0 * t + 0.9 + 0.6 * s + 2.0 * p_flut);
    float hw = 0.045 + 0.26 * pow(sin(3.14159 * pow(t, 0.85)), 0.72) + wave * smoothstep(0.12, 0.8, t);
    float dl = max(abs(v1) - hw, max(-u1 * 0.9, (u1 - 1.0) * 0.9));
    if (dl < d) {
      d = dl;
      float side = clamp(v1 / max(hw, 0.02), -1.0, 1.0);
      vec3 leaf = mix(c0, c1, 0.2 + 0.45 * smoothstep(-0.2, 0.9, side));
      float midrib = 1.0 - smoothstep(0.0, 0.03, abs(v1));
      leaf = mix(leaf, c2, 0.46 * midrib * (1.0 - 0.35 * t));
      float vein = abs(fract(t * 4.5 + 2.6 * abs(v1)) - 0.5);
      float veinLine = 1.0 - smoothstep(0.0, 0.09, vein);
      leaf = mix(leaf, c2, 0.2 * veinLine * (0.35 + 0.5 * smoothstep(0.1, 0.9, t)) * (1.0 - midrib));
      leaf = mix(leaf, c1, 0.4 * smoothstep(0.75, 1.0, t) * smoothstep(0.0, 0.3, t));
      col = leaf;
    }
  }
  return vec4(inked(col, d), fillw(d, 0.14));
}`,
});
