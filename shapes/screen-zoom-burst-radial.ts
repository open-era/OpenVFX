// Custom shapes for screen.zoom-burst-radial:
// 1. zoomStreaks: two staggered rings of sleek tapered radial optical light streaks that fan out and stretch
//    far from a sharp central aperture as the lens barrel pulls, then gather back toward the centre on release.
// 2. lensBarrel: a mechanical zoom lens barrel ring with engraved focal-length detent ticks and a thumb stop
//    index marker that rotates by the throw angle and returns smoothly when released.
import { defineShape } from '../core/define.ts';

/**
 * Radial photographic zoom-burst streaks fanning out from a sharp central aperture.
 * Stays strictly inside [-0.96, 0.96] with a clean radial outer fade so it never clips its quad border.
 * Flat themes (EDGE < 0.2) draw crisp solid tapered speed wedges with zero translucent ghosting.
 * c0 = primary light streaks (primary), c1 = hot optical streak cores (core), c2 = secondary contrast streaks (accent).
 */
export const zoomStreaks = defineShape({
  name: 'zoom-streaks',
  about: 'Radial zoom-burst light streaks that fan out from a sharp centre, stretch to a stop, and gather back inward.',
  params: {
    /** Radial stretch progress, 0 (collapsed at inner ring) to 1 (full far-stop extension). */
    pull: 1,
    /** Inner sharp aperture radius in uv units (0.15..0.55). */
    inner: 0.34,
    /** Number of radial streaks around the circle (12..48). */
    count: 28,
    /** Thickness multiplier for the streaks (0.5..1.75). */
    width: 1,
    /** Subtle twist angle in radians as the barrel turns. */
    twist: 0,
  },
  thin: '',
  glsl: `float evalLayer(vec2 uv, float count, float seedOff, float pull, float innerR, float widthScale, float twist, out float alongOut, out float accentFlag) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x) + twist;
  float turn = fract(ang / 6.2831853 + seedOff);
  float cell = floor(turn * count);
  float local = (fract(turn * count) - 0.5) * 2.0;

  // Stable per-streak randomness (wrapped small for GPU hash precision)
  vec2 hk = vec2(mod(cell + 17.0, 64.0), floor(fract(SEED * 9.7 + seedOff) * 53.0));
  float hLen = hash21(hk);
  float hStart = hash21(hk + vec2(11.3, 23.7));
  float hThick = hash21(hk + vec2(37.1, 7.9));
  accentFlag = step(0.54, hThick);

  // Streak spans from r0 to r1; expands dramatically outward on pull and gathers back toward the centre on release
  float r0 = innerR * (0.78 + 0.36 * hStart) + (1.0 - pull) * 0.06;
  float maxReach = mix(0.66, 0.93, hLen);
  float r1 = mix(r0 + 0.025, maxReach, pull);
  float span = max(r1 - r0, 0.02);
  float t = clamp((r - r0) / span, 0.0, 1.0);
  alongOut = t;

  // Photographic zoom-burst taper: sharp pin-point toward centre, sleek body, tapered outer tail
  float radialEnv = smoothstep(0.0, 0.22, t) * (1.0 - smoothstep(0.62, 1.0, t));
  float angHalf = (0.16 + 0.14 * hThick) * clamp(widthScale, 0.45, 1.8) * (0.28 + 0.72 * radialEnv) * clamp(pull * 1.45, 0.0, 1.0);
  // Convert angular distance to approximate uv-space distance so fill/inked stay uniform
  float dAng = (abs(local) - angHalf) * (6.2831853 / max(count, 4.0)) * max(r, innerR * 0.5) * 0.5;
  float dRad = max(r0 - r, r - r1);
  return max(dAng, dRad);
}

vec4 shape(vec2 uv) {
  float pull = clamp(p_pull, 0.0, 1.0);
  if (pull <= 0.04) {
    return vec4(c0, 0.0);
  }
  float n1 = max(8.0, floor(p_count + 0.5));
  float n2 = max(6.0, floor(n1 * 0.62 + 0.5));
  float innerR = clamp(p_inner, 0.14, 0.58);

  float t1 = 0.0;
  float acc1 = 0.0;
  float d1 = evalLayer(uv, n1, 0.0, pull, innerR, p_width, p_twist, t1, acc1);

  float t2 = 0.0;
  float acc2 = 0.0;
  float d2 = evalLayer(uv, n2, 0.37, pull * 0.94, innerR * 1.08, p_width * 1.2, p_twist * 0.65, t2, acc2);

  float d = min(d1, d2);
  float useSecond = step(d2, d1);
  float along = mix(t1, t2, useSecond);
  float isAccent = mix(acc1, acc2, useSecond);

  float softMode = smoothstep(0.1, 0.3, EDGE);
  float quadMask = (1.0 - smoothstep(0.86, 0.98, max(abs(uv.x), abs(uv.y))));

  // Optical streak colouring: c0 (primary) at the focal end cooling smoothly into c1 (secondary) along the
  // stretched outer tail, with alternating high-contrast streaks in c2 (accent).
  vec3 mainStreak = mix(c0, c1, smoothstep(0.2, 0.78, along));
  vec3 accentStreak = mix(c2, c1, smoothstep(0.55, 0.96, along) * 0.35);
  vec3 streakCol = mix(mainStreak, accentStreak, isAccent * 0.92);

  float bodyA = fillw(d, 0.14);
  float glowA = softMode * EDGE * 0.44 * halo(max(d, 0.0), 0.05);
  float a = clamp(max(bodyA, glowA) * quadMask, 0.0, 1.0);

  // Keep flat themes 100% crisp solid (0 or 1 alpha) so there is zero ghosting
  a = mix(step(0.45, bodyA) * step(0.1, quadMask), a, softMode);

  // Scale ink distance so sleek speed streaks keep vibrant colour in toon mode instead of turning all ink
  float inkD = d * 2.15;
  vec3 finalCol = mix(streakCol, inked(streakCol, inkD), bodyA);
  return vec4(finalCol, a);
}`,
});

/**
 * Mechanical zoom lens barrel ring with knurled focal-length detent ticks and a thumb stop index marker.
 * Rotates smoothly by p_angle as the thumb rolls the ring from wide to tight and back.
 * c0 = barrel body ring (secondary), c1 = detent ticks & index marker (accent), c2 = luminous rim (primary).
 */
export const lensBarrel = defineShape({
  name: 'lens-barrel',
  about: 'A rotating photographic lens barrel ring with engraved focal-length detent ticks and a stop index marker.',
  params: {
    /** Radius of the barrel ring in uv units (0.35..0.72). */
    radius: 0.56,
    /** Ring thickness in uv units (0..0.14). */
    width: 0.075,
    /** Current barrel rotation angle in radians. */
    angle: 0,
    /** Number of focal-length detent ticks around the barrel. */
    ticks: 24,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float w = p_width;
  if (w <= 0.01) {
    return vec4(c0, 0.0);
  }
  float r = length(uv);
  float ang = atan(uv.y, uv.x) - p_angle;
  float rad = clamp(p_radius, 0.25, 0.78);
  float halfW = max(w * 0.5, PIXEL * 0.8);

  // Main barrel ring (four mechanical grip arcs separated by clean chamfer notches)
  float dRing = abs(r - rad) - halfW;
  float quadArc = abs(fract((ang / 6.2831853) * 4.0) - 0.5);
  float gapCut = 0.022 - quadArc;
  float dBarrel = max(dRing, gapCut * rad * 0.6);

  // Inner concentric telephoto flange ring (pure c0 = secondary, giving authentic dual-collar lens depth)
  float dFlange = abs(r - (rad - halfW * 2.15)) - halfW * 0.62;
  float dBody = min(dBarrel, dFlange);

  // Engraved focal-length detent ticks protruding cleanly outside the barrel ring
  float tCount = max(8.0, floor(p_ticks + 0.5));
  float tLocal = abs(fract((ang / 6.2831853) * tCount) - 0.5);
  float isMajor = step(0.75, fract((floor(fract(ang / 6.2831853) * tCount) + 0.1) / 4.0));
  float tickLen = halfW * (1.2 + 0.8 * isMajor);
  float tickAngW = (0.14 + 0.06 * isMajor);
  float dTickAng = (tLocal - tickAngW) * (6.2831853 / tCount) * max(rad, 0.2);
  float dTickRad = max(rad - halfW * 0.3 - r, r - (rad + tickLen));
  float dTicks = max(dTickAng, dTickRad);

  // Bold thumb-stop index pip at angle 0 on the rotating barrel
  vec2 pipP = rot2(-p_angle) * uv - vec2(rad + halfW * 1.25, 0.0);
  float dPip = (abs(pipP.x) * 0.85 + abs(pipP.y) * 1.3) - (halfW * 1.5);

  // Four static viewfinder corner ticks outside the barrel (do not rotate, giving reference to the barrel's throw!)
  vec2 ap = abs(rot2(0.785398) * uv);
  float dCross = min(ap.x, ap.y) - max(halfW * 0.38, PIXEL * 0.9);
  float dCrossRad = max(rad + halfW * 2.1 - r, r - (rad + halfW * 3.4));
  float dGuide = max(dCross, dCrossRad);

  float dAll = min(min(dBody, dTicks), min(dPip, dGuide));
  float softMode = smoothstep(0.1, 0.3, EDGE);
  float quadMask = (1.0 - smoothstep(0.78, 0.97, max(abs(uv.x), abs(uv.y))));

  float barrelA = fillw(dBody, 0.25);
  float tickA = fillw(dTicks, 0.18);
  float pipA = fillw(dPip, 0.2);
  float guideA = fillw(dGuide, 0.2);

  // Colouring: c0 (secondary) dual barrel rings, c2 (primary) subtle rim & guides, c1 (accent) ticks & thumb pip
  float outerRim = smoothstep(rad + halfW * 0.15, rad + halfW * 0.95, r);
  vec3 col = mix(c0, c2, clamp(max(outerRim * 0.3, guideA * 0.85), 0.0, 1.0));
  col = mix(col, c1, clamp(max(tickA, pipA), 0.0, 1.0));

  float bodyA = clamp(max(max(barrelA, tickA), max(pipA, guideA)), 0.0, 1.0);
  float glowA = softMode * EDGE * 0.38 * halo(max(dAll, 0.0), 0.065);
  float a = clamp(max(bodyA, glowA) * quadMask, 0.0, 1.0);
  a = mix(step(0.45, bodyA) * step(0.1, quadMask), a, softMode);

  float inkD = dAll * max(1.0, 0.14 / max(halfW, 0.005));
  vec3 finalCol = mix(c2, inked(col, inkD), bodyA);
  return vec4(finalCol, a);
}`,
});
