// Dolly-zoom marble colonnade shapes: an anchored foreground fluted archway (`colonnadeArch`), a nested row of
// receding arches (`dollyColonnade`) compressing toward an arched vanishing slit, and twin closing shutter leaves
// (`colonnadeShutter`) that pinch the final bright line shut cleanly.
import { defineShape } from '../core/define.ts';

const ARCH_SDF = `
// Exact SDF of a classical semicircular archway opening (rounded arch top over rectangular doorway).
// Returns negative inside the open doorway, positive inside the marble arch frame/columns.
float sdArchOpening(vec2 p, float halfW, float straightH) {
  float hw = max(halfW, 0.01);
  float sh = max(straightH, 0.01);
  float dCircle = length(p - vec2(0.0, sh)) - hw;
  vec2 b = abs(p - vec2(0.0, 0.0)) - vec2(hw, sh);
  float dBox = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0);
  return min(dCircle, dBox);
}
`;

/**
 * The anchored foreground fluted marble archway: keeps its framing size while the background colonnade pulls away,
 * then closes cleanly like a shutter at the end.
 */
export const colonnadeArch = defineShape({
  name: 'colonnade-arch',
  about: 'An anchored classical fluted marble archway with twin columns and a semicircular arch. c0 sunlit marble face, c1 fluted grooves and shadow, c2 bright inner arch rim.',
  thin: '',
  params: {
    /** Outer arch doorway half-width as a share of the quad half-size. */
    open: 0.62,
    /** Thickness of the columns and arch band as a share of the quad half-size. */
    width: 0.16,
    /** Shutter closing progress (0 open .. 1 closed horizontally to a thin slit). */
    shutter: 0,
    /** Soft rim glow on soft-edged themes. */
    bloom: 0.55,
  },
  glsl: `${ARCH_SDF}
vec4 shape(vec2 uv) {
  vec2 p = uv + vec2(0.0, 0.20);
  float shut = clamp(p_shutter, 0.0, 1.0);
  float hw = clamp(p_open, 0.22, 0.62) * (1.0 - 0.88 * shut);
  float w = max(p_width, max(0.05, PIXEL * 1.4));
  float sh = 0.34 * (1.0 - 0.28 * shut);

  float dIn = sdArchOpening(p, hw, sh);
  float dOut = sdArchOpening(p, hw + w, sh + w * 0.22);
  float dFloor = (-sh - w * 0.35) - p.y;
  float dFrame = max(max(dOut, -dIn), dFloor);

  // Classical capital blocks where the vertical columns meet the arch springline.
  vec2 capQ = vec2(abs(p.x) - (hw + w * 0.5), p.y - sh);
  vec2 capBox = abs(capQ) - vec2(w * 0.68, w * 0.24);
  float dCap = length(max(capBox, 0.0)) + min(max(capBox.x, capBox.y), 0.0);
  float d = min(dFrame, dCap);

  float edgeFade = 1.0 - smoothstep(0.90, 0.99, max(abs(uv.x), abs(uv.y)));
  float solid = fillw(d, 0.14) * edgeFade;
  float glowA = EDGE * p_bloom * 0.42 * halo(max(d, 0.0), 0.12) * edgeFade;
  float a = max(solid, glowA);

  // Vertical marble fluting along columns + radial voussoir ribs around arch crown.
  float inCols = step(p.y, sh + 0.02);
  float colCoord = (abs(p.x) - hw) / max(w, 0.02);
  float flute = 0.5 + 0.5 * cos(colCoord * 18.84955);
  float archAng = atan(max(p.y - sh, 0.0), p.x);
  float rib = 0.5 + 0.5 * cos(archAng * 14.0);
  float groove = mix(rib, flute, inCols);
  float outerShade = smoothstep(0.15, 0.95, colCoord);
  vec3 marble = mix(c0, c1, clamp(outerShade * 0.65 + (1.0 - groove) * 0.32, 0.0, 1.0));

  // Crisp luminous inner rim facing the glowing corridor.
  float innerRim = (1.0 - smoothstep(0.0, 0.08, abs(dIn))) * step(dFrame, 0.02);
  marble = mix(marble, c2, clamp(innerRim * 0.85, 0.0, 1.0));

  float inkD = d * max(1.0, 0.09 / max(w, 1e-4));
  vec3 outCol = mix(c0, inked(marble, inkD), clamp(solid / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/**
 * Six receding classical marble arches crowding inward under dolly-zoom focal compression, converging onto a thin
 * bright arched vanishing line until the final arch closes like a shutter.
 */
export const dollyColonnade = defineShape({
  name: 'dolly-colonnade',
  about: 'Six receding marble arches compressing in dolly-zoom perspective toward a bright arched vanishing line. c0 outer receding arches, c1 deeper inner arches and corridor accent, c2 bright vanishing slit.',
  thin: '',
  params: {
    /** One layer per bay, numbered from the near opening to the vanishing light. */
    bay: 6,
    /** Outer arch opening half-width matching the anchored foreground frame. */
    open: 0.62,
    /** Base arch thickness as a share of the quad half-size. */
    width: 0.12,
    /** Dolly-zoom glide progress, 0..1. */
    glide: 0.5,
    /** Depth spacing between arches along the colonnade, 0.45..1.85. */
    spacing: 1,
    /** Telephoto lens compression factor crowding far arches together, 0.35..1.85. */
    lens: 1,
    /** Shutter closing progress at the end of the glide, 0..1. */
    shutter: 0,
    /** Brightness and width of the thin central vanishing light line, 0.3..1.8. */
    vanish: 1,
  },
  glsl: `${ARCH_SDF}
vec4 shape(vec2 uv) {
  vec2 p = uv + vec2(0.0, 0.20);
  float g = clamp(p_glide, 0.0, 1.0);
  float shut = clamp(p_shutter, 0.0, 1.0);
  float openBase = clamp(p_open, 0.22, 0.62);
  float wBase = max(p_width, 0.045);
  float sp = clamp(p_spacing, 0.4, 2.0);
  float lens = clamp(p_lens, 0.3, 2.0);
  float flatMode = 1.0 - smoothstep(0.15, 0.25, EDGE);

  // Clip everything neatly inside the anchored foreground arch silhouette.
  float dClip = sdArchOpening(p, openBase * (1.0 - 0.85 * shut) + 0.025, 0.34 * (1.0 - 0.26 * shut) + 0.02);
  float insideNear = fillw(dClip, 0.12);
  float floorCut = step(-0.34 * (1.0 - 0.26 * shut) - 0.035, p.y);
  float clipMask = insideNear * floorCut;

  // Authentic dolly-zoom projection: camera pulls back while focal length tightens to match the foreground frame.
  float dolly = 1.0 + g * (1.2 + 1.8 * lens);
  float focal = dolly * (1.0 - 0.32 * g * clamp(lens * 0.65, 0.2, 1.2));

  // Each bay keeps the original projected profile, but has its own position down the corridor.
  float bestDepth = p_bay / 6.0;
  float z = 1.0 + p_bay * (0.48 * sp) * (1.0 + 0.55 * g * lens);
  float sc = clamp((focal / max(z + dolly - 1.0, 0.4)) * (1.0 - 0.84 * shut), 0.03, 0.96);
  float innerHW = openBase * sc * (1.0 - 0.32 * g * clamp(lens * 0.5, 0.2, 1.0));
  float innerSH = 0.34 * sc;
  float w = max(wBase * sc * (0.85 + 0.25 * flatMode), max(0.016, PIXEL * 0.9));
  float dIn = sdArchOpening(p, innerHW, innerSH);
  float dOut = sdArchOpening(p, innerHW + w, innerSH + w * 0.18);
  float dFloor = (-innerSH - w * 0.25) - p.y;
  float bestDist = max(max(dOut, -dIn), dFloor);
  float archCov = fillw(bestDist, 0.10);

  // Graceful arched vanishing slit tucked cleanly inside the innermost colonnade arch (never poking above it).
  float slitW = max(min(innerHW * (0.82 + 0.28 * clamp(p_vanish, 0.3, 1.8)), (0.04 + 0.13 * (1.0 - g * 0.72)) * (0.65 + 0.45 * clamp(p_vanish, 0.25, 1.8))) * (1.0 - 0.86 * shut), PIXEL * 0.8);
  float slitSH = max(innerSH * 0.92, 0.08) * (1.0 - 0.25 * shut);
  float dSlit = max(sdArchOpening(p, slitW, slitSH), (-innerSH - 0.02) - p.y);
  float slitSolid = fillw(dSlit, 0.14);
  float slitHalo = EDGE * 0.85 * clamp(p_vanish, 0.25, 1.8) * halo(max(dSlit, 0.0), 0.22 + 0.12 * g);
  float corridorGlow = (1.0 - flatMode) * 0.52 * (1.0 - smoothstep(0.0, openBase * 1.1, abs(p.x))) * (0.55 + 0.45 * g);

  float bgA = step(5.5, p_bay) * max(slitSolid, max(slitHalo, corridorGlow));
  float a = max(archCov, bgA) * clipMask;

  // Keep flat themes crisp without muddy mid-blends: outermost receding arch in c0, inner 5 arches in clean c1 (accent).
  float accentMix = mix(smoothstep(0.14, 0.78, bestDepth + g * 0.18), step(0.25, bestDepth), flatMode);
  vec3 archCol = mix(c0, c1, accentMix);
  archCol = inked(archCol, bestDist * 1.5);
  vec3 slitCol = mix(c1, c2, clamp(slitSolid * 0.85 + (1.0 - smoothstep(0.0, slitW * 2.5, abs(p.x))) * 0.4, 0.0, 1.0));
  vec3 col = mix(slitCol, archCol, clamp(archCov / max(max(archCov, bgA), 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Architectural shutter close: a bright vertical arched slit that pinches horizontally to a razor-thin line and
 * collapses cleanly vertically to a crisp pinpoint flash, replacing any mismatched circular ring.
 */
export const colonnadeShutter = defineShape({
  name: 'colonnade-shutter',
  about: 'A bright vertical architectural shutter slit that pinches shut horizontally and collapses to a crisp closing flash. c0 outer shutter edge, c1 hot closing slit core.',
  thin: '',
  params: {
    /** Horizontal half-width of the pinching shutter slit, 0..0.45. */
    width: 0.14,
    /** Vertical half-height of the shutter slit, 0..0.85. */
    height: 0.72,
    /** Thickness of the crisp shutter frame edge, 0.02..0.14. */
    edge: 0.06,
    /** Soft glare halo on soft-edged themes. */
    bloom: 0.85,
  },
  glsl: `vec4 shape(vec2 uv) {
  float w = max(p_width, 0.0);
  float h = max(p_height, 0.0);
  float cut = step(0.008, w) * step(0.015, h);

  // Pinched vertical lens/shutter diamond-slit silhouette.
  vec2 q = abs(uv);
  float taper = clamp(1.0 - (q.y / max(h, 1e-4)) * (q.y / max(h, 1e-4)), 0.0, 1.0);
  float dSlit = max(q.x - w * taper, q.y - h);
  float dRim = abs(dSlit) - max(p_edge, PIXEL * 0.8);

  float edgeFade = 1.0 - smoothstep(0.88, 0.99, max(q.x, q.y));
  float coreA = fillw(dSlit, 0.14) * edgeFade * cut;
  float rimA = fillw(dRim, 0.14) * edgeFade * cut;
  float glowA = EDGE * p_bloom * 0.65 * halo(max(dSlit, 0.0), 0.22) * edgeFade * cut;
  float a = max(max(coreA, rimA), glowA);

  vec3 col = mix(c0, c1, clamp(coreA * 0.92 + (1.0 - smoothstep(0.0, max(w, 0.02), q.x)) * 0.4, 0.0, 1.0));
  float inkD = min(dSlit, dRim) * max(1.0, 0.08 / max(p_edge, 1e-4));
  vec3 outCol = mix(c0, inked(col, inkD), clamp(max(coreA, rimA) / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});
