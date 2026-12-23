// Custom shapes for tech.radial-engine-cowl-blur:
// - radialCylinderStar: star of finned air-cooled piston cylinders around a central crankcase inside the cowl
// - polishedCowlRing: bevelled metallic aircraft cowl ring with cooling gills, rivets and a dramatic orbiting sun-sheen smear
// - crankSpinner: central parabolic nose spinner dome with sleek swept propeller blades turning in 1:1 lockstep with the crank
import { defineShape } from '../core/define.ts';

/** Star of air-cooled radial engine cylinders and crankcase inside the cowl throat. */
export const radialCylinderStar = defineShape({
  name: 'radial-cylinder-star',
  about:
    'A star of finned radial engine cylinders around a central crankcase inside the cowl: ' +
    'c0 crankcase and cylinder barrels, c1 alloy cooling fins and rocker caps, c2 warm sunlit firing glint.',
  params: {
    radius: 0.68,
    cylinders: 9,
    turns: 2,
    contrast: 1,
    phase: 0,
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float R = clamp(p_radius, 0.35, 0.82);
  float r = length(uv);
  if (r > R + 0.05) return vec4(0.0);

  // Dark inner throat disc behind the cylinder star
  float dThroat = r - R;
  float throatMask = fill(dThroat);

  // Central crankcase body
  float crankR = R * 0.36;
  float dCrank = r - crankR;

  // Radial star of air-cooled cylinders
  float nCyl = max(5.0, floor(p_cylinders + 0.5));
  float sector = TURN / nCyl;
  float ang = atan(uv.y, uv.x);
  float localA = mod(ang + 0.5 * sector, sector) - 0.5 * sector;
  vec2 cp = vec2(cos(localA) * r, sin(localA) * r);
  float cylW = clamp(0.115 * (9.0 / nCyl), 0.065, 0.145);
  vec2 boxD = abs(cp - vec2(R * 0.64, 0.0)) - vec2(R * 0.32, cylW);
  float dCyl = length(max(boxD, 0.0)) + min(max(boxD.x, boxD.y), 0.0) - 0.018;

  // Cooling fin ribs running transversely across each cylinder barrel (pixel-safe spacing)
  float px = max(PIXEL, 0.01);
  float finScale = mix(1.0, 0.6, step(0.035, px));
  float finWave = 0.5 + 0.5 * sin(cp.x * 62.0 * finScale);
  float fins = smoothstep(0.32, 0.72, finWave) * clamp(p_contrast, 0.3, 1.8);

  // Rocker box head cap at the outer end of each cylinder
  float rockerCap = smoothstep(R * 0.78, R * 0.90, cp.x);

  // Orbiting light pulse sweeping across the cylinders in lockstep with the crank
  float wholeTurns = floor(p_turns + 0.5);
  float sweepAng = TURN * (wholeTurns * U + p_phase);
  float sunSweep = pow(max(0.0, cos(ang - sweepAng)), 3.0);

  // Colouring: deep crankcase/throat cavity in c0, alloy fins & rocker heads in c1, warm sunlit sweep in c2
  vec3 cavityCol = c0 * 0.56;
  vec3 cylCol = mix(c0, c1, clamp(0.28 + 0.44 * fins + 0.25 * rockerCap, 0.0, 0.85));
  cylCol = mix(cylCol, c2, clamp(sunSweep * 0.62 * (0.45 + 0.55 * rockerCap), 0.0, 0.78));
  vec3 crankCol = mix(c0, c1, 0.35 + 0.25 * smoothstep(crankR, crankR * 0.5, r));

  vec3 col = cavityCol;
  col = mix(col, cylCol, fill(dCyl));
  col = mix(col, crankCol, fill(dCrank));

  return vec4(inked(col, dThroat), throatMask);
}`,
});

/** Polished aircraft cowl ring with cooling gills, rivets and a dramatic orbiting sunlit sheen smear. */
export const polishedCowlRing = defineShape({
  name: 'polished-cowl-ring',
  about:
    'A polished metallic radial-engine cowl ring with cooling gills and a bright sunlit band that smears into a ' +
    'blur circling the rim at crank pace: c0 polished metal cowl, c1 warm sheen smear, c2 white-hot rim highlight.',
  params: {
    outerR: 0.84,
    innerR: 0.56,
    sheenWidth: 1,
    turns: 2,
    contrast: 1,
    phase: 0,
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float Rout = clamp(p_outerR, 0.55, 0.85);
  float Rin = clamp(p_innerR, 0.32, Rout - 0.14);
  float r = length(uv);
  float dRing = max(r - Rout, Rin - r);
  if (dRing > 0.12) return vec4(0.0);

  float ang = atan(uv.y, uv.x);
  // Radial profile across the bevelled cowl ring (0 inner intake lip .. 1 outer skirt)
  float bandT = clamp((r - Rin) / max(Rout - Rin, 0.06), 0.0, 1.0);
  float crown = exp(-pow(abs((bandT - 0.44) / 0.30), 2.0));
  float innerBevel = 1.0 - smoothstep(0.0, 0.22, bandT);
  float outerSkirt = smoothstep(0.74, 0.98, bandT);

  // Cooling gill slots & flush rivet seam along the outer cowl skirt
  float px = max(PIXEL, 0.01);
  float gScale = mix(1.0, 0.65, step(0.035, px));
  float nGills = floor(12.0 * gScale + 0.5);
  float gillWave = pow(abs(sin(ang * nGills * 0.5)), 8.0);
  float gills = gillWave * outerSkirt * clamp(p_contrast, 0.3, 1.8);
  float rivetSeam = exp(-pow(abs((bandT - 0.72) / 0.045), 2.0)) * (0.4 + 0.6 * (0.5 + 0.5 * cos(ang * 24.0 * gScale))) * clamp(p_contrast, 0.3, 1.8);

  // Orbiting sunlit sheen band that smears smoothly behind its leading edge at the exact crank pace!
  float wholeTurns = floor(p_turns + 0.5);
  float headAng = TURN * (wholeTurns * U + p_phase);
  // Signed angle trailing behind headAng in [0..TURN)
  float trail = mod(headAng - ang, TURN);
  float leadDist = min(trail, TURN - trail);
  float smearLen = clamp(0.72 + 0.82 * p_sheenWidth, 0.38, 2.55);

  // Crisp bright leading sun-catch + long soft motion-blurred smear tailing behind it around the rim (zero seam at trail=0)
  float leadPeak = exp(-pow(abs(leadDist / max(0.15 + 0.09 * p_sheenWidth, 0.08)), 2.0));
  float smearTail = exp(-trail / max(smearLen, 0.24)) * smoothstep(0.0, 0.12, trail) * smoothstep(TURN, TURN - 0.35, trail);
  // Subtle opposite-rim sunset bounce reflection
  float bounce = exp(-pow(abs(abs(mod(headAng + 3.1415926 - ang + 3.1415926, TURN) - 3.1415926) / (0.34 + 0.22 * p_sheenWidth)), 2.0)) * 0.42;

  float sheenTotal = clamp(max(leadPeak, smearTail * 0.90) + bounce, 0.0, 1.0);
  // High-contrast cel-shaded trailing sheen arc in flat themes so the orbiting smear reads unmistakably!
  float sheenBand = smoothstep(0.20, 0.46, sheenTotal);
  float hotCoreBand = smoothstep(0.58, 0.80, leadPeak);
  float sheenQ = mix(sheenTotal, sheenBand * 0.72 + hotCoreBand * 0.28, S);

  // Deepen the unlit shaded metal arc slightly so the bright orbiting sun band pops dramatically
  vec3 metalBase = mix(c0 * 0.62, c0, 0.30 + 0.70 * crown) * (0.76 + 0.24 * sheenQ);
  vec3 col = mix(metalBase, c1, clamp(sheenQ * mix(0.76, 0.84, S) + outerSkirt * 0.14, 0.0, 0.88));
  col = mix(col, c2, clamp(pow(sheenQ, 1.35) * crown * 0.94 + hotCoreBand * crown * 0.55 * S + leadPeak * 0.45 * (1.0 - S), 0.0, 0.98));
  // Crisp cooling gill notches & rivet seam
  col *= (1.0 - clamp((gills * 0.34 + rivetSeam * 0.18 + innerBevel * 0.22), 0.0, 0.46));

  float a = max(fill(dRing), (1.0 - S) * EDGE * (0.30 + 0.38 * sheenTotal) * halo(max(dRing, 0.0), 0.10));
  return vec4(inked(col, dRing * 1.15), clamp(a, 0.0, 1.0));
}`,
});

/** Rotating central propeller nose spinner cone and sleek swept blade blur locked to crank pace. */
export const crankSpinner = defineShape({
  name: 'crank-spinner',
  about:
    'A machined central nose spinner cone and sleek motion-blurred propeller blades turning in 1:1 lockstep with the crank: ' +
    'c0 spinner cone metal, c1 hub collar and swept prop blades, c2 nose highlight and painted prop tip stripes.',
  params: {
    coneR: 0.26,
    blur: 0.85,
    turns: 2,
    phase: 0,
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  float R = clamp(p_coneR, 0.16, 0.36);
  float ang = atan(uv.y, uv.x);

  // Exact same crank turn angle as polishedCowlRing so spinner, blades & cowl sheen stay locked 1:1
  float wholeTurns = floor(p_turns + 0.5);
  float crankAng = TURN * (wholeTurns * U + p_phase);

  // Three sleek tapered propeller blades tucked cleanly inside the cowl outer rim (r <= 0.78)
  float sector = TURN / 3.0;
  // Asymmetric trailing motion-blur sweep behind each blade's leading edge
  float behind = mod(crankAng - ang, sector);
  float ahead = sector - behind;
  float blurArc = clamp(0.12 + 0.24 * p_blur, 0.08, 0.46);
  float bladeLen = 0.78;
  float radNorm = clamp((r - R) / max(bladeLen - R, 0.1), 0.0, 1.0);
  float taper = sin(radNorm * 3.1415926) * 0.75 + 0.25;
  float inBladeRad = smoothstep(R * 0.78, R * 1.08, r) * (1.0 - smoothstep(bladeLen - 0.12, bladeLen + 0.02, r));

  // Soft themes: graceful feathered trailing blade blur (smooth across behind=0 so zero hard radial seam)
  float leadSoft = exp(-pow(abs(min(behind, ahead) / (0.075 * taper + 0.025)), 2.0));
  float trailSoft = exp(-behind / max(blurArc * taper, 0.08)) * smoothstep(0.0, 0.09, behind) * smoothstep(sector, sector - 0.18, behind);
  float bladeSoft = max(leadSoft * 0.62, trailSoft * clamp(0.32 + 0.36 * p_blur, 0.18, 0.72)) * inBladeRad;

  // Flat themes: sleek narrow tapered metallic blades (subtle, never overpowering the cowl sheen!)
  float flatW = (0.052 + 0.036 * clamp(p_blur, 0.2, 1.4)) * taper;
  float bladeFlat = step(behind, flatW) * step(R * 0.92, r) * step(r, bladeLen - 0.04);
  float bladeA = mix(bladeSoft, bladeFlat, S);
  float tipBand = smoothstep(bladeLen - 0.16, bladeLen - 0.09, r) * (1.0 - smoothstep(bladeLen - 0.04, bladeLen + 0.01, r));

  // Machined parabolic nose spinner dome + collar flange + centre cap nut
  float dCone = r - R;
  float coneA = fill(dCone);
  vec2 s = uv / max(R, 0.05);
  float r2 = min(dot(s, s), 1.0);
  float z = sqrt(1.0 - r2);
  vec2 lightDir = vec2(cos(crankAng), sin(crankAng));
  float spec = pow(max(0.0, dot(normalize(vec3(s, z)), normalize(vec3(lightDir * 0.65, 0.76)))), 5.0);
  float collar = smoothstep(0.76, 0.92, sqrt(r2));
  float capNut = fill(r - R * 0.28);

  vec3 bladeCol = mix(c1 * 0.85, c0, 0.35 * (1.0 - radNorm));
  bladeCol = mix(bladeCol, c2, clamp(0.75 * tipBand + 0.25 * (1.0 - behind / max(blurArc, 0.1)), 0.0, 0.92));
  vec3 coneCol = mix(c0, c1, 0.45 * collar + 0.22 * (1.0 - z));
  coneCol = mix(coneCol, c2, clamp(spec * 0.85 + capNut * 0.40, 0.0, 0.95));
  coneCol = inked(coneCol, dCone * 1.25);

  float a = max(bladeA, coneA);
  vec3 col = mix(bladeCol, coneCol, coneA);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
