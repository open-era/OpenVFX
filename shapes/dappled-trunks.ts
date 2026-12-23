import { defineShape } from '../core/define.ts';

/** An upright forked trunk with bark grooves and a sunlit rim; SIZE is its real half-size in units. */
export const groveTrunk = defineShape({
  name: 'dappled-trunks-bole',
  about: 'A tapered forked tree trunk with bark ridges and a sunlit rim.',
  params: { radius: 0.26, lean: 0, taper: 0.42, bark: 1, seed: 0.5, rim: 1, pad: 0.2 },
  glsl: `float boleCx(float h) {
  return p_lean * h + 0.045 * sin(h * 4.6 + p_seed * 6.2831853) * h;
}
float boleSeg(vec2 q, vec2 a, vec2 b, float r0, float r1) {
  vec2 v = b - a;
  float t = clamp(dot(q - a, v) / max(dot(v, v), 1e-5), 0.0, 1.0);
  return length(q - a - v * t) - mix(r0, r1, t);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float yRoot = -SIZE.y + p_pad;
  float yTop = SIZE.y - p_pad;
  float topSpan = max(yTop - yRoot, 0.01);
  float h = clamp((q.y - yRoot) / topSpan, 0.0, 1.0);
  float cx = boleCx(h);
  float wTrunk = p_radius * mix(1.0, p_taper, smoothstep(0.02, 0.78, h));
  wTrunk += p_radius * 0.32 * exp(-h * 22.0);
  float forkH = 0.72;
  float wMain = wTrunk * (1.0 - smoothstep(forkH - 0.02, forkH + 0.12, h));
  float d = abs(q.x - cx) - wMain;
  float yFork = yRoot + topSpan * forkH;
  vec2 forkP = vec2(boleCx(forkH), yFork);
  float spread = p_radius * 1.45 + 0.04;
  vec2 tipL = vec2(forkP.x - spread, yRoot + topSpan * 0.95);
  vec2 tipR = vec2(forkP.x + spread * 0.94, yRoot + topSpan * 0.98);
  float rFork = p_radius * 0.58;
  d = min(d, boleSeg(q, forkP, tipL, rFork, 0.012));
  d = min(d, boleSeg(q, forkP, tipR, rFork * 0.9, 0.012));
  vec2 sideStart = vec2(boleCx(0.44), yRoot + topSpan * 0.44);
  vec2 sideTip = vec2(sideStart.x - spread * 0.55, min(yRoot + topSpan * 0.86, sideStart.y + p_radius * 2.4));
  d = min(d, boleSeg(q, sideStart, sideTip, p_radius * 0.34, 0.01));
  d = max(d, max(yRoot - q.y, q.y - yTop));
  float side = clamp((q.x - cx) / max(wTrunk, 0.04), -1.3, 1.3);
  float ridge = 0.5 + 0.5 * sin(side * 7.5 + sin(h * 12.0 + p_seed * 5.0) * 1.4 + p_seed * 9.0);
  float grain = vnoise(vec2(q.x * 9.0 + p_seed * 13.0, q.y * 3.2 + p_seed * 5.0));
  float groove = mix(ridge, grain, 0.35);
  float barkMod = mix(1.0, 0.62 + 0.38 * groove, clamp(p_bark, 0.0, 1.5) * 0.7);
  float lit = (1.0 - smoothstep(-0.75, 0.7, side));
  vec3 col = mix(c1, c0, 0.18 + 0.82 * lit) * barkMod * 0.8;
  float rim = smoothstep(0.1, 0.88, -side) * clamp(p_rim, 0.0, 1.5);
  col = mix(col, c2 * 0.85, rim * 0.62);
  return vec4(col, fillw(d, 0.18));
}`,
});

/** Long ground shadows for a grove of trunks, with a forked branch shadow at each tip. */
export const trunkShadow = defineShape({
  name: 'dappled-trunks-shadow',
  about: 'Elongated ground shadows cast by several tree trunks, each forking into twig shadows.',
  params: {
    count: 3, x0: 0, x1: 0, x2: 0, x3: 0, x4: 0,
    r0: 0.26, r1: 0.26, r2: 0.26, r3: 0.26, r4: 0.26,
    footY: 0.31, dirX: 0.34, dirY: -0.94, length: 0.95, seed: 0.5,
  },
  glsl: `float shX(float i) {
  if (i < 0.5) return p_x0;
  if (i < 1.5) return p_x1;
  if (i < 2.5) return p_x2;
  if (i < 3.5) return p_x3;
  return p_x4;
}
float shR(float i) {
  if (i < 0.5) return p_r0;
  if (i < 1.5) return p_r1;
  if (i < 2.5) return p_r2;
  if (i < 3.5) return p_r3;
  return p_r4;
}
float shSeg(vec2 q, vec2 a, vec2 b, float r0, float r1) {
  vec2 v = b - a;
  float t = clamp(dot(q - a, v) / max(dot(v, v), 1e-5), 0.0, 1.0);
  return length(q - a - v * t) - mix(r0, r1, t);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  vec2 dir = normalize(vec2(p_dirX, p_dirY));
  vec2 perp = vec2(-dir.y, dir.x);
  float d = 100.0;
  for (int i = 0; i < 5; ++i) {
    if (float(i) < p_count) {
      vec2 root = vec2(shX(float(i)), p_footY);
      float r = shR(float(i));
      vec2 tip = root + dir * p_length;
      float di = shSeg(q, root, tip, r * 0.82, r * 1.0);
      vec2 bp = root + dir * (p_length * 0.76);
      vec2 tipL = tip + perp * (p_length * 0.26) - dir * 0.03;
      vec2 tipR = tip - perp * (p_length * 0.2) + dir * 0.02;
      di = min(di, shSeg(q, bp, tipL, r * 0.3, r * 0.06));
      di = min(di, shSeg(q, bp, tipR, r * 0.28, r * 0.05));
      vec2 tipS = root + dir * (p_length * 0.88) - perp * (p_length * 0.17) + dir * 0.05;
      di = min(di, shSeg(q, root + dir * (p_length * 0.62), tipS, r * 0.22, r * 0.045));
      d = min(d, di);
    }
  }
  float soft = step(0.2, EDGE);
  float cov = fillw(d, 0.18);
  vec3 base = mix(c0, c1, 0.35 + 0.15 * vnoise(q * 2.2 + p_seed * 8.0));
  float edge = smoothstep(-0.14, 0.0, d);
  vec3 col = base * mix(0.5, 0.68, edge);
  col = mix(col, c2 * 0.6, edge * 0.38);
  return vec4(col, cov * mix(1.0, 0.82, soft));
}`,
});

/** Dappled leaf-gap sunlight thrown across the forest floor, flickering patch by patch. */
export const floorDapple = defineShape({
  name: 'dappled-trunks-floor',
  about: 'Scattered soft-edged patches of sunlight on the ground that open and close as leaves move.',
  params: { seed: 0.5, size: 1, flicker: 0.78, drift: 0.55, fill: 0.78 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float soft = step(0.2, EDGE);
  float edgeDist = min(SIZE.x - abs(q.x), SIZE.y - abs(q.y));
  float dr = clamp(p_drift, 0.0, 1.0);
  float fk = clamp(p_flicker, 0.0, 1.0);
  float sz = clamp(p_size, 0.3, 2.0);
  vec2 driftOff = 0.26 * dr * vec2(sin(6.2831853 * U + p_seed * 5.0), 0.7 * cos(6.2831853 * U + p_seed * 2.3));
  vec2 p = (q + driftOff) / (0.55 + 0.45 * sz);
  vec2 warp = vec2(vnoise(p * 0.85 + vec2(p_seed * 9.0, 2.1)), vnoise(p * 0.85 + vec2(4.7, p_seed * 5.0))) - 0.5;
  vec2 wp = p + 0.52 * warp;
  float n = 0.64 * vnoise(wp * 1.12 + vec2(p_seed * 11.0, p_seed * 4.0)) + 0.36 * vnoise(wp * 2.45 + vec2(p_seed * 3.7, p_seed * 8.3));
  float coarse = vnoise(wp * 0.62 + vec2(3.3 + p_seed * 2.0, p_seed * 7.0));
  float phase = coarse * 6.2831853;
  float beat = 0.5 + 0.36 * sin(6.2831853 * 3.0 * U + phase) + 0.14 * sin(6.2831853 * 5.0 * U + phase * 1.6 + 1.3);
  beat = clamp(beat, 0.0, 1.0);
  float open = mix(1.0, beat, fk);
  float edgeFade = 1.0 - smoothstep(0.0, 0.38, edgeDist);
  float thr = 0.535 + (0.5 - open) * 0.24 * fk + 0.27 * edgeFade;
  float d = (thr - n) * 0.62;
  d = max(d, 0.08 - edgeDist);
  float body = fillw(d, 0.4);
  float ring = 1.0 - fillw(d + 0.1, 0.3);
  float core = fillw(d + 0.18, 0.32);
  float haloD = d + 0.1;
  float glow = fillw(haloD, 0.7) * 0.24 * open * (1.0 - body);
  float openBright = 0.62 + 0.38 * open;
  float flatAlive = mix(1.0, step(0.16, open), fk);
  float softA = clamp(body * openBright + glow, 0.0, 1.0);
  float a = mix(body * flatAlive, softA, soft);
  if (a <= 0.001) return vec4(0.0);
  vec3 col = mix(c0, c2, clamp(ring, 0.0, 1.0) * 0.82);
  col = mix(col, c1, core * (0.55 + 0.35 * open));
  return vec4(col, a);
}`,
});

/** Slanted shafts of sunlight descending through gaps in the canopy. */
export const sunShafts = defineShape({
  name: 'dappled-trunks-shafts',
  about: 'Slanted god rays widening toward the ground with split edges and a shimmering bright core.',
  params: { count: 4, slant: 0.36, width: 0.12, seed: 0.5, flicker: 0.78 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float h = (q.y + SIZE.y) / (2.0 * SIZE.y);
  float soft = step(0.2, EDGE);
  float wMax = p_width * 2.8;
  float laneHalf = max(0.1, SIZE.x - wMax - abs(p_slant) * SIZE.y) * 0.86;
  float yFromBottom = q.y + SIZE.y;
  float yStop = max(0.08 - yFromBottom, yFromBottom - (2.0 * SIZE.y - 0.08));
  float hardAll = 0.0;
  float softAll = 0.0;
  float hotAll = 0.0;
  float glowAll = 0.0;
  float edgeAll = 0.0;
  for (int i = 0; i < 6; ++i) {
    float n = float(i);
    if (n < p_count) {
      float sd = hash21(vec2(n + 0.31, p_seed * 7.1));
      float t = p_count > 1.0 ? n / (p_count - 1.0) : 0.5;
      float lane = mix(-laneHalf, laneHalf, t) + (sd - 0.5) * laneHalf * 0.22;
      float baseX = p_slant * SIZE.y + lane;
      float xc = baseX - p_slant * (q.y + SIZE.y);
      float prof = smoothstep(0.0, 0.10, h) * (1.0 - smoothstep(0.62, 0.99, h) * 0.97);
      float beat = 0.72 + 0.28 * sin(6.2831853 * 2.0 * U + sd * 6.2831853 + n * 1.7);
      float open = mix(1.0, beat, clamp(p_flicker, 0.0, 1.0));
      float w = p_width * (0.8 + 0.45 * (1.0 - h)) * (0.82 + 0.32 * sd) * prof;
      w *= mix(0.62, 1.0, open);
      float dx = q.x - xc;
      float dMain = abs(dx) - w;
      float dSliver = abs(dx - w * 1.62) - w * 0.2;
      float d = min(dMain, dSliver);
      d = max(d, yStop);
      float body = fillw(d, 0.2);
      float edge = smoothstep(w * 0.64, w * 0.97, abs(dx)) * body;
      float hot = (1.0 - smoothstep(0.0, w * 0.34, abs(dx))) * body;
      float glow = halo(max(d, 0.0), max(w, 0.02) * 1.8) * prof;
      hardAll = max(hardAll, body);
      softAll = max(softAll, body * open);
      hotAll = max(hotAll, hot * open);
      glowAll = max(glowAll, glow * open);
      edgeAll = max(edgeAll, edge * open);
    }
  }
  vec3 col = mix(c0, c2, edgeAll * 0.8);
  col = mix(col, c1, hotAll * 0.8);
  float a = mix(hardAll, clamp(softAll * 0.62 + glowAll * 0.48, 0.0, 1.0), soft);
  return vec4(col, a);
}`,
});

/** Wisps of mist curling upward around each trunk. */
export const trunkMist = defineShape({
  name: 'dappled-trunks-mist',
  about: 'Pale wisps that curl around a stand of trunks and climb slowly upward.',
  params: {
    count: 3, x0: 0, x1: 0, x2: 0, x3: 0, x4: 0,
    base: 0.06, height: 3.25, strength: 0.35, curl: 0.55, seed: 0.5, climb: 1,
  },
  glsl: `float mistX(float i) {
  if (i < 0.5) return p_x0;
  if (i < 1.5) return p_x1;
  if (i < 2.5) return p_x2;
  if (i < 3.5) return p_x3;
  return p_x4;
}
float mistBand(vec2 q, float y, float h, float cx, float ph, float amp, float w0, float seed) {
  float travel = 6.2831853 * p_climb * U;
  float wave = sin(h * 9.5 + ph - travel + 0.85 * sin(h * 4.2 + ph * 0.7));
  float env = (0.3 + 0.7 * smoothstep(0.0, 0.45, h)) * smoothstep(0.0, 0.13, h) * (1.0 - smoothstep(0.8, 1.0, h));
  float px = cx + amp * env * wave + amp * 0.55 * env * sin(h * 3.4 + ph);
  float strand = vnoise(vec2(h * 5.5 + ph * 0.9, q.x * 1.8 + seed * 4.0));
  float width = w0 * env * (0.35 + 0.85 * strand);
  float d = abs(q.x - px) - width;
  d += 0.05 * (vnoise(vec2(q.x * 3.2 + ph, y * 3.4 + seed * 5.0)) - 0.5);
  return d;
}
vec4 shape(vec2 uv) {
  if (p_strength <= 0.001) return vec4(0.0);
  vec2 q = uv * SIZE;
  float y = q.y + SIZE.y;
  float h = clamp((y - p_base) / max(p_height, 0.2), 0.0, 1.0);
  float dBest = 100.0;
  if (y >= p_base && y <= p_base + p_height) {
    float strength = clamp(p_strength, 0.0, 1.0);
    float thin = mix(0.5, 1.0, strength);
    float curl = clamp(p_curl, 0.0, 1.0);
    for (int i = 0; i < 5; ++i) {
      if (float(i) < p_count) {
        float cx = mistX(float(i));
        float s = hash21(vec2(float(i) + 7.0, p_seed * 11.0));
        float phA = s * 6.2831853;
        float phB = phA + 2.6 + s * 1.7;
        float amp = 0.20 + 0.52 * curl;
        float w0 = 0.16 * thin;
        float dA = mistBand(q, y, h, cx, phA, amp, w0, s);
        float dB = mistBand(q, y, h, cx, phB, amp * 0.82, w0 * 0.72, s + 0.31);
        dBest = min(dBest, min(dA, dB));
      }
    }
  }
  float soft = step(0.2, EDGE);
  float body = fillw(dBest, 0.2);
  float core = fillw(dBest + 0.045, 0.12);
  float edge = fillw(dBest + 0.02, 0.12) * (1.0 - fillw(dBest + 0.06, 0.12));
  vec3 col = mix(mix(c0, c2, 0.42), c2, edge * 0.75);
  col = mix(col, c1, core * 0.72);
  float glow = halo(max(dBest, 0.0), 0.16);
  float strength = clamp(p_strength, 0.0, 1.0);
  float softA = clamp((body * 0.68 + glow * 0.42) * (0.35 + 0.65 * strength), 0.0, 1.0);
  float a = mix(body, softA, soft);
  return vec4(col, a);
}`,
});
