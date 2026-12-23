import { defineShape } from '../core/define.ts';

// Front-face artwork for the 2D projection of a standing desk calendar whose page tears loose from the
// binding. Every shape shares the effect's world x and height, so the 2D picture lines up with the torn
// page, the ribbon and the paper bits; the solid meshes take over in a three.js floor view.

export const calendarBoard = defineShape({
  name: 'calendar-board',
  about: 'A thick standing calendar pad with a recessed paper block, bevel light and stacked page ledges.',
  params: {},
  glsl: `float rbox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - (b - r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  // uv spans the board front: half-size 0.706 wide and 0.980 tall.
  vec2 p = uv;
  float dBoard = rbox(p, vec2(0.706, 0.980), 0.062);
  float dPad = rbox(p - vec2(0.0, 0.010), vec2(0.600, 0.872), 0.045);
  float light = clamp(0.50 + 0.62 * (-p.x) + 0.42 * p.y, 0.0, 1.0);
  float frame = 1.0 - smoothstep(0.0, 0.130, -dBoard);
  float edge = 1.0 - smoothstep(0.0, 0.040, -dBoard);
  vec3 col = mix(c0, c1, 0.30 + 0.34 * light);
  col = mix(col, mix(c2, c0, 0.30 * (1.0 - light)), frame * 0.92);
  col = mix(col, c2, edge * light * 0.65);
  // Stacked sheets: thin ledges along the bottom of the pad.
  float ledges = 0.0;
  for (int i = 0; i < 3; i++) {
    float yy = -0.858 - 0.024 * float(i);
    float line = 1.0 - smoothstep(0.0, 0.014, abs(p.y - yy));
    ledges = max(ledges, line * step(abs(p.x), 0.580 - 0.014 * float(i)));
  }
  vec3 padCol = mix(c1, c0, 0.18 + 0.24 * light);
  padCol = mix(padCol, c2, 0.22 * light * (1.0 - smoothstep(0.0, 0.06, -dPad)));
  padCol = mix(padCol, c2, ledges * 0.62);
  padCol = mix(padCol, c0, 0.32 * smoothstep(-0.075, 0.0, dPad) * clamp(0.55 - 0.5 * p.y, 0.0, 1.0));
  col = mix(col, padCol, fillw(dPad, 0.18));
  return vec4(inked(col, dBoard), fill(dBoard));
}`,
});

export const calendarBinding = defineShape({
  name: 'calendar-binding',
  about: 'A top binding bar with a row of hanging wire loops holding the calendar page.',
  params: {},
  glsl: `float rbox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - (b - r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  // uv spans a 0.78-wide square around the rail at height 1.88.
  float dBar = rbox(uv - vec2(0.0, 0.077), vec2(0.897, 0.077), 0.035);
  float dLoops = 1.0;
  float loopHi = 0.0;
  float loopShade = 0.0;
  for (int i = 0; i < 7; i++) {
    float xi = -0.769 + 0.2564 * float(i);
    vec2 lc = vec2(xi, -0.082);
    float dl = length(uv - lc) - 0.088;
    dLoops = min(dLoops, dl);
    vec2 lp = (uv - lc) / 0.088;
    loopHi = max(loopHi, smoothstep(0.30, 0.85, dot(lp, vec2(-0.55, 0.83))) * fillw(dl, 0.16));
    loopShade = max(loopShade, smoothstep(0.10, 0.80, dot(lp, vec2(0.52, -0.85))) * fillw(dl, 0.16));
  }
  float d = min(dBar, dLoops);
  float grad = clamp(0.55 + 0.45 * uv.y, 0.0, 1.0);
  vec3 col = mix(c1, c0, grad);
  col = mix(col, c1, loopShade * 0.75);
  col = mix(col, c2, loopHi * 0.90);
  col = mix(col, c2, 0.35 * (1.0 - smoothstep(0.0, 0.045, -dBar)) * step(0.0, uv.y));
  return vec4(inked(col, d * 1.25), fill(d));
}`,
});

export const calendarPaper = defineShape({
  name: 'calendar-paper',
  about: 'A sheet of paper with a ragged torn top edge, soft creases and fibre fringe.',
  params: { fold: 0.35, phase: 0 },
  glsl: `float zig(float v) { return 2.0 * abs(fract(v) - 0.5) - 1.0; }
float rbox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - (b - r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  // uv spans a 0.78-wide square on the page face: paper x is 0.744 wide, bottom at -0.923.
  float yTop = 0.842 + 0.030 * zig(uv.x * 4.6 + 0.7 + p_phase) + 0.013 * zig(uv.x * 9.3 + 2.1 + p_phase * 1.7);
  float dSheet = rbox(vec2(uv.x, uv.y + 0.923), vec2(0.744, 0.923), 0.055);
  float d = max(dSheet, uv.y - yTop);
  // soft crease shading as the loose sheet flutters
  float crease = 0.5 + 0.5 * sin((uv.x * 1.9 - uv.y * 1.1) * 3.6 + 0.7 + p_phase * 3.0);
  float crease2 = 0.5 + 0.5 * sin((uv.x * 0.9 + uv.y * 1.7) * 2.4 - 1.1 + p_phase);
  vec3 col = c0;
  col = mix(col, c1, 0.10 + 0.26 * p_fold * crease);
  col = mix(col, c1, 0.09 * p_fold * crease2);
  col = mix(col, c1, 0.15 * smoothstep(0.18, 0.74, abs(uv.x)));
  // torn fibre fringe along the ragged top edge
  float fringe = (1.0 - smoothstep(0.0, 0.105, yTop - uv.y));
  float rag = hash21(vec2(floor(uv.x * 46.0), 3.0 + PLAY * 17.0));
  col = mix(col, c1, 0.58 * fringe * (0.35 + 0.65 * rag));
  col = mix(col, c2, 0.62 * fringe * smoothstep(0.35, 1.0, rag));
  // printed footer band across the bottom of the leaf
  float band = rbox(uv - vec2(0.0, -0.790), vec2(0.640, 0.090), 0.030);
  col = mix(col, c2, 0.94 * fillw(band, 0.18));
  float tick = 1.0 - smoothstep(0.0, 0.012, abs(uv.y + 0.790));
  col = mix(col, c0, 0.55 * tick * step(abs(uv.x), 0.500));
  return vec4(inked(col, d), fill(d));
}`,
});

export const calendarHeader = defineShape({
  name: 'calendar-header',
  about: 'A printed header band across the calendar page with a small round emblem and two text bars.',
  params: {},
  glsl: `float rbox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - (b - r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  // uv spans the page face square (0.78 half-size); band sits at y 0.538..0.705.
  float d = rbox(uv - vec2(0.0, 0.622), vec2(0.641, 0.084), 0.032);
  float grad = clamp(0.5 + (uv.y - 0.622) / 0.168, 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.18 + 0.30 * grad);
  col = mix(col, c2, 0.45 * (1.0 - smoothstep(0.0, 0.045, -d)) * grad);
  // small emblem ring at the left
  vec2 ec = uv - vec2(-0.455, 0.622);
  float ring = stroke(length(ec) - 0.040, 0.014);
  float pip = fillw(length(ec) - 0.014, 0.12);
  col = mix(col, c2, max(ring * 0.95, pip * 0.9));
  // two printed text bars to the right
  float b1 = rbox(uv - vec2(0.045, 0.662), vec2(0.320, 0.017), 0.010);
  float b2 = rbox(uv - vec2(-0.095, 0.590), vec2(0.180, 0.015), 0.010);
  col = mix(col, c2, 0.92 * fillw(min(b1, b2), 0.14));
  return vec4(inked(col, d), fill(d));
}`,
});

export const calendarDigits = defineShape({
  name: 'calendar-digits',
  about: 'A bold printed two-digit date, nought-broken seven-segment style with a soft gloss.',
  params: {},
  glsl: `float seg(vec2 p, vec2 c, vec2 h, float r) {
  vec2 q = abs(p - c) - (h - r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

float digitAt(vec2 p, float cx, float kind) {
  float a = kind < 0.5 ? 0.235 : 0.190;
  float b = 0.395;
  float t = 0.038;
  vec2 c = vec2(cx, -0.075);
  if (kind < 0.5) {
    // 3: top, middle and bottom bars with the two right-hand uprights
    vec2 vh = vec2(t, b * 0.5 - t * 0.15);
    float d = seg(p, c + vec2(0.0, b), vec2(a, t), 0.018);
    d = min(d, seg(p, c, vec2(a, t), 0.018));
    d = min(d, seg(p, c + vec2(0.0, -b), vec2(a, t), 0.018));
    d = min(d, seg(p, c + vec2(a - t, b * 0.5), vh, 0.018));
    d = min(d, seg(p, c + vec2(a - t, -b * 0.5), vh, 0.018));
    return d;
  }
  // 1: upright stem, a flag at the top and a serif foot
  float d = seg(p, c, vec2(t, b), 0.018);
  d = min(d, seg(p, c + vec2(0.0, -b + t * 0.4), vec2(a, t), 0.018));
  d = min(d, seg(p, c + vec2(-a * 0.52, b - t * 0.5), vec2(a * 0.52, t * 0.85), 0.018));
  return d;
}

vec4 shape(vec2 uv) {
  // uv spans the page face square; bold "31" sits below the header band.
  float d = min(digitAt(uv, -0.305, 0.0), digitAt(uv, 0.305, 1.0));
  float lift = smoothstep(-0.47, 0.32, uv.y);
  vec3 col = mix(c1, c0, 0.35 + 0.65 * lift);
  col = mix(col, c2, 0.40 * stroke(d + 0.036, 0.018));
  col = mix(col, c1, 0.35 * (1.0 - smoothstep(0.0, 0.05, abs(d + 0.03))) * (1.0 - lift));
  return vec4(inked(col, d * 2.1), fill(d));
}`,
});

export const calendarNext = defineShape({
  name: 'calendar-next',
  about: 'The fresh page revealed beneath: a clean leaf with header band, a large first-of-month date and a soft shine.',
  params: { reveal: 0 },
  glsl: `float rbox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - (b - r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
float seg(vec2 p, vec2 c, vec2 h, float r) {
  vec2 q = abs(p - c) - (h - r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  // uv spans a 0.72-wide square around the leaf at height 1.14.
  float dPage = rbox(uv, vec2(0.752, 0.930), 0.058);
  float dHead = rbox(uv - vec2(0.0, 0.660), vec2(0.648, 0.088), 0.030);
  vec2 c = vec2(0.0, -0.020);
  float t = 0.046;
  float d = seg(uv, c + vec2(0.0, 0.0), vec2(t, 0.340), 0.020);
  d = min(d, seg(uv, c + vec2(0.0, -0.340 + t * 0.4), vec2(0.200, t), 0.020));
  d = min(d, seg(uv, c + vec2(-0.130, 0.340 - t * 0.5), vec2(0.130, t * 0.85), 0.020));
  // calendar grid of small date cells under the big numeral
  float cells = 1.0;
  for (int i = 0; i < 8; i++) {
    float col = float(i) - 4.0 * floor(float(i) * 0.25);
    float row = floor(float(i) * 0.25);
    vec2 cc = vec2(-0.405 + 0.270 * col, -0.460 - 0.150 * row);
    cells = min(cells, rbox(uv - cc, vec2(0.062, 0.045), 0.018));
  }
  vec3 col = c0;
  float light = clamp(0.55 + 0.42 * (-uv.x) + 0.30 * uv.y, 0.0, 1.0);
  col = mix(col, c2, 0.16 * smoothstep(0.2, 0.8, abs(uv.x)));
  // header band
  float hfill = fillw(dHead, 0.2);
  vec3 headCol = mix(c1, c0, 0.12 * light);
  col = mix(col, headCol, hfill);
  col = mix(col, c0, 0.55 * (1.0 - smoothstep(0.0, 0.035, -dHead)) * (1.0 - light));
  // footer band matches the old leaf's printed band
  float dFoot = rbox(uv - vec2(0.0, -0.790), vec2(0.630, 0.080), 0.028);
  col = mix(col, mix(c1, c0, 0.15 * (1.0 - light)), 0.92 * fillw(dFoot, 0.18));
  // numeral
  col = mix(col, mix(c2, c1, 0.12 * (1.0 - light)), fill(d));
  // grid cells
  col = mix(col, mix(c2, c1, 0.35), 0.72 * fillw(cells, 0.12));
  // a shine that sweeps across when the page beneath is uncovered
  float diag = uv.x * 0.8 + uv.y * 0.6;
  float span = p_reveal * 3.2 - 1.5;
  float sweep = 1.0 - smoothstep(0.0, 0.20, abs(diag - span));
  col = mix(col, c2, 0.38 * sweep * smoothstep(0.0, 0.12, p_reveal) * (1.0 - smoothstep(0.88, 1.0, p_reveal)));
  col = mix(col, c1, 0.35 * (1.0 - smoothstep(0.0, 0.045, -dPage)) * light);
  return vec4(inked(col, dPage), fill(dPage));
}`,
});
