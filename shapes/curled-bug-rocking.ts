import { defineShape } from '../core/define.ts';

// A pillbug that tucks into a round ball: an oval shell with transverse plates when it crawls, coiling into a
// segmented sphere when curled. Layout shared with effects/ambient/curled-bug-rocking.ts: the floor line is at
// uv.y = -0.78 and the curled ball is a circle of radius 0.78 centred on uv (0, 0), so the layer's rocking rotation
// rolls the ball on the floor line. `plates` counts the shell segments; `curl` runs 0 (crawling) to 1 (ball).

export const curledBugShell = defineShape({
  name: 'curled-bug-shell',
  about: 'A segmented pillbug shell that curls from a crawling oval into a round ball with a coiled shell.',
  params: { curl: 1, plates: 8 },
  glsl: `float cbOval(vec2 q, vec2 c, vec2 r) {
  vec2 d = (q - c) / r;
  return (length(d) - 1.0) * min(r.x, r.y);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float k = clamp(p_curl, 0.0, 1.0);
  float kk = k * k * (3.0 - 2.0 * k);
  float plates = max(floor(p_plates + 0.5), 3.0);
  float px = max(PIXEL, 0.0);

  vec2 fc = vec2(0.0, -0.05);
  vec2 fr = vec2(0.85, 0.53);
  float dFlat = cbOval(q, fc, fr);
  float dBall = length(q) - 0.78;
  float dBody = mix(dFlat, dBall, kk);

  // Plates run across the back while crawling, and coil around a tucked pole once curled.
  float tFlat = ((q.x - fc.x) / (2.0 * fr.x) + 0.5) * plates + PLAY * 0.13;
  float cellFlat = 2.0 * fr.x / plates;
  vec2 pole = vec2(0.36, -0.58);
  vec2 dp = q - pole;
  float plen = length(dp);
  float ang = atan(dp.y, dp.x);
  float tCurl = (ang / 6.2831853 + 0.56 + 0.13 * plen) * plates;
  float cellCurl = 6.2831853 * max(plen, 0.30) / plates;
  float t = mix(tFlat, tCurl, kk);
  float cell = mix(cellFlat, cellCurl, kk);
  float frc = fract(t);
  float se = min(frc, 1.0 - frc);
  float seamD = se * cell;
  float tuck = kk * (1.0 - smoothstep(0.24, 0.50, plen));
  float groove = fillw(seamD - max(0.030, px * 0.58), 0.10) * (1.0 - tuck);

  // Top-left key light on the body normal; stepped for flat themes so it stays cel shaded.
  vec2 cn = mix(vec2((q.x - fc.x) / fr.x, (q.y - fc.y) / fr.y), q / 0.78, kk);
  float cl = length(cn);
  cn = cl > 0.0001 ? cn / cl : vec2(0.0, 1.0);
  float lit = clamp(0.5 + 0.5 * dot(cn, vec2(-0.52, 0.854)), 0.0, 1.0);
  if (EDGE < 0.2) lit = floor(lit * 4.0 + 0.5) / 4.0;
  float band = 0.5 + 0.5 * cos((frc - 0.5) * 6.2831853);

  vec3 shell = mix(c1, c0, 0.22 + 0.68 * smoothstep(0.16, 0.84, lit));
  // Each plate catches a little more light along its rounded crown.
  shell = mix(c1 * 0.95, shell, 0.62 + 0.38 * band);
  // A broad reflection band across the middle of the shell, in the accent colour.
  float mid = 1.0 - smoothstep(0.0, 0.13, abs(lit - 0.50));
  if (EDGE < 0.2) mid = step(abs(lit - 0.50), 0.02);
  shell = mix(shell, c2, 0.86 * mid);
  // A thin bright ridge beside every groove on the lit half, then the dark groove itself.
  float ridge = fillw(seamD - max(0.056, px * 0.95), 0.16) * (1.0 - groove) * smoothstep(0.3, 0.75, lit);
  shell = mix(shell, c2, 0.34 * ridge);
  shell = mix(shell, c1 * 0.42, groove * 0.92);
  float rim = fillw(-dBody - 0.06, 0.22) * smoothstep(0.52, 0.74, lit);
  shell = mix(shell, c2, 0.72 * rim);
  vec2 hp = q - vec2(-0.30 + 0.06 * (PLAY - 0.5), 0.39);
  hp = vec2(hp.x * 0.86 + hp.y * 0.5, -hp.x * 0.5 + hp.y * 0.86);
  float gloss = fillw(length(hp / vec2(0.17, 0.06)) - 1.0, 0.2) * (0.2 + 0.8 * kk);
  shell = mix(shell, c2, 0.7 * gloss);
  shell = mix(shell, c1 * 0.5, tuck * 0.9);
  float belly = fillw(cbOval(q, vec2(0.0, -0.62), vec2(0.62, 0.25)), 0.3) * (1.0 - kk) * 0.5;
  shell = mix(shell, c1 * 0.62, belly);
  return vec4(inked(shell, dBody), fillw(dBody, 0.16));
}`,
});

export const curledBugHead = defineShape({
  name: 'curled-bug-head',
  about: 'The head of a pillbug with two antennae and a blinking eye, periscoped out to crawl and tucked in when curled.',
  params: { curl: 1, blink: 0, crawl: 1 },
  glsl: `float chOval(vec2 q, vec2 c, vec2 r) {
  vec2 d = (q - c) / r;
  return (length(d) - 1.0) * min(r.x, r.y);
}
float chSeg(vec2 q, vec2 a, vec2 b, float r) {
  vec2 ab = b - a;
  float t = clamp(dot(q - a, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
  return length(q - a - ab * t) - r;
}
float chAnt(vec2 q, vec2 a, vec2 b, vec2 c, float r) {
  return min(min(chSeg(q, a, b, r), chSeg(q, b, c, r * 0.92)), length(q - c) - r * 1.6);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float k = clamp(p_curl, 0.0, 1.0);
  float kk = k * k * (3.0 - 2.0 * k);
  float px = max(PIXEL, 0.0);
  float wig = sin(T * 21.0 + PLAY * 6.2831853) * (1.0 - kk) * p_crawl;

  vec2 hc = mix(vec2(0.66, 0.00), vec2(0.36, -0.47), kk);
  vec2 hr = mix(vec2(0.24, 0.28), vec2(0.19, 0.175), kk);
  float dHead = chOval(q, hc, hr);

  // Antennae: periscoped out and waving while crawling, folded along the rim once curled.
  vec2 a0 = vec2(0.75 + 0.02 * wig, 0.15 + 0.03 * wig);
  vec2 b0 = vec2(0.84 + 0.03 * wig, 0.27 + 0.02 * wig);
  vec2 t0 = vec2(0.87 + 0.03 * wig, 0.42 + 0.02 * wig);
  vec2 a1 = vec2(0.47, -0.40);
  vec2 b1 = vec2(0.65, -0.30);
  vec2 t1 = vec2(0.75, -0.10);
  float antR = max(0.036, px * 0.6);
  float dAntN = chAnt(q, mix(a0, a1, kk), mix(b0, b1, kk), mix(t0, t1, kk), antR);
  vec2 fa0 = vec2(a0.x - 0.08, a0.y - 0.02);
  vec2 fb0 = vec2(b0.x - 0.09, b0.y - 0.012);
  vec2 ft0 = vec2(t0.x - 0.09, t0.y - 0.015);
  float dAntF = chAnt(q, mix(fa0, vec2(0.39, -0.44), kk), mix(fb0, vec2(0.56, -0.38), kk),
    mix(ft0, vec2(0.66, -0.20), kk), antR * 0.8);
  float dAnt = min(dAntN, dAntF);

  // Face: warm lit brow, shaded jaw, pale blush.
  float fx = (q.x - hc.x) / max(hr.x, 0.05);
  float fy = (q.y - hc.y) / max(hr.y, 0.05);
  float lit = clamp(0.56 - 0.34 * fy - 0.20 * fx, 0.0, 1.0);
  if (EDGE < 0.2) lit = floor(lit * 3.0 + 0.5) / 3.0;
  vec3 face = mix(c2, c0, 0.25 + 0.75 * lit);
  float blush = fillw(chOval(q, hc + vec2(0.060, -0.095), vec2(0.075, 0.050)), 0.12);
  face = mix(face, c1, 0.45 * blush);
  float smile = stroke(length(q - (hc + vec2(0.105, -0.045))) - 0.075, max(0.012, px * 0.5)) * step(q.y, hc.y - 0.035);
  face = mix(face, c2 * 0.75, smile * 0.8);
  // Eye: round while awake, squeezing shut as the bug settles.
  vec2 ec = hc + vec2(0.080, 0.030);
  float open = 1.0 - 0.93 * clamp(p_blink, 0.0, 1.0);
  float dEye = chOval(q, ec, vec2(max(0.052, px * 0.65), max(0.060 * open + 0.012, px * 0.45)));
  face = mix(face, c2 * 0.32, fillw(dEye, 0.12));
  float glint = fillw(length(q - (ec + vec2(-0.017, 0.019 * open))) - max(0.017 * open, px * 0.35), 0.08);
  face = mix(face, c1, glint * (1.0 - 0.7 * p_blink));

  vec3 col = mix(c2, c0, 0.25) * 0.7;
  col = mix(col, face, fillw(dHead, 0.14));
  col = mix(col, c1, fillw(dAntN, 0.12));
  float dAll = min(dHead, dAnt);
  return vec4(inked(col, dAll), fillw(dAll, 0.14));
}`,
});

export const curledBugLegs = defineShape({
  name: 'curled-bug-legs',
  about: 'Six little side-view legs that scuttle on the floor when crawling and fold up under the ball when curled.',
  params: { curl: 1, crawl: 1 },
  glsl: `float clSeg(vec2 q, vec2 a, vec2 b, float r) {
  vec2 ab = b - a;
  float t = clamp(dot(q - a, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
  return length(q - a - ab * t) - r;
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  float k = clamp(p_curl, 0.0, 1.0);
  float kk = k * k * (3.0 - 2.0 * k);
  float px = max(PIXEL, 0.0);
  float rN = max(0.045, px * 0.7);
  float rF = max(0.036, px * 0.55);
  float dNear = 1e3;
  float dFar = 1e3;
  float dToe = 1e3;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float ph = T * 24.0 + fi * 2.1 + PLAY * 6.2831853;
    float stride = sin(ph) * (1.0 - kk) * p_crawl;
    float lift = max(0.0, stride) * 0.045;
    float x0 = -0.50 + 0.40 * fi;
    vec2 a0 = vec2(x0, -0.36);
    vec2 b0 = vec2(x0 - 0.15 + 0.06 * stride, -0.63 + lift);
    vec2 e0 = vec2(x0 + 0.01 - 0.04 * stride, -0.775 + lift);
    vec2 a1 = vec2(0.10 + 0.13 * fi, -0.62);
    vec2 b1 = vec2(0.17 + 0.13 * fi, -0.70);
    vec2 e1 = vec2(0.26 + 0.13 * fi, -0.66);
    vec2 A = mix(a0, a1, kk);
    vec2 B = mix(b0, b1, kk);
    vec2 C = mix(e0, e1, kk);
    float dL = min(clSeg(q, A, B, rN), clSeg(q, B, C, rN * 0.8));
    float dT = length(q - C) - rN * 1.18;
    dNear = min(dNear, min(dL, dT));
    dToe = min(dToe, dT);
    vec2 fA = vec2(x0 - 0.14, -0.35);
    vec2 fB = vec2(x0 - 0.28 + 0.05 * stride, -0.60 + lift * 0.6);
    vec2 fC = vec2(x0 - 0.12 - 0.04 * stride, -0.765 + lift * 0.6);
    vec2 gA = vec2(0.08 + 0.12 * fi, -0.62);
    vec2 gB = vec2(0.13 + 0.12 * fi, -0.69);
    vec2 gC = vec2(0.21 + 0.12 * fi, -0.67);
    vec2 FA = mix(fA, gA, kk);
    vec2 FB = mix(fB, gB, kk);
    vec2 FC = mix(fC, gC, kk);
    float dF = min(clSeg(q, FA, FB, rF), clSeg(q, FB, FC, rF * 0.8));
    dFar = min(dFar, min(dF, length(q - FC) - rF * 1.15));
  }
  vec3 col = mix(c0, c1, 0.2) * 0.72;
  col = mix(col, mix(c0, c1, 0.72), fillw(dNear, 0.12));
  col = mix(col, c2, fillw(dToe, 0.10) * 0.8);
  float d = min(dFar, dNear);
  return vec4(inked(col, d), fillw(d, 0.12));
}`,
});
