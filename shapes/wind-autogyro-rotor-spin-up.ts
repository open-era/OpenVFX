// Shapes for wind.autogyro-rotor-spin-up: an elevated 3/4 autogyro rotor head with vertical
// mast pylon & top spinner hub cap, a shimmering grey-gold motion-blur disc, and accelerating blades
// that stretch into trailing ghost tip-smear arcs as the rotor speeds up.
import { defineShape } from '../core/define.ts';

/**
 * Autogyro rotor mast pylon (part < 0, drawn behind the disc) or machined central spinner hub cap
 * & teetering yoke bolts (part > 0, drawn on top of the spinning blade roots).
 * c0: iron mast & yoke (secondary), c1: machined hub collar (primary), c2: specular cap & bolt rim (accent).
 */
export const rotorHub = defineShape({
  name: 'wind-autogyro-rotor-hub',
  about: 'An autogyro vertical rotor mast pylon (part < 0) or central spinning teetering hub cap (part > 0).',
  params: { part: -1, drop: 0, spin: 1, bloom: 0.45 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float isCap = step(0.0, p_part);
  float span = mix(p_drop + 1.0, 1.26, isCap);
  vec2 q = vec2(uv.x * ASPECT, uv.y) * span;
  q.y += p_drop;

  // Keep the foot and collar at the projected drop but run the shaft up to the pivot.
  float halfHeight = (p_drop + 0.70) * 0.5;
  vec2 mD = abs(vec2(q.x, q.y + 0.70 - halfHeight)) - vec2(0.15, halfHeight) + vec2(0.04);
  float dMast = length(max(mD, 0.0)) + min(max(mD.x, mD.y), 0.0) - 0.04;

  vec2 cD = abs(vec2(q.x, q.y - 0.16)) - vec2(0.28, 0.09) + vec2(0.03);
  float dCollar = length(max(cD, 0.0)) + min(max(cD.x, cD.y), 0.0) - 0.03;

  vec2 bD = abs(vec2(q.x, q.y + 0.56)) - vec2(0.36, 0.11) + vec2(0.04);
  float dBase = length(max(bD, 0.0)) + min(max(bD.x, bD.y), 0.0) - 0.04;

  float dPylon = min(min(dMast, dCollar), dBase);

  // Upper central teetering hub yoke & rounded metallic spinner cap (part > 0).
  vec2 yD = abs(vec2(q.x, q.y + 0.05)) - vec2(0.46, 0.12) + vec2(0.05);
  float dYoke = length(max(yD, 0.0)) + min(max(yD.x, yD.y), 0.0) - 0.05;
  vec2 capP = vec2(q.x / 0.34, (q.y - 0.04) / 0.24);
  float dSpinner = (length(capP) - 1.0) * 0.26;
  float dCap = min(dYoke, dSpinner);

  float d = isCap > 0.5 ? dCap : dPylon;

  // Cylindrical metallic shading & subtle spinning specular glint on the hub cap.
  float cyl = 1.0 - smoothstep(0.0, 0.18, abs(q.x + 0.04));
  float capMask = 1.0 - smoothstep(-0.02, 0.03, dSpinner);
  float collarMask = 1.0 - smoothstep(-0.02, 0.03, min(dCollar, dBase));
  float capFlash = 0.5 + 0.5 * sin(T * 10.0 * p_spin + q.x * 9.0);

  vec3 col = mix(c0, c1, clamp(cyl * 0.45 + collarMask * 0.52 + isCap * capMask * 0.62, 0.0, 1.0));
  col = mix(col, c2, clamp(isCap * (capMask * (0.38 + 0.48 * capFlash)) + cyl * 0.26, 0.0, 1.0));

  float dUv = d / 1.26;
  float a = max(fill(dUv), EDGE * 0.34 * p_bloom * halo(max(dUv, 0.0), 0.13));
  return vec4(inked(col, dUv), a);
}`,
});

/**
 * Tilted 3/4 shimmering grey-gold autogyro rotor motion-blur disc that grows richer and smoother
 * as the rotor ramps up to takeoff RPM.
 * c0: sunlit golden-grey blur disc (primary), c1: shaded inner sweep & rings (secondary), c2: bright outer tip rim (accent).
 */
export const rotorBlurDisc = defineShape({
  name: 'wind-autogyro-rotor-disc',
  about: 'A tilted 3/4 shimmering autogyro motion-blur disc with concentric sweep rings and bright tip rim.',
  params: { tilt: 0.56, rampSec: 2.0, blur: 0.85, sheen: 1.0, bloom: 0.60 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y) * 1.24;
  float ty = max(p_tilt, 0.30);
  vec2 pe = vec2(q.x / max(ASPECT * 0.96, 0.2), q.y / (0.96 * ty));
  float r = length(pe);
  float ang = atan(pe.y, pe.x);

  // Continuous spin-up progress over T (zero seam across loop periods).
  float sp = smoothstep(0.0, max(p_rampSec, 0.25), T);
  float discRadius = mix(0.86, 0.98, sp);
  float dEll = (r - discRadius) * ty * 0.92;

  // Radial shimmer striations & low-angle sunlight sheen across the spinning plate.
  float shimmerAng = ang - T * 4.5 * p_sheen + fract(SEED * 7.3) * 6.2831853;
  float sunSweep = 0.5 + 0.5 * cos(ang * 2.0 - 0.65 + sin(T * 2.4) * 0.18);
  float concentric = 0.5 + 0.5 * sin(r * (18.0 - 6.0 * clamp(p_blur, 0.2, 1.6)) - T * 5.0);
  float grain = 0.5 + 0.5 * sin(shimmerAng * 6.0 + r * 8.0);

  // Outer tip-track ring & inner hub clearance.
  float tipRing = exp(-pow(abs((r - discRadius * 0.94) / (0.055 + 0.045 * p_blur)), 2.0));
  float innerRing = exp(-pow(abs((r - 0.44) / 0.16), 2.0));
  float hubFade = smoothstep(0.04, 0.20, r);

  vec3 col = mix(c1, c0, clamp(0.28 + 0.44 * sunSweep + 0.22 * concentric + 0.14 * grain, 0.0, 1.0));
  col = mix(col, c2, clamp(tipRing * (0.45 + 0.45 * sp) + innerRing * 0.22 + sunSweep * sp * 0.28, 0.0, 1.0));

  float dUv = dEll / 1.24;
  float softFill = smoothstep(0.04 + 0.08 * p_blur, -0.05 - 0.08 * p_blur, dUv);
  float discVis = mix(0.22, 0.86, sp) * hubFade;
  // Flat themes (EDGE <= 0.2) have no see-through paint: draw solid opaque (1.0 or 0.0) and grow via discRadius.
  float flatDisc = fill(dUv);
  float rimA = tipRing * (0.42 + 0.58 * sp) * fill(dUv);
  float softA = max(softFill * discVis, max(rimA, EDGE * 0.42 * p_bloom * sp * halo(max(dUv, 0.0), 0.14)));
  float a = EDGE > 0.2 ? softA : flatDisc;
  return vec4(EDGE > 0.2 ? col : inked(col, dUv), clamp(a, 0.0, 1.0));
}`,
});

/**
 * Spinning autogyro rotor blades stretching into lengthening ghost tip-smear arcs as the head
 * accelerates smoothly via analytical integral theta(T), eventually melting into the glowing disc.
 * c0: bright ghost tip-smear arc (accent), c1: hot leading blade edge (core), c2: trailing blade fade (primary).
 */
export const bladeTipSmear = defineShape({
  name: 'wind-autogyro-blade-smear',
  about: 'Accelerating autogyro rotor blades stretching into trailing ghost tip-smear arcs around a tilted disc.',
  params: { blades: 2, smear: 1.0, rampSec: 2.0, blur: 0.85, tilt: 0.56, spin: 1.0, bloom: 0.72 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y) * 1.24;
  float ty = max(p_tilt, 0.30);
  vec2 pe = vec2(q.x / max(ASPECT * 0.96, 0.2), q.y / (0.96 * ty));
  float r = length(pe);
  float ang = atan(pe.y, pe.x);

  float nb = max(2.0, floor(p_blades + 0.5));
  float sector = 6.2831853 / nb;
  float tau = max(p_rampSec * 0.58, 0.24);
  float sp = smoothstep(0.0, max(p_rampSec, 0.25), T);

  // Exact smooth accelerating angle integral: slow distinct blades at T = 0, rapid blur at T >= rampSec.
  float w0 = 2.4 * p_spin;
  float w1 = 15.5 * p_spin;
  float theta = w1 * T - (w1 - w0) * tau * (1.0 - exp(-T / tau)) + fract(SEED * 9.1) * 6.2831853;

  // Angular distance trailing behind the nearest spinning blade (0 at leading edge, growing backward).
  float trail = mod(theta - ang, sector);
  float trailNorm = trail / sector;

  // Early spin-up: crisp distinct narrow blades with short ghost tip-smear arcs that lengthen over T,
  // then feather smoothly into a continuous shimmering blur disc at full speed (zero harsh radar-wedge cut).
  float tipFactor = smoothstep(0.14, 0.96, r);
  float blurClamped = clamp(p_blur, 0.25, 1.65);
  float baseBladeW = mix(0.085, 0.22, blurClamped * 0.5) / nb;
  float arcSpan = clamp(mix(0.11, 0.96, sp) * clamp(p_smear, 0.3, 1.8) * (0.24 + 0.86 * tipFactor), 0.09, 1.0);

  // Symmetric angular distance to the blade spine so the leading edge softens gracefully at high RPM.
  float symDist = min(trailNorm, 1.0 - trailNorm);
  float bladeW = max(baseBladeW * (0.85 + 1.65 * sp * blurClamped), 0.035);
  float leadSharp = exp(-pow(abs(symDist / bladeW), 2.0));
  float leadSoftIn = smoothstep(0.0, mix(0.03, 0.16 * blurClamped, sp), trailNorm);
  float ghostArc = smoothstep(arcSpan, 0.0, trailNorm) * leadSoftIn;
  float ghostDecay = pow(clamp(1.0 - trailNorm / max(arcSpan, 0.05), 0.0, 1.0), mix(2.0, 0.58, sp * blurClamped * 0.75));

  float tipBand = smoothstep(0.54, 0.86, r) * (1.0 - smoothstep(0.90, 1.02, r));
  float radialMask = smoothstep(0.06, 0.16, r) * (1.0 - smoothstep(0.92, 1.01, r));
  float dOut = (r - 0.97) * ty * 0.92 / 1.24;

  // At high RPM, add subtle continuous tip-rim shimmer wrap so distinct blades visibly melt into the disc.
  float meltWrap = sp * sp * (0.20 + 0.36 * tipBand) * clamp(p_smear, 0.3, 1.6) * radialMask;
  float bladeStrength = leadSharp * mix(1.0, 0.36, sp) * radialMask;
  float smearStrength = ghostArc * ghostDecay * (0.36 + 0.72 * tipBand) * radialMask;
  float cover = clamp(max(max(bladeStrength, smearStrength), meltWrap), 0.0, 1.0);

  vec3 col = mix(c2, c0, clamp(0.32 + 0.58 * tipBand + 0.32 * ghostDecay, 0.0, 1.0));
  col = mix(col, c1, clamp(leadSharp * (0.85 - 0.42 * sp) + tipBand * ghostDecay * 0.42, 0.0, 1.0));

  float a = EDGE > 0.2
    ? clamp(cover + EDGE * 0.38 * p_bloom * smearStrength * halo(max(dOut, 0.0), 0.12), 0.0, 1.0)
    : step(0.24, cover) * fill(dOut);
  return vec4(col, a);
}`,
});
