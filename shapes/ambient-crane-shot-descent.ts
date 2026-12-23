// Shapes for ambient.crane-shot-descent: a gleaming brass camera-jib pivot hinge,
// a swinging trussed crane jib arm with counterweight and lens head, and a soft viewfinder beam.
// Every animated term reads U (0..1) or animated parameters so sustained loops close seamlessly.
import { defineShape } from '../core/define.ts';

const CRANE_GLSL = `
float craneSegSd(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float craneBoxSd(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
vec4 craneOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}`;

/**
 * The gleaming brass pivot hinge and crane pedestal housing at the base of the camera jib.
 * c0: gleaming brass bearing rim (primary), c1: rotating specular hinge glint (core), c2: pedestal collar & warm accent (accent/secondary).
 */
export const cranePivotHinge = defineShape({
  name: 'crane-pivot-hinge',
  about: 'A machined brass camera-jib pivot hinge and pedestal mount with a warm rotating glint star.',
  params: {
    /** Brightness and reach of the brass pivot glow & glint star (0.25..2.0). */
    glow: 1,
    /** Current arm swing speed / glint flare factor (0..1). */
    glint: 0.5,
    /** Rotation angle of the bearing glint star, in radians. */
    spin: 0,
    /** 1 for flat themes (fx.look.solid > 0); 0 for soft themes. */
    solid: 0,
  },
  glsl: `${CRANE_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Lower tripod/pedestal post anchoring the hinge onto the studio deck.
  float dPost = craneBoxSd(uv - vec2(0.0, -0.44), vec2(0.16, 0.34)) - 0.03;
  float dFoot = craneBoxSd(uv - vec2(0.0, -0.78), vec2(0.38, 0.08)) - 0.03;
  float dStand = min(dPost, dFoot);

  // Machined concentric brass bearing drum centered at (0, 0).
  float r = length(uv);
  float outerR = 0.36;
  float innerR = 0.21;
  float pinR = 0.1;
  float dDrum = r - outerR;
  float dRing = abs(r - innerR) - 0.038;
  float dPin = r - pinR;

  // Four-point warm brass specular glint star centered on the hinge pin.
  vec2 gUv = rot2(p_spin) * uv;
  float glintReach = (0.34 + 0.26 * clamp(p_glow, 0.2, 2.0)) * (0.72 + 0.42 * p_glint);
  float gx = abs(gUv.x) / max(glintReach, 1e-4);
  float gy = abs(gUv.y) / max(glintReach * 0.22, 1e-4);
  float hx = abs(gUv.x) / max(glintReach * 0.22, 1e-4);
  float hy = abs(gUv.y) / max(glintReach, 1e-4);
  float starSoft = max(exp(-(gx * gx + gy * gy) * 2.2), exp(-(hx * hx + hy * hy) * 2.2));
  float starD = min(length(vec2(gx, gy)) - 0.75, length(vec2(hx, hy)) - 0.75) * 0.18;

  // Soft-theme composite: pedestal + machined brass bearing + warm halo + specular glint star.
  float standA = fill(dStand);
  float drumA = fill(dDrum);
  float ringA = fillw(dRing, 0.08);
  float pinA = fillw(dPin, 0.08);
  float haloA = EDGE * clamp(0.45 + 0.38 * p_glow, 0.2, 1.15) * halo(max(dDrum, 0.0), 0.28 + 0.16 * p_glow) * (1.0 - smoothstep(0.84, 0.99, r));

  vec4 softCol = vec4(c2, standA * 0.88);
  softCol = craneOver(vec4(c0, clamp(haloA * (0.75 + 0.25 * p_glint), 0.0, 0.85)), softCol);
  softCol = craneOver(vec4(mix(c2, c0, 0.58 + 0.25 * smoothstep(outerR, 0.0, r)), drumA * 0.96), softCol);
  softCol = craneOver(vec4(mix(c0, c1, 0.45), ringA), softCol);
  softCol = craneOver(vec4(c1, clamp(max(pinA, starSoft * (0.65 + 0.35 * p_glint)), 0.0, 1.0)), softCol);

  // Flat-theme composite: crisp inked pedestal, brass bearing ring, and graphic four-point glint star.
  float bodyD = min(dStand, dDrum);
  float bodyA = fill(bodyD);
  vec3 bodyRgb = mix(c2, c0, step(dDrum, dStand));
  bodyRgb = mix(bodyRgb, mix(c0, c1, 0.4), fillw(dRing, 0.08));
  bodyRgb = mix(bodyRgb, c1, fillw(dPin, 0.08));
  vec4 flatCol = vec4(inked(bodyRgb, bodyD), bodyA);

  float flatStarA = fillw(starD, 0.08) * step(0.75 * px, glintReach * 0.18);
  flatCol = craneOver(vec4(c1, flatStarA), flatCol);

  return mix(softCol, flatCol, S);
}`,
});

/**
 * The swinging camera-crane jib arm centered on the pivot at (0, 0), pointing along +x.
 * Rear counterweight sits at -x; trussed girder boom extends along +x to the glowing camera gimbal head.
 * c0: upper jib rail & gimbal housing (primary), c1: bright gimbal lens lamp & counterweight trim (accent), c2: lower girder & counterweight block (secondary).
 */
export const craneJibArm = defineShape({
  name: 'crane-jib-arm',
  about: 'A trussed camera crane jib boom with counterweight block, tension cable and glowing tip gimbal head.',
  params: {
    /** Line thickness multiplier (pass fx.look.chunk). */
    line: 1,
    /** Tip lamp glow intensity (0.25..2.0). */
    tipGlow: 1,
    /** 1 for flat themes (fx.look.solid > 0); 0 for soft themes. */
    solid: 0,
  },
  glsl: `${CRANE_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Arm spans from counterweight at x = -0.3 through pivot (0,0) to camera gimbal tip at x = +0.76
  // (leaving generous 0.24 uv margin inside the quad so the tip halo never clips the quad edge).
  float railW = max(0.02 * p_line, mix(0.015, 0.85 * PIXEL, S));
  // Upper and lower tapered boom rails.
  float dTopRail = craneSegSd(uv, vec2(-0.29, 0.06), vec2(0.74, 0.022)) - railW;
  float dBotRail = craneSegSd(uv, vec2(-0.29, -0.06), vec2(0.74, -0.022)) - railW;
  float dRails = min(dTopRail, dBotRail);

  // Diagonal truss struts uniting the upper and lower rails (5 crisp cross-braces).
  float dStrut = 10.0;
  float strutW = max(0.012 * p_line, mix(0.009, 0.75 * PIXEL, S));
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float x0 = -0.16 + fi * 0.175;
    float x1 = x0 + 0.145;
    float y0 = (mod(fi, 2.0) < 0.5 ? 1.0 : -1.0) * mix(0.055, 0.025, (x0 + 0.29) / 1.03);
    float y1 = -y0 * 0.88;
    dStrut = min(dStrut, craneSegSd(uv, vec2(x0, y0), vec2(x1, y1)) - strutW);
  }

  // Overhead tension cable running from a short king-post above the pivot out to the jib tip.
  float dKing = craneSegSd(uv, vec2(0.0, 0.045), vec2(0.0, 0.2)) - strutW * 1.1;
  float dCableA = craneSegSd(uv, vec2(0.0, 0.2), vec2(0.74, 0.028)) - max(0.0075 * p_line, 0.65 * PIXEL);
  float dCableB = craneSegSd(uv, vec2(0.0, 0.2), vec2(-0.28, 0.065)) - max(0.0075 * p_line, 0.65 * PIXEL);
  float dRig = min(dKing, min(dCableA, dCableB));

  // Rear counterweight block at x = -0.31.
  float dWeight = craneBoxSd(uv - vec2(-0.31, 0.0), vec2(0.078, 0.105)) - 0.018;

  // Camera gimbal bracket and glowing lens beacon at the tip (x = +0.76).
  vec2 tipPos = vec2(0.76, 0.0);
  float dGimbal = craneBoxSd(uv - vec2(0.76, -0.045), vec2(0.068, 0.064)) - 0.018;
  float dBeacon = length(uv - tipPos) - max(0.044, 0.85 * PIXEL);

  // Taper soft outer halos cleanly to zero well before the quad border so quad-clipped never triggers.
  float edgeFade = 1.0 - smoothstep(0.84, 0.97, max(abs(uv.x), abs(uv.y)));
  float dBoom = min(min(dRails, dStrut), min(dWeight, dGimbal));
  // Use fillw so the slender trussed jib rails and diagonal struts stay razor-crisp in soft themes instead of blurring out.
  float boomSolid = fillw(dBoom, 0.06);
  float boomGlow = (1.0 - S) * EDGE * 0.52 * halo(max(dBoom, 0.0), 0.045) * edgeFade;
  float boomA = max(boomSolid, boomGlow);
  float rigA = max(fillw(dRig, 0.05), (1.0 - S) * EDGE * 0.38 * halo(max(dRig, 0.0), 0.03) * edgeFade);
  float beaconA = fillw(dBeacon, 0.08);
  float tipHalo = (1.0 - S) * EDGE * clamp(0.55 + 0.4 * p_tipGlow, 0.2, 1.2) * halo(max(dBeacon, 0.0), 0.12 + 0.04 * p_tipGlow) * edgeFade;

  // Soft-theme composite: secondary counterweight/truss + primary glowing jib rails + vivid accent gimbal & lens beacon.
  vec3 boomRgb = mix(c2, c0, step(dTopRail, dBotRail) * 0.65 + 0.3);
  boomRgb = mix(boomRgb, c2, fillw(dWeight, 0.06) * 0.85);
  boomRgb = mix(boomRgb, c1, fillw(dGimbal, 0.06) * 0.72);

  vec4 softCol = vec4(c0, rigA * 0.82);
  softCol = craneOver(vec4(boomRgb, clamp(boomA * 0.96, 0.0, 1.0)), softCol);
  softCol = craneOver(vec4(c1, clamp(max(beaconA, tipHalo), 0.0, 1.0)), softCol);

  // Flat-theme composite: crisp inked truss arm, counterweight, and glowing accent gimbal head.
  float dFlatAll = min(dBoom, dRig);
  float flatA = max(fill(dBoom), fillw(dRig, 0.05) * step(0.75 * px, strutW));
  vec3 flatRgb = mix(c2, c0, step(dRails, dWeight));
  flatRgb = mix(flatRgb, c1, max(fill(dGimbal) * 0.85, beaconA));
  float inkD = dFlatAll * max(1.0, 0.06 / max(railW, 1e-4));
  vec4 flatCol = vec4(inked(flatRgb, inkD), max(flatA, beaconA));

  return mix(softCol, flatCol, S);
}`,
});

/**
 * A soft studio camera lens cone & gimbal ring projecting subtly downward from the swinging jib tip.
 * c0: warm spotlight cone (accent), c1: lens core highlight (core), c2: outer rim (primary).
 */
export const craneCameraBeam = defineShape({
  name: 'crane-camera-beam',
  about: 'A soft studio camera spotlight cone and viewfinder arc projecting down from the crane jib tip.',
  params: {
    /** Cone brightness and width multiplier. */
    strength: 1,
    /** 1 for flat themes (fx.look.solid > 0); 0 for soft themes. */
    solid: 0,
  },
  glsl: `${CRANE_GLSL}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Downward-right camera cone originating from (0, 0.32).
  vec2 q = uv - vec2(0.0, 0.32);
  float dist = length(q);
  float ang = atan(q.y, q.x);
  // Aim down-right (-1.15 rad) across the film set.
  float diff = abs(ang + 1.15);
  float coneSpread = 0.36 + 0.1 * clamp(p_strength, 0.2, 2.0);
  float inAngle = smoothstep(coneSpread, coneSpread * 0.25, diff);
  float falloff = (1.0 - smoothstep(0.12, 1.18, dist)) * smoothstep(0.02, 0.1, dist);

  // Soft-theme volumetric spotlight cone + warm lens core.
  float coneA = inAngle * falloff * clamp(0.36 + 0.3 * p_strength, 0.22, 0.78);
  float lensA = exp(-dist * dist * 38.0);
  vec4 softCol = vec4(mix(c0, c2, smoothstep(0.2, 1.0, dist) * 0.45), coneA);
  softCol = craneOver(vec4(c1, lensA * 0.92), softCol);

  // Flat-theme crisp graphic viewfinder lens arc & rays (no blurry muddy cone on toon/pixel).
  float arcD = abs(dist - 0.56) - max(0.036, 0.85 * PIXEL);
  float arcMask = step(diff, coneSpread * 0.92);
  float rayL = craneSegSd(q, vec2(0.0, 0.0), vec2(cos(-1.15 - coneSpread * 0.85), sin(-1.15 - coneSpread * 0.85)) * 0.56) - max(0.02, 0.75 * PIXEL);
  float rayR = craneSegSd(q, vec2(0.0, 0.0), vec2(cos(-1.15 + coneSpread * 0.85), sin(-1.15 + coneSpread * 0.85)) * 0.56) - max(0.02, 0.75 * PIXEL);
  float flatA = max(fillw(arcD, 0.08) * arcMask, fillw(min(rayL, rayR), 0.06)) * step(0.75 * px, 0.02);
  vec3 flatRgb = mix(c0, c1, step(dist, 0.24));
  vec4 flatCol = vec4(inked(flatRgb, min(arcD, min(rayL, rayR)) * 1.4), flatA);

  return mix(softCol, flatCol, S);
}`,
});
