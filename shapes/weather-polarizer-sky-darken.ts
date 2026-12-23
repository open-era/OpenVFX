// Custom shapes for weather.polarizer-sky-darken: rotating brass-edged polarizing filter ring with
// knurled bezel & degree tick marks, plus the sweeping Malus-cosine darkening wave & thinning glare lines.
// All colours derive strictly from c0, c1, c2.
import { defineShape } from '../core/define.ts';

/**
 * Brass-edged circular camera polarizing filter ring with outer knurl ridges, rotating degree tick marks,
 * and a stationary top index arrow.
 * c0: brass bezel rim & specular sheen (primary), c1: knurled ring mount & dark recess (secondary),
 * c2: rotating degree tick marks & top index pointer (accent).
 */
export const polarizerRing = defineShape({
  name: 'polarizer-filter-ring',
  about: 'A rotating brass-edged camera filter ring with knurled grip, sliding degree tick marks and a top index marker.',
  params: {
    angle: 0,
    ticks: 1,
    glow: 1,
    seed: 0.2,
  },
  glsl: `float sdTriTop(vec2 p, float r) {
  p.y = -p.y;
  float k = 1.7320508;
  p.x = abs(p.x) - r;
  p.y = p.y + r / k;
  if (p.x + k * p.y > 0.0) p = vec2(p.x - k * p.y, -k * p.x - p.y) * 0.5;
  p.x -= clamp(p.x, -2.0 * r, 0.0);
  return -length(p) * sign(p.y);
}

vec4 shape(vec2 uv) {
  float r = length(uv);
  float innerR = 0.65;
  float outerR = 0.85;
  float midR = 0.75;
  float halfW = (outerR - innerR) * 0.5;
  float tickVis = clamp(p_ticks, 0.2, 2.2);
  float glowAmt = clamp(p_glow, 0.0, 2.0);

  // Rotate coordinates by p_angle (radians) for the knurled grip and sliding tick marks.
  vec2 rv = rot2(p_angle) * uv;
  float aRot = atan(rv.y, rv.x);
  float aFix = atan(uv.y, uv.x);

  // Fine precision-machined knurl grip along the outer rim (subtle ridges, not a bottle cap).
  float knurl = 0.0045 * clamp(tickVis, 0.35, 1.5) * cos(aRot * 48.0);
  float dRing = max(r - (outerR + knurl), innerR - r);

  // Stationary crisp index triangle perched at the 12-o'clock top rim so ticks visibly slide past it.
  float dIndex = sdTriTop(uv - vec2(0.0, outerR + 0.062), 0.064);
  float dMount = min(dRing, dIndex);

  // Precision-engraved degree tick marks along the outer track of the bezel, leaving a clean inner brass shoulder.
  float tickPhase = fract((aRot + 3.14159265) / 6.2831853 * 24.0);
  float tickDist = abs(tickPhase - 0.5) * 2.0;
  float majorPhase = fract((aRot + 3.14159265) / 6.2831853 * 8.0);
  float majorDist = abs(majorPhase - 0.5) * 2.0;

  float fineBand = smoothstep(midR - 0.01, midR + 0.012, r) * (1.0 - smoothstep(outerR - 0.025, outerR - 0.008, r));
  float majorBand = smoothstep(innerR + 0.032, innerR + 0.05, r) * (1.0 - smoothstep(outerR - 0.02, outerR - 0.006, r));
  float fineTick = (1.0 - smoothstep(0.07, 0.16, tickDist)) * fineBand;
  float majorTick = (1.0 - smoothstep(0.06, 0.15, majorDist)) * majorBand;
  float tickMask = clamp((fineTick * 0.75 + majorTick * 1.15) * clamp(tickVis * 0.9, 0.25, 1.5), 0.0, 1.0);

  // Metallic directional brass sheen turning subtly with the ring + crisp machined inner brass chamfer.
  float brassSheen = 0.5 + 0.5 * cos(aFix * 2.0 - 0.8 + p_angle * 0.4);
  float bevel = 1.0 - abs(r - midR) / max(halfW, 0.001);
  float innerShoulder = 1.0 - smoothstep(innerR + 0.015, midR + 0.005, r);

  // All colours derived strictly from c0, c1, c2 so recolouring reaches 100% of the bezel and ticks.
  vec3 mountDark = mix(vec3(dot(c1, VFX_LUMA)), c1, 0.65) * 0.42;
  vec3 brassCol = mix(c1, c0, 0.52 + 0.42 * brassSheen);
  vec3 ringRgb = mix(mountDark, brassCol, 0.35 + 0.65 * bevel);
  // Gleaming solid machined brass inner shoulder catching warm light as the filter turns.
  ringRgb = mix(ringRgb, c0 * 1.06, innerShoulder * (0.58 + 0.3 * glowAmt));
  // Rotating engraved degree tick marks stand out sharply in c2 (accent).
  ringRgb = mix(ringRgb, c2, tickMask);

  // Stationary top index pointer glows brightly in c2/c0 so the player sees the ticks slide past it.
  float idxFill = fillw(dIndex, 0.28);
  vec3 idxRgb = mix(c2, c0, 0.25) * 1.15;
  vec3 mountRgb = mix(ringRgb, idxRgb, idxFill);
  mountRgb = inked(mountRgb, dMount);

  float body = fillw(dMount, 0.55);
  float bloom = EDGE * clamp(glowAmt * 0.42, 0.0, 0.72) * halo(max(dMount, 0.0), 0.14) * (1.0 - smoothstep(0.86, 0.99, r));
  float cover = max(body, bloom);
  vec3 outRgb = mix(mix(c0, c2, 0.45), mountRgb, clamp(body / max(cover, 0.0001), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});

/**
 * Polarized glass aperture inside the filter ring: early bright diagonal sun-glare streaks that thin out
 * as a sweeping Malus-cosine wave of deep sky darkness crosses the frame past 45 degrees.
 * c0: bright glare streaks & sky sheen (primary), c1: deep polarized sky darkness wave (secondary),
 * c2: polarization frontier shimmer line & prism cross-band (accent).
 */
export const polarizerWave = defineShape({
  name: 'polarizer-sky-wave',
  about: 'A sweeping wave of polarized sky darkness crossing a lens aperture as diagonal glare streaks thin out.',
  params: {
    sweep: 0,
    depth: 1,
    glare: 1,
    angle: 0,
    seed: 0.3,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float glassR = 0.66;
  float dGlass = r - glassR;
  float sw = clamp(p_sweep, 0.0, 1.0);
  float depth = clamp(p_depth, 0.25, 2.0);
  float glareAmt = clamp(p_glare, 0.0, 1.5);

  // Wave sweeps diagonally from upper-left (-0.75) across the aperture to lower-right (+0.75) as ring passes 45 deg.
  vec2 wDir = normalize(vec2(0.76, -0.65));
  float proj = dot(uv, wDir) / glassR; // -1..1 across glass
  float front = mix(-1.35, 1.35, sw);
  float waveSoft = mix(0.08, 0.34, EDGE);
  float darkMask = 1.0 - smoothstep(front - waveSoft, front + waveSoft, proj);
  // Crisp luminous polarization frontier line riding the leading edge of the wave.
  float frontier = exp(-pow(abs((proj - front) / mix(0.09, 0.18, EDGE)), 2.0)) * smoothstep(0.02, 0.18, sw) * (1.0 - smoothstep(0.84, 0.99, sw));

  // Diagonal reflection glare bands across the glass early on; they visibly thin out behind the darkening wave.
  vec2 gv = rot2(0.62 - p_angle * 0.25) * uv;
  float gBand1 = exp(-pow(abs((gv.y - 0.18) / max(0.02, 0.14 * glareAmt)), 2.0));
  float gBand2 = exp(-pow(abs((gv.y + 0.22) / max(0.015, 0.09 * glareAmt)), 2.0));
  float glareBands = clamp((gBand1 + 0.8 * gBand2) * glareAmt * (1.0 - 0.82 * darkMask), 0.0, 1.0);

  // Deep sky gradient inside the polarized portion (zenith darker at top, richer mid-band below).
  float zenith = smoothstep(-0.65, 0.65, uv.y);
  float radialGlass = 1.0 - smoothstep(0.15, glassR, r);
  vec3 deepSky = mix(c1 * 0.85, c1 * 0.42, zenith * 0.72) * clamp(0.65 + 0.35 * depth, 0.4, 1.25);
  vec3 litSky = mix(c0 * 0.82, mix(c0, c2, 0.4), 0.35 + 0.35 * radialGlass);

  vec3 glassRgb = mix(litSky, deepSky, darkMask * clamp(0.68 + 0.32 * depth, 0.4, 1.0));
  // Thinning bright glare ribbons in c0 on the unpolarized side.
  glassRgb = mix(glassRgb, mix(c0, c2, 0.28) * 1.12, glareBands * 0.85);
  // Vivid polarization frontier wave in c2 (accent) sweeping across the glass.
  glassRgb = mix(glassRgb, c2 * 1.08, frontier * 0.92);

  float body = fillw(dGlass, 0.6);
  // On flat themes keep the glass solid inside the aperture (zero translucent grey smudge); on soft themes allow crisp glass depth.
  float glassAlpha = body * mix(1.0, clamp(0.58 + 0.32 * darkMask + 0.25 * glareBands + 0.22 * frontier, 0.45, 0.96), EDGE);
  return vec4(glassRgb, glassAlpha);
}`,
});
