// Thruster shapes: a flush nozzle exit glow, a tapered jet plume with Mach scallops, a row of flowing shock
// diamonds inside the plume, and a seamless directional heat-shimmer warp behind the tip.
import { defineShape } from '../core/define.ts';

const THRUSTER_HELPERS = `
vec4 thrustOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}

// Smooth tapered jet cone profile at normalised distance s in 0..1 along the plume.
float plumeHalfWidth(float s, float baseW, float diamonds, float wavePhase, float ret) {
  float env = pow(max(1.0 - s, 0.0), 0.72) * (0.94 + 0.14 * sin(min(s, 1.0) * 3.14159265));
  float cells = max(1.0, floor(diamonds + 0.5));
  float scallop = 1.0 + 0.095 * smoothstep(0.2, 0.65, ret) * sin(s * cells * 6.2831853 - wavePhase) * smoothstep(0.0, 0.14, s) * (1.0 - smoothstep(0.76, 1.0, s));
  return baseW * env * scallop;
}
`;

/** Flush nozzle throat glow at x = 0: half-ellipse jet lip at high thrust, small pilot glow at zero thrust. */
export const thrusterNozzle = defineShape({
  name: 'thruster-nozzle',
  about: 'A glowing engine nozzle exit flush at x = 0: c0 main plasma, c1 hot throat core, c2 accent lip. Stays compact at zero thrust.',
  params: {
    /** 0..1: current live thrust level. */
    thrust: 0.85,
    /** 0..1: retract multiplier driven by close on stop. */
    retract: 1,
    /** Whole-number pulse cycles per period. */
    flow: 2,
    /** Extra phase offset in turns, for seamless intro hand-off. */
    phase: 0,
    /** 1 for flat themes with no translucent paint. */
    solid: 0,
  },
  glsl: `${THRUSTER_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float ret = clamp(p_retract, 0.0, 1.0);
  float on = step(mix(0.01, 0.16, S), ret);
  float th = clamp(p_thrust, 0.0, 1.0);
  float cycles = floor(p_flow + 0.5);
  float hum = 0.5 + 0.5 * cos(6.2831853 * (U * cycles + p_phase));
  float edgeFade = 1.0 - smoothstep(0.78, 0.96, length(uv));

  // Flush D-shaped throat lip: barely extends behind x = 0, jets forward into +x.
  float rxPos = mix(0.32, 0.62, th) * ret * (1.0 + 0.04 * hum);
  float rxNeg = mix(0.16, 0.18, th) * ret;
  float rx = mix(rxNeg, rxPos, step(0.0, uv.x));
  float ry = mix(0.28, 0.54, th) * ret * (1.0 + 0.03 * hum);
  vec2 q = vec2(uv.x / max(rx, 0.001), uv.y / max(ry, 0.001));
  float d = (length(q) - 1.0) * min(rxPos, ry);

  float body = fillw(d, 0.5);
  float bloom = (1.0 - S) * EDGE * halo(max(d, 0.0), mix(0.20, 0.30, th)) * (0.55 + 0.35 * th) * edgeFade;
  vec2 qCore = vec2((uv.x - 0.04 * ret) / max(rx * mix(0.48, 0.62, th), 0.001), uv.y / max(ry * mix(0.45, 0.58, th), 0.001));
  float coreD = (length(qCore) - 1.0) * min(rxPos, ry) * 0.45;
  float coreA = fillw(coreD, 0.28);

  float rimBand = smoothstep(0.45, 0.95, length(q));
  vec3 bodyC = mix(c0, c2, rimBand * 0.5);
  vec4 col = vec4(bodyC, clamp(max(body, bloom), 0.0, 1.0) * on);
  col = thrustOver(vec4(c1, clamp(coreA * mix(0.92, 1.0, S), 0.0, 1.0) * on), col);

  return vec4(inked(col.rgb, d), col.a * edgeFade);
}`,
});

/** Tapered supersonic exhaust plume pointing along +x from the nozzle. */
export const thrusterPlume = defineShape({
  name: 'thruster-plume',
  about: 'A tapered rocket exhaust plume along +x: c0 main jet, c1 outer sheath, c2 inner slipstream. Retracts into nozzle on stop.',
  params: {
    /** 0..1: live thrust level controlling plume length and width. */
    thrust: 0.85,
    /** 0..1: retraction into nozzle on stop (1 standing, 0 retracted). */
    retract: 1,
    /** Half-width of the plume base in uv.y units (keep <= 0.5 for glow margin). */
    baseW: 0.42,
    /** Diamond count, used to align subtle Mach scallops on the plume envelope. */
    diamonds: 4,
    /** Whole-number waves per period for seamless looping flow. */
    flow: 2,
    /** Extra phase offset in turns, for seamless intro hand-off. */
    phase: 0,
    /** 1 for flat themes with no translucent paint. */
    solid: 0,
  },
  glsl: `${THRUSTER_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float th = clamp(p_thrust, 0.0, 1.0);
  float ret = clamp(p_retract, 0.0, 1.0);
  float lenFrac = smoothstep(0.03, 0.16, th) * mix(0.18, 1.0, th) * ret;
  float on = step(mix(0.02, 0.10, S), lenFrac);

  float xStart = -0.82;
  float maxSpan = 1.64;
  float span = max(maxSpan * lenFrac, 0.001);
  float s = (uv.x - xStart) / span;
  float sClamped = clamp(s, 0.0, 1.0);

  float cycles = floor(p_flow + 0.5);
  float phase = 6.2831853 * (U * cycles + p_phase);
  float wBase = p_baseW * mix(0.68, 1.0, th) * mix(0.55, 1.0, ret);
  float hw = plumeHalfWidth(sClamped, wBase, p_diamonds, phase, ret);

  // Subtle traveling turbulent ripple along the outer jet edge (strictly periodic in U).
  float flutter = (1.0 - S * 0.45) * 0.04 * wBase * (sin(sClamped * 18.849556 - phase * 2.0 + PLAY * 6.2831) + 0.5 * cos(sClamped * 31.415926 - phase * 3.0)) * smoothstep(0.05, 0.35, sClamped);
  float outerW = max(hw + flutter, 0.004);

  float invAsp = 1.0 / max(ASPECT, 0.001);
  float dxStart = xStart - uv.x;
  float dxEnd = uv.x - (xStart + span);
  float dyOut = (abs(uv.y) - outerW) * invAsp;
  float dOuter = max(max(dxStart, dxEnd), dyOut);

  // Slightly clipped nozzle exit at xStart so it looks like exhaust leaving a flat metal bell, not a round ball.
  float capR = max(wBase * invAsp, 0.01);
  vec2 pIso = vec2((uv.x - xStart) * 2.4, uv.y * invAsp);
  float dNozzleCap = length(vec2(min(pIso.x, 0.0), pIso.y)) - capR;
  float dPlume = mix(dNozzleCap, dOuter, step(0.0, uv.x - xStart));

  // Inner Mach shear sheath.
  float innerW = outerW * 0.58;
  float dyIn = (abs(uv.y) - innerW) * invAsp;
  float dInner = max(max(dxStart, uv.x - (xStart + span * 0.88)), dyIn);

  float edgeFade = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.97, abs(uv.y)));

  // Keep the soft-theme plume body semi-translucent and rich in primary/secondary so the shock diamonds pop boldly inside.
  float outerFill = fillw(dPlume, 0.42);
  float outerGlow = (1.0 - S) * EDGE * 0.58 * halo(max(dPlume, 0.0), 0.16 * invAsp + 0.035) * edgeFade;
  float bodyOpacity = mix(0.68 - 0.24 * smoothstep(0.5, 1.0, sClamped), 1.0, S);
  vec3 outerC = mix(c1, c0, (1.0 - smoothstep(0.28, 0.95, abs(uv.y) / max(outerW, 0.005))) * (1.0 - 0.5 * sClamped));
  vec4 col = vec4(outerC, clamp(max(outerFill * bodyOpacity, outerGlow), 0.0, 1.0) * on);

  // Inner plasma core stream (kept subtler on soft themes so diamonds own the bright white-hot highlights).
  float innerFill = fillw(dInner, 0.30);
  float axis = 1.0 - clamp(abs(uv.y) / max(innerW, 0.005), 0.0, 1.0);
  vec3 innerC = mix(c0, c2, clamp(0.25 + 0.5 * axis * (1.0 - 0.4 * sClamped), 0.0, 1.0));
  col = thrustOver(vec4(innerC, clamp(innerFill * mix(0.45, 1.0, S), 0.0, 1.0) * on), col);

  return vec4(inked(col.rgb, dPlume), col.a * edgeFade);
}`,
});

/** Row of crisp bright Mach shock diamonds repeating down the plume axis, handing brightness downstream. */
export const thrusterDiamonds = defineShape({
  name: 'thruster-diamonds',
  about: 'A row of bright Mach shock diamonds inside the thruster plume: c0 diamond rim/accent, c1 white-hot glowing centre, c2 trailing pulse.',
  params: {
    /** 0..1: live thrust level. */
    thrust: 0.85,
    /** 0..1: retraction into nozzle on stop. */
    retract: 1,
    /** Half-width of the plume base in uv.y units. */
    baseW: 0.42,
    /** Number of shock diamonds (0..8). */
    diamonds: 4,
    /** Size multiplier for each shock diamond. */
    diamondSize: 1,
    /** Whole-number waves per period handing brightness downstream. */
    flow: 2,
    /** Extra phase offset in turns, for seamless intro hand-off. */
    phase: 0,
    /** 1 for flat themes with no translucent paint. */
    solid: 0,
  },
  glsl: `${THRUSTER_HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float th = clamp(p_thrust, 0.0, 1.0);
  float ret = clamp(p_retract, 0.0, 1.0);
  float count = floor(clamp(p_diamonds, 0.0, 8.0) + 0.5);
  float lenFrac = smoothstep(0.08, 0.24, th) * mix(0.18, 1.0, th) * ret;
  float on = step(0.5, count) * step(mix(0.03, 0.12, S), lenFrac);

  float xStart = -0.82;
  float span = max(1.64 * lenFrac, 0.001);
  float invAsp = 1.0 / max(ASPECT, 0.001);
  float cycles = floor(p_flow + 0.5);
  float wBase = p_baseW * mix(0.68, 1.0, th) * mix(0.55, 1.0, ret);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.97, abs(uv.y)));

  float bestD = 10.0;
  float bestBright = 0.0;
  float bestHalo = 0.0;
  float bestHot = 0.0;

  // Evaluate up to 8 Mach shock diamonds; each flares bright, dims, and hands brightness to the next downstream.
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float shown = step(fi + 0.5, count);
    float sPos = (fi + 0.62) / (count + 0.42);
    float xPos = xStart + span * sPos;
    // Traveling brightness wave flowing downstream from nozzle (0) to tip (count - 1).
    float waveArg = 6.2831853 * (fi / max(count, 1.0) - (U * cycles + p_phase));
    float pulse = 0.5 + 0.5 * cos(waveArg);
    float bright = 0.22 + 0.78 * pow(pulse, 2.2);
    float taper = pow(max(1.0 - sPos * 0.78, 0.2), 0.68);

    // Distinct well-separated diamond cells nestled inside the plume cone, keeping diamond proportions during retraction.
    float rx = (span / max(count + 0.9, 1.9)) * 0.40 * p_diamondSize * (0.82 + 0.26 * bright);
    float ryRaw = wBase * taper * 0.62 * p_diamondSize * (0.78 + 0.30 * bright);
    float ry = min(ryRaw, min(wBase * taper * 0.86, rx * ASPECT * 1.05));
    vec2 q = abs(uv - vec2(xPos, 0.0));
    float dNorm = q.x / max(rx, 0.002) + q.y / max(ry, 0.002) - 1.0;
    float dDia = dNorm * min(rx, ry * invAsp) * 0.7071;

    float dHot = (dNorm + 0.38) * min(rx, ry * invAsp) * 0.7;
    float hotMask = fillw(dHot, 0.18) * shown;
    float haloMask = (1.0 - S) * EDGE * halo(max(dDia, 0.0), 0.11 * invAsp + 0.022) * bright * shown;
    float bodyMask = fillw(dDia, 0.18) * shown;

    bestD = mix(bestD, min(bestD, dDia), shown);
    bestBright = max(bestBright, bodyMask * bright);
    bestHalo = max(bestHalo, haloMask);
    bestHot = max(bestHot, hotMask * (0.35 + 0.65 * bright));
  }

  float fillA = fillw(bestD, 0.18);
  float solidCov = fillA * mix(0.55 + 0.45 * bestBright, 1.0, S);
  float cov = clamp(max(solidCov, bestHalo * (1.0 - S)), 0.0, 1.0) * on;

  // Crisp accent (c0) diamond facets flaring to white-hot core (c1) as the brightness wave passes.
  vec3 col = mix(c2, c0, clamp(0.45 + 0.55 * bestBright, 0.0, 1.0));
  col = mix(col, c1, clamp(bestHot * mix(0.95, 0.75, S), 0.0, 1.0));
  float inkD = bestD * 1.45;
  return vec4(inked(col, inkD), cov * edgeFade);
}`,
});

/** Directional heat-shimmer scene warp trailing behind the thruster tip at high thrust. */
export const thrusterShimmer = defineShape({
  name: 'thruster-shimmer',
  about: 'Directional heat shimmer trailing along +x behind a thruster plume at high thrust.',
  params: {
    /** Start of the shimmer oval along +x, in effect units. */
    reach: 2.2,
    /** Half-length of the shimmer zone along +x, in effect units. */
    halfLen: 1.4,
    /** Half-width of the shimmer zone across y, in effect units. */
    halfW: 0.65,
    /** Maximum warp displacement in effect units. */
    amount: 0.055,
    /** Whole-number flow cycles per period so the warp loops seamlessly. */
    flow: 2,
    /** 0..1: retract multiplier on stop. */
    retract: 1,
  },
  warp: true,
  glsl: `vec2 warp(vec2 uv) {
  float ret = clamp(p_retract, 0.0, 1.0);
  if (ret <= 0.01 || p_amount <= 0.0001) return vec2(0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0) / max(UNIT, 0.00001);
  vec2 rel = q - vec2(p_reach * ret, 0.0);
  vec2 norm = rel / vec2(max(p_halfLen * ret, 0.05), max(p_halfW * ret, 0.05));
  float mask = halo(length(norm), 1.0);
  if (mask <= 0.0) return vec2(0.0);
  // Strictly periodic wave displacement in U so reactive loops close seamlessly.
  float cycles = floor(p_flow + 0.5);
  float phase = 6.2831853 * U * cycles;
  float w1 = sin(q.x * 9.5 - phase * 2.0 + q.y * 5.0 + PLAY * 6.2831);
  float w2 = cos(q.x * 15.0 - phase * 3.0 - q.y * 8.5 + PLAY * 12.566);
  vec2 wobble = vec2(0.45 * w2, 0.7 * w1 + 0.35 * w2);
  return wobble * mask * p_amount * ret * UNIT * 0.5;
}`,
});
