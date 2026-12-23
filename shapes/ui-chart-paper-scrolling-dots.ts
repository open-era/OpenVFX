// Shapes for ui.chart-paper-scrolling-dots: a ruled strip of chart paper with punch-feed holes,
// rows of scrolling data dots, a sweeping continuous pulse trace and a cursor bead riding the sweep.
// All GLSL converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

const BOX_SDF = `float chartBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}`;

/** Chart paper strip: grid squares, margin feed strips with punch holes, baseline rule and a soft sweep pool. */
export const chartPaperStrip = defineShape({
  name: 'chart-paper-strip',
  about: 'A rounded strip of squared chart paper with ruled margins and punch-feed holes down both edges.',
  params: { gridCols: 8, sweepX: -1 },
  thin: '',
  glsl: `${BOX_SDF}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  vec2 h = vec2(ASPECT * 0.86, 0.84);
  float px = max(PIXEL, 0.0001);
  float dCard = chartBox(p, h, max(0.055, px * 1.3));
  if (dCard > 0.12) return vec4(c0, 0.0);

  float inside = fillw(dCard, 0.12);
  vec2 sn = p / h;

  // Paper face: light vertical shading and fine fibre grain in soft themes.
  vec3 paper = c0 * (0.84 + 0.14 * (1.0 - abs(sn.y) * 0.5));
  float grain = vnoise(p * 38.0) * 0.55 + vnoise(p * 87.0) * 0.45;
  paper = paper * (0.95 + 0.10 * clamp(EDGE, 0.0, 1.0) * grain);

  // Tinted tractor-feed margins down both sides.
  float mw = h.x * 0.085;
  float marginT = 1.0 - smoothstep(mw * 0.72, mw, h.x - abs(p.x));
  vec3 marginCol = mix(c0, c2, 0.62) * (0.93 + 0.07 * (1.0 - abs(sn.y)));
  vec3 col = mix(paper, marginCol, marginT * 0.86);

  // Minor and major grid squares across the chart area.
  float cols = max(3.0, floor(p_gridCols + 0.5));
  float rows = max(2.0, floor(cols / 1.6 + 0.5));
  vec2 cellP = vec2(2.0 * h.x / cols, 2.0 * h.y / rows);
  vec2 gc = (sn * 0.5 + 0.5) * vec2(cols, rows);
  vec2 fMin = abs(fract(gc + 0.5) - 0.5) * cellP;
  float dMin = min(fMin.x, fMin.y);
  vec2 fMaj = abs(fract(gc * 0.5 + 0.5) - 0.5) * 2.0 * cellP;
  float dMaj = min(fMaj.x, fMaj.y);
  float flatMix = step(EDGE, 0.2);
  float lwMin = max(mix(0.006, 0.0075, flatMix), px * 0.55);
  float lwMaj = max(mix(0.010, 0.013, flatMix), px * 0.8);
  float covMin = stroke(dMin, lwMin) * (1.0 - marginT);
  float covMaj = stroke(dMaj, lwMaj) * (1.0 - marginT);
  vec3 baseGrid = mix(c0, c1, 0.80);
  vec3 gridCol = mix(baseGrid, baseGrid * 0.58, flatMix);
  vec3 majorCol = mix(c1, c1 * 0.58, flatMix);
  col = mix(col, gridCol, covMin * mix(0.48, 0.62, flatMix));
  col = mix(col, majorCol, covMaj * 0.82);

  // Centre baseline rule across the chart.
  float axis = stroke(abs(p.y), max(0.011, px * 0.6)) * (1.0 - marginT);
  col = mix(col, mix(c1, c2, 0.5), axis * 0.55);

  // Punch-feed holes along both margins, cut cleanly through the paper.
  float hs = 0.21;
  float holeY = (fract(p.y / hs + 0.5) - 0.5) * hs;
  float holeX = abs(p.x) - (h.x - mw * 0.52);
  float hr = max(0.034, px * 1.15);
  float holeD = length(vec2(holeX, holeY)) - hr;
  float holeCut = fillw(holeD, hr * 2.2) * inside;

  // Soft pool of phosphor light under the sweeping arm.
  float armD = (p.x - p_sweepX * (h.x - 0.17)) / (0.30 * h.x);
  float armPool = exp(-armD * armD) * 0.15 * clamp(EDGE, 0.0, 1.0);
  col = mix(col, mix(c1, c2, 0.45), armPool);

  // Paper rim.
  float rim = stroke(dCard, max(0.011, px * 0.7));
  col = mix(col, mix(c1, c2, 0.35), rim * 0.72);

  float glowA = EDGE > 0.2 ? EDGE * 0.22 * halo(max(dCard, 0.0), 0.09) : 0.0;
  float a = max(inside, glowA) * (1.0 - holeCut);
  float guard = (1.0 - smoothstep(0.94, 1.0, max(abs(uv.x), abs(uv.y))));
  return vec4(inked(col, dCard), a * guard);
}`,
});

/** Rows of glowing dots that scroll across the chart area and brighten in a rolling wave. */
export const chartPaperDots = defineShape({
  name: 'chart-paper-dots',
  about: 'Lattice rows of round data dots scrolling across the chart paper, pulsing in a rolling light wave.',
  params: { cols: 9, rows: 5, dotSize: 1, scroll: 0, pulse: 1, phase: 0 },
  thin: '',
  glsl: `${BOX_SDF}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  vec2 h = vec2(ASPECT * 0.86, 0.84);
  float px = max(PIXEL, 0.0001);
  float dCard = chartBox(p, h, max(0.055, px * 1.3));
  if (dCard > 0.02) return vec4(c0, 0.0);

  float m = 0.155;
  float ex = max(0.05, h.x - m);
  float ey = max(0.05, h.y - m);
  float cols = max(1.0, floor(p_cols + 0.5));
  float rows = max(1.0, floor(p_rows + 0.5));
  vec2 pitch = vec2(2.0 * ex / cols, 2.0 * ey / rows);

  // Scroll by whole columns so the lattice wraps cleanly each loop.
  float shift = fract(p_scroll + p_phase) * pitch.x;
  vec2 local = p + vec2(ex - shift, ey);
  vec2 ci = floor(local / pitch);
  vec2 centre = (ci + 0.5) * pitch - vec2(ex - shift, ey);
  vec2 rel = p - centre;
  float d = length(rel);

  // Rolling diagonal light wave across the dot field.
  float wavePh = dot(centre, vec2(0.83, 1.31)) - p_phase * 1.7;
  float beam = 0.5 + 0.5 * cos(6.2831853 * wavePh);
  float wave = beam * beam;
  float energy = mix(1.0, 0.42 + 0.86 * wave, clamp(p_pulse, 0.0, 1.0));

  float minP = min(pitch.x, pitch.y);
  float r = minP * 0.28 * clamp(p_dotSize, 0.2, 2.0) * (0.78 + 0.22 * energy);
  r = min(r, 0.45 * minP);

  float bodyD = d - r;
  float bodyCov = fillw(bodyD, max(r * 1.8, px * 1.1));
  float inCard = fillw(dCard, 0.12);

  vec3 bodyCol = mix(c0, c1, 0.60 * wave * clamp(p_pulse, 0.0, 1.0));
  float hotD = length(rel - vec2(-0.26, 0.26) * r) - r * 0.42;
  float hotCov = fillw(hotD, max(r * 0.8, px)) * bodyCov;
  bodyCol = mix(bodyCol, c2, hotCov * 0.85);

  float haloA = 0.0;
  if (EDGE > 0.2) {
    haloA = EDGE * 0.55 * energy * halo(max(bodyD, 0.0), r * 2.6);
  }
  vec3 haloCol = mix(c1, c0, 0.25);

  float a = max(bodyCov, haloA) * inCard;
  vec3 col = mix(haloCol, bodyCol, clamp(bodyCov / max(bodyCov + haloA, 1e-4), 0.0, 1.0));
  float guard = (1.0 - smoothstep(0.95, 1.0, max(abs(uv.x), abs(uv.y))));
  return vec4(col, a * guard);
}`,
});

/** Continuous pulse trace across the chart with a sweeping arm and a bright freshly drawn head. */
export const chartPaperTrace = defineShape({
  name: 'chart-paper-trace',
  about: 'A continuous spike-and-ring pulse trace with a sweeping arm that brightens the fresh line behind it.',
  params: { sweepPos: 0, traceW: 1, waveAmp: 1, beats: 2 },
  thin: '',
  glsl: `${BOX_SDF}
float chartPulseWave(float xn, float beats, float amp) {
  float ph = fract(xn * beats);
  float spike = exp(-pow(abs((ph - 0.16) / 0.032), 2.0));
  float ring = exp(-max(ph - 0.16, 0.0) * 7.0) * step(0.16, ph) * 0.34;
  float dip = -0.24 * exp(-pow(abs((ph - 0.25) / 0.045), 2.0));
  float base = 0.05 * sin(6.2831853 * ph * 4.0);
  return (spike + ring + dip + base) * amp * 0.56;
}
float chartSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float hh = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * hh);
}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  vec2 h = vec2(ASPECT * 0.86, 0.84);
  float px = max(PIXEL, 0.0001);
  float halfW = h.x - 0.17;
  float halfH = h.y - 0.12;
  float xn = p.x / halfW * 0.5 + 0.5;
  float beats = clamp(floor(p_beats + 0.5), 1.0, 5.0);
  float amp = clamp(p_waveAmp, 0.25, 2.0);

  // Tight two-segment SDF around the waveform so steep spikes keep their stroke width.
  float dxs = 0.012;
  float xm = clamp(xn - dxs, 0.0, 1.0);
  float xp = clamp(xn + dxs, 0.0, 1.0);
  float y0 = chartPulseWave(xm, beats, amp) * halfH * 0.80;
  float y1 = chartPulseWave(xn, beats, amp) * halfH * 0.80;
  float y2 = chartPulseWave(xp, beats, amp) * halfH * 0.80;
  vec2 p0 = vec2((xm * 2.0 - 1.0) * halfW, y0);
  vec2 p1 = vec2((xn * 2.0 - 1.0) * halfW, y1);
  vec2 p2 = vec2((xp * 2.0 - 1.0) * halfW, y2);
  float dWave = min(chartSeg(p, p0, p1), chartSeg(p, p1, p2));
  float inX = step(0.0, xn) * step(xn, 1.0) * step(abs(p.y), h.y - 0.015);

  float sweep = fract(clamp(p_sweepPos, 0.0, 0.9999));
  float age = fract(sweep - xn);
  float fresh = (1.0 - smoothstep(0.04, 0.92, age)) * step(age, 0.96);
  float hot = exp(-pow(age / 0.075, 2.0)) * step(age, 0.96);

  float tw = clamp(p_traceW, 0.3, 2.2);
  float baseW = 0.013 + 0.010 * tw;
  float flatMix = step(EDGE, 0.2);
  float lw = baseW * mix(0.80 + 0.30 * fresh, 1.0, flatMix);
  float waveCov = stroke(dWave, max(lw, 0.5 * PIXEL)) * inX;

  vec3 lineCol = mix(c0, c2, clamp(0.30 + 0.70 * fresh, 0.0, 1.0));
  lineCol = mix(lineCol, c2, hot * 0.55);
  lineCol *= mix(1.0, mix(0.62, 1.0, fresh), flatMix);

  // Sweeping vertical arm.
  float armX = (sweep * 2.0 - 1.0) * halfW;
  float dArm = abs(p.x - armX);
  float armW = max(0.010 + 0.006 * tw, 0.5 * PIXEL);
  float armMask = step(abs(p.y), h.y - 0.06);
  float armCov = stroke(dArm, armW) * armMask;
  vec3 armCol = mix(c1, c2, 0.35);

  float waveGlow = 0.0;
  float armGlow = 0.0;
  if (EDGE > 0.2) {
    waveGlow = EDGE * 0.62 * fresh * halo(max(dWave - lw, 0.0), 0.085) * inX;
    armGlow = EDGE * 0.42 * halo(max(dArm - armW, 0.0), 0.07) * armMask;
  }

  float aLine = max(waveCov, waveGlow);
  float aArm = max(armCov, armGlow);
  float a = max(aLine, aArm);
  vec3 col = mix(armCol, lineCol, clamp(aLine, 0.0, 1.0));
  float guard = (1.0 - smoothstep(0.95, 1.0, max(abs(uv.x), abs(uv.y))));
  return vec4(col, a * guard);
}`,
});

/** Retractable cursor bead riding the leading tip of the sweep. */
export const chartPaperHead = defineShape({
  name: 'chart-paper-head',
  about: 'A bright cursor bead with a ring and four ticks riding the leading tip of the sweeping trace.',
  params: { open: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open < 0.12) return vec4(c0, 0.0);
  vec2 q = uv * vec2(ASPECT, 1.0);
  float px = max(PIXEL, 0.0001);
  float s = 0.45 + 0.55 * open;
  float r = length(q) / s;

  float ringW = max(0.06, px * 0.6) / s;
  float ringCov = stroke(abs(r - 0.46), ringW);
  float dotD = r - 0.25;
  float dotCov = fillw(dotD, 0.35);
  float tickW = max(0.04, px * 0.55) / s;
  float tickH = fillw(abs(q.y) - 0.04, 0.1) * step(0.56 * s, abs(q.x)) * step(abs(q.x), 0.72 * s);
  float tickV = fillw(abs(q.x) - 0.04, 0.1) * step(0.56 * s, abs(q.y)) * step(abs(q.y), 0.72 * s);
  float tickCov = max(tickH, tickV);

  vec3 dotCol = mix(c0, c2, 0.55);
  vec3 col = c1;
  col = mix(col, dotCol, clamp(dotCov, 0.0, 1.0));
  float cov = max(max(ringCov, dotCov), tickCov);

  float glowA = 0.0;
  if (EDGE > 0.2) {
    glowA = EDGE * 0.55 * halo(max(r - 0.46, 0.0), 0.85);
  }
  float a = max(cov, glowA);
  float guard = (1.0 - smoothstep(0.92, 1.0, max(abs(uv.x), abs(uv.y))));
  return vec4(mix(c1, col, clamp(cov, 0.0, 1.0)), a * guard);
}`,
});
