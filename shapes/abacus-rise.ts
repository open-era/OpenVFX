import { defineShape } from '../core/define.ts';

/** A wooden counting frame: rounded beams, corner pegs and the vertical rods between them. */
export const abacusFrame = defineShape({
  name: 'abacus-frame',
  about: 'A wooden counting frame with rounded beams, corner pegs and a row of vertical rods; c0 wood, c1 its shade and edges, c2 the lit inner lip and pegs.',
  params: { cols: 4, spread: 0.7, rod: 0.03, beam: 0.22, gloss: 0.5 },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float exitK = 1.0 - smoothstep(0.88, 0.985, U);
  float sc = max(exitK, 0.001);
  vec2 q = uv * SIZE / sc;
  float un = 1.0 / max(SIZE.y, 0.001);
  vec2 ho = SIZE - vec2(0.015);
  float beam = max(p_beam, 0.02);
  float rad = 0.42 * beam;
  float dOut = sdRoundBox(q, ho, rad);
  vec2 hi = ho - vec2(beam);
  float dIn = sdRoundBox(q, hi, rad * 0.45);
  float dFrame = max(dOut, -dIn);
  float aFrame = fillw(dFrame * un, 0.45);

  // Wood: streaks along each beam, a warm top-left light, a lit inner lip and a dark outer rim.
  float inTB = step(hi.y, abs(q.y));
  vec2 gq = mix(vec2(q.x * 6.5, q.y * 1.7), vec2(q.x * 1.7, q.y * 6.5), inTB);
  float grain = vnoise(gq + vec2(p_gloss * 9.0, p_gloss * 5.0));
  float woodTone = 0.26 + 0.46 * grain;
  if (EDGE < 0.2) woodTone = 0.24 + 0.42 * step(0.42, grain);
  vec3 wood = mix(c0, c1, woodTone);
  float up = clamp(0.5 + 0.5 * q.y / max(ho.y, 0.01), 0.0, 1.0);
  float left = clamp(0.5 - 0.5 * q.x / max(ho.x, 0.01), 0.0, 1.0);
  wood = mix(wood, c2, 0.12 * (0.6 * up + 0.25 * left));
  float innerEdge = -dIn;
  float lip = (1.0 - smoothstep(0.0, 0.10, innerEdge)) * step(0.0, innerEdge);
  float facing = clamp(0.5 + 0.6 * (q.y * 0.7 - q.x * 0.3) / max(ho.y, 0.01), 0.0, 1.0);
  wood = mix(wood, c2, 0.58 * lip * facing);
  float outerDark = 1.0 - smoothstep(0.0, 0.075, -dOut);
  wood = mix(wood, c1, 0.45 * outerDark);

  // Four small turned pegs at the corners of the frame, each with a shadowed seat.
  vec2 studC = ho - vec2(beam * 0.5);
  vec2 sq = abs(q) - studC;
  float studR = min(beam * 0.30, 0.075);
  float dSeat = length(sq - vec2(0.012, -0.012)) - studR * 1.18;
  wood = mix(wood, c1, 0.55 * fillw(dSeat / max(studR, 0.01), 0.4));
  float dStud = length(sq) - studR;
  float aStud = fillw(dStud / max(studR, 0.01), 0.5);
  vec3 studCol = mix(c2, c0, 0.14 + 0.30 * clamp(sq.y / max(studR, 0.01), -1.0, 1.0));
  wood = mix(wood, studCol, aStud);

  // The rods: one nearest the fragment, clamped to the row so none is drawn outside it.
  float cols = max(p_cols, 1.0);
  float fc = clamp(floor(q.x / max(p_spread, 0.01) + cols * 0.5), 0.0, cols - 1.0);
  float dx = q.x - (fc - (cols - 1.0) * 0.5) * p_spread;
  float rodW = max(max(p_rod, 0.008), 0.55 * PIXEL * SIZE.y);
  float aRod = fillw((abs(dx) - rodW) / max(rodW, 0.008), 0.6)
    * fillw((abs(q.y) - (hi.y - 0.035)) * un, 0.45);
  float m = clamp(dx / max(rodW, 0.008), -1.0, 1.0);
  float sheen = 1.0 - smoothstep(0.05, 0.65, abs(m - 0.26));
  if (EDGE < 0.2) sheen = step(0.45, sheen);
  vec3 rodCol = mix(c1, c2, 0.42 + 0.50 * sheen);
  rodCol = mix(rodCol, c1, 0.55 * smoothstep(0.70, 1.0, abs(m)));

  vec3 rgb = mix(rodCol, wood, aFrame);
  float a = aFrame + aRod * (1.0 - aFrame);
  return vec4(inked(rgb, dOut * un * 0.72), a);
}`,
});

/** All the beads of the frame in one grid: each row lifts bead by bead from the low stack to the high stack. */
export const abacusBeads = defineShape({
  name: 'abacus-beads',
  about: 'Turned counting beads stacked on the rods of a frame, sliding up one at a time to the top of each rod; c0 and c2 alternate bead bodies, c1 is their shade.',
  params: {
    cols: 4, rows: 3, spread: 0.7, pitch: 0.46, r: 0.23, gap: 0.78,
    t0: 0.08, step: 0.12, slide: 0.23, flip: 0, gloss: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float exitK = 1.0 - smoothstep(0.88, 0.985, U);
  float sc = max(exitK, 0.001);
  vec2 q = uv * SIZE / sc;
  float r = max(p_r, 0.02);
  float cols = max(p_cols, 1.0);
  float rows = max(p_rows, 1.0);
  float stackH = (rows - 1.0) * p_pitch;
  float L = 2.0 * stackH + p_gap;
  float travel = stackH + p_gap;
  float halfCols = (cols - 1.0) * 0.5;
  float colF = clamp(floor(q.x / max(p_spread, 0.01) + cols * 0.5), 0.0, cols - 1.0);
  float dx = q.x - (colF - halfCols) * p_spread;
  float parityShift = floor(p_gloss * 3.0);
  float soft = step(0.2, EDGE);

  vec3 rgb = vec3(0.0);
  float bestA = 0.0;
  float bestD = 1e6;
  for (int j = 0; j < 4; j++) {
    float jf = float(j);
    if (jf < rows) {
      float cSeq = p_flip > 0.5 ? (cols - 1.0 - colF) : colF;
      float k = cSeq * rows + jf;
      float tStart = p_t0 + p_step * k;
      float p = clamp((T - tStart) / max(p_slide, 0.001), 0.0, 1.0);
      float e = 1.0 - (1.0 - p) * (1.0 - p) * (1.0 - p);
      float yEnd = L * 0.5 - jf * p_pitch;
      float since = T - (tStart + p_slide);
      float bounce = since > 0.0 ? -0.10 * exp(-since * 17.0) * sin(since * 44.0) : 0.0;
      float y = yEnd - travel * (1.0 - e) + bounce * r;
      vec2 l = vec2(dx, q.y - y) / r;
      float rr = length(l * vec2(0.95, 1.06));
      float dBe = rr - 0.86;
      float cov = fillw(dBe, 0.32);
      float glow = soft * EDGE * 0.5 * halo(max(dBe, 0.0), 0.30);
      float a = max(cov, glow);
      if (a > 0.0 && dBe < bestD) {
        // Shade the bead: a faceted turned profile with a soft key light and a groove round its waist.
        vec2 nq = l / 0.86;
        float z = sqrt(max(0.0, 1.0 - min(dot(nq, nq), 1.0)));
        float key = clamp(dot(vec3(nq, z), vec3(-0.42, 0.68, 0.60)), 0.0, 1.0);
        float par = mod(colF + jf + parityShift, 2.0);
        vec3 mainC = mix(c0, c2, par);
        vec3 hiC = mix(c2, c0, par);
        float tone = smoothstep(0.04, 0.86, key);
        float groove = 1.0 - smoothstep(0.05, 0.17, abs(l.y));
        if (EDGE < 0.2) {
          tone = step(0.42, key);
          groove = 1.0 - step(0.13, abs(l.y));
        }
        vec3 col = mix(c1, mainC, tone);
        col = mix(col, c1, 0.34 * groove);
        col = mix(col, c1, 0.26 * smoothstep(0.66, 0.95, rr));
        vec2 hp = l - vec2(-0.30 + 0.34 * p_gloss, 0.34);
        float sd = length(hp * vec2(1.0, 1.75));
        float gl = 1.0 - smoothstep(0.0, 0.16, sd);
        if (EDGE < 0.2) gl = step(sd, 0.14);
        col = mix(col, hiC, 0.9 * gl);
        float flash = since > 0.0 ? exp(-since * 15.0) : 0.0;
        if (EDGE < 0.2) flash = (since >= 0.0 && since < 0.10) ? 1.0 : 0.0;
        col = mix(col, hiC, 0.82 * flash);
        rgb = col;
        bestA = a;
        bestD = dBe;
      }
    }
  }
  if (bestA <= 0.0) return vec4(0.0);
  return vec4(inked(rgb, bestD * 0.5), bestA);
}`,
});

/** The click mark of one row: a crisp ring and two short dashes flaring out as each bead seats. */
export const abacusClick = defineShape({
  name: 'abacus-click',
  about: 'A crisp ring with two outward dashes that flashes round a bead as it seats; c0 the hot flash, c1 the cooling ring and dashes.',
  params: {
    cols: 4, rows: 3, spread: 0.7, pitch: 0.46, r: 0.23, gap: 0.78,
    t0: 0.08, step: 0.12, slide: 0.23, row: 0, flip: 0, click: 1.5, flash: 0.23,
  },
  glsl: `vec4 shape(vec2 uv) {
  float exitK = 1.0 - smoothstep(0.88, 0.985, U);
  float sc = max(exitK, 0.001);
  vec2 q = uv * SIZE / sc;
  float r = max(p_r, 0.02);
  float cols = max(p_cols, 1.0);
  float rows = max(p_rows, 1.0);
  float stackH = (rows - 1.0) * p_pitch;
  float L = 2.0 * stackH + p_gap;
  float halfCols = (cols - 1.0) * 0.5;
  float yRow = L * 0.5 - p_row * p_pitch;
  float soft = step(0.2, EDGE);
  vec3 rgb = vec3(0.0);
  float best = 0.0;
  for (int i = 0; i < 5; i++) {
    float cf = float(i);
    if (cf < cols) {
      float cSeq = p_flip > 0.5 ? (cols - 1.0 - cf) : cf;
      float k = cSeq * rows + p_row;
      float tArr = p_t0 + p_step * k + p_slide;
      float since = T - tArr;
      if (since >= 0.0 && since < p_flash) {
        float p = clamp(since / max(p_flash, 0.001), 0.0, 1.0);
        float e = 1.0 - (1.0 - p) * (1.0 - p) * (1.0 - p);
        vec2 l = vec2(q.x - (cf - halfCols) * p_spread, q.y - yRow) / r;
        float R = 0.92 + (max(p_click, 1.0) - 0.92) * e;
        float pxL = PIXEL * SIZE.y / (max(sc, 0.001) * r);
        float hw = max(0.085 * (1.0 - p) + 0.020, 0.55 * pxL);
        float dRing = abs(length(l) - R) - hw;
        float len = 0.42 * (1.0 - p);
        float ax = abs(l.x);
        float dx = max((R + 0.10) - ax, ax - (R + 0.10 + len));
        float dy = abs(l.y) - max(0.065 * (1.0 - p) + 0.016, 0.55 * pxL);
        float dDash = max(dx, dy);
        float ringA = fillw(dRing, 0.18);
        float dashA = fillw(dDash, 0.16);
        float dMin = min(dRing, dDash);
        float glow = soft * EDGE * 0.55 * halo(max(dMin, 0.0), 0.28);
        float a = max(max(ringA, dashA), glow);
        if (a > best) {
          vec3 ringC = mix(c0, c1, smoothstep(0.05, 0.8, p));
          vec3 dashC = mix(c0, c1, smoothstep(0.0, 0.6, p) * 0.5);
          vec3 col = mix(dashC, ringC, clamp(ringA / max(ringA + dashA, 1e-4), 0.0, 1.0));
          rgb = col;
          best = a;
        }
      }
    }
  }
  if (best <= 0.0) return vec4(0.0);
  return vec4(rgb, best);
}`,
});
