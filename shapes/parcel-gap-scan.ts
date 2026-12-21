// Shapes for a red scanner sweeping a parcel line: the conveyor belt (`beltRail`), the parcel boxes with a bright
// scan stripe where the beam crosses them (`parcelBox`), the vertical laser bar with its trailing wash (`laserBar`),
// and the interval bracket that opens in each gap between successive parcels (`gapMeasure`).
// Local coordinates are in effect units: q = uv * SIZE.x, so one quad map is share conventions; distances are
// converted back to uv with `inv` before fill()/inked(), which keep the theme's edge softness and ink outline.
import { defineShape } from '../core/define.ts';

const HELPERS = `
float pgBox(vec2 p, vec2 b, float r) {
  r = min(r, min(b.x, b.y));
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float pgCov(float d, float detail, float inv) {
  return fillw(d * inv, max(detail * inv, 0.002));
}
`;

export const beltRail = defineShape({
  name: 'parcel-gap-belt',
  about: 'A slatted conveyor belt strip with rail highlights and exposed end rollers, collapsing open and shut by `open`.',
  params: { half: 2.2, open: 1, seed: 0 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float sc = max(p_open, 0.001);
  float live = step(0.02, p_open);
  float inv = sc / max(SIZE.x, 1e-4);
  vec2 q = uv * (SIZE.x / sc);
  float hw = p_half + 0.13;
  float hs = 0.085;
  float dSlab = pgBox(q, vec2(hw, hs), 0.05);
  vec2 rp = vec2(abs(q.x) - (hw - 0.02), q.y);
  float dRoll = length(rp) - 0.095;
  float dHub = length(rp) - 0.034;
  float dOuter = min(dSlab, dRoll);
  float yT = clamp((q.y + hs) / (2.0 * hs), 0.0, 1.0);
  vec3 paint = mix(c1 * 0.5, c0, yT);
  float pitch = 0.18;
  float cell = fract(q.x / pitch + 0.5) - 0.5;
  float dSlat = abs(cell) * pitch - 0.012;
  paint = mix(paint, c1 * 0.36, pgCov(max(dSlat, dSlab), 0.02, inv) * 0.75);
  float dTop = max(abs(q.y - (hs - 0.021)) - 0.009, dSlab);
  float dBot = max(abs(q.y + (hs - 0.021)) - 0.009, dSlab);
  paint = mix(paint, c2, pgCov(dTop, 0.016, inv) * 0.9);
  paint = mix(paint, c1 * 0.42, pgCov(dBot, 0.016, inv) * 0.8);
  paint = mix(paint, c0, pgCov(dRoll, 0.02, inv));
  paint = mix(paint, c2 * 0.9, pgCov(dHub, 0.018, inv));
  float inkK = max(1.0, 1.4 * uStyle.z / max(0.17 * inv, 0.02));
  return vec4(inked(paint, dOuter * inv * inkK), pgCov(dOuter, 0.035, inv) * live);
}`,
});

export const parcelBox = defineShape({
  name: 'parcel-gap-box',
  about: 'A shipping parcel box with a fold seam, a paper label and a tape strip, brightening where a scan stripe crosses its face.',
  params: { w: 0.4, h: 0.4, open: 1, scan: 9, scanW: 0.08, seed: 0 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float sc = clamp(p_open, 0.0, 1.0);
  float live = step(0.02, sc);
  float inv = 1.0 / max(SIZE.x, 1e-4);
  vec2 q = uv * SIZE.x;
  float W = max(p_w * sc, 0.001);
  float H = max(p_h * sc, 0.001);
  vec2 b = q - vec2(0.0, -(p_h - H));
  float dB = pgBox(b, vec2(W, H), min(0.035, min(W, H) * 0.45));
  float yN = clamp((b.y + H) / max(2.0 * H, 1e-3), 0.0, 1.0);
  vec3 paint = mix(c1 * 0.62, c0, smoothstep(0.05, 0.95, yN));
  float dSeam = max(abs(b.y - H * 0.52) - 0.008, dB);
  paint = mix(paint, c1 * 0.45, pgCov(dSeam, 0.018, inv) * 0.85);
  vec2 lc = vec2(-W * 0.42, -H * 0.34);
  vec2 lh = vec2(min(0.16, W * 0.34), min(0.10, H * 0.24));
  float dLab = pgBox(b - lc, lh, min(lh.x, lh.y) * 0.24);
  paint = mix(paint, c1 * 0.34, pgCov(max(dLab, dB), 0.02, inv));
  float dL1 = max(abs(b.y - (lc.y + lh.y * 0.26)) - 0.009, max(abs(b.x - lc.x) - lh.x * 0.62, dLab));
  float dL2 = max(abs(b.y - (lc.y - lh.y * 0.34)) - 0.009, max(abs(b.x - (lc.x - lh.x * 0.14)) - lh.x * 0.42, dLab));
  float lineA = max(pgCov(dL1, 0.016, inv), pgCov(dL2, 0.016, inv));
  paint = mix(paint, c0, lineA * 0.9);
  float tw = min(0.068, W * 0.34);
  float dTape = max(pgBox(b, vec2(tw, H), 0.0), dB);
  paint = mix(paint, c2, pgCov(dTape, 0.02, inv) * 0.92);
  float sx = abs(b.x - p_scan);
  float hit = 1.0 - smoothstep(p_scanW * 0.35, max(p_scanW, 0.001), sx);
  float nearB = 1.0 - smoothstep(p_scanW, p_scanW * 3.5 + 0.22, sx);
  paint = mix(paint, c0, 0.32 * hit);
  paint = mix(paint, c2, 0.42 * hit);
  paint = paint * (1.0 + 0.3 * hit + 0.14 * nearB);
  return vec4(inked(paint, dB * inv), pgCov(dB, 0.03, inv) * live);
}`,
});

export const laserBar = defineShape({
  name: 'parcel-gap-laser',
  about: 'A vertical laser scan bar with end caps, a bright core and a trailing wash behind it; flat themes get a solid bar and block.',
  params: { width: 0.08, height: 0.78, trail: 0.55, gain: 1, bloom: 1 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float inv = 1.0 / max(SIZE.x, 1e-4);
  vec2 q = uv * SIZE.x;
  float live = step(0.02, p_gain);
  float g = clamp(p_gain, 0.0, 1.0);
  float w = max(p_width * g, 0.001);
  float H = p_height * (0.6 + 0.4 * g);
  float dB = pgBox(q, vec2(w, H), min(w * 0.45, 0.03));
  float dC = pgBox(q, vec2(w * 0.42, H), min(w * 0.2, 0.02));
  vec2 cq = vec2(q.x, abs(q.y) - (H + 0.055));
  float dCap = pgBox(cq, vec2(w * 2.1 + 0.055, 0.034), 0.02);
  float dDot = pgBox(cq, vec2(w * 0.6 + 0.02, 0.016), 0.01);
  float L = p_trail * g * 0.55;
  float x0 = -w - L;
  float x1 = -w * 0.4;
  vec2 tc = vec2((x0 + x1) * 0.5, 0.0);
  float dTrail = pgBox(q - tc, vec2(max((x1 - x0) * 0.5, 0.001), H * 0.94), 0.02);
  float isSoft = step(0.2, EDGE);

  float aB = pgCov(dB, 0.022, inv) * live;
  float aC = pgCov(dC, 0.016, inv) * live;
  float aK = pgCov(dCap, 0.02, inv) * live;
  float aD = pgCov(dDot, 0.016, inv) * live;

  vec3 flatPaint = c2 * 0.9;
  float flatA = pgCov(dTrail, 0.02, inv) * live;
  flatPaint = mix(flatPaint, c1, aB);
  flatA = max(flatA, aB);
  flatPaint = mix(flatPaint, c0, aC);
  flatA = max(flatA, aC);
  flatPaint = mix(flatPaint, c0, aK);
  flatA = max(flatA, aK);
  flatPaint = mix(flatPaint, c2, aD);
  flatA = max(flatA, aD);
  float dInk = min(min(dB, dC), min(dCap, min(dTrail, dDot)));
  float inkK = max(1.0, 1.4 * uStyle.z / max(0.068 * inv, 0.02));
  flatPaint = inked(flatPaint, dInk * inv * inkK);

  float lag = clamp(-q.x / max(p_trail * g, 0.02), 0.0, 1.0);
  float inY = 1.0 - smoothstep(H * 0.82, H, abs(q.y));
  float aTrail = step(0.0, -q.x) * pow(1.0 - lag, 1.7) * 0.62 * inY * live;
  vec3 softPaint = mix(c2, c1, 1.0 - lag);
  float softA = aTrail;
  float dBody = min(dB, dCap);
  float aHalo = EDGE * p_bloom * 0.5 * halo(max(dBody, 0.0), max(w * 2.2, 0.14)) * live;
  softPaint = mix(softPaint, c1, clamp(aHalo * 1.8, 0.0, 1.0));
  softA = max(softA, aHalo);
  softPaint = mix(softPaint, c1, aB);
  softA = max(softA, aB);
  softPaint = mix(softPaint, c0, aC);
  softA = max(softA, aC);
  softPaint = mix(softPaint, c0, aK);
  softA = max(softA, aK);
  softPaint = mix(softPaint, c2, aD);
  softA = max(softA, aD);
  return vec4(mix(flatPaint, softPaint, isSoft), mix(flatA, softA, isSoft));
}`,
});

export const gapMeasure = defineShape({
  name: 'parcel-gap-measure',
  about: 'An interval bracket with two end ticks, a centre diamond and a holding wash, opening from the middle to mark a gap between parcels.',
  params: { gap: 0.21, tick: 0.3, thick: 0.07, open: 1, lit: 1, bloom: 1 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float inv = 1.0 / max(SIZE.x, 1e-4);
  vec2 q = uv * SIZE.x;
  float live = step(0.02, p_open);
  float xEnd = max(p_gap * p_open, 0.0);
  float tY = max(p_tick * p_open, 0.0);
  float th = max(p_thick * 0.5, 0.008);
  float dBar = pgBox(q, vec2(max(xEnd, 0.002), th), th);
  float dTick = pgBox(vec2(abs(q.x) - xEnd, q.y), vec2(th, max(tY, 0.001)), th);
  float diaR = min(p_thick * 1.5, p_gap * 0.95) * clamp(p_lit, 0.0, 1.0) * step(0.01, p_open);
  float dDia = (abs(q.x) + abs(q.y)) - diaR;
  float liveDia = step(0.004, diaR);
  float dDiaU = dDia + (1.0 - liveDia);
  float dUnion = min(min(dBar, dTick), dDiaU);
  float isSoft = step(0.2, EDGE);
  float aBar = pgCov(dBar, 0.02, inv) * live;
  float aTick = pgCov(dTick, 0.02, inv) * live;
  float aDia = pgCov(dDiaU, 0.018, inv) * live;

  vec3 flatPaint = mix(c1, c0, aTick);
  float flatA = max(aBar, aTick);
  flatPaint = mix(flatPaint, c2, aDia);
  flatA = max(flatA, aDia);
  float inkK = max(1.0, 1.4 * uStyle.z / max(p_thick * inv, 0.02));
  flatPaint = inked(flatPaint, dUnion * inv * inkK);

  float dFill = pgBox(q, vec2(max(xEnd * 0.96, 0.001), max(tY * 0.82, 0.001)), min(th, max(tY * 0.2, 0.001)));
  float aFill = pgCov(dFill, 0.06, inv) * EDGE * (0.12 + 0.14 * clamp(p_lit, 0.0, 1.0)) * live;
  vec3 softPaint = c1;
  float softA = aFill;
  float aHalo = EDGE * p_bloom * 0.55 * clamp(p_lit, 0.0, 1.0) * halo(max(min(dBar, dTick), 0.0), max(p_thick * 2.6 + 0.02, 0.13)) * live;
  softPaint = mix(softPaint, c2, clamp(aHalo * 1.8, 0.0, 1.0));
  softA = max(softA, aHalo);
  softPaint = mix(softPaint, c1, aBar);
  softA = max(softA, aBar);
  softPaint = mix(softPaint, c0, aTick);
  softA = max(softA, aTick);
  softPaint = mix(softPaint, c2, aDia);
  softA = max(softA, aDia);
  return vec4(mix(flatPaint, softPaint, isSoft), mix(flatA, softA, isSoft));
}`,
});
