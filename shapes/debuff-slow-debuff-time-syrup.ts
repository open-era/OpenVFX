// Shapes for debuff.slow-debuff-time-syrup: a thick, glossy ring of viscous time-syrup circling a slowed
// fighter's waist, sagging smoothly toward the knees and rising back up, paired with a perspective floor
// puddle and a sluggish slow-time clock dial.
//
// All motion is driven strictly by U with whole lap/sag counts so the 3 s loop wraps with zero seam.
// Every shape uses exact Euclidean ellipse distance and keeps generous inset margins inside its quad.
import { defineShape } from '../core/define.ts';

export const treacleHalo = defineShape({
  name: 'treacle-halo',
  about:
    'A thick, viscous elliptical ring of glossy treacle circling the waist, with orbiting syrup bulges, ' +
    'rounded pendant drips along its underside and wet specular highlights. Body in c0, specular in c1, deep syrup in c2.',
  params: {
    /** Elliptical x radius in uv space (kept <= 0.68 to leave generous border margin). */
    rx: 0.58,
    /** Elliptical y radius in uv space (perspective tilt around the waist). */
    ry: 0.21,
    /** Base ring tube half-thickness in uv space. */
    thick: 0.085,
    /** Vertical sag amplitude in uv space (0 at waist, negative toward knees). */
    sagAmp: 0.24,
    /** Whole sag cycles per loop period. */
    sagCycles: 2,
    /** Whole orbiting laps per loop period (0 for calm/reduced motion). */
    laps: 2,
    /** Per-play phase offset, 0..1. */
    phase: 0,
    /** Length multiplier of the hanging syrup stalactites under the ring. */
    dripLen: 1,
    /** Open/close scale 0..1 so the ring grows in and shrinks shut cleanly in every theme. */
    open: 1,
  },
  thin: '',
  glsl: `
float tdCap(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

vec4 shape(vec2 uv) {
  float sc = clamp(p_open, 0.0, 1.0);
  float minSc = EDGE < 0.2 ? 0.20 : 0.02;
  if (sc < minSc) return vec4(0.0);

  // Smooth viscous sag from waist (+0.20 * sc) down to knees (-sagAmp) and slowly back up.
  float sagCycles = max(1.0, floor(p_sagCycles + 0.5));
  float sagWave = 0.5 - 0.5 * cos(6.2831853 * sagCycles * U);
  // Heavy viscous dwell near the bottom sag (spends slightly longer hanging low at the knees).
  float heavySag = pow(sagWave, 0.78);
  float yCenter = (0.20 - p_sagAmp * heavySag) * sc;

  vec2 q = uv - vec2(0.0, yCenter);
  float rx = max(p_rx * sc, 0.04);
  float ry = max(p_ry * sc, 0.02);

  // Exact-gradient Euclidean approximation to the ellipse curve: |grad(elen)| = |en / r| / elen.
  vec2 en = vec2(q.x / rx, q.y / ry);
  float elen = max(length(en), 1e-4);
  float ang = atan(en.y, en.x);
  vec2 gradRaw = vec2(en.x / rx, en.y / ry);
  float gLen = max(length(gradRaw), 1e-4);
  float dEllipse = (elen - 1.0) * elen / gLen;

  // Perspective depth cue: front of ring (en.y < 0) is thicker and closer than the back arc.
  float front = (1.0 - smoothstep(-0.65, 0.65, en.y / elen));

  // Orbiting viscous syrup lobes circling steadily around the waist; slightly trimmer at top/bottom poles
  // so thick syrup bands never pinch the central waist hole closed.
  float laps = floor(p_laps + 0.5);
  float spinAng = ang - 6.2831853 * (laps * U + p_phase);
  float lobeA = 0.5 + 0.5 * cos(spinAng * 3.0);
  float lobeB = 0.5 + 0.5 * cos(spinAng * 5.0 + 1.7);
  float sideEase = 0.84 + 0.16 * abs(cos(ang));
  float bulge = (0.78 + 0.20 * lobeA + 0.10 * lobeB) * (0.86 + 0.24 * front) * sideEase;

  float tubeR = p_thick * sc * bulge;
  float dRing = abs(dEllipse) - tubeR;

  // Rounded hanging viscous treacle stalactites on the front underside of the ring (5 orbiting drops).
  float stretch = (0.55 + 0.45 * heavySag) * clamp(p_dripLen, 0.15, 2.0);
  float dDrips = 10.0;
  float spinBase = 6.2831853 * (laps * U + p_phase);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float da = mod(spinBase + fi * (6.2831853 / 5.0), 6.2831853);
    // Only drops currently on the front/side arc (sin(da) < 0.2) hang visibly downward.
    float vis = (1.0 - smoothstep(-0.25, 0.25, sin(da)));
    float vary = 0.72 + 0.28 * sin(fi * 2.4 + 0.8);
    float dropL = tubeR * (1.1 + 1.55 * stretch) * vis * vary;
    if (dropL > 0.01) {
      vec2 root = vec2(cos(da) * rx, sin(da) * ry);
      vec2 tip = root - vec2(0.0, dropL);
      float stemD = tdCap(q, root, tip, tubeR * 0.34 * vis);
      float bulbD = length(q - tip) - tubeR * 0.46 * vis;
      dDrips = min(dDrips, min(stemD, bulbD));
    }
  }

  // Smooth viscous fillet blending the rounded pendant drips into the main treacle ring.
  float kSmooth = max(tubeR * 0.55, 0.014);
  float h = clamp(0.5 + 0.5 * (dDrips - dRing) / kSmooth, 0.0, 1.0);
  float dBody = mix(dDrips, dRing, h) - kSmooth * h * (1.0 - h);

  // Generous border guard so nothing ever clips the quad border even at max sag + max dripWeight.
  float borderMask = 1.0 - smoothstep(0.84, 0.94, max(abs(uv.x), abs(uv.y)));

  // Glossy treacle shading: deep c2 underside/back arc, vibrant c0 syrup body, wet c1 specular ridge on top.
  float tubeNorm = clamp(-dBody / max(tubeR, 0.006), 0.0, 1.0);
  float rimY = (q.y - (en.y / elen) * ry) / max(tubeR, 0.01);
  float topSheen = smoothstep(-0.2, 0.65, rimY);
  float specBead = pow(clamp(tubeNorm * (0.45 + 0.55 * topSheen) * (0.58 + 0.42 * lobeA), 0.0, 1.0), 2.0);
  float isDrip = 1.0 - smoothstep(-0.01, 0.025, dDrips - dRing);

  vec3 col = mix(c2, c0, 0.32 + 0.68 * front * (0.48 + 0.52 * tubeNorm));
  col = mix(col, mix(c2, c0, 0.55), isDrip * 0.32);
  if (EDGE < 0.2) {
    float celSpec = step(0.45, specBead);
    col = mix(col, c1, celSpec * 0.90);
  } else {
    col = mix(col, c1, clamp(specBead * 0.94, 0.0, 0.96));
  }

  float bodyCov = fillw(dBody, 0.34) * borderMask;
  float softHalo = EDGE * 0.46 * halo(max(dBody, 0.0), 0.10 * sc) * borderMask;
  float outA = max(bodyCov, softHalo);
  vec3 outCol = mix(mix(c0, c1, 0.3), inked(col, dBody), clamp(bodyCov * 1.4, 0.0, 1.0));
  return vec4(outCol, outA);
}`,
});

export const treaclePool = defineShape({
  name: 'treacle-pool',
  about:
    'A perspective-tilted glossy puddle of slow-rippling treacle pooled around the slowed fighter feet: deep c0 body, ' +
    'viscous c1 ripple rings and bright c2 outer meniscus rim.',
  params: {
    /** Outer puddle radius in uv space (<= 0.72 for clean border margin). */
    radius: 0.66,
    /** Whole sag cycles per loop so the pool swells as the ring dips low. */
    sagCycles: 2,
    /** Per-play seed offset, 0..1. */
    phase: 0,
    /** Open/close scale, 0..1. */
    open: 1,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float sc = clamp(p_open, 0.0, 1.0);
  float minSc = EDGE < 0.2 ? 0.20 : 0.02;
  if (sc < minSc) return vec4(0.0);

  float sagCycles = max(1.0, floor(p_sagCycles + 0.5));
  float swell = 0.5 - 0.5 * cos(6.2831853 * sagCycles * U);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);

  // Organic slow-moving viscous puddle silhouette, seamless over U.
  float wob = 0.055 * cos(ang * 3.0 + p_phase * 6.2831853) + 0.032 * cos(ang * 5.0 - 6.2831853 * U);
  float rad = (p_radius * (0.90 + 0.10 * swell) + wob) * sc;
  float d = r - rad;

  // Slow concentric viscous ripple moving outward seamlessly with sagCycles * U.
  float ripR = fract(sagCycles * U + 0.35) * rad * 0.90;
  float dRip = abs(r - ripR) - max(0.045 * sc, PIXEL * 1.15);
  float ripMask = smoothstep(0.0, 0.22, ripR / max(rad, 0.05)) * (1.0 - smoothstep(0.70, 0.96, ripR / max(rad, 0.05)));

  // Glossy meniscus highlight near the outer rim of the treacle puddle.
  float rimBand = 1.0 - smoothstep(0.0, 0.10 * sc, abs(d + 0.05 * sc));

  vec3 col = mix(c0, c1, 0.20 + 0.36 * smoothstep(0.1, 0.9, r / max(rad, 0.05)));
  col = mix(col, c1, fillw(dRip, 0.28) * ripMask * 0.78);
  col = mix(col, c2, rimBand * (0.64 + 0.32 * swell));

  float borderMask = 1.0 - smoothstep(0.86, 0.96, max(abs(uv.x), abs(uv.y)));
  float fillA = fillw(d, 0.40) * borderMask;
  if (EDGE > 0.2) {
    float poolA = fillA * (0.44 + 0.30 * rimBand + 0.24 * fillw(dRip, 0.28) * ripMask);
    float outerGlow = EDGE * 0.28 * halo(max(d, 0.0), 0.12 * sc) * borderMask;
    return vec4(col, max(poolA, outerGlow));
  }
  return vec4(inked(col, d), fillA);
}`,
});

export const chronoDial = defineShape({
  name: 'chrono-dial',
  about:
    'A sluggish slow-time clock tick ring and sweeping dial marker circling the slowed unit: ticks and dial ring in c0, ' +
    'sweeping marker highlight in c1, recessed arc trail in c2.',
  params: {
    /** Dial x radius in uv space (<= 0.72). */
    rx: 0.66,
    /** Dial y radius in uv space (matches the treacle halo perspective tilt). */
    ry: 0.24,
    /** Vertical sag amplitude in uv space. */
    sagAmp: 0.24,
    /** Whole sag cycles per loop. */
    sagCycles: 2,
    /** Whole clock hand sweeps per loop (0 for calm reduced motion). */
    sweeps: 1,
    /** Strength/prominence multiplier, 0..1.6. */
    strength: 1,
    /** Open/close scale, 0..1. */
    open: 1,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float sc = clamp(p_open, 0.0, 1.0);
  float str = clamp(p_strength, 0.0, 1.8);
  float minSc = EDGE < 0.2 ? 0.22 : 0.04;
  if (sc < minSc || str < 0.02) return vec4(0.0);

  float sagCycles = max(1.0, floor(p_sagCycles + 0.5));
  float sagWave = 0.5 - 0.5 * cos(6.2831853 * sagCycles * U);
  float heavySag = pow(sagWave, 0.78);
  float yCenter = (0.20 - p_sagAmp * heavySag) * sc;

  vec2 q = uv - vec2(0.0, yCenter);
  float rx = max(p_rx * sc, 0.05);
  float ry = max(p_ry * sc, 0.025);
  vec2 en = vec2(q.x / rx, q.y / ry);
  float elen = max(length(en), 1e-4);
  float ang = atan(en.y, en.x);
  // Exact Euclidean distance approximation to the ellipse curve (no infinite-axis spikes).
  vec2 gradRaw = vec2(en.x / rx, en.y / ry);
  float gLen = max(length(gradRaw), 1e-4);
  float dEll = (elen - 1.0) * elen / gLen;

  // 12 crisp clock ticks around the elliptical orbit (cardinal ticks slightly larger).
  float tickStep = 6.2831853 / 12.0;
  float tickIdx = floor(ang / tickStep + 0.5);
  float tickAng = tickIdx * tickStep;
  float isCard = step(0.5, cos(tickIdx * 1.5707963) * cos(tickIdx * 1.5707963));
  float tickLen = (0.048 + 0.028 * isCard) * sc * (0.72 + 0.28 * str);
  float angDiff = abs(ang - tickAng);
  // Wrap-safe shortest angular distance near +/- PI.
  angDiff = min(angDiff, 6.2831853 - angDiff);
  float arcDist = angDiff * (rx * 0.72 + ry * 0.28);
  float tickHalfW = max((0.020 + 0.010 * isCard) * sc * (0.75 + 0.25 * str), PIXEL * 0.95);
  float dTick = max(arcDist - tickHalfW, abs(dEll) - tickLen);

  // Sluggish sweeping clock arc and bright pointer bead moving clockwise once per sweeps * U.
  float sweeps = floor(p_sweeps + 0.5);
  float handAng = 1.5707963 - 6.2831853 * sweeps * U;
  float behind = mod(handAng - ang + 6.2831853 * 2.0, 6.2831853);
  float arcTrail = 1.0 - smoothstep(0.0, 1.45, behind);
  vec2 handPt = vec2(cos(handAng) * rx, sin(handAng) * ry);
  float dHandBead = length(q - handPt) - max((0.036 + 0.016 * str) * sc, PIXEL * 1.2);
  float handTip = 1.0 - smoothstep(0.0, 0.28, min(behind, 6.2831853 - behind));

  float ringW = max((0.016 + 0.010 * str) * sc, PIXEL * 0.85);
  float dTrailRing = abs(dEll) - ringW;
  float trailCov = fillw(dTrailRing, 0.25) * (0.30 + 0.70 * arcTrail);
  float tickCov = fillw(dTick, 0.22);
  float beadCov = fillw(dHandBead, 0.24);

  float borderGuard = 1.0 - smoothstep(0.84, 0.94, max(abs(uv.x), abs(uv.y)));

  vec3 col = mix(c2, c0, 0.35 + 0.65 * clamp(tickCov + arcTrail * 0.55, 0.0, 1.0));
  col = mix(col, c1, clamp(max(handTip * 0.85, beadCov), 0.0, 0.96));

  float flatTrail = EDGE < 0.2 ? trailCov * step(0.40, arcTrail) : trailCov;
  float cov = max(max(tickCov, beadCov), flatTrail) * borderGuard;
  float dGlow = min(min(dTick, dHandBead), dTrailRing);
  float glowA = EDGE * 0.42 * min(str, 1.5) * halo(max(dGlow, 0.0), 0.075 * sc) * (0.35 + 0.65 * arcTrail) * borderGuard;
  return vec4(col, clamp(max(cov, glowA) * min(0.60 + 0.40 * str, 1.0), 0.0, 1.0));
}`,
});
