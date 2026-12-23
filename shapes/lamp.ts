// Lamp light shapes: a cast floor pool, a glowing filament bulb and its starlight glint rays.
// Every shape uses only theme colour roles (c0, c1, c2), keeps all motion periodic in U (0..1) so 4 s loops have no
// seam, tapers cleanly to 0 before the quad border, and draws crisp solid organic cel light pools on flat themes
// (EDGE <= 0.2) without semi-transparent ghosts or pixel-art checker dithering.
import { defineShape } from '../core/define.ts';

/**
 * A flickering pool of light cast onto the floor (use with space: 'ground').
 * c0 is the warm inner pool (primary), c1 the deeper outer penumbra (secondary), and c2 the refracted caustic lens
 * ring (accent). On soft themes it blends smoothly and fades before the quad edge; on flat themes it draws warm,
 * gently undulating solid cel bands without black outlines so it reads as cast light rather than a physical disc.
 */
export const lampPool = defineShape({
  name: 'lamp-pool',
  about: 'A cast floor pool of light with a secondary outer penumbra and a refracted accent caustic ring.',
  params: {
    radius: 0.78,
    level: 1,
    caustic: 0.65,
    shimmer: 1,
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float t1 = 6.2831853 * (U + p_phase);
  float t2 = 6.2831853 * (2.0 * U - p_phase);
  // Subtle uneven organic edge wavering, strictly periodic in U.
  float wav = p_shimmer * (0.036 * sin(ang * 2.0 + t1) + 0.024 * cos(ang * 3.0 - t1) + 0.015 * sin(ang * 5.0 + t2));
  float wavInner = p_shimmer * (0.042 * cos(ang * 2.0 - t1) + 0.025 * sin(ang * 3.0 + t1));
  float lvl = clamp(p_level, 0.06, 1.15);

  // Soft-theme radial pool: inner c0, rich outer c1 penumbra, refracted c2 caustic ring.
  float radSoft = max(0.08, p_radius * (0.58 + 0.42 * lvl) * (1.0 + wav));
  float rn = r / radSoft;
  float edgeMask = 1.0 - smoothstep(0.84, 0.96, r);
  float body = pow(clamp(1.0 - rn, 0.0, 1.0), 1.5) * edgeMask;
  // Concentric glass/shade refraction ring around mid-radius, softly modulated by angle.
  float arcMod = 0.62 + 0.38 * cos(ang * 3.0 + p_phase * 6.2831853);
  float ringD = abs(rn - 0.58);
  float ringBand = exp(-ringD * ringD * 54.0) * arcMod * clamp(p_caustic, 0.0, 1.5) * edgeMask;
  float softA = clamp(body * (0.16 + 0.74 * lvl) + ringBand * (0.10 + 0.30 * lvl), 0.0, 0.90);
  // Inner pool transitions from c0 into deep c1 penumbra; caustic ring lifts toward c2.
  vec3 softCol = mix(c0, c1, smoothstep(0.18, 0.70, rn));
  softCol = mix(softCol, c2, clamp(ringBand * 0.88, 0.0, 0.88));

  // Flat-theme cel-shaded pool of light (EDGE <= 0.2): unbroken undulating outer penumbra (c1),
  // warm inner pool (c0) and soft inner caustic glint ring (c2), no black ink outline (light has no ink border).
  float radHard = max(0.06, p_radius * (0.34 + 0.62 * lvl) * (1.0 + wav));
  float px = max(PIXEL, 0.004);
  float dOuter = r - radHard;
  float dInner = r - radHard * 0.64 * (1.0 + wavInner);
  float outerCov = fillw(dOuter, 0.35) * edgeMask;
  float innerCov = fillw(dInner, 0.35) * outerCov;
  // Subtle organic caustic shimmer ring nestled inside the penumbra transition (c2 accent).
  float cRad = radHard * 0.75 * (1.0 + 0.5 * wavInner);
  float cHalf = max(0.052 * clamp(p_caustic, 0.0, 1.4), px * 1.05);
  float dCaustic = abs(r - cRad) - cHalf;
  float causticArc = smoothstep(-0.55, -0.05, cos(ang * 3.0 + p_phase * 6.2831853));
  float causticOn = step(0.05, p_caustic) * step(0.18, radHard) * step(0.22, lvl) * causticArc;
  float causticCov = fillw(dCaustic, 0.22) * causticOn * outerCov;

  vec3 hardCol = mix(c1, c0, innerCov);
  hardCol = mix(hardCol, c2, causticCov);

  float useSoft = step(0.2, EDGE);
  return vec4(mix(hardCol, softCol, useSoft), mix(outerCov, softA, useSoft));
}`,
});

/**
 * The small glowing lamp bulb / filament at the origin (use with space: 'view').
 * c0 is the hot filament centre (core), c1 the warm bulb body (primary), c2 the outer filament/glass rim (secondary).
 */
export const lampBulb = defineShape({
  name: 'lamp-bulb',
  about: 'A small glowing lamp bulb and filament core with a warm secondary outer corona.',
  params: {
    radius: 0.42,
    level: 1,
    phase: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float t1 = 6.2831853 * (U + p_phase);
  float lvl = clamp(p_level, 0.08, 1.15);
  float wobble = 1.0 + 0.03 * sin(ang * 3.0 + t1);
  float edgeMask = 1.0 - smoothstep(0.84, 0.96, r);

  // Soft themes: tight hot filament dot + warm c1 bulb glow + c2 cooling-ember outer halo.
  float bRad = max(0.07, p_radius * (0.38 + 0.62 * lvl) * wobble);
  float coreDot = exp(-(r * r) / max(0.002, (bRad * 0.34) * (bRad * 0.34)));
  float innerGlow = pow(clamp(1.0 - r / max(bRad * 1.15, 0.08), 0.0, 1.0), 1.85);
  float outerHalo = pow(clamp(1.0 - r / max(bRad * 2.05, 0.14), 0.0, 1.0), 2.15) * edgeMask;
  // Subtle filament ember ring that stays softly visible in c2 during the dim sag.
  float rimD = abs(r - bRad * 0.56);
  float rimGlow = exp(-rimD * rimD / max(0.003, bRad * bRad * 0.08)) * (0.34 + 0.24 * lvl);
  float softA = clamp(max(coreDot * (0.25 + 0.75 * lvl), max(innerGlow * (0.22 + 0.76 * lvl), max(outerHalo * (0.20 + 0.56 * lvl), rimGlow))) * edgeMask, 0.0, 1.0);
  vec3 softCol = mix(c2, c1, clamp(innerGlow * 1.15, 0.0, 1.0));
  softCol = mix(softCol, c0, clamp(coreDot * (0.30 + 0.70 * lvl), 0.0, 1.0));

  // Flat themes: compact luminous bulb orb (c2 filament rim -> c1 body -> c0 hot core), light and clean.
  float hRad = max(0.07, p_radius * (0.26 + 0.48 * lvl) * wobble);
  float dOuter = r - hRad;
  float dBody = r - hRad * 0.72;
  float dCore = r - hRad * (0.30 + 0.22 * lvl);
  float outerCov = fillw(dOuter, 0.30);
  float bodyCov = fillw(dBody, 0.28);
  float coreCov = fillw(dCore, 0.25) * step(0.20, lvl);
  vec3 hardCol = mix(c2, c1, bodyCov);
  hardCol = mix(hardCol, c0, coreCov);

  float useSoft = step(0.2, EDGE);
  return vec4(mix(hardCol, softCol, useSoft), mix(outerCov, softA, useSoft));
}`,
});

/**
 * Anisotropic starlight glint rays radiating from the lamp bulb (use with space: 'view').
 * c0 is the main ray colour (accent), c1 the inner transition (primary), c2 the hot centre glint (core).
 */
export const lampRays = defineShape({
  name: 'lamp-rays',
  about: 'Sharp starlight glint rays radiating from a lamp bulb, contracting as the light dips.',
  params: {
    reach: 0.86,
    width: 0.13,
    rays: 4,
    level: 1,
    tilt: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float nRays = max(3.0, floor(p_rays + 0.5));
  float lvl = clamp(p_level, 0.0, 1.15);
  float ang = atan(uv.y, uv.x) - p_tilt;
  float sector = 6.2831853 / nRays;
  float idx = floor(ang / sector + 0.5);
  float aLocal = abs(ang - idx * sector);
  // Gentle alternating ray length so every ray reads clearly past the bulb in all themes.
  float alt = 0.88 + 0.12 * cos(idx * 3.14159265);
  float shim = 0.94 + 0.06 * sin(6.2831853 * U + idx * 1.7);
  float rayLen = p_reach * (0.18 + 0.82 * lvl) * alt * shim;
  float edgeMask = 1.0 - smoothstep(0.84, 0.96, r);

  // Distance perpendicular to the nearest ray axis, tapering to a sharp point at rayLen.
  float t = clamp(r / max(rayLen, 0.04), 0.0, 1.0);
  float halfW = p_width * (0.36 + 0.64 * lvl) * pow(1.0 - t, 1.18);
  float perp = r * sin(min(aLocal, 1.5707963));

  // Soft themes: luminous tapering light spikes.
  float softRay = exp(-(perp * perp) / max(0.0004, halfW * halfW)) * (1.0 - smoothstep(0.62, 1.0, t)) * edgeMask;
  float softA = clamp(softRay * (0.12 + 0.82 * lvl) * step(0.10, lvl), 0.0, 0.95);
  vec3 softCol = mix(c0, c1, (1.0 - smoothstep(0.14, 0.58, t)));
  softCol = mix(softCol, c2, (1.0 - smoothstep(0.0, 0.22, t)) * lvl);

  // Flat themes: bold crisp 4-point (or N-point) cartoon/pixel starlight needles radiating clearly past the bulb.
  float px = max(PIXEL, 0.004);
  float minW = max(halfW * 1.35, px * 1.1);
  float dNeedle = max(perp - minW, r - rayLen);
  float showHard = step(0.26, lvl) * step(0.14, rayLen) * step(px * 0.35, halfW);
  float hardA = fillw(dNeedle, 0.22) * showHard * edgeMask;
  vec3 hardCol = mix(c0, c1, step(t, 0.42));
  hardCol = mix(hardCol, c2, step(t, 0.20));

  float useSoft = step(0.2, EDGE);
  return vec4(mix(hardCol, softCol, useSoft), mix(hardA, softA, useSoft));
}`,
});
