// Shapes for earth.banner-tow-sunset: sunset-lit airfield grass strip with low sunset horizon glow,
// hero high-wing light aircraft with revving propeller, and horizontal tension snap-flick flash.
// All GLSL converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/** Sunset-lit airfield grass strip with mown turf bands, low sunset horizon glow behind the grass, and snap dust sheen. */
export const airfieldGrassStrip = defineShape({
  name: 'airfield-grass-strip',
  about: 'A sunset airfield grass strip with mown turf stripes and a low warm sun glowing just above the horizon.',
  params: { snap: 0, glow: 1, reveal: 1 },
  thin: '',
  glsl: `float sdStripBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev < 0.04) return vec4(0.0);

  // Grass turf sits in the lower portion of the quad (uv.y from -0.74 to -0.18), leaving room above for the low sunset glow!
  float halfW = 0.79 * (0.28 + 0.72 * rev);
  float turfTop = -0.18;
  float turfH = 0.28 * rev;
  float yShift = uv.y - (turfTop - turfH);

  // Gentle grass-tuft horizon that flattens cleanly as rev drops so pixel art never breaks into stray dashes.
  float tuftEnv = smoothstep(0.35, 0.85, rev);
  float tuft = (0.028 * sin(uv.x * 24.0 + PLAY * 6.28) + 0.015 * sin(uv.x * 43.0 + 1.5)) * tuftEnv;
  float dStrip = sdStripBox(vec2(uv.x, yShift - tuft * 0.4), vec2(halfW - 0.03, max(turfH - 0.04, 0.02))) - 0.025;

  // Mown airfield grass stripes & continuous low-frequency turf variation.
  float seedOff = fract(PLAY * 5.7) * 9.0;
  float stripe = 0.5 + 0.5 * sin(uv.x * 18.0);
  float turf = vnoise(vec2(uv.x * 5.5 + seedOff, yShift * 6.0 + seedOff * 0.5));

  float topRim = smoothstep(-0.02 * rev, turfH * 0.92, yShift) * clamp(p_glow, 0.25, 2.0);
  float snapWave = clamp(p_snap, 0.0, 1.0) * (1.0 - smoothstep(0.0, 0.32, abs(yShift - turfH * 0.65)));

  // Low sunset disc & warm horizon dome peeking just above the left-center of the grass strip!
  vec2 pIso = vec2(uv.x * ASPECT, uv.y);
  vec2 sunC = vec2(-ASPECT * 0.28, turfTop + 0.06);
  float rSun = length(pIso - sunC);
  float sunRad = (0.34 + 0.08 * clamp(p_glow, 0.3, 1.8)) * (0.35 + 0.65 * rev);
  float dSun = rSun - sunRad;
  float aboveGrass = step(turfTop - 0.04, uv.y);

  // c0: secondary (deep sunset airfield turf), c1: accent (warm sunset sun & grazing light), c2: primary (snap-disturbed sheen).
  vec3 grass = c0 * (0.62 + 0.16 * stripe + 0.16 * turf);
  vec3 turfCol = mix(grass, c1, clamp(topRim * 0.48, 0.0, 0.72));
  turfCol = mix(turfCol, mix(c2, c1, 0.5), clamp(snapWave * 0.68, 0.0, 0.82));

  float turfFill = fillw(dStrip, 0.30);
  float guard = (1.0 - smoothstep(0.88, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.98, abs(uv.y)));

  if (EDGE <= 0.2) {
    // Flat / pixel themes: crisp graphic low sunset half-disc sitting cleanly behind the grass horizon!
    float sunDisc = fillw(dSun, 0.22) * aboveGrass * (1.0 - turfFill);
    float sunRing = fillw(abs(rSun - (sunRad + 0.10 * rev)) - 0.035 * rev, 0.20) * aboveGrass * (1.0 - turfFill);
    vec3 sunCol = mix(c1, c2, 0.28 * sunRing);
    vec3 col = turfFill > 0.01 ? inked(turfCol, dStrip) : sunCol;
    float a = max(turfFill, max(sunDisc, sunRing)) * step(0.15, guard);
    return vec4(col, a);
  }

  // Soft themes: glowing sunset disc + warm golden horizon wash behind the grass strip.
  float sunFill = fillw(dSun, 0.28) * aboveGrass * rev;
  float sunGlow = halo(max(dSun, 0.0), 0.95) * smoothstep(turfTop - 0.20, turfTop + 0.10, uv.y) * 0.52 * clamp(p_glow, 0.3, 1.8) * rev;
  float turfGlow = EDGE * 0.28 * (0.4 + 0.6 * p_snap) * halo(max(dStrip, 0.0), 0.12) * rev;

  vec3 sunCol = mix(c1, c2, clamp(sunFill * 0.35, 0.0, 1.0));
  float skyA = max(sunFill * 0.85, sunGlow);
  vec3 outCol = turfFill > 0.01 ? inked(turfCol, dStrip) : sunCol;
  float a = clamp(max(max(turfFill, turfGlow), skyA), 0.0, 1.0) * guard;
  return vec4(outCol, a);
}`,
});

/** Bold side-profile small high-wing light aircraft facing +x with tail fin, wing strut, landing gear, and revving propeller. */
export const highWingTowPlane = defineShape({
  name: 'high-wing-tow-plane',
  about: 'A side-profile high-wing light aircraft with cockpit window, landing wheel, and spinning backlit propeller disc.',
  params: { propSpin: 0, revGlow: 0.4, reveal: 1 },
  thin: '',
  glsl: `float sdPlaneBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
float sdPlaneSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  float rev = clamp(p_reveal, 0.0, 1.0);
  if (rev < 0.04) return vec4(0.0);

  // Isotropic coords anchored to the landing-wheel baseline (y = -0.44) so the aircraft stays grounded on entry/exit!
  float s = 0.28 + 0.72 * rev;
  vec2 p = vec2((uv.x * ASPECT) / s, (uv.y + 0.44) / s - 0.44);

  // Sculpted fuselage: cowled nose on right (+0.58), tapered tail boom on left (-0.70) where the tow rope hooks!
  float fuseTop = p.x < -0.10
    ? mix(0.05, 0.25, clamp((p.x + 0.70) / 0.60, 0.0, 1.0))
    : mix(0.27, 0.13, clamp((p.x - 0.14) / 0.44, 0.0, 1.0));
  float fuseBot = p.x < -0.05
    ? mix(-0.04, -0.20, clamp((p.x + 0.70) / 0.65, 0.0, 1.0))
    : mix(-0.20, -0.12, clamp((p.x - 0.20) / 0.38, 0.0, 1.0));
  float dFuse = max(max(-0.70 - p.x, p.x - 0.56), max(fuseBot - p.y, p.y - fuseTop)) - 0.016;

  // Classic swept vertical tail fin on the left (-0.68 .. -0.36, rising cleanly to +0.38).
  float finLeft = mix(-0.69, -0.55, clamp((p.y - 0.02) / 0.36, 0.0, 1.0));
  float finRight = mix(-0.37, -0.41, clamp((p.y - 0.02) / 0.36, 0.0, 1.0));
  float dFin = max(max(finLeft - p.x, p.x - finRight), max(0.0 - p.y, p.y - 0.38)) - 0.014;

  // Iconic elevated high wing above the cabin + diagonal wing strut!
  float dWing = sdPlaneBox(p - vec2(0.07, 0.32), vec2(0.35, 0.058)) - 0.015;
  float dStrut = sdPlaneSeg(p, vec2(0.02, -0.15), vec2(0.22, 0.28)) - 0.025;

  // Main landing wheel & leg + small tail wheel touching the grass strip!
  float dGearLeg = sdPlaneSeg(p, vec2(0.22, -0.15), vec2(0.26, -0.37)) - 0.026;
  float dMainWheel = length(p - vec2(0.26, -0.39)) - 0.095;
  float dTailWheel = length(p - vec2(-0.60, -0.15)) - 0.050;
  float dWheels = min(dMainWheel, dTailWheel);

  // Nose spinner cone + spinning backlit propeller blur disc at x = +0.64!
  float dSpinner = length(vec2((p.x - 0.58) / 0.09, (p.y - 0.01) / 0.075)) - 1.0;
  float propFlicker = 0.72 + 0.28 * sin(p.y * 18.0 + p_propSpin * 28.0);
  float dProp = sdPlaneBox(p - vec2(0.65, 0.01), vec2(0.030, 0.35)) - 0.014;

  // Crisp cockpit cabin window cutout for instant light-aircraft readability!
  float dWindow = sdPlaneBox(p - vec2(0.15, 0.12), vec2(0.16, 0.095)) - 0.020;

  float dBody = min(min(dFuse, dFin), min(dWing, min(dStrut, min(dGearLeg, dSpinner * 0.07))));
  float dAll = min(dBody, dWheels);

  float bodyHit = fillw(dBody, 0.16);
  float wheelHit = fillw(dWheels, 0.16);
  float winHit = fillw(dWindow, 0.15) * bodyHit;
  float propHit = fillw(dProp, 0.15);

  // Sunset rim light grazing the upper wing, cabin roof, and tail fin.
  float sunRim = smoothstep(0.06, 0.35, p.y) * (0.45 + 0.55 * clamp(p_revGlow, 0.0, 1.0));
  // Classic horizontal accent fuselage stripe along the middle of the light aircraft!
  float stripe = stroke(p.y + 0.02, max(0.036, PIXEL * 0.65)) * bodyHit * step(-0.62, p.x) * step(p.x, 0.52);

  // c0: primary (bright aircraft fuselage & high wing), c1: secondary (cockpit window, wheels & shaded belly),
  // c2: accent (sunset top rim, fuselage stripe & backlit spinning prop disc).
  vec3 airCol = mix(c0 * 0.80, c0 * 1.10, smoothstep(-0.20, 0.26, p.y));
  airCol = mix(airCol, c2, clamp(sunRim * 0.45 + stripe * 0.80, 0.0, 1.0));
  airCol = mix(airCol, c1 * 0.44, winHit * 0.88);
  airCol = mix(airCol, c2 * 1.15, winHit * smoothstep(0.08, 0.26, p.x) * 0.55);

  vec3 wheelCol = c1 * 0.36;
  vec3 propCol = mix(c2, c0 * 1.15, propFlicker * 0.45);

  float mainA = max(bodyHit, wheelHit);
  float propA = propHit * (EDGE <= 0.2 ? step(0.50, propFlicker) : (0.48 + 0.52 * p_revGlow) * propFlicker);
  float propHalo = EDGE > 0.2 ? EDGE * 0.45 * p_revGlow * halo(max(dProp, 0.0), 0.16) * rev : 0.0;

  vec3 col = wheelHit > 0.5 && bodyHit < 0.5 ? wheelCol : airCol;
  col = mix(propCol, inked(col, dAll * 1.25), clamp(mainA / max(mainA + propA, 1e-4), 0.0, 1.0));
  float a = max(max(mainA, propA), propHalo);
  float guard = (1.0 - smoothstep(0.88, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.98, abs(uv.y)));
  return vec4(col, a * guard);
}`,
});

/** Crisp horizontal tension flick-flash running along the snapping tow rope at the exact moment slack pulls straight. */
export const ropeSnapFlick = defineShape({
  name: 'rope-snap-flick',
  about: 'A slender horizontal tension flash and diamond snap spark marking the exact flick of a taut tow rope.',
  params: { open: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float s = clamp(p_open, 0.0, 1.0);
  if (s < 0.04) return vec4(0.0);
  vec2 q = abs(uv) / s;

  // Wide slender horizontal tension streak + compact vertical whip-spark strictly inside [-0.72, 0.72].
  float dH = max(q.x - 0.70, q.y - max(0.0, (1.0 - q.x / 0.70) * 0.15));
  float dV = max(q.y - 0.48, q.x - max(0.0, (1.0 - q.y / 0.48) * 0.11));
  float dCore = (q.x + q.y - 0.24) * 0.7071;
  float dAll = min(min(dH, dV), dCore) * s;

  float fillA = fillw(dAll, 0.26);
  float coreFill = fillw(dCore * s, 0.20);
  float rad = length(vec2(q.x / 0.70, q.y / 0.48));

  // c0: core (hot snap heart), c1: accent (golden tension gleam), c2: primary (outer whip shimmer).
  vec3 col = mix(c1, c2, smoothstep(0.32, 0.94, rad));
  col = mix(col, c0, max(coreFill, 1.0 - smoothstep(0.0, 0.36, rad)));

  float haloA = EDGE > 0.2 ? EDGE * 0.58 * halo(max(dAll, 0.0), 0.18 * s) * s : 0.0;
  float guard = (1.0 - smoothstep(0.88, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.88, 0.98, abs(uv.y)));
  vec3 finalRgb = fillA > 0.01 ? inked(col, dAll * 1.9) : c1;
  return vec4(finalRgb, max(fillA, haloA) * guard);
}`,
});
