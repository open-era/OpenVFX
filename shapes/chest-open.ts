// Treasure chest opening light shapes: a glowing horizontal lid seam and a widening upward fan of light rays.
import { defineShape } from '../core/define.ts';

/** A crisp horizontal line of light leaking from the chest lid seam before the burst. */
export const chestSeam = defineShape({
  name: 'chest-seam',
  about: 'A glowing horizontal slit of light leaking from a chest seam (c0 main light, c1 bright accent core).',
  params: {
    /** Half-width of the horizontal slit in uv units. */
    width: 0.78,
    /** Half-height of the slit in uv units; shrinks cleanly to 0 as it hands off to the rays. */
    thick: 0.14,
    /** Slight upward light leak peeking above the seam, 0..1. */
    leak: 0.5,
    /** 1 for flat/stepped themes with no translucent paint; 0 for soft glowing light. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float w = max(p_width, 0.01);
  float h = p_thick;
  if (h <= mix(0.002, 0.45 * px, S)) return vec4(0.0);

  // Tapered diamond-slit capsule along x so the seam pinches cleanly at both chest corners.
  float nx = clamp(abs(uv.x) / w, 0.0, 1.0);
  float profile = sqrt(max(0.0, 1.0 - nx * nx * 0.86));
  float hh = max(h * profile, 0.75 * PIXEL * step(nx, 0.96));
  float dx = abs(uv.x) - w;
  float dy = abs(uv.y) - hh;
  float d = max(dx, dy);

  // Subtle bright clasp glint right at the centre of the seam.
  float dClasp = length(uv * vec2(1.0, 0.72)) - h * 1.4;
  float dAll = min(d, dClasp);

  float body = fillw(dAll, 0.35);
  // Upward light leak peeking gently above the seam line on soft themes, fading cleanly inside the quad.
  float quadFade = (1.0 - smoothstep(0.68, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.6, 1.0, abs(uv.y)));
  float above = smoothstep(-0.04, 0.06, uv.y) * smoothstep(min(0.92, 0.62 * p_leak + 0.14), 0.0, uv.y) * smoothstep(w * 1.05, w * 0.2, abs(uv.x));
  float softHalo = (1.0 - S) * EDGE * (0.78 * halo(max(dAll, 0.0), min(0.65, h * 3.2 + 0.08)) + 0.45 * p_leak * above) * quadFade;

  float a = mix(max(body, softHalo), body, S);
  float coreBand = clamp(1.0 - abs(uv.y) / max(hh, 0.005), 0.0, 1.0);
  vec3 col = mix(c0, c1, clamp(0.45 + 0.55 * coreBand * profile, 0.0, 1.0));
  float inkD = dAll * max(1.0, 0.09 / max(hh, 0.01));
  return vec4(inked(col, inkD), clamp(a, 0.0, 1.0));
}`,
});

/** An upward-bursting, widening fan of light rays pouring out of a chest opening. */
export const chestRays = defineShape({
  name: 'chest-rays',
  about:
    'A widening upward fan of light shafts bursting out of a chest opening at the bottom of the quad ' +
    '(c0 main rays, c1 bright mouth and spine, c2 outer shafts and tips).',
  params: {
    /** Half-angle of the fan in radians (0.25 narrow, 1.05 very wide). */
    fan: 0.75,
    /** How far up the quad the rays reach, 0..1. */
    reach: 1,
    /** Number of distinct light shafts across the fan; rounded to an integer. */
    rays: 7,
    /** Half-width of the chest mouth at the bottom of the fan, in uv units. */
    opening: 0.28,
    /** Width multiplier on each individual light shaft (animate to 0 to thin cleanly away on flat themes). */
    rayWidth: 1,
    /** Subtle glow brightness at the mouth of the opening, 0..1. */
    mouth: 1,
    /** 1 for flat/stepped themes with no translucent paint; 0 for soft volumetric shafts. */
    solid: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  if (p_reach <= 0.01 || p_rayWidth <= 0.01) return vec4(0.0);

  // The chest mouth sits near the bottom of the quad; rays fan upward from a virtual apex slightly below it
  // so they already span the chest opening width right at y = baseY.
  float baseY = -0.86;
  float apexY = baseY - max(0.26, p_opening * 0.95);
  vec2 q = uv - vec2(0.0, apexY);
  float r = length(q);
  float yUp = uv.y - baseY;

  // Clip cleanly at the chest lid seam line at the bottom.
  float aboveMouth = smoothstep(-0.035 * (1.0 - S), 0.02, yUp);
  if (yUp < -0.05) return vec4(0.0);

  // Angle measured from straight up (+y): 0 at centre, negative left, positive right.
  float ang = atan(q.x, max(q.y, 0.001));
  float halfFan = max(0.14, p_fan);
  float fanCoord = ang / halfFan; // -1..1 across the fan
  float inFan = (1.0 - smoothstep(0.88, 1.06, abs(fanCoord)));

  // Partition the fan into N distinct shafts with subtle per-ray width and length variation.
  float N = max(3.0, floor(p_rays + 0.5));
  float sSeed = fract(PLAY * 11.73 + SEED * 3.17);
  float cellF = (fanCoord * 0.5 + 0.5) * N;
  float cell = clamp(floor(cellF), 0.0, N - 1.0);
  float f = fract(cellF) - 0.5; // -0.5..0.5 inside one ray cell
  float rRand = hash21(vec2(cell * 2.13 + 0.5, sSeed * 7.9));
  float rRand2 = hash21(vec2(cell * 3.71 + 1.9, sSeed * 7.9));

  // Subtle shimmer sway in time so the light rays feel alive.
  float sway = (1.0 - S * 0.7) * 0.05 * sin(U * 6.2831853 + cell * 1.7 + sSeed * 6.28);
  float cellNorm = abs((cell + 0.5) / N * 2.0 - 1.0); // 0 centre ray, 1 edge rays

  // Each ray's length: tallest in the centre, gracefully stepped along the fan.
  float rayLen = p_reach * (1.72 - 0.36 * cellNorm * cellNorm) * (0.84 + 0.2 * rRand);
  float distAlong = max(0.0, yUp) / max(0.25, cos(ang * 0.65));
  float lenT = distAlong / max(0.05, rayLen);

  // Angular half-width of this ray inside its cell: graceful flaring shafts that stay golden and readable.
  float tipPinch = mix(1.0 - 0.28 * lenT, 1.0 - 0.18 * lenT, S);
  float baseWide = mix(0.28, 0.34, S);
  float shaftW = clamp((baseWide + 0.09 * rRand2) * p_rayWidth * max(0.0, tipPinch), 0.0, 0.46);
  float cellAngW = (2.0 * halfFan) / N;
  float shaftUvHalfW = shaftW * cellAngW * r;
  float dSide = (abs(f + sway) - shaftW) * cellAngW * r;
  float dTip = distAlong - rayLen;
  float dRay = max(dSide, dTip);

  // Soft volumetric ray fade along height vs crisp solid comic/pixel light shafts.
  float softLen = (1.0 - smoothstep(0.1, 1.0, lenT)) * smoothstep(0.0, 0.07, lenT + 0.05);
  float softShaft = smoothstep(0.03 + 0.065 * lenT, -0.02, dSide) * softLen;
  float softGlow = (1.0 - S) * EDGE * 0.38 * halo(max(dSide, 0.0), 0.08 + 0.1 * lenT) * softLen;

  // Soft golden wash filling between shafts near the bright opening mouth (soft themes only).
  float washLen = smoothstep(p_reach * 1.4, 0.0, distAlong);
  float wash = (1.0 - S) * 0.38 * washLen * washLen * (1.0 - smoothstep(0.12, 1.02, abs(fanCoord))) * p_mouth;

  // Crisp glowing horizontal chest mouth right at y = baseY where all rays emerge together.
  float mouthW = p_opening * (0.95 + 0.18 * p_reach);
  float mouthH = 0.075 * p_mouth;
  float nxM = clamp(abs(uv.x) / max(mouthW, 0.02), 0.0, 1.0);
  float dMouth = max(abs(uv.x) - mouthW, abs(yUp - 0.04) - mouthH * sqrt(max(0.0, 1.0 - nxM * nxM * 0.65)));
  float mouthFill = fillw(dMouth, 0.35) * step(0.14, p_mouth);
  float mouthGlow = (1.0 - S) * EDGE * 0.82 * halo(max(dMouth, 0.0), 0.24) * p_mouth;

  // Flat themes: crisp union of flared golden shafts + glowing chest mouth, cut cleanly before turning into hairlines.
  float flatUnion = min(dRay, dMouth);
  float flatRay = fillw(dRay, 0.45) * step(max(0.014, 0.75 * px), shaftUvHalfW) * step(0.16, p_rayWidth) * step(abs(fanCoord), 1.0);
  float flatA = clamp(max(flatRay, mouthFill) * aboveMouth, 0.0, 1.0);

  float softA = clamp(max(max(softShaft, softGlow), max(wash, max(mouthFill, mouthGlow))) * inFan * aboveMouth, 0.0, 1.0);
  float a = mix(softA, flatA, S);

  // Colour: blazing c1 at the chest mouth and lower shaft spines, rich c0 mid-body, c2 sweeping through outer rays and upper tips.
  float spine = clamp(1.0 - abs(f + sway) / max(shaftW, 0.01), 0.0, 1.0);
  float nearMouth = (1.0 - smoothstep(0.0, 0.65, lenT));
  float outerMix = clamp(smoothstep(0.38, 0.9, lenT) * 0.85 + 0.28 * cellNorm * cellNorm, 0.0, 1.0);
  vec3 col = mix(c0, c2, outerMix);
  float hotMix = clamp(0.54 * nearMouth * nearMouth + 0.36 * spine * nearMouth + 0.65 * mouthFill, 0.0, 1.0);
  col = mix(col, c1, hotMix);
  // Scale ink distance so toon outlines stay a delicate rim and never swallow thin golden shafts.
  float inkScale = max(1.0, 0.14 / max(min(shaftUvHalfW, max(mouthH, 0.04)), 0.01));
  vec3 outCol = mix(col, inked(col, flatUnion * inkScale), S);

  return vec4(outCol, a);
}`,
});
