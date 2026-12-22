import { defineShape } from '../core/define.ts';

/**
 * Five by seven dot-matrix glyph rows, authored for this effect. Each glyph is split over two bit masks:
 * GLYPH_A holds the top six rows (five bits each, row 0 at the top), GLYPH_B the bottom row.
 * Order: 0-9 A-Z / \ | = + * # % & ? ! < > : ~ -
 */
const GLYPHS = `const int GLYPH_A[52] = int[52](
  591062574, 138547396, 71582254, 587612718, 301246856, 587742271, 588743756, 69345823, 588727854, 286213678, 589284910, 588760623, 571508270,
  320390439, 35095615, 35095615, 589202990, 589284913, 138547342, 310649116, 307336497, 34636833, 588961649, 589092465, 588826158, 35112495,
  324585006, 307742255, 554107966, 138547359, 588826161, 353945137, 727369265, 581052977, 138553905, 35791391, 69345552, 276957249, 138547332,
  32537600, 139432064, 156718208, 368409930, 841097843, 324080934, 4473390, 4329604, 272699664, 71569473, 138416256, 9078784, 1015808
);
const int GLYPH_B[52] = int[52](
  14, 14, 31, 14, 8, 14, 14, 2, 14, 6, 17, 15, 14,
  7, 31, 1, 14, 17, 14, 6, 17, 31, 17, 17, 14, 1,
  22, 17, 15, 4, 14, 4, 10, 17, 4, 31, 1, 16, 4,
  0, 0, 0, 10, 25, 22, 4, 4, 16, 1, 0, 0, 0
);
ivec2 glyphBits(int id) { return ivec2(GLYPH_A[id], GLYPH_B[id]); }`;

/**
 * A band of falling ASCII character streams: several slanted columns of blocky characters that scroll down the
 * quad, brightening toward the bottom and twinkling in bright heads. Columns also drift sideways by `slant` (slope
 * in quad-height units), so the quad itself stays upright in the scene.
 */
export const asciiStream = defineShape({
  name: 'ascii-stream',
  about: 'Slanted columns of blocky ASCII characters falling in bright-headed trails.',
  params: { columns: 4, rows: 9, flow: 0, slant: 0.34, twinkle: 0.35, offset: 0 },
  glsl: `${GLYPHS}
vec4 shape(vec2 uv) {
  float asp = ASPECT;
  float qy = uv.y;
  float qx = uv.x * asp;
  float rowsN = max(3.0, floor(p_rows + 0.5));
  float ch = 2.0 / rowsN;
  float cw = ch * 0.62;
  float colW = asp + p_slant;
  float wanted = max(1.0, floor(p_columns + 0.5));
  float N = min(8.0, ceil(wanted * (1.0 + p_slant / asp)));
  float dx = 2.0 * colW / N;
  vec3 paint = vec3(0.0);
  float cov = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < N) {
      float salt = PLAY * 53.0 + p_offset * 41.0;
      float h1 = hash21(vec2(fi * 3.17 + 11.0, salt + 3.0));
      float h2 = hash21(vec2(fi * 7.71 + 5.0, salt + 13.0));
      float xi = -colW + (fi + 0.5) * dx + (h1 - 0.5) * dx * 0.34;
      float xc = xi - p_slant * qy;
      float lx = (qx - xc) / cw + 0.5;
      if (lx > 0.10 && lx < 0.90) {
        float phi = h2 * rowsN;
        float ry = (qy + 1.0) / ch + p_flow + phi;
        float rowF = ry - floor(ry);
        float cell = mod(floor(ry), rowsN);
        float gsel = hash21(vec2(cell * 5.3 + fi * 13.0, salt + 31.0));
        int gid = int(min(51.0, floor(gsel * 52.0)));
        float r2 = hash21(vec2(cell * 2.7 + fi * 9.0, salt + 47.0));
        float r3 = hash21(vec2(cell * 4.1 + fi * 3.0, salt + 59.0));
        float gx = (lx - 0.10) / 0.80;
        float gyf = (0.94 - rowF) / 0.88;
        if (gyf > 0.0 && gyf < 1.0) {
          int colI = int(min(4.0, floor(gx * 5.0)));
          int rowI = int(min(6.0, floor(gyf * 7.0)));
          ivec2 bits = glyphBits(gid);
          int bit = 0;
          if (rowI < 6) {
            bit = (bits.x >> (rowI * 5 + colI)) & 1;
          } else {
            bit = (bits.y >> colI) & 1;
          }
          if (bit == 1) {
            float low = 1.0 - smoothstep(-0.95, 0.55, qy);
            float tw = step(1.0 - p_twinkle * 0.45, r3);
            float b = clamp(0.30 + 0.30 * r2 + 0.26 * low + 0.30 * tw, 0.0, 1.0);
            vec3 p = mix(c1, c0, smoothstep(0.22, 0.55, b));
            p = mix(p, c2, smoothstep(0.72, 0.93, b));
            paint = p;
            cov = 1.0;
          }
        }
      }
    }
  }
  float edge = min(min(uv.x + 1.0, 1.0 - uv.x) * asp, min(uv.y + 1.0, 1.0 - uv.y));
  float env = smoothstep(0.045, 0.13, edge);
  return vec4(paint, cov * env);
}`,
});

/**
 * A lawn silhouette standing on its bottom edge: two overlapping rows of leaning blades over a low mound of turf.
 * The wind pushes the blade tips sideways by `sway`, which the layer animates over its period.
 */
export const rainSward = defineShape({
  name: 'rain-sward',
  about: 'A dense lawn of leaning grass blades over a low turf mound, bending in the wind.',
  params: { blades: 34, sway: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float ax = abs(x);
  float bank = 1.0 - smoothstep(0.58, 0.97, ax);
  float bottom = -0.86 + 0.34 * x * x;
  float root = -0.67 + 0.11 * x * x + 0.03 * sin(x * 7.0 + PLAY * 12.0) + 0.015 * sin(x * 19.0 + PLAY * 5.0);
  float span = 1.30;
  float t = (uv.y - root) / span;
  float cellW = 2.0 / p_blades;
  float sway = p_sway;
  // back row of blades, darker, taller
  float bend1 = 0.20 * sway * clamp(t, 0.0, 1.0);
  float bx1 = (x + bend1 * 0.55) * p_blades * 0.5 + 0.37;
  float id1 = floor(bx1);
  float f1 = (fract(bx1) - 0.5) * cellW;
  float n1 = hash21(vec2(id1 * 1.31 + 4.0, PLAY * 41.0 + 2.0));
  float m1 = hash21(vec2(id1 * 2.71 + 1.0, PLAY * 17.0 + 9.0));
  float h1 = mix(0.42, 1.0, m1) * bank;
  float cu1 = ((n1 - 0.5) * 0.9 + sway * 0.5) * cellW * t * t;
  float hw1 = cellW * 0.40 * (1.0 - clamp(t / max(0.001, h1), 0.0, 1.0));
  float tipY1 = root + h1 * span;
  float dBack = max(max(abs(f1 - cu1) - hw1, uv.y - tipY1), -t * span * 0.5);
  // front row of blades, brighter with lit tips
  float bend2 = 0.24 * sway * clamp(t, 0.0, 1.0);
  float bx2 = (x + bend2 * 0.65) * p_blades * 0.5 + 0.63;
  float id2 = floor(bx2);
  float f2 = (fract(bx2) - 0.5) * cellW;
  float n2 = hash21(vec2(id2 * 1.93 + 14.0, PLAY * 37.0 + 19.0));
  float m2 = hash21(vec2(id2 * 3.17 + 8.0, PLAY * 13.0 + 3.0));
  float h2 = mix(0.28, 0.86, m2) * bank;
  float cu2 = ((n2 - 0.5) * 1.1 + sway * 0.7) * cellW * t * t;
  float hw2 = cellW * 0.32 * (1.0 - clamp(t / max(0.001, h2), 0.0, 1.0));
  float tipY2 = root + h2 * span;
  float dFront = max(max(abs(f2 - cu2) - hw2, uv.y - tipY2), -t * span * 0.5);
  // low mound of turf under the blades
  float dBand = max(max(bottom - uv.y, uv.y - root - 0.10), ax - 0.95);
  float baseGrad = smoothstep(-0.90, -0.58, uv.y);
  vec3 basePaint = mix(c1, c0, 0.40 + 0.45 * baseGrad);
  vec3 backPaint = mix(c1, c0, 0.42 + 0.28 * n1);
  float up = clamp((uv.y - root) / span, 0.0, 1.0);
  vec3 frontPaint = mix(c0, c2, smoothstep(0.30, 0.92, up + 0.25 * n2) * 0.6);
  float aBand = fillw(dBand, 0.22);
  float aBack = fillw(dBack, 0.10);
  float aFront = fillw(dFront, 0.08);
  vec3 paint = mix(basePaint, backPaint, aBack);
  paint = mix(paint, frontPaint, aFront);
  float a = max(aBand, max(aBack, aFront));
  a *= 1.0 - smoothstep(0.86, 1.0, ax);
  return vec4(paint, a);
}`,
});

/**
 * An oval mat of wet turf that lies on the floor under the lawn: shadowed rim, lit middle and short leaning
 * strokes of grass with dew glints.
 */
export const rainTurf = defineShape({
  name: 'rain-turf',
  about: 'An oval patch of wet turf with leaning grass strokes and dew glints.',
  params: { sway: 0, sheen: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float hy = max(0.01, SIZE.y);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float rimN = 0.84 + 0.08 * vnoise(vec2(ang * 2.1 + PLAY * 7.0, PLAY * 13.0)) + 0.03 * sin(ang * 23.0 + PLAY * 31.0);
  float dMatP = (r - rimN) * hy;
  vec2 g = q * vec2(2.4, 4.6);
  vec2 cell = floor(g);
  vec2 f = fract(g) - 0.5;
  float n = hash21(cell + vec2(3.0, PLAY * 53.0));
  float n2 = hash21(cell * 1.7 + vec2(11.0, PLAY * 29.0));
  float lean = (n - 0.5) * 1.4 + p_sway * 0.2;
  float dDash = (abs(f.x - f.y * lean) - 0.15) / 2.4;
  float dCut = (abs(f.y) - (0.18 + 0.24 * n)) / 4.6;
  float dTuftP = max(max(dDash, dCut), dMatP);
  float d = min(dMatP, dTuftP) / hy;
  float lit = (1.0 - smoothstep(0.15, 1.05, r)) * 0.55 + 0.45 * n2;
  vec3 paint = mix(c1, c0, clamp(0.42 + 0.55 * lit, 0.0, 1.0));
  float tip = smoothstep(0.15, 0.55, f.y) * (0.4 + 0.6 * n);
  paint = mix(paint, c2, smoothstep(0.55, 0.95, tip) * 0.65);
  float sheen = smoothstep(0.68, 0.92, vnoise(q * vec2(1.8, 3.0) + vec2(PLAY * 11.0, 3.0)));
  paint = mix(paint, c2, sheen * 0.45 * p_sheen);
  paint = mix(paint, c1, smoothstep(-0.18, 0.0, dMatP * 1.2) * 0.5);
  float a = fillw(d, 0.2);
  return vec4(paint, a);
}`,
});

/**
 * Wet contact marks on the ground: small rings that spread outward and thin away, with a bright wet core that
 * shrinks to nothing. Positions, phases and cycles come from the play seed, so each drop lands elsewhere.
 */
export const rainRipples = defineShape({
  name: 'rain-ripples',
  about: 'Small expanding ripple rings with wet cores where rain lands on the ground.',
  params: { marks: 7, wet: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float marks = clamp(floor(p_marks + 0.5), 1.0, 8.0);
  vec3 paint = vec3(0.0);
  float cov = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < marks) {
      float h1 = hash21(vec2(fi * 3.3 + 2.0, PLAY * 61.0 + 5.0));
      float h2 = hash21(vec2(fi * 5.9 + 7.0, PLAY * 43.0 + 11.0));
      float h3 = hash21(vec2(fi * 7.7 + 1.0, PLAY * 31.0 + 23.0));
      vec2 pc = vec2((h1 - 0.5) * 2.0 * max(0.1, SIZE.x - 0.55), (h2 - 0.5) * 2.0 * max(0.05, SIZE.y - 0.32));
      float ph = fract(U * 2.0 + h3);
      float rad = 0.08 + 0.30 * ph;
      float dR = length(q - pc) - rad;
      float w = 0.035 * (1.0 - ph) + 0.004;
      float ring = stroke(dR, w);
      float core = fill(length(q - pc) - 0.065 * (1.0 - ph) * (0.5 + 0.8 * p_wet));
      float m = max(ring, core);
      if (m > cov) {
        cov = m;
        vec3 rc = mix(c0, c1, ph);
        paint = mix(rc, c2, core);
      }
    }
  }
  float ed = min(min(SIZE.x - abs(q.x), SIZE.y - abs(q.y)) / 0.12, 1.0);
  return vec4(paint, cov * smoothstep(0.0, 1.0, clamp(ed, 0.0, 1.0)));
}`,
});
