// Shapes for reward.completion-compass: a navigation compass dial with a bezel, graduation ticks, a compass
// rose and a north marker whose lit wedge runs around with the rim light; and a two-tone needle with a pivot hub
// that swings to north.
import { defineShape } from '../core/define.ts';

/** A round navigation compass dial: bezel, tick ring, compass rose star and north marker, lit by an angular wipe. */
export const compassDial = defineShape({
  name: 'completion-compass-dial',
  about: 'A round navigation compass dial with a bezel, graduation ticks, a compass rose and a north marker; a sweep turns its face and markings on.',
  params: {
    /** Overall light level on the markings, 0 (dim) to 1 (fully lit). */
    lit: 1,
    /** Clockwise turn of the lit wipe from 12 o'clock, 0..1 (1 is the whole dial). */
    wipe: 1,
    /** Graduation ticks around the inner track. */
    ticks: 12,
    /** Points of the compass rose (even numbers give the classic rose). */
    points: 8,
  },
  thin: '',
  glsl: `float ccStarBound(float ang, float n, float rLong, float rShort) {
  float sec = 6.2831853 / n;
  float t = ang / sec;
  float idx = floor(t + 0.5);
  float frac = t - idx;
  float odd = mod(idx, 2.0);
  float rNear = mix(rLong, rShort, odd);
  float rFar = mix(rShort, rLong, odd);
  float th = abs(frac) * sec;
  float den = rFar * sin(sec - th) + rNear * sin(th);
  return (rNear * rFar * sin(sec)) / max(den, 1e-5);
}

vec4 shape(vec2 uv) {
  float soft = smoothstep(0.15, 0.45, EDGE);
  float r = length(uv);
  float outerR = 0.82;
  if (r > outerR + 0.16) return vec4(0.0);
  float bezelW = min(max(0.075 * outerR, PIXEL * 1.3), outerR * 0.45);
  float innerR = outerR - bezelW;
  float dOuter = r - outerR;
  float dBezel = abs(r - (outerR - bezelW * 0.5)) - bezelW * 0.5;

  // Polar angle clockwise from 12 o'clock: 0 at north, TAU after a full lap.
  float ang = mod(atan(uv.x, uv.y) + 6.2831853, 6.2831853);
  float turn = ang / 6.2831853;
  float lit = clamp(p_lit, 0.0, 1.2);
  float wipe = clamp(p_wipe, 0.0, 1.04);
  float litSoft = mix(0.001, 0.034, soft);
  float zone = 1.0 - smoothstep(wipe - litSoft, wipe + litSoft, turn);
  float zl = clamp(zone * lit, 0.0, 1.0);

  // Face plate: deep secondary, warming toward primary where the wipe has passed.
  float shade = mix(0.26, 0.48, soft);
  vec3 faceCol = mix(c1 * shade, mix(c1, c0, 0.4) * (0.68 + 0.42 * lit), 0.6 * zl);

  // Faint engraved rings inside the face.
  float dRing = min(abs(r - innerR * 0.76), abs(r - innerR * 0.40)) - max(0.006, PIXEL * 0.5);
  float ringMask = fillw(dRing, 0.08);
  faceCol = mix(faceCol, mix(c0, c2, 0.35), ringMask * (0.28 + 0.42 * zl));

  // Compass rose: alternating long and short points, each point split light and shade.
  float nStar = max(floor(p_points + 0.5), 3.0);
  float secStar = 6.2831853 / nStar;
  float rLong = innerR * 0.63;
  float rShort = innerR * 0.29;
  float sb = ccStarBound(ang, nStar, rLong, rShort);
  float dStar = r - sb;
  float starHalf = step(0.0, fract(ang / secStar + 0.5) - 0.5);
  float starMask = fillw(dStar, 0.22);
  vec3 starDim = mix(c1 * 0.9, c2 * 0.62, 0.45);
  vec3 starLit = mix(c2, c0, 0.18 + 0.16 * (1.0 - smoothstep(0.0, rLong, r)));
  vec3 starCol = mix(starDim, starLit, 0.35 + 0.65 * zl);
  starCol = mix(starCol * 0.62, starCol, starHalf);

  // Graduation ticks: uniform inner track plus four longer cardinal ticks.
  float nTick = max(floor(p_ticks + 0.5), 4.0);
  float secT = 6.2831853 / nTick;
  float aTick = abs(mod(ang + secT * 0.5, secT) - secT * 0.5);
  float halfT = max(0.011, PIXEL * 0.6);
  float dTick = max(aTick * r - halfT, max(r - (innerR - 0.03), (innerR - 0.15) - r));
  float sec4 = 6.2831853 / 4.0;
  float aCard = abs(mod(ang + sec4 * 0.5, sec4) - sec4 * 0.5);
  float dCard = max(aCard * r - halfT * 1.7, max(r - (innerR - 0.03), (innerR - 0.25) - r));
  float tickMask = max(fillw(dTick, 0.12), fillw(dCard, 0.14));
  vec3 tickCol = mix(c1 * 0.85, mix(c2, c0, 0.32), zl);
  tickCol = mix(tickCol, c2, 0.35 * (1.0 - zl));

  // North marker: a small inward-pointing triangle just under the bezel at 12 o'clock.
  vec2 np = uv - vec2(0.0, innerR - 0.085);
  float nt = clamp((np.y + 0.055) / 0.11, 0.0, 1.0);
  float dNorth = max(abs(np.x) - 0.042 * nt, abs(np.y) - 0.055);
  float northMask = fillw(dNorth, 0.1);
  vec3 northCol = mix(c1 * 0.8, c0, clamp(0.3 + 0.7 * lit, 0.0, 1.0));

  // Machined bezel: secondary body with a primary sheen, igniting to accent where the sweep passed.
  float sheen = smoothstep(-0.7, 0.75, uv.y - uv.x * 0.55);
  vec3 bezelCol = mix(c1, c0, 0.28 + 0.46 * sheen);
  bezelCol = mix(bezelCol, mix(c2, c0, 0.25), 0.75 * zl);

  vec3 rgb = faceCol;
  rgb = mix(rgb, starCol, starMask);
  rgb = mix(rgb, tickCol, tickMask);
  rgb = mix(rgb, northCol, northMask);
  rgb = mix(rgb, bezelCol, fillw(dBezel, 0.28));

  float body = fill(dOuter);
  float haloA = EDGE * (0.16 + 0.34 * clamp(lit, 0.0, 1.0)) * halo(max(dOuter, 0.0), 0.15);
  float a = max(body, haloA);
  vec3 outCol = body > 0.01 ? inked(rgb, dOuter) : mix(c0, c2, 0.5);
  return vec4(outCol, a);
}`,
});

/** A two-tone magnetic needle with a round pivot hub, pointing north (up) when angle is 0 and turning clockwise. */
export const compassNeedle = defineShape({
  name: 'completion-compass-needle',
  about: 'A two-tone compass needle with a pointed north half, shorter tail and round pivot hub, lit brighter as it settles.',
  params: {
    /** Clockwise rotation from north in radians. */
    angle: 0,
    /** Brightness of the needle, 0 (dim) to 1 (fully lit). */
    lit: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_angle) * uv;
  float lit = clamp(p_lit, 0.0, 1.0);

  float tipY = 0.70;
  float tailY = -0.5;
  float shaftW = 0.105;
  float northFrac = clamp(q.y / tipY, 0.0, 1.0);
  float southFrac = clamp(-q.y / (-tailY), 0.0, 1.0);
  float halfW = q.y >= 0.0 ? shaftW * (1.0 - northFrac) : shaftW * (1.0 - southFrac);
  float dNeedle = max(abs(q.x) - halfW, max(q.y - tipY, tailY - q.y));

  float hubR = 0.092;
  float dHub = length(q) - hubR;
  float dDot = length(q) - 0.034;

  vec3 northCol = mix(c0 * 0.78, mix(c0, c2, 0.16), lit);
  vec3 southCol = mix(c1 * 0.72, mix(c1, c0, 0.16), lit);
  vec3 col = mix(southCol, northCol, step(0.0, q.y));
  col = inked(col, dNeedle);

  vec3 hubCol = inked(mix(c2 * 0.78, mix(c2, c0, 0.22), lit), dHub);
  col = mix(col, hubCol, fillw(dHub, 0.25));
  col = mix(col, c0, fillw(dDot, 0.1));

  float bodyA = max(fill(dNeedle), fillw(dHub, 0.25));
  float haloA = EDGE * (0.08 + 0.32 * lit) * halo(max(dNeedle, 0.0), 0.055);
  float a = max(bodyA, haloA);
  vec3 outCol = bodyA > 0.01 ? col : mix(c0, c2, 0.5);
  return vec4(outCol, a);
}`,
});
