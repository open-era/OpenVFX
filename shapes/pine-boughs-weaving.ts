import { defineShape } from '../core/index.ts';

// A road strip seen from above: worn asphalt, painted shoulders, edge lines and a dashed centre line.
// Coordinates match the effect's square frame (half-size Q units), so distances are in the same uv units
// the theme's edge and ink helpers expect.
export const pineRoad = defineShape({
  name: 'pine-road',
  about: 'A horizontal road strip with worn asphalt, painted shoulders, edge lines and a dashed centre line.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float halfL = 0.86;
  float halfW = 0.24;
  float r = 0.05;
  vec2 box = abs(uv) - vec2(halfL, halfW);
  vec2 q = box + vec2(r);
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
  float ay = abs(uv.y);
  float grain = vnoise(uv * vec2(58.0, 24.0) + 2.3);
  float wear = vnoise(uv * vec2(9.0, 38.0) + 6.1);
  vec3 road = c0 * (0.74 + 0.26 * grain + 0.12 * wear);
  float track = (1.0 - smoothstep(0.05, 0.11, abs(ay - 0.088)));
  road = mix(road, c0 * 1.18, 0.45 * track);
  float shoulder = smoothstep(0.19, 0.204, ay) * (1.0 - smoothstep(0.228, halfW, ay));
  road = mix(road, c1, 0.92 * shoulder);
  float ends = fillw(abs(uv.x) - (halfL - 0.045), 0.12);
  float edgeLine = fillw(abs(ay - 0.165) - 0.010, 0.035) * ends;
  road = mix(road, c1, edgeLine);
  float f = fract(uv.x * 4.0 + 0.30);
  float dashOn = smoothstep(0.03, 0.055, f) * (1.0 - smoothstep(0.50, 0.525, f));
  float centre = fillw(ay - 0.016, 0.032) * dashOn * fillw(abs(uv.x) - (halfL - 0.085), 0.10);
  road = mix(road, c2, centre);
  road *= 1.0 - 0.18 * smoothstep(-0.035, 0.0, d);
  vec3 col = inked(road, d * 4.3);
  return vec4(col, fillw(d, 0.22));
}`,
});

// Weaving pine boughs: a row of tapered boughs rooted above and below the road, slanted across the lane
// and swung sideways as they travel, each with a comb of needle sprays. mode 0 draws the wood, mode 1 the
// needle sprays alone so the two can carry their own colours. count runs up to 8 boughs in one quad.
export const pineWeave = defineShape({
  name: 'pine-weave',
  about: 'A lattice of pine boughs weaving across a lane, or the combed needle sprays that grow along them.',
  params: { count: 6, width: 0.07, weave: 0.13, lean: 0.11, needle: 1, density: 22, travel: 0, mode: 0, ink: 5.6, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec4 acc = vec4(0.0);
  float n = max(p_count, 1.0);
  float seedB = floor(p_seed * 97.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float present = step(fi + 0.5, p_count);
    float side = 1.0 - 2.0 * mod(fi, 2.0);
    float h1 = hash21(vec2(fi + 1.0, seedB + 3.0));
    float h2 = hash21(vec2(fi + 11.0, seedB + 7.0));
    float rootX = 0.5125 * (2.0 * (fi + 0.5) / n - 1.0) + (h1 - 0.5) * 0.03;
    float phase = fi * 3.1415927 + h2 * 1.5;
    float s = (0.5625 - side * uv.y) / 1.05;
    float sc = clamp(s, 0.0, 1.0);
    float env = sc * (1.35 - 0.35 * sc);
    float wave = sin(6.2831853 * (0.78 * sc + phase + side * p_travel));
    float cx = rootX + side * p_lean * sc + p_weave * env * wave;
    float dx = uv.x - cx;
    float taper = mix(0.62, 1.0, smoothstep(0.0, 0.08, sc)) * (1.0 - 0.70 * sc);
    float halfW = 0.5 * p_width * taper;
    float endD = max(-s, s - 1.0) * 1.05;
    if (p_mode < 0.5) {
      float d = max(abs(dx) - halfW, endD);
      float t = clamp(dx / max(halfW, 1e-4), -1.0, 1.0);
      vec3 body = mix(c1, c0, smoothstep(0.30, 1.02, t));
      float ridge = smoothstep(-0.98, -0.5, t) * (1.0 - smoothstep(-0.45, 0.0, t));
      body = mix(body, c2, 0.95 * ridge);
      body *= 0.93 + 0.07 * sin(sc * 42.0 + t * 2.5 + fi);
      vec3 col = inked(body, d * p_ink);
      float a = fillw(d, clamp(halfW * 2.4, 0.012, 1.0)) * present;
      acc.rgb = mix(acc.rgb, col, a);
      acc.a = max(acc.a, a);
    } else {
      float sgn = dx < 0.0 ? -1.0 : 1.0;
      float dens = PIXEL > 0.0 ? max(p_density * 0.35, 6.0) : p_density;
      float u = abs(dx) - halfW;
      float lean = 0.85;
      float bc = sc - lean * max(u, 0.0) / 1.05;
      float q = bc * dens + (sgn < 0.0 ? 0.5 : 0.0) + h2 * 0.7;
      float k = floor(q + 0.5);
      float dp = q - k;
      float h3 = hash21(vec2(mod(k, 48.0) + 1.0, fi + seedB + 13.0));
      float len = p_needle * (0.034 + 0.036 * sc) * (0.76 + 0.48 * h3);
      len *= 1.0 + 0.5 * smoothstep(0.82, 1.0, sc);
      float uc = clamp(u / max(len, 1e-4), 0.0, 1.0);
      float dl = abs(dp) * (1.05 / max(dens, 1.0)) / 1.312;
      float nh = max(0.011, 0.7 * PIXEL) * (1.0 - 0.72 * uc);
      float dn = max(max(dl - nh, max(-u, u - len)), max(endD, -bc * 1.05));
      vec3 nc = mix(c1, c0, step(0.72, h3));
      nc = mix(nc, c2, 0.55 * smoothstep(0.45, 1.0, uc));
      float a = fillw(dn, clamp(nh * 2.4, 0.011, 1.0)) * present;
      acc.rgb = mix(acc.rgb, nc, a);
      acc.a = max(acc.a, a);
    }
  }
  return acc;
}`,
});
