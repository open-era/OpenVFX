// Floor wind-suction shapes for wind.vacuum-pull: curved accelerating air streaks spiralling inward across the
// floor (`vacuumStreaks`), and the small churning turbulent air knot at the centre (`vacuumKnot`).
// Both keep crisp solid coverage on flat themes (EDGE < 0.2) with zero semi-transparent wash, and smooth luminous
// trails on soft themes. All colour comes from c0, c1 and c2.
import { defineShape } from '../core/define.ts';

/**
 * Curved streaks of air spiralling inward from the outer edge toward the central knot along the floor, speeding up
 * as they near the origin. Two interlaced sets of streaks (primary c0 with hot c1 leading tips, and finer secondary
 * c2 threads) sweep inward seamlessly when `spin` and `flow` are whole numbers.
 */
export const vacuumStreaks = defineShape({
  name: 'vacuum-streaks',
  about:
    'Curved streaks of air spiralling inward across the floor toward the origin, accelerating as they near the centre. ' +
    'Primary streaks in c0 with hot c1 leading tips, interlaced with secondary wind threads in c2.',
  params: {
    /** Outer reach inside the quad, in uv units. */
    radius: 0.92,
    /** Inner cutoff where streaks tuck into the central knot, as a share of radius. */
    inner: 0.17,
    /** Number of main curved wind channels; rounded to a whole number. */
    arms: 7,
    /** Total spiral wrap from rim to centre, in radians. Scale down in close.p to relax streaks outward on stop. */
    twist: 2.3,
    /** Whole turns per layer period, read from U. Keep whole for a seamless loop. */
    spin: 1,
    /** Extra angular turn offset, in turns, for the opening phase. */
    turn: 0,
    opening: 0.26,
    /** Inward flow cycles per layer period, read from U. Keep whole for a seamless loop. */
    flow: 2,
    /** Extra inward flow slide, for the opening phase. */
    slide: 0,
    /** Half-width of the main air streaks in uv units. Scale to 0 in close.p to thin away cleanly on stop. */
    width: 0.02,
    /** Radial acceleration exponent: higher pulls streaks faster near the centre. */
    accel: 1.65,
    /** Dashes per spiral arm from rim to centre. */
    dashes: 1.25,
    /** Strength of the interlaced secondary threads (c2), 0..1. */
    sub: 0.78,
    /** Let the selected accent flow from the bright head into the body of each main streak. */
    tips: 0,
    /** Per-play phase seed, 0..1. */
    phase: 0,
  },
  glsl: `
vec3 streakEval(
  vec2 uv, float r, float rn, float ang, float arms, float rot, float twistVal,
  float flowShift, float dashCount, float widthVal, float accelExp, float armPhase, float innerR
) {
  float wLive = smoothstep(0.0, 0.0035, widthVal);
  float cell = 6.2831853 / arms;
  float rSafe = max(rn, 0.035);
  float curve = 1.0 - pow(rSafe, 0.68);
  float uAng = ang - rot - twistVal * curve;
  float wrapped = mod(uAng + cell * 0.5, cell) - cell * 0.5;
  float armIdx = floor(mod(uAng + cell * 0.5, 6.2831853) / cell);

  // Subtle organic per-arm variation so streaks read as natural wind gusts rather than a mechanical pinwheel.
  float armSeed = hash21(vec2(armIdx + 1.3, floor(fract(armPhase) * 89.0) + 0.7));
  float armSeed2 = hash21(vec2(armIdx + 7.9, floor(fract(armPhase) * 53.0) + 2.1));
  float outerCap = mix(0.86, 1.0, armSeed);
  float wVar = mix(0.76, 1.18, armSeed2);

  // Perpendicular Euclidean distance in uv units so streaks keep uniform real thickness from rim to centre.
  float slope = twistVal * 0.68 * pow(rSafe, 0.68);
  float perp = abs(wrapped) * r / sqrt(1.0 + slope * slope);

  // Nonlinear radial travel: constant motion in pow(rn, accelExp) accelerates as rn -> 0.
  float stagger = fract(armIdx * 0.381966 + armPhase + armSeed * 0.25);
  float travel = pow(clamp(rn, 0.001, 1.0), accelExp);
  float cyc = fract(travel * dashCount + flowShift + stagger);

  // Sleek aerodynamic tapered gust profile: crisp leading inner tip near cyc = 0.08, long whiplike tail to 0.80.
  float seg = clamp((cyc - 0.08) / 0.72, 0.0, 1.0);
  float inSeg = step(0.08, cyc) * step(cyc, 0.80);
  float taper = pow(seg, 0.52) * pow(1.0 - seg, 1.25) * 3.1 * inSeg;
  float headGlow = pow(1.0 - seg, 2.3) * inSeg;

  // Radial envelope: emerge smoothly inside the outer edge and tuck cleanly into the turbulent knot.
  float radEnv = smoothstep(innerR * 0.72, innerR * 1.4, rn) * (1.0 - smoothstep(outerCap - 0.16, outerCap, rn));
  float w = widthVal * wVar * taper * radEnv;
  float d = perp - w;

  float isFlat = step(EDGE, 0.2);
  // On small grids taper the length before narrowing below one art cell.
  float px = max(0.78 * PIXEL, 0.89 * fwidth(uv.x));
  float solidW = max(w, px);
  float solidCov = fillw(perp - solidW, 0.22) * step(0.12, taper * radEnv) * step(0.003, widthVal);
  float haloR = widthVal * 1.85 + 0.012 * wLive;
  float softCov = max(fillw(d, 0.32) * wLive, EDGE * 0.48 * halo(max(d, 0.0), max(haloR, 0.001)) * taper * radEnv * wLive);
  float cov = mix(softCov, solidCov, isFlat);
  // Scaled distance for inked() so outlines hug only the outer ~25% of each streak rather than filling thin lines.
  float inkD = (perp - solidW) * max(1.0, 0.14 / max(solidW, 0.002));
  return vec3(clamp(cov, 0.0, 1.0), headGlow * radEnv, inkD);
}

vec4 shape(vec2 uv) {
  float opening = 1.0 - pow(1.0 - clamp(T / p_opening, 0.0, 1.0), 3.0);
  float bandWidth = p_width * opening;
  float r = length(uv);
  float rn = r / max(p_radius, 0.01);
  float ang = atan(uv.y, uv.x);
  float arms = max(2.0, floor(p_arms + 0.5));
  float rot = 6.2831853 * (p_spin * U + p_turn + p_phase);
  float flowShift = p_flow * U + p_slide;
  float wLive = smoothstep(0.0, 0.0035, bandWidth);

  // Main curved air streaks (c0 with c1 hot leading heads).
  vec3 mainS = streakEval(
    uv, r, rn, ang, arms, rot, p_twist, flowShift, p_dashes, bandWidth, p_accel, p_phase, p_inner
  );

  // Interlaced finer secondary wind threads shifted by half an arm (c2).
  float halfTurn = 3.14159265 / arms;
  vec3 subS = streakEval(
    uv, r, rn, ang + halfTurn, arms, rot, p_twist * 0.9, flowShift + 0.41,
    p_dashes * 1.12, bandWidth * p_sub, p_accel, fract(p_phase + 0.53), p_inner * 1.05
  );

  // Subtle broken floor suction pressure arcs on soft themes only (never drawn on flat themes).
  float isFlat = step(EDGE, 0.2);
  float ringPhase = fract(pow(clamp(rn, 0.001, 1.0), 1.35) * 2.0 + flowShift);
  float ringArc = smoothstep(0.05, 0.22, sin(ang * arms * 0.5 - rot * 2.0 + rn * 5.0));
  float draftBand = (1.0 - isFlat) * EDGE * 0.14 * pow(1.0 - abs(ringPhase - 0.5) * 2.0, 3.0)
    * smoothstep(p_inner * 1.2, 0.36, rn) * (1.0 - smoothstep(0.76, 0.98, rn))
    * ringArc * wLive;

  float head = mainS.y * (0.48 + 0.36 * EDGE);
  vec3 mainRgb = mix(c0, c1, mix(head, 0.23 + 0.72 * mainS.y, p_tips));
  vec3 subRgb = mix(c2, c0, 0.2 * subS.y);
  mainRgb = mix(mainRgb, inked(mainRgb, mainS.z), isFlat);
  subRgb = mix(subRgb, inked(subRgb, subS.z), isFlat);

  // Straight-alpha composite: main streaks over secondary threads over faint draft wash.
  float a0 = draftBand;
  vec3 rgb = c2;

  float a1 = subS.x + a0 * (1.0 - subS.x);
  rgb = (subRgb * subS.x + rgb * a0 * (1.0 - subS.x)) / max(a1, 1e-4);

  float a2 = mainS.x + a1 * (1.0 - mainS.x);
  rgb = (mainRgb * mainS.x + rgb * a1 * (1.0 - mainS.x)) / max(a2, 1e-4);

  return vec4(rgb, clamp(a2, 0.0, 1.0));
}`,
});

/**
 * The small churning turbulent wind knot at the centre where air streams meet and swallow debris.
 * Open, airy swirling wind coils (not a dark void or solid portal disc) in c0, c1 and c2.
 */
export const vacuumKnot = defineShape({
  name: 'vacuum-knot',
  about:
    'A small churning turbulent wind knot at the centre: tightly coiled air bands in c0, bright eye crests in c1, ' +
    'and outer whipping wisps in c2.',
  params: {
    /** Outer radius of the knot inside its quad, in uv units. */
    radius: 0.78,
    /** Coils winding around the knot; rounded to a whole number. */
    coils: 3,
    /** Coil tightness in radians. Scale down in close.p to unwind on stop. */
    twist: 4.2,
    /** Whole turns per layer period, read from U. Keep whole for a seamless loop. */
    spin: 2,
    /** Extra turn offset for the opening phase. */
    turn: 0,
    opening: 0.26,
    /** Band thickness in uv units. Scale to 0 in close.p to dissolve cleanly on stop. */
    width: 0.098,
    /** Turbulent noise wobble on the coils, 0..1. */
    churn: 0.75,
    /** Per-play phase seed, 0..1. */
    phase: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float opening = 1.0 - pow(1.0 - clamp(T / p_opening, 0.0, 1.0), 3.0);
  float bandWidth = p_width * opening;
  float wLive = smoothstep(0.0, 0.006, bandWidth);
  float r = length(uv);
  float rn = r / max(p_radius, 0.01);
  float ang = atan(uv.y, uv.x);
  float coils = max(2.0, floor(p_coils + 0.5));
  float rot = 6.2831853 * (p_spin * U + p_turn + p_phase);

  // Rotating fbm turbulence so the knot visibly churns while looping seamlessly at integer p_spin.
  vec2 spunUv = rot2(-rot) * uv;
  float turb = (fbm(spunUv * 3.1 + vec2(2.4, 5.1)) - 0.5) * 0.24 * p_churn;
  float rWob = max(0.01, rn + turb * smoothstep(0.12, 0.85, rn));

  // Tightly coiled primary wind ribbons spiralling into an open bright eye.
  float cell = 6.2831853 / coils;
  float uAng = ang - rot - p_twist * (1.0 - pow(clamp(rWob, 0.04, 1.2), 0.62));
  float dAng = mod(uAng + cell * 0.5, cell) - cell * 0.5;
  float slope = p_twist * 0.62 * pow(clamp(rWob, 0.04, 1.2), 0.62);
  float perp = abs(dAng) * r / sqrt(1.0 + slope * slope);

  float coilEnv = smoothstep(0.12, 0.34, rWob) * (1.0 - smoothstep(0.74, 1.02, rWob));
  float wMain = bandWidth * (0.58 + 0.55 * (1.0 - clamp(rWob, 0.0, 1.0))) * coilEnv;
  float dMain = perp - wMain;

  // Secondary whipping accent wisps offset by half a coil, slightly further out.
  float uAng2 = ang + cell * 0.5 - rot - p_twist * 0.85 * (1.0 - pow(clamp(rWob, 0.04, 1.2), 0.62));
  float dAng2 = mod(uAng2 + cell * 0.5, cell) - cell * 0.5;
  float perp2 = abs(dAng2) * r / sqrt(1.0 + slope * slope);
  float wispEnv = smoothstep(0.22, 0.44, rWob) * (1.0 - smoothstep(0.84, 1.08, rWob));
  float wSub = bandWidth * 0.84 * wispEnv;
  float dSub = perp2 - wSub;

  // Tight spinning central eye-ring (bright core, airy interior — not a dark hole).
  float eyeR = p_radius * 0.23;
  float eyeW = bandWidth * 0.56;
  float dEye = abs(r - eyeR) - eyeW;

  float isFlat = step(EDGE, 0.2);
  float minW = min(0.17, max(0.66 * PIXEL, 0.94 * fwidth(uv.y)));

  float mainA = mix(
    max(fillw(dMain, 0.34), EDGE * 0.5 * halo(max(dMain, 0.0), max(bandWidth * 1.9 + 0.025 * wLive, 0.001)) * coilEnv),
    fillw(perp - max(minW, wMain), 0.2) * step(0.16, coilEnv) * step(0.012, bandWidth),
    isFlat
  ) * wLive;
  float subA = mix(
    max(fillw(dSub, 0.34), EDGE * 0.45 * halo(max(dSub, 0.0), max(bandWidth * 1.6 + 0.02 * wLive, 0.001)) * wispEnv),
    fillw(perp2 - max(minW * 0.72, wSub), 0.2) * step(0.35, wispEnv) * step(0.018, bandWidth) * step(PIXEL, 0.18),
    isFlat
  ) * wLive;
  float eyeA = mix(
    max(fillw(dEye, 0.3), EDGE * 0.62 * halo(max(dEye, 0.0), max(bandWidth * 2.0 + 0.03 * wLive, 0.001))),
    fillw(abs(r - eyeR) - max(minW, eyeW), 0.2) * step(0.012, bandWidth),
    isFlat
  ) * wLive;

  // Soft inner turbulent air glow on soft themes only.
  float coreHalo = (1.0 - isFlat) * EDGE * 0.44 * halo(r, p_radius * 0.72) * wLive;

  // Per-coil ink scaling so flat themes keep vibrant colours inside every swirling band.
  vec3 subCol = mix(c2, inked(c2, dSub * max(1.0, 0.14 / max(wSub, 0.004))), isFlat);
  vec3 mainCol = mix(c0, c1, (1.0 - smoothstep(0.18, 0.65, rn)) * 0.55);
  mainCol = mix(mainCol, inked(mainCol, dMain * max(1.0, 0.14 / max(wMain, 0.004))), isFlat);
  vec3 eyeCol = mix(c1, inked(c1, dEye * max(1.0, 0.14 / max(eyeW, 0.004))), isFlat);

  // Composite: coreHalo (c0) -> sub wisps (c2) -> main coils (c0/c1) -> bright eye ring (c1).
  float a = coreHalo;
  vec3 rgb = c0;

  float a1 = subA + a * (1.0 - subA);
  rgb = (subCol * subA + rgb * a * (1.0 - subA)) / max(a1, 1e-4);

  float a2 = mainA + a1 * (1.0 - mainA);
  rgb = (mainCol * mainA + rgb * a1 * (1.0 - mainA)) / max(a2, 1e-4);

  float a3 = eyeA + a2 * (1.0 - eyeA);
  rgb = (eyeCol * eyeA + rgb * a2 * (1.0 - eyeA)) / max(a3, 1e-4);

  return vec4(rgb, clamp(a3, 0.0, 1.0));
}`,
});
