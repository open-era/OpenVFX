// Shapes for water.branching-glass-drips: the cloudy condensation film on a pane (also the fallback for the fog
// volume) and the branching rivulets that run down it, forking as they descend and gathering beads at their tips.
import { defineShape } from '../core/define.ts';

const PANE_SDF = `
float bdgPaneSdf(vec2 uv) {
  vec2 p = uv * vec2(1.0, 0.76);
  vec2 q = abs(p) - vec2(0.86, 0.6344);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.08;
}
`;

export const glassFog = defineShape({
  name: 'branching-glass-fog',
  about: 'Cloudy condensation film covering a glass pane with soft billows, frosted sheen and tiny beaded crowns.',
  thin: 'thin',
  params: { seed: 1, density: 0.7, drift: 1, beads: 1, thin: 1 },
  glsl: `${PANE_SDF}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(1.0, 0.76);
  float pd = bdgPaneSdf(uv);
  float live = clamp(p_thin, 0.0, 1.0);
  float edge = pd + (1.0 - live) * 1.15;
  vec2 st = p + vec2(p_seed * 3.7, p_seed * 2.3);
  float dr = p_drift * (U - 0.5) * 0.55;
  float n1 = vnoise(st * 2.4 + vec2(dr * 0.8, dr * 0.5));
  float n2 = vnoise(st * 5.3 + vec2(-dr * 0.6, dr * 1.1) + 7.3);
  float n3 = vnoise(st * 11.5 + vec2(dr * 1.2, -dr * 0.8) + 2.1);
  float clouds = 0.55 * n1 + 0.30 * n2 + 0.15 * n3;
  float den = clamp(p_density, 0.0, 1.0);
  float sheen = (1.0 - smoothstep(-0.55, 0.95, p.y * 0.7 + p.x * 0.35));
  float mass = clamp(0.40 + 0.68 * (clouds - 0.40) + 0.16 * p.y, 0.0, 1.0);
  float frost = smoothstep(0.60, 0.86, clouds);
  // Condensation beads: jittered cells with tiny bright crowns.
  vec2 cell = p * 7.0 + vec2(p_seed * 5.1, p_seed * 3.3);
  vec2 id = floor(cell);
  vec2 off = vec2(hash21(id + vec2(1.7, 2.3)), hash21(id + vec2(4.3, 8.1))) * 0.56 + 0.22;
  vec2 q = fract(cell) - off;
  float hb = hash21(id + vec2(9.1, 3.7));
  float rad = 0.05 + 0.11 * hb;
  float bd = length(q) - rad;
  float beadsOn = clamp(p_beads, 0.0, 1.7);
  float beadSel = step(0.34 + (1.0 - min(beadsOn, 1.0)) * 0.55, hb) * step(0.01, beadsOn);
  float beadMask = (1.0 - smoothstep(-0.03, 0.03, bd)) * beadSel;
  vec2 qn = q / max(rad, 0.001);
  float glint = (1.0 - smoothstep(0.0, 0.45, length(qn - vec2(-0.34, 0.34)))) * beadSel;

  vec3 body = mix(c2, c1, clamp(mass * (0.55 + 0.45 * den) + 0.12, 0.0, 1.0));
  body = mix(body, c0, 0.16 + frost * (0.38 + 0.38 * sheen));
  body = mix(body, c1, beadMask * 0.55);
  body = mix(body, c0, glint * 0.85);

  if (EDGE < 0.2) {
    // Flat themes: opaque cel-shaded film with a crisp pane rim and stepped clouds.
    float band = floor(mass * 3.0 + 0.5) / 3.0;
    vec3 flatCol = mix(c2, c1, clamp(0.35 + band * 0.65, 0.0, 1.0));
    float sparkle = step(0.48, frost) * 0.60 + beadMask * 0.35 + glint * 0.5;
    flatCol = mix(flatCol, c0, clamp(floor(sparkle * 3.0 + 0.5) / 3.0, 0.0, 1.0) * 0.62);
    float cover = fillw(edge, 0.10);
    return vec4(inked(flatCol, edge), cover);
  }
  float soft = 0.016 + 0.024 * (1.0 - den);
  float cover = 1.0 - smoothstep(-soft, soft, edge);
  float a = cover * (0.22 + 0.62 * den) * (0.58 + 0.42 * clouds);
  a += cover * (beadMask * 0.30 + glint * 0.35);
  a *= 0.50 + 0.50 * live;
  return vec4(body, clamp(a, 0.0, 1.0));
}`,
});

const TRAIL_LIB = `
float bdgTrailX(float y, float topY, float endY, float x0, float h1, float h2, float h3, float h4) {
  float spanY = max(topY - endY, 0.001);
  float s = clamp((topY - y) / spanY, 0.0, 1.0);
  float amp = p_wiggle * (0.045 + 0.045 * h1);
  return x0 + amp * (0.62 * sin(s * (4.0 + 2.6 * h2) + h1 * 6.2832 + p_seed * 5.0)
    + 0.38 * sin(s * (9.0 + 3.0 * h3) + h4 * 6.2832 + p_seed * 2.0)) * smoothstep(0.0, 0.18, s)
    + (h4 - 0.5) * 0.24 * s;
}
float bdgForkX(float q, float xAt, float side, float spread, float phase) {
  float curve = 0.32 * q + 0.68 * q * q;
  return xAt + side * spread * curve + p_wiggle * 0.05 * sin(q * 6.5 + phase) * q;
}
vec4 bdgFork(vec2 p, float wF, float soft, float yF, float headY, float xAt, float side, float spread, float fLenY, float phase) {
  float total = max(fLenY, 0.001);
  float fp = clamp((yF - headY) / total, 0.0, 1.0);
  float fHeadY = yF - total * fp;
  float q = clamp((yF - p.y) / total, 0.0, 1.0);
  float x = bdgForkX(q, xAt, side, spread, phase);
  float liveSeg = step(0.0005, fp) * step(p.y, yF) * step(fHeadY, p.y);
  float d = abs(p.x - x);
  float band = (1.0 - smoothstep(max(wF - soft, 0.0001), wF + soft, d)) * liveSeg;
  float mid = (1.0 - smoothstep(0.0, wF * 0.72, d)) * liveSeg;
  float xH = bdgForkX(fp, xAt, side, spread, phase);
  float dB = length(p - vec2(xH, fHeadY));
  float rB = max(wF * 2.1, 0.001);
  float bead = (1.0 - smoothstep(max(rB - soft, 0.0001), rB + soft, dB)) * step(0.001, fp);
  return vec4(band, mid, bead, fp);
}
`;

export const glassDrips = defineShape({
  name: 'branching-glass-drips',
  about: 'Branching rivulets descending a glass pane, each trunk splitting into forked side runs with glistening bead tips.',
  thin: 'width',
  params: { seed: 1, count: 5, branching: 0.65, speed: 1, width: 1, wiggle: 1 },
  glsl: `${PANE_SDF}
${TRAIL_LIB}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(1.0, 0.76);
  float pd = bdgPaneSdf(uv);
  float inPane = 1.0 - smoothstep(-0.012, 0.006, pd);
  float n = clamp(floor(p_count + 0.5), 1.0, 8.0);
  float br = clamp(p_branching, 0.0, 1.0);
  float spd = max(p_speed, 0.05);
  float widthP = max(p_width, 0.0001);
  float wBase = 0.036 * widthP;
  float aa = max(0.0045, fwidth(p.x) * 0.95);
  float soft = (0.35 + EDGE * 1.9) * aa;
  float body = 0.0;
  float core = 0.0;
  float bead = 0.0;
  float glint = 0.0;
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    if (fi < n) {
      float h1 = hash21(vec2(fi * 1.93 + p_seed * 11.3, p_seed * 3.1 + 0.7));
      float h2 = hash21(vec2(fi * 2.71 + p_seed * 7.7, p_seed * 5.3 + 3.9));
      float h3 = hash21(vec2(fi * 4.13 + p_seed * 5.9, p_seed * 9.1 + 1.2));
      float h4 = hash21(vec2(fi * 3.17 + p_seed * 2.3, p_seed * 4.7 + 6.5));
      float topY = 0.66 - 0.20 * h2;
      float endY = mix(-0.65, -0.10, h3);
      float spanY = max(topY - endY, 0.01);
      float x0 = mix(-0.72, 0.72, (fi + 0.5) / n) + (h1 - 0.5) * 0.10;
      float startT = 0.05 + 0.14 * h4;
      float span = 0.38 + 0.24 * h2;
      float prog = clamp((U - startT) * spd / span, 0.0, 1.0);
      float g = 1.0 - (1.0 - prog) * (1.0 - prog);
      float headY = mix(topY, endY, g);
      float wT = wBase * (0.72 + 0.55 * h1) * mix(0.55, 1.0, prog);
      float xC = bdgTrailX(p.y, topY, endY, x0, h1, h2, h3, h4);
      float liveSeg = step(p.y, topY) * step(headY, p.y) * step(0.0005, prog);
      float d = abs(p.x - xC);
      float band = (1.0 - smoothstep(max(wT - soft, 0.0001), wT + soft, d)) * liveSeg;
      float mid = (1.0 - smoothstep(0.0, wT * 0.72, d)) * liveSeg;
      body = max(body, band);
      core = max(core, mid);
      // Bead riding the tip of the trunk.
      float xH = bdgTrailX(headY, topY, endY, x0, h1, h2, h3, h4);
      float rB = (0.040 + 0.020 * h2) * widthP * mix(0.6, 1.0, prog);
      float dB = length(p - vec2(xH, headY));
      float started = step(0.001, prog);
      bead = max(bead, (1.0 - smoothstep(max(rB - soft, 0.0001), rB + soft, dB)) * started);
      vec2 qn = (p - vec2(xH, headY)) / max(rB, 0.001);
      glint = max(glint, (1.0 - smoothstep(0.0, 0.46, length(qn - vec2(-0.32, 0.34)))) * started);
      // First fork: departs the upper middle of the trunk and runs down and aside.
      float side1 = h1 > 0.5 ? 1.0 : -1.0;
      float yF1 = topY + (endY - topY) * mix(0.24, 0.46, h3);
      float lenF1 = mix(0.14, 0.66, br) * (0.58 + 0.42 * h4) * spanY;
      float spread1 = mix(0.08, 0.40, br) * (0.55 + 0.45 * h2);
      float xAt1 = bdgTrailX(yF1, topY, endY, x0, h1, h2, h3, h4);
      vec4 f1 = bdgFork(p, wT * 0.72, soft, yF1, headY, xAt1, side1, spread1, lenF1, h2 * 6.2832);
      body = max(body, f1.x);
      core = max(core, f1.y);
      bead = max(bead, f1.z);
      // Second fork: a later split on the opposite side, shorter and slimmer.
      float yF2 = topY + (endY - topY) * mix(0.46, 0.72, h2);
      float lenF2 = mix(0.12, 0.50, br) * (0.55 + 0.45 * h1) * spanY;
      float spread2 = mix(0.07, 0.30, br) * (0.55 + 0.45 * h4);
      float xAt2 = bdgTrailX(yF2, topY, endY, x0, h1, h2, h3, h4);
      vec4 f2 = bdgFork(p, wT * 0.62, soft, yF2, headY, xAt2, -side1, spread2, lenF2, h4 * 6.2832 + 1.3);
      body = max(body, f2.x);
      core = max(core, f2.y);
      bead = max(bead, f2.z);
    }
  }
  body *= inPane;
  core *= inPane;
  bead *= inPane;
  glint *= inPane;
  float aMask = max(body, bead);
  float bright = clamp(core * 0.12 + glint * 0.95 + bead * 0.10, 0.0, 1.0);
  vec3 col = mix(c2, c1, clamp(core * 1.15 + bead * 0.80, 0.0, 1.0));
  col = mix(col, c0, bright);
  if (EDGE < 0.2) {
    // Flat themes: solid colour trails and beads, never a see-through streak.
    float cover = step(0.004, max(aMask, glint));
    return vec4(col, cover);
  }
  float a = clamp(aMask * 0.92 + glint * 0.6, 0.0, 1.0);
  return vec4(col, a);
}`,
});
