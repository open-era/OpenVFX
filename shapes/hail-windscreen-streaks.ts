// Shapes for weather.hail-windscreen-streaks: a sloped car windscreen pane, incoming hailstones with motion tails,
// frosty impact crack stars, meltwater trails and beads running down the glass, and small ice glints.
// Every strike is laid out by the shared strike functions below, which the effect file mirrors for its ice chips.
import { defineShape } from '../core/define.ts';

const QUAD = 1.9;
const QUAD_Y = 0.35;

// Shared layout of the strike points, in glass-scaled units: x -0.86..0.86, y -0.12..0.56, t in seconds.
const STRIKE_FNS = `
const float QUADW = ${QUAD};
const float QUADY = ${QUAD_Y};
float fW(float x) { return x - floor(x); }
vec4 paneOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float strikeX(float fi, float n, float ph) {
  float u1 = fW(ph + fi * 0.6180339887);
  return -0.86 + 1.72 * ((fi + 0.5) / n) + (u1 - 0.5) * (0.7 / n);
}
float strikeY(float fi, float n, float ph) {
  float u2 = fW(ph * 2.3 + fi * 0.7548776662);
  return -0.12 + 0.68 * u2;
}
float strikeT(float fi, float n, float ph, float stagger) {
  float u3 = fW(ph * 3.7 + fi * 0.5698402910);
  return 0.24 + stagger * ((fi + 0.5) / n) + (u3 - 0.5) * 0.4 * stagger / n;
}
`;

/**
 * A sloped car windscreen: a rounded trapezoid glass pane in a rubber frame with a bevelled inner lip,
 * rain-washed glass sheen, a diagonal reflection and flat-theme reflection bars.
 * c0 is the frame (secondary), c1 the tinted glass (primary), c2 the glare and lip highlight (accent).
 */
export const windscreenPane = defineShape({
  name: 'hail-windscreen-pane',
  about: 'A car windscreen glass pane in a bevelled rubber frame with a diagonal reflection. c0 frame, c1 glass, c2 glare.',
  params: { glass: 1, frame: 0.068, tint: 0.62, wet: 0.8, glare: 0.85, solid: 0, chunk: 1 },
  thin: '',
  glsl: `
vec4 paneOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float wsSdf(vec2 p) {
  float taper = 1.0 + 0.085 * p.y;
  vec2 q = vec2(p.x * taper, p.y);
  vec2 halfBox = vec2(1.30, 0.90);
  float rad = 0.16;
  vec2 d = abs(q) - (halfBox - vec2(rad));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - rad;
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float G = max(p_glass, 0.1);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv))) * G;
  vec2 p = vec2(uv.x * ASPECT, uv.y) * G;
  float dOuter = wsSdf(p);
  float frameW = max(p_frame * G * mix(1.0, 1.12 * p_chunk, S), 1.4 * px);
  float dGlass = dOuter + frameW;
  float outerMask = fillw(dOuter, 0.75 * G);
  float glassMask = fillw(dGlass, 0.65 * G);
  float frameMask = clamp(outerMask * (1.0 - glassMask * 0.94), 0.0, 1.0);

  // Rubber frame in c0 with a bevelled c2 lip along the glass edge.
  vec3 frameCol = mix(c0 * 0.52, c0 * 0.82, clamp(0.40 + 0.45 * p.y / G, 0.0, 1.0));
  float lip = stroke(dGlass, max(0.016 * G, 0.9 * px));
  frameCol = mix(frameCol, c2, lip * 0.55);

  float xg = p.x / G;
  float yg = p.y / G;
  float glare = clamp(p_glare, 0.2, 1.6);
  float wet = clamp(p_wet, 0.25, 1.6);
  float diag = exp(-pow(abs((xg * 0.55 - yg * 0.85 - 0.26) / 0.30), 2.0)) * smoothstep(-0.95, 0.90, xg) * smoothstep(-0.85, 0.70, yg);
  float wetTop = smoothstep(0.20, 0.85, yg + 0.08 * xg * xg) * glassMask;
  float softA = glassMask * clamp((0.18 + 0.26 * diag * glare + 0.22 * wetTop) * clamp(p_tint, 0.25, 1.2) * wet, 0.0, 0.56);
  vec3 glassCol = mix(c0 * 0.45, c1, 0.76 + 0.14 * wetTop);
  glassCol = mix(glassCol, c2, clamp(diag * 0.78 * glare + wetTop * 0.32, 0.0, 0.88));
  float glassA = mix(softA, glassMask * (0.93 + 0.07 * diag), S);

  // Flat themes: crisp diagonal reflection bars on the solid tinted glass.
  float dStripe = abs(xg * 0.55 - yg * 0.85 - 0.26) - 0.070 * p_chunk;
  float corner = smoothstep(0.02, 0.32, xg) * smoothstep(-0.18, 0.22, yg);
  float stripe = fillw(dStripe * G, 0.14 * G) * glassMask * corner * clamp(glare, 0.25, 1.5);
  float dSlim = abs(xg * 0.55 - yg * 0.85 + 0.17) - 0.026 * p_chunk;
  float slimBand = fillw(dSlim * G, 0.06 * G) * glassMask * clamp(glare, 0.25, 1.5);

  vec4 outCol = vec4(glassCol, glassA);
  outCol = paneOver(vec4(c2, stripe * S * 0.92), outCol);
  outCol = paneOver(vec4(mix(c1, c2, 0.65), slimBand * S * 0.85), outCol);
  outCol = paneOver(vec4(inked(frameCol, dOuter), frameMask), outCol);

  float haloA = (1.0 - S) * EDGE * halo(max(dOuter, 0.0), 0.16 * G) * 0.35;
  outCol = paneOver(outCol, vec4(mix(c1, c2, 0.4), haloA));
  return outCol;
}`,
});

/**
 * Incoming hailstones and their short motion tails for every strike, each arriving at its own point and time.
 * c0 is the rim (accent), c1 the body (primary), c2 the hot centre and highlight (core).
 */
export const hailStones = defineShape({
  name: 'hail-windscreen-stones',
  about: 'Faceted ice stones falling diagonally onto the glass with short accelerating tails. c0 rim, c1 body, c2 hot core.',
  params: { glass: 1, count: 5, phase: 0, stagger: 0.6, hailSize: 1, solid: 0 },
  glsl: `${STRIKE_FNS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float G = max(p_glass, 0.1);
  float Q = QUADW * G;
  vec2 p = uv * Q + vec2(0.0, QUADY * G);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv))) * Q;
  float n = max(p_count, 1.0);
  const float FLIGHT = 0.22;
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float hx = strikeX(fi, n, p_phase) * G;
    float hy = strikeY(fi, n, p_phase) * G;
    float ht = strikeT(fi, n, p_phase, p_stagger);
    float age = T - (ht - FLIGHT);
    if (fi < n && age >= 0.0 && age <= FLIGHT) {
    float a = clamp(age / FLIGHT, 0.0, 1.0);
    float reach = a * (0.30 + 0.70 * a);
    vec2 entry = vec2(hx + 0.58 * G, hy + 1.02 * G);
    vec2 hit = vec2(hx, hy);
    vec2 hp = mix(entry, hit, reach);
    float R = max(0.115 * p_hailSize * G, 1.25 * px);

    // Tail along the flight line behind the stone, thinning to the start.
    vec2 seg = hit - entry;
    float L = max(length(seg), 1e-4);
    vec2 dir = seg / L;
    vec2 perp = vec2(-dir.y, dir.x);
    float along = dot(p - entry, dir) / L;
    float lat = abs(dot(p - entry, perp));
    float t0 = max(0.0, reach - 0.40);
    float tp = clamp((along - t0) / max(reach - t0, 1e-4), 0.0, 1.0);
    float halfW = R * 0.62 * pow(tp, 0.85);
    float tailCov = fillw(lat - halfW, max(2.0 * halfW, 0.02 * Q)) * step(t0, along) * step(along, reach);
    vec3 tailCol = mix(c0, c2, tp);

    // Faceted ice pellet.
    vec2 q = p - hp;
    float r = length(q);
    float ang = atan(q.y, q.x);
    float ph = p_phase * 6.2831853 + fi * 2.39 + p_phase * 11.0;
    float lobes = 1.0 + 0.075 * sin(ang * 5.0 + ph) + 0.045 * sin(ang * 3.0 - ph * 1.7);
    float Rs = R * (0.84 + 0.16 * a);
    float d = r - Rs * lobes;
    float cov = fillw(d, max(2.0 * Rs, 0.02 * Q));
    float xr = clamp(r / max(Rs, 1e-3), 0.0, 1.5);
    vec3 col = mix(c1, c0, smoothstep(0.45, 0.95, xr));
    col = mix(c2, col, smoothstep(0.04, 0.52, xr));
    vec2 hq = (q - vec2(-0.30, 0.34) * Rs) / max(Rs, 1e-3);
    float hi = fillw((length(hq) - 0.28) * Rs, max(0.56 * Rs, 0.02 * Q));
    col = mix(col, c2, hi * 0.85);
    float glowA = (1.0 - S) * EDGE * 0.35 * halo(max(d, 0.0), Rs * 0.9);

    vec4 local = paneOver(vec4(col, cov), paneOver(vec4(tailCol, tailCov), vec4(c0, glowA)));
    acc = paneOver(local, acc);
    }
  }
  return acc;
}`,
});

/**
 * Frosty impact crack stars: a jagged frost star with thin crack rays reaching past it, one per strike at its hit
 * time. c0 is the outer frost (primary), c1 the mid star and rays (accent), c2 the hot core (core).
 */
export const hailCracks = defineShape({
  name: 'hail-windscreen-cracks',
  about: 'Jagged frost stars with thin radial crack lines for each hail strike. c0 outer frost, c1 rays, c2 hot core.',
  params: { glass: 1, count: 5, phase: 0, stagger: 0.6, crackSize: 1.14, solid: 0 },
  glsl: `${STRIKE_FNS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float G = max(p_glass, 0.1);
  float Q = QUADW * G;
  vec2 p = uv * Q + vec2(0.0, QUADY * G);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv))) * Q;
  float n = max(p_count, 1.0);
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float hx = strikeX(fi, n, p_phase) * G;
    float hy = strikeY(fi, n, p_phase) * G;
    float ht = strikeT(fi, n, p_phase, p_stagger);
    float age = T - ht;
    if (fi < n && age >= 0.0 && age <= 0.70) {
    float grow = 1.0 - pow(1.0 - clamp(age / 0.15, 0.0, 1.0), 3.0);
    float fade = 1.0 - smoothstep(0.40, 1.0, age / 0.70);
    float R0 = 0.33 * p_crackSize * G * grow * mix(1.0, fade, S);
    if (R0 >= 0.004) {
    float R = max(R0, 1.1 * px);
    float keep = mix(fade, 1.0, S);

    vec2 q = p - vec2(hx, hy);
    float r = length(q);
    float ang = atan(q.y, q.x);
    float turn = ang / 6.2831853 + 0.5;
    float spikes = 7.0 + floor(3.0 * fW(p_phase * 5.3 + fi * 0.71));
    float cell = floor(turn * spikes);
    float sec = fract(turn * spikes);
    float w = abs(sec - 0.5) * 2.0;
    float hcell = hash21(vec2(cell + fi * 7.0, 1.3 + floor(p_phase * 97.0)));
    float len = 1.0 - 0.55 * hcell;
    float edge = mix(0.19, len, pow(w, 1.65)) * R;
    float dStar = r - edge;
    float starCov = fillw(dStar, max(1.3 * R, 0.03 * Q)) * keep;

    float lateral = (1.0 - w) * (3.14159265 / spikes) * r;
    float lw = max(0.022 * R * (1.65 - r / max(R * 1.65, 1e-3)), 0.8 * px);
    float lineCov = fillw(lateral - lw, max(2.0 * lw, 0.02 * Q)) * step(r, R * 1.65) * step(0.10 * R, r) * keep;

    float xr = clamp(r / max(R, 1e-3), 0.0, 1.5);
    vec3 starCol = mix(c1, c0, smoothstep(0.14, 0.52, xr));
    starCol = mix(c2, starCol, smoothstep(0.02, 0.20, xr));
    vec3 lineCol = mix(c0, c2, clamp(1.0 - r / max(R * 1.6, 1e-3), 0.0, 1.0));

    vec4 local = paneOver(vec4(starCol, starCov), vec4(lineCol, lineCov));
    float glowA = (1.0 - S) * EDGE * 0.32 * halo(max(dStar, 0.0), R * 0.55) * keep;
    local = paneOver(local, vec4(c0, glowA));
    acc = paneOver(local, acc);
    }
    }
  }
  return acc;
}`,
});

/**
 * Meltwater trails running down the glass from each hit and the bright bead at the head of each trail.
 * c0 is the trail at the hit (primary), c1 its middle (secondary), c2 the trail foot, bead and glow (accent).
 */
export const hailRunoff = defineShape({
  name: 'hail-windscreen-runoff',
  about: 'Melt streaks sliding down the glass with a bright bead leading each one. c0 trail top, c1 trail mid, c2 bead.',
  params: { glass: 1, count: 5, phase: 0, stagger: 0.6, runDur: 0.9, streakLen: 0.7, streakW: 1, beadSize: 1, solid: 0 },
  glsl: `${STRIKE_FNS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float G = max(p_glass, 0.1);
  float Q = QUADW * G;
  vec2 p = uv * Q + vec2(0.0, QUADY * G);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv))) * Q;
  float n = max(p_count, 1.0);
  float dur = max(p_runDur, 0.05);
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float hx = strikeX(fi, n, p_phase) * G;
    float hy = strikeY(fi, n, p_phase) * G;
    float ht = strikeT(fi, n, p_phase, p_stagger);
    float age = T - ht - 0.04;
    if (fi < n && age > 0.0 && age < dur) {
    float u = age / dur;
    float head = 0.18 * u + 0.82 * u * u;
    float reach = min(p_streakLen * 1.55 * G, hy + 0.78 * G);
    float u1 = fW(p_phase + fi * 0.6180339887);
    float u2 = fW(p_phase * 2.3 + fi * 0.7548776662);
    float u3 = fW(p_phase * 3.7 + fi * 0.5698402910);
    float drift = (u1 - 0.5) * 0.42 * reach;
    float wobA = (0.024 + 0.040 * u3) * reach;
    float wobP = u2 * 6.2831853 + fi * 1.7;
    float endFade = 1.0 - smoothstep(0.68, 0.96, u);

    float s = (hy - p.y) / max(reach, 1e-3);
    float xc = hx + drift * s * s + wobA * sin(s * 4.6 + wobP) * s;
    float halfW = 0.046 * p_streakW * G * (0.45 + 0.55 * smoothstep(0.0, 0.34, s)) * smoothstep(0.0, 0.06, s) * endFade;
    float inRange = step(0.0, s) * step(s, head);
    float trailCov = fillw(abs(p.x - xc) - halfW, max(2.0 * halfW, 0.02 * Q)) * inRange * step(0.001, halfW);
    float ts = clamp(s, 0.0, 1.0);
    vec3 trailCol = mix(c0, c1, smoothstep(0.05, 0.58, ts));
    trailCol = mix(trailCol, c2, smoothstep(0.55, 0.98, ts));

    float bx = hx + drift * head * head + wobA * sin(head * 4.6 + wobP) * head;
    float by = hy - reach * head;
    float br = 0.082 * p_beadSize * G * (0.72 + 0.28 * smoothstep(0.0, 0.22, u)) * endFade;
    float brD = max(br, 1.15 * px);
    float beadOn = step(0.03, endFade);
    vec2 q = p - vec2(bx, by);
    float r = length(q);
    float d = r - brD;
    float beadCov = fillw(d, max(2.0 * brD, 0.02 * Q)) * beadOn;
    float xr = clamp(r / max(brD, 1e-3), 0.0, 1.5);
    vec3 beadCol = mix(c2, c1, smoothstep(0.30, 0.95, xr));
    beadCol = mix(beadCol, c0, smoothstep(0.85, 1.25, xr) * 0.6);
    vec2 hq = (q - vec2(-0.28, 0.32) * brD) / max(brD, 1e-3);
    float hi = fillw((length(hq) - 0.30) * brD, max(0.8 * brD, 0.02 * Q));
    beadCol = mix(beadCol, mix(c2, c0, 0.75), hi);
    float glowA = (1.0 - S) * EDGE * 0.30 * halo(max(d, 0.0), brD * 1.1) * beadOn;

    vec4 local = paneOver(vec4(beadCol, beadCov), vec4(trailCol, trailCov));
    local = paneOver(local, vec4(c2, glowA));
    acc = paneOver(local, acc);
    }
  }
  return acc;
}`,
});

/**
 * Small four-point ice glints: a sparkle where each stone strikes and another where its bead reaches the trail foot.
 * c0 is the hot centre (core), c1 the spikes and glow (accent), c2 the outer ray tint (primary).
 */
export const hailGlints = defineShape({
  name: 'hail-windscreen-glints',
  about: 'Four-point ice sparkles at each impact and at the foot of each melt trail. c0 centre, c1 spikes, c2 ray tint.',
  params: { glass: 1, count: 5, phase: 0, stagger: 0.6, runDur: 0.9, streakLen: 0.7, beadSize: 1, solid: 0 },
  glsl: `${STRIKE_FNS}
vec4 sparkle(vec2 p, vec2 c, float R, float rot, float Q) {
  if (R <= 0.001) return vec4(0.0);
  vec2 rq = rot2(rot) * (p - c);
  float r = length(rq);
  float a = atan(rq.y, rq.x);
  float edge = R * pow(abs(cos(2.0 * a)), 3.2);
  float d = (r - edge) * 0.72;
  float cov = fillw(d, max(1.8 * R, 0.025 * Q));
  float dotCov = fillw(r - R * 0.26, max(0.8 * R, 0.02 * Q));
  vec3 col = mix(c1, c0, clamp(1.0 - r / max(R, 1e-3) * 1.1, 0.0, 1.0));
  col = mix(col, c0, dotCov);
  col = mix(col, c2, smoothstep(0.55, 0.95, r / max(R, 1e-3)) * 0.45);
  vec4 body = vec4(col, max(cov, dotCov));
  float glowA = (1.0 - p_solid) * EDGE * 0.45 * halo(max(r - edge, 0.0), R * 0.95);
  return paneOver(body, vec4(c1, glowA));
}
vec4 shape(vec2 uv) {
  float G = max(p_glass, 0.1);
  float Q = QUADW * G;
  vec2 p = uv * Q + vec2(0.0, QUADY * G);
  float n = max(p_count, 1.0);
  vec4 acc = vec4(0.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float hx = strikeX(fi, n, p_phase) * G;
    float hy = strikeY(fi, n, p_phase) * G;
    float ht = strikeT(fi, n, p_phase, p_stagger);
    float u1 = fW(p_phase + fi * 0.6180339887);
    float u2 = fW(p_phase * 2.3 + fi * 0.7548776662);
    float u3 = fW(p_phase * 3.7 + fi * 0.5698402910);
    float R0 = 0.12 * p_beadSize * G;
    if (fi < n) {

    float a1 = T - ht;
    if (a1 >= 0.0 && a1 < 0.32) {
      float v = a1 / 0.32;
      float b = sin(3.14159265 * v);
      float R = R0 * (0.25 + 0.75 * b) * smoothstep(0.0, 0.14, v) * (1.0 - smoothstep(0.70, 1.0, v));
      acc = paneOver(sparkle(p, vec2(hx - 0.30 * G, hy + 0.34 * G), R, 0.45 + fi * 0.7, Q), acc);
    }

    float reach = min(p_streakLen * 1.55 * G, hy + 0.78 * G);
    float ex = hx + (u1 - 0.5) * 0.42 * reach + (0.024 + 0.040 * u3) * reach * sin(4.6 + u2 * 6.2831853 + fi * 1.7);
    float ey = hy - reach;
    float a2 = T - (ht + 0.04 + max(p_runDur, 0.05) * 0.93);
    if (a2 >= 0.0 && a2 < 0.26) {
      float v2 = a2 / 0.26;
      float b2 = sin(3.14159265 * v2);
      float R2 = R0 * 0.9 * (0.25 + 0.75 * b2) * smoothstep(0.0, 0.16, v2) * (1.0 - smoothstep(0.68, 1.0, v2));
      acc = paneOver(sparkle(p, vec2(ex, ey), R2, 1.1 + fi, Q), acc);
    }
    }
  }
  return acc;
}`,
});
