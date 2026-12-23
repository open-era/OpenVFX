// Stage light sticker shapes: a die-cut glowing stage spotlight badge angled on an overhead rig clamp,
// a diagonal flickering stage spotlight cone beam with floor wash, and radiating star-flare lens rays.
// Every shape uses only theme colour roles (c0, c1, c2), keeps all motion periodic in U (0..1) for seamless
// loops, tapers cleanly before the quad edges, and draws crisp solid cel geometry on flat themes (EDGE <= 0.2)
// with no semi-transparent ghosts or pixel checker dithering.
import { defineShape } from '../core/define.ts';

/**
 * A die-cut glowing stage spotlight sticker badge: overhead truss clamp, U-yoke, tilted ribbed par-can barrel,
 * flared barn-door flaps, luminous Fresnel lens, and a bold die-cut sticker outline.
 * c0 = primary (glowing Fresnel lens), c1 = secondary (spotlight barrel & barn doors), c2 = accent (die-cut sticker border & sheen).
 */
export const stageSticker = defineShape({
  name: 'stage-sticker',
  about: 'An angled die-cut glowing stage spotlight sticker badge with overhead clamp, ribbed barrel, barn doors, and flickering Fresnel lens.',
  params: {
    level: 1,
    phase: 0,
    glowAmt: 1,
  },
  glsl: `float sdBox2(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

float sdSegment2(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

float sdTrap2(vec2 p, float r1, float r2, float he) {
  vec2 k1 = vec2(r2, he);
  vec2 k2 = vec2(r2 - r1, 2.0 * he);
  p.x = abs(p.x);
  vec2 ca = vec2(p.x - min(p.x, (p.y < 0.0) ? r1 : r2), abs(p.y) - he);
  vec2 cb = p - k1 + k2 * clamp(dot(k1 - p, k2) / max(dot(k2, k2), 1e-5), 0.0, 1.0);
  float s = (cb.x < 0.0 && ca.y < 0.0) ? -1.0 : 1.0;
  return s * sqrt(min(dot(ca, ca), dot(cb, cb)));
}

vec4 shape(vec2 uv) {
  float lvl = clamp(p_level, 0.14, 1.2);
  float t1 = 6.2831853 * (U + p_phase);

  // 1. Overhead stage rig clamp & mounting stem (upright at top of sticker).
  float dBar = sdBox2(uv - vec2(-0.08, 0.62), vec2(0.24, 0.055), 0.025);
  float dStem = sdSegment2(uv, vec2(-0.06, 0.58), vec2(-0.02, 0.34)) - 0.045;
  float dClamp = min(dBar, dStem);

  // 2. Spotlight fixture angled diagonally down-right at 0.62 rad (~35.5 deg).
  vec2 p = rot2(0.62) * (uv - vec2(0.0, 0.24));

  // U-yoke arms gripping the sides of the barrel.
  float dYokeL = sdSegment2(p, vec2(-0.04, 0.24), vec2(-0.29, 0.02)) - 0.038;
  float dYokeR = sdSegment2(p, vec2(0.04, 0.24), vec2(0.29, 0.02)) - 0.038;
  float dYoke = min(dYokeL, dYokeR);

  // Tapered par-can spotlight housing barrel (wider at the lens front, rounded back cap).
  float dBarrel = sdTrap2(p - vec2(0.0, -0.05), 0.29, 0.21, 0.26) - 0.04;
  float dBackCap = length((p - vec2(0.0, 0.21)) * vec2(1.0, 1.35)) - 0.22;
  float dBody = min(dBarrel, dBackCap);

  // Flared barn-door flaps framing the glowing front lens.
  vec2 mp = vec2(abs(p.x), p.y);
  float dFlap = sdSegment2(mp, vec2(0.27, -0.27), vec2(0.42, -0.49)) - 0.052;

  // Prominent angled Fresnel lens face at the mouth of the spotlight.
  vec2 lp = (p - vec2(0.0, -0.35)) * vec2(1.0, 1.55);
  float dLens = length(lp) - 0.285;
  float dBezel = length(lp) - 0.335;

  // Combined fixture silhouette and thick die-cut sticker border.
  float dHousing = min(min(dClamp, dYoke), min(dBody, min(dFlap, dBezel)));
  float dFixture = min(dHousing, dLens);
  float borderW = 0.105;
  float dSticker = dFixture - borderW;

  float edgeMask = 1.0 - smoothstep(0.88, 0.98, max(abs(uv.x), abs(uv.y)));
  float useSoft = step(0.2, EDGE);

  float stickerFill = fillw(dSticker, 0.44);
  float fixtureFill = fillw(dFixture, 0.34);
  float lensFill = fillw(dLens, 0.32);

  // Cooling vent ribs along the upper barrel for unmistakable stage-fixture detail.
  float ribCoord = (p.y + 0.06) * 11.0;
  float ribBand = (1.0 - smoothstep(0.10, 0.26, abs(fract(ribCoord) - 0.5)));
  float inBarrel = fillw(dBarrel + 0.05, 0.25) * step(-0.14, p.y) * step(p.y, 0.17);
  float ribMark = ribBand * inBarrel;

  // Glowing Fresnel lens shading: blazing core + concentric glass ring, strongly reactive to flicker lvl.
  float lr = length(lp) / 0.285;
  float fresnelRing = exp(-pow(abs((lr - 0.64) * 9.0), 2.0)) * 0.42 * lvl;
  float hotSpot = exp(-lr * lr * (3.6 - 1.3 * clamp(lvl - 0.15, 0.0, 1.0)));

  // Glossy diagonal sticker sheen gliding subtly across the die-cut border.
  float sheen = (1.0 - smoothstep(0.0, 0.28, abs(uv.x - uv.y * 0.7 - 0.12 + 0.08 * sin(t1)))) * 0.24;

  // Die-cut sticker border: crisp luminous c2 (accent), pulsing gently with flicker level.
  vec3 stickerCol = mix(c2, mix(c2, c0, 0.38), clamp(0.14 + 0.30 * lvl + sheen, 0.0, 0.68));
  // Rich contrasting spotlight housing: deeper shaded c1 (secondary) with bright vent ribs so it pops on dark & light.
  vec3 darkBody = c1 * 0.48;
  vec3 housingCol = mix(darkBody, c1, 0.42 + 0.34 * smoothstep(-0.3, 0.28, -p.x));
  housingCol = mix(housingCol, mix(c1, c0, 0.55), ribMark * 0.48);
  // Crisp inner trim between the bright sticker border and the spotlight barrel.
  float bezelRim = fillw(abs(dFixture) - 0.025, 0.22);
  housingCol = mix(housingCol, c1 * 0.36, bezelRim * 0.45);

  // Glowing lens colour: bright c0 (primary) lifted toward c2 (accent) at peak flicker, cooling toward c1 during dips.
  vec3 litLens = mix(c0, c2, clamp(hotSpot * (0.38 + 0.48 * lvl) + fresnelRing, 0.0, 0.88));
  vec3 dimLens = mix(c1 * 0.62, c0 * 0.72, 0.48);
  vec3 lensCol = mix(dimLens, litLens, clamp((lvl - 0.14) / 0.72, 0.08, 1.0));

  vec3 baseCol = mix(stickerCol, housingCol, fixtureFill);
  baseCol = mix(baseCol, lensCol, lensFill);

  // Flat-theme crisp ink outline around the die-cut sticker edge and subtle fixture contour.
  float innerSeam = (1.0 - useSoft) * stroke(dFixture, max(PIXEL * 1.1, 0.022)) * 0.62;
  vec3 flatCol = inked(baseCol, dSticker);
  flatCol = mix(flatCol, inked(baseCol, 0.0), innerSeam);

  // Soft-theme luminous sticker rim halo pulsing clearly with flicker level (kept clean so body stays sharp).
  float outerHalo = halo(max(dSticker, 0.0), 0.16 + 0.07 * lvl) * p_glowAmt * (0.18 + 0.54 * lvl) * edgeMask;
  vec3 haloCol = mix(c0, c2, 0.5);
  vec3 softCol = mix(haloCol, baseCol, clamp(stickerFill * 1.25, 0.0, 1.0));
  float softA = clamp(max(stickerFill, outerHalo), 0.0, 1.0) * edgeMask;
  float flatA = stickerFill * edgeMask;

  return vec4(mix(flatCol, softCol, useSoft), mix(flatA, softA, useSoft));
}`,
});

/**
 * Diagonal flickering stage spotlight cone beam and glowing floor wash pouring down-right from the lens.
 * c0 = primary (bright inner cone & stage pool), c1 = secondary (outer beam wash), c2 = accent (volumetric light shafts).
 * Draws smooth soft volumetric light on soft themes and crisp solid cel bands on flat themes.
 */
export const stageBeam = defineShape({
  name: 'stage-beam',
  about: 'A diagonal flickering stage spotlight beam cone and stage floor wash with volumetric shimmer shafts.',
  params: {
    spread: 0.52,
    level: 1,
    shimmer: 1,
    phase: 0,
    open: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.005) return vec4(0.0);
  float lvl = clamp(p_level, 0.10, 1.2) * op;
  float t1 = 6.2831853 * (U + p_phase);

  // Cone apex sits in upper-left of quad at (-0.42, 0.58) pointing diagonally down-right at 0.62 rad.
  vec2 q = rot2(0.62) * (uv - vec2(-0.42, 0.58));
  float down = -q.y;
  float dist = length(q);
  float ang = atan(q.x, max(down, 0.001));
  float halfAng = clamp(p_spread * 0.78, 0.16, 0.78) * (0.25 + 0.75 * op);

  float edgeMask = (1.0 - smoothstep(0.84, 0.96, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.96, abs(uv.y)));

  // Soft-theme volumetric spotlight cone + warm lens halo + stage floor pool ellipse at the bottom-right end.
  float coneLen = 1.60 * (0.52 + 0.48 * clamp(p_level, 0.10, 1.2)) * op;
  float angNorm = abs(ang) / max(halfAng, 0.04);
  float inCone = (1.0 - smoothstep(0.20, 1.08, angNorm)) * smoothstep(-0.08 * op, 0.08 * op, down);
  float lenFall = pow(clamp(1.0 - down / max(coneLen, 0.05), 0.0, 1.0), 1.25);

  float shaftWave = 0.5 + 0.5 * cos(ang * 7.2 / max(halfAng, 0.22) + 0.55 * sin(t1) * p_shimmer);
  float shafts = pow(shaftWave, 2.3) * inCone * lenFall * (0.24 + 0.48 * lvl);

  float haloR = 0.44 * (0.55 + 0.45 * clamp(p_level, 0.10, 1.2)) * op;
  float headHalo = pow(clamp(1.0 - dist / max(haloR, 0.05), 0.0, 1.0), 1.9) * (0.28 + 0.54 * lvl);

  // Illuminated floor pool ellipse where the diagonal cone hits the lower-right stage.
  vec2 poolUV = (q - vec2(0.0, -coneLen * 0.78)) * vec2(1.0 / max(halfAng * 1.18, 0.18), 3.2);
  float poolR = length(poolUV);
  float floorPool = pow(clamp(1.0 - poolR / max(0.75 * op, 0.05), 0.0, 1.0), 1.7) * (0.16 + 0.44 * lvl);

  float beamSoft = inCone * lenFall * (0.18 + 0.64 * lvl);
  float softA = clamp((max(max(beamSoft, headHalo * 0.85), floorPool * 0.78) + shafts * 0.24) * edgeMask * op, 0.0, 0.86);
  vec3 softCol = mix(c1, c0, clamp((1.0 - smoothstep(0.14, 0.95, angNorm)) * 0.72 + headHalo * 0.45 + floorPool * 0.4, 0.0, 1.0));
  softCol = mix(softCol, c2, clamp(shafts * 0.88 + floorPool * 0.28, 0.0, 0.82));

  // Flat-theme crisp cel-shaded diagonal spotlight beam retracting cleanly into the lens apex as op -> 0.
  float flatLen = 1.46 * (0.38 + 0.62 * clamp(p_level, 0.10, 1.2)) * op;
  float sway = 0.035 * sin(t1) * p_shimmer;
  float coneHalf = halfAng * (0.72 + 0.28 * clamp(p_level, 0.10, 1.2));
  float dOuterCone = max(max(abs(ang + sway) - coneHalf, dist - flatLen), -down - 0.02 * op);
  float dHead = dist - 0.16 * (0.48 + 0.52 * clamp(p_level, 0.10, 1.2)) * op;
  float dOuter = min(dOuterCone, dHead);

  float dInnerCone = max(max(abs(ang + sway) - coneHalf * 0.54, dist - flatLen * 0.90), -down);
  float dAccentStreak = max(max(abs(ang - sway * 0.7) - coneHalf * 0.19, dist - flatLen * 0.78), -down + 0.04 * op);

  float outerCov = fillw(dOuter, 0.28) * edgeMask * step(0.06, op);
  float innerCov = fillw(dInnerCone, 0.26) * outerCov;
  float accentCov = fillw(dAccentStreak, 0.22) * outerCov * step(0.30, lvl);

  vec3 flatCol = mix(c1, c0, innerCov);
  flatCol = mix(flatCol, c2, accentCov);

  float useSoft = step(0.2, EDGE);
  return vec4(mix(flatCol, softCol, useSoft), mix(outerCov, softA, useSoft));
}`,
});

/**
 * Flickering star-flare diffraction rays radiating from the stage light lens.
 * c0 = core (hot star centre), c1 = accent (sharp lens rays), c2 = primary (warm inner glow ring).
 */
export const stageRays = defineShape({
  name: 'stage-rays',
  about: 'Radiating star-flare lens spikes and a hot core pulsing dramatically with a stage light flicker.',
  params: {
    rays: 4,
    reach: 0.86,
    level: 1,
    tilt: 0,
    calm: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float lvl = clamp(p_level, 0.10, 1.2);
  float r = length(uv);
  float t1 = 6.2831853 * U;
  float spin = p_tilt + (1.0 - p_calm) * 0.09 * sin(t1);
  float ang = atan(uv.y, uv.x) + spin;
  float nRays = max(2.0, floor(p_rays + 0.5));

  float edgeMask = 1.0 - smoothstep(0.84, 0.96, r);
  float maxReach = p_reach * (0.34 + 0.66 * lvl);

  float lobe = abs(cos(ang * nRays * 0.5));
  float needle = pow(lobe, 7.2 + nRays * 0.85);
  float wideLobe = pow(lobe, 3.0);

  // Soft-theme luminous diffraction spikes + bright hot core.
  float spikeFall = pow(clamp(1.0 - r / max(maxReach, 0.12), 0.0, 1.0), 1.6);
  float spikeA = needle * spikeFall * (0.20 + 0.85 * lvl);
  float coreR = 0.22 * (0.45 + 0.55 * lvl);
  float coreA = exp(-(r * r) / max(0.002, coreR * coreR * 0.30)) * (0.32 + 0.72 * lvl);
  float haloA = pow(clamp(1.0 - r / max(coreR * 1.85, 0.1), 0.0, 1.0), 2.1) * (0.18 + 0.48 * lvl);

  float softA = clamp((coreA + spikeA * 0.95 + haloA * 0.48) * edgeMask, 0.0, 1.0);
  vec3 softCol = mix(c2, c1, clamp(spikeA * 1.25 + wideLobe * 0.25, 0.0, 1.0));
  softCol = mix(softCol, c0, clamp(coreA * 1.25, 0.0, 1.0));

  // Flat-theme crisp solid star-glint polygon (c2 outer core -> c1 sharp star rays -> c0 hot core).
  float flatReach = p_reach * (0.28 + 0.64 * lvl);
  float innerR = flatReach * 0.20;
  float starEdge = mix(innerR, flatReach, pow(lobe, 5.2));
  float dStar = r - starEdge;
  float dCore = r - flatReach * 0.24;
  float dMid = r - flatReach * 0.35;

  float starCov = fillw(dStar, 0.26) * edgeMask;
  float midCov = fillw(dMid, 0.26) * starCov;
  float coreCov = fillw(dCore, 0.24) * starCov * step(0.28, lvl);

  vec3 flatCol = mix(c1, c2, midCov);
  flatCol = mix(flatCol, c0, coreCov);

  float useSoft = step(0.2, EDGE);
  return vec4(mix(flatCol, softCol, useSoft), mix(starCov, softA, useSoft));
}`,
});
