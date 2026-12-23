// Custom WGSL-portable shapes for light.airfield-sunset-silhouette-row:
// a low sunset horizon dome with sinking sun disc, a grass airfield strip with ground sheen,
// and a tied-down small propeller plane silhouette with a creeping rim light along its cowling.
import { defineShape } from '../core/define.ts';

/**
 * A low sunset horizon dome and sinking sun disc behind the parked airfield row.
 * Soft themes draw a smooth radial twilight glow arch; flat themes draw a crisp un-inked
 * sinking sun disc and tapered high cloud wisps strictly inside the quad border.
 */
export const airfieldSunsetSky = defineShape({
  name: 'airfield-sunset-sky',
  about: 'A low sinking sunset disc and smooth twilight horizon dome behind an airfield.',
  thin: '',
  params: {
    sunX: 0.45,
    sunY: 0.08,
    strength: 1,
    bloom: 0.85,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float flatStyle = step(EDGE, 0.2);

  // Sinking sun disc positioned cleanly inside the horizon dome.
  vec2 sunPos = vec2(clamp(p_sunX, -0.52, 0.52) * ASPECT, clamp(p_sunY, -0.18, 0.34));
  float sunR = 0.25 * (0.85 + 0.15 * clamp(p_strength, 0.3, 2.0));
  float dSun = length(q - sunPos) - sunR;

  // Smooth radial dome falloff above the horizon (y = -0.34) so there are zero boxy quad corners.
  float belowCut = smoothstep(-0.42, -0.28, q.y);
  float domeR = length(vec2(uv.x * 1.05, max(0.0, uv.y + 0.34) * 1.02));
  float domeFade = (1.0 - smoothstep(0.18, 0.96, domeR)) * belowCut;
  float hDist = max(0.0, q.y + 0.32);

  float sunHalo = halo(max(dSun, 0.0), 0.72) * clamp(0.65 + 0.35 * p_strength, 0.3, 1.35) * domeFade;
  float bandGlow = exp(-hDist * 2.6) * 0.68 * domeFade;
  float twilight = exp(-hDist * 1.25) * 0.38 * domeFade;

  float sunCov = fillw(dSun, 0.45) * belowCut;
  vec3 skyRgb = mix(c1, c0, clamp(bandGlow * 1.35 + sunHalo * 0.75, 0.0, 1.0));
  skyRgb = mix(skyRgb, c2, clamp(sunCov + sunHalo * 0.58, 0.0, 1.0));

  if (flatStyle > 0.5) {
    // Crisp un-inked sinking sun disc + two sleek tapered high dusk cloud wisps well above the wings.
    float dDisc = max(dSun, -0.32 - q.y);
    float discCov = fillw(dDisc, 0.40);
    vec2 w1 = abs(q - vec2(-sunPos.x * 0.45, 0.34));
    float dCloud1 = (w1.x / (ASPECT * 0.34) + w1.y / 0.048 - 1.0) * 0.048;
    vec2 w2 = abs(q - vec2(sunPos.x * 0.28, 0.48));
    float dCloud2 = (w2.x / (ASPECT * 0.26) + w2.y / 0.038 - 1.0) * 0.038;
    float cloudCov = fillw(min(dCloud1, dCloud2), 0.35) * step(abs(uv.x), 0.88) * step(abs(uv.y), 0.88);
    vec3 fRgb = mix(c0, c2, discCov);
    return vec4(fRgb, max(discCov, cloudCov));
  }

  float a = clamp(max(sunCov, max(twilight, bandGlow + sunHalo * 0.55)) * p_bloom, 0.0, 0.92);
  return vec4(skyRgb, a);
}`,
});

/**
 * The horizontal grass airfield strip beneath the parked row of propeller planes:
 * a clean tapered turf band with low sunset reflection streak and tie-down ground line.
 */
export const airfieldGrassStrip = defineShape({
  name: 'light-airfield-sunset-silhou-airfield-grass-strip',
  about: 'A tapered grass airfield strip silhouette catching a low sunset ground sheen.',
  thin: '',
  params: {
    sunX: 0.45,
    strength: 1,
    bloom: 0.4,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float flatStyle = step(EDGE, 0.2);

  // Tapered grass-strip horizon shelf strictly inside quad edges.
  float halfW = ASPECT * 0.88;
  float halfH = 0.26;
  float tuft = 0.025 * sin(q.x * 16.0 + 1.1) * cos(q.x * 7.0);
  vec2 p = vec2(abs(q.x) / max(halfW, 0.1), (q.y - tuft * step(-0.05, q.y)) / halfH);
  float dLens = (p.x * p.x * 0.72 + abs(p.y) - 1.0) * halfH;

  // Low sunset reflection glint grazing across the top of the grass toward the sun side.
  float sx = clamp(p_sunX, -0.65, 0.65) * ASPECT;
  float sunProx = exp(-abs(q.x - sx) * 1.15) * clamp(0.55 + 0.45 * p_strength, 0.25, 1.4);
  float topEdge = smoothstep(-0.12, 0.22, q.y);

  vec3 rgb = mix(c1, c0, clamp(topEdge * (0.26 + 0.60 * sunProx), 0.0, 0.92));
  float rimLine = (1.0 - smoothstep(0.015, 0.065, abs(q.y - 0.16 * (1.0 - p.x * p.x * 0.65)))) * sunProx;
  rgb = mix(rgb, c2, clamp(rimLine * 0.85, 0.0, 0.9));

  float cov = fillw(dLens, 0.40) * step(abs(uv.x), 0.90);
  float edgeFade = (1.0 - smoothstep(0.82, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.72, 0.96, abs(uv.y)));
  float glowA = EDGE * 0.22 * p_bloom * sunProx * halo(max(dLens, 0.0), 0.16) * edgeFade;
  float a = max(cov, glowA);
  if (flatStyle > 0.5) {
    rgb = inked(rgb, dLens);
    a = cov;
  }
  return vec4(rgb, a);
}`,
});

/**
 * A small parked high-wing propeller plane tied down on the grass strip (front-three-quarter view):
 * clean separated straight high wing with struts, bold rounded engine cowling nose, crisp 2-blade
 * propeller & spinner, proud tailfin, landing gear tires, and diagonal tie-down ropes.
 * A thin sunset rim light creeps along the leading edge of the cowling and wing, controlled by
 * p_rim (strength), p_creep (sweep along the cowling), and p_side (sun direction -1..+1).
 */
export const propellerPlane = defineShape({
  name: 'propeller-plane',
  about: 'A parked high-wing propeller plane silhouette with tie-down lines and a creeping sunset cowling rim.',
  thin: '',
  params: {
    rim: 0.8,
    creep: 0.5,
    side: 1,
    bloom: 0.7,
  },
  glsl: `float sdSegPlane(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

float sdBoxPlane(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float flatStyle = step(EDGE, 0.2);

  // ---- Distinct, proud high-wing propeller trainer silhouette (strictly inside |uv| < 0.86) ----
  // Clean separated straight high wing across y = +0.20 with gentle upward dihedral.
  float wingY = 0.20 + abs(q.x) * 0.05;
  float dWing = sdBoxPlane(vec2(q.x, q.y - wingY), vec2(0.70, 0.058), 0.028);

  // Diagonal wing struts bracing the high wing to the lower fuselage.
  float dStrutL = sdSegPlane(q, vec2(-0.46, 0.20), vec2(-0.18, -0.22), 0.022);
  float dStrutR = sdSegPlane(q, vec2(0.46, 0.20), vec2(0.18, -0.22), 0.022);

  // Tall proud vertical tailfin & horizontal stabilizer above the cabin roof.
  float dTailV = sdBoxPlane(vec2(q.x, q.y - 0.48), vec2(0.062, 0.26), 0.032);
  float dTailH = sdBoxPlane(vec2(q.x, q.y - 0.40), vec2(0.28, 0.036), 0.018);

  // Fuselage cabin & curved rounded radial engine cowling nose.
  float dCabin = sdBoxPlane(vec2(q.x, q.y - 0.03), vec2(0.24, 0.20), 0.095);
  float dCowl = sdBoxPlane(vec2(q.x, q.y + 0.14), vec2(0.27, 0.21), 0.145);

  // Main landing gear legs and round rubber tires resting cleanly on y = -0.56.
  float dLegL = sdSegPlane(q, vec2(-0.18, -0.28), vec2(-0.34, -0.52), 0.028);
  float dLegR = sdSegPlane(q, vec2(0.18, -0.28), vec2(0.34, -0.52), 0.028);
  float dWheelL = sdBoxPlane(vec2(q.x + 0.36, q.y + 0.54), vec2(0.065, 0.095), 0.040);
  float dWheelR = sdBoxPlane(vec2(q.x - 0.36, q.y + 0.54), vec2(0.065, 0.095), 0.040);

  // Bold parked 2-blade angled propeller & rounded spinner cone so it reads unmistakably as a prop plane.
  vec2 propCenter = vec2(0.0, -0.13);
  vec2 propDir = vec2(0.68, 0.73);
  float dProp = sdSegPlane(q, propCenter - propDir * 0.53, propCenter + propDir * 0.53, 0.038);
  float dSpinner = length(q - propCenter) - 0.088;

  // Taut diagonal tie-down ropes from wingtips down to grass anchor pegs.
  float dTieL = sdSegPlane(q, vec2(-0.60, 0.21), vec2(-0.70, -0.58), 0.016);
  float dTieR = sdSegPlane(q, vec2(0.60, 0.21), vec2(0.70, -0.58), 0.016);

  float dAirframe = min(
    min(min(dWing, min(dStrutL, dStrutR)), min(dTailV, dTailH)),
    min(min(dCabin, dCowl), min(min(dLegL, dLegR), min(dWheelL, dWheelR)))
  );
  float dAll = min(min(dAirframe, min(dProp, dSpinner)), min(dTieL, dTieR));

  // ---- Deep evening silhouette + dramatic creeping sunset rim along the cowling & leading wing edge ----
  float sunSgn = p_side >= 0.0 ? 1.0 : -1.0;
  float rStr = clamp(p_rim, 0.0, 2.2);
  float creep = clamp(p_creep, 0.0, 1.0);

  // Dark silhouette base in c1 (secondary), slightly lifted on cockpit glass when rim is active.
  vec3 rgb = c1;

  float dGlass = sdBoxPlane(vec2(q.x, q.y - 0.10), vec2(0.16, 0.06), 0.025);
  float glassCov = fillw(dGlass, 0.30);
  rgb = mix(rgb, mix(c1, c0, 0.52), glassCov * clamp(0.18 + 0.65 * rStr, 0.0, 0.95));

  // Creeping rim light along the sunward leading edge of the cowling, spinner, wing, and tailfin!
  float cowlRimDist = abs(dCowl);
  float cowlSide = smoothstep(-0.20, 0.22, q.x * sunSgn + (creep - 0.45) * 0.30);
  float cowlEdgeW = mix(0.068, 0.088, flatStyle) * (0.75 + 0.38 * rStr);
  float cowlRim = (1.0 - smoothstep(0.0, cowlEdgeW, cowlRimDist)) * step(dCowl, 0.025) * cowlSide;

  float wingRim = (1.0 - smoothstep(0.0, 0.060, abs(dWing))) * smoothstep(-0.22, 0.58, q.x * sunSgn) * smoothstep(0.15, 0.26, q.y);
  float tailRim = (1.0 - smoothstep(0.0, 0.052, abs(dTailV))) * smoothstep(-0.02, 0.07, q.x * sunSgn);
  float propRim = (1.0 - smoothstep(0.0, 0.055, abs(dSpinner))) * (0.45 + 0.55 * cowlSide);

  float rimMask = clamp(max(max(cowlRim * 1.35, propRim * 1.15), max(wingRim * 1.05, tailRim * 0.95)) * rStr, 0.0, 1.0);
  float hotCore = clamp((cowlRim * 1.05 + propRim * 0.95) * rStr * smoothstep(0.20, 0.85, rStr), 0.0, 1.0);

  rgb = mix(rgb, c0, mix(rimMask, step(0.24, rimMask), flatStyle));
  rgb = mix(rgb, c2, mix(hotCore * 0.92, step(0.48, hotCore) * 0.94, flatStyle));

  // Crisp lingering specular star on the sunward cowling shoulder when the rim glow blazes bright!
  vec2 glintPos = vec2(sunSgn * (0.20 - 0.06 * creep), -0.05 + 0.09 * creep);
  vec2 gp = abs(q - glintPos);
  float starScale = clamp((rStr - 0.42) * 0.92, 0.0, 1.15);
  float sR = max(0.01, 0.25 * starScale);
  float sT = max(0.01, 0.048 * starScale);
  float dStar = min((gp.x / sR + gp.y / sT - 1.0) * sT, (gp.x / sT + gp.y / sR - 1.0) * sT);
  float starCov = starScale > 0.10 ? fillw(dStar, 0.30) : 0.0;
  rgb = mix(rgb, c2, starCov);

  float cov = max(fillw(dAll, 0.45), starCov);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.98, abs(uv.y)));
  float rimGlow = EDGE * 0.54 * p_bloom * rStr * (
    cowlSide * halo(max(dCowl, 0.0), 0.18) +
    starScale * halo(max(dStar, 0.0), 0.22)
  ) * edgeFade;

  float a = max(cov, rimGlow);
  vec3 outRgb = mix(c0, inked(rgb, dAll), smoothstep(0.0, 0.35, cov));
  return vec4(outRgb, a);
}`,
});
