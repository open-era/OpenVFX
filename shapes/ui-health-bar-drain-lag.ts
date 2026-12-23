// Custom shape for ui.health-bar-drain-lag: a graduated brass-sextant health gauge bar
// with a live fill, a recessed vernier-ticked rail groove, and a bevelled lagging ghost drain sliver.
import { defineShape } from '../core/define.ts';

/**
 * Horizontal graduated health bar with a live fill, recessed track, vernier scale ticks,
 * and a bevel-edged lagging ghost sliver between `fill` and `ghost`.
 * - c0: live health fill and brass bezel highlights (primary)
 * - c1: recessed empty rail track and graduated vernier ticks (secondary)
 * - c2: lagging ghost drain sliver and trailing sextant edge (accent)
 * Clean on flat themes (EDGE < 0.2): closes cleanly by thinning with a crisp minimum cutoff and zero ghosts.
 */
export const sextantGauge = defineShape({
  name: 'sextant-gauge',
  about: 'A graduated brass-sextant health gauge with live fill (c0), recessed ticked rail (c1) and bevelled lagging ghost sliver (c2).',
  params: {
    fill: 0.45,
    ghost: 0.78,
    ticks: 10,
    sliver: 1.0,
    bevel: 0.14,
    aspect: 4.5,
    open: 1.0,
    bloom: 1.0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float halfH = 0.64 * clamp(p_open, 0.0, 1.2);
  float halfW = 0.88;
  float aspect = max(p_aspect, 1.0);

  // Rounded-end instrument rail SDF in isotropic coordinates so corner rounding stays circular.
  vec2 iso = vec2(uv.x * aspect, uv.y);
  vec2 box = vec2(halfW * aspect, halfH);
  float cornerR = min(halfH * 0.42, 0.28);
  vec2 q = abs(iso) - max(box - vec2(cornerR), vec2(0.0));
  float dOuter = (length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - cornerR) / aspect;

  // Inner recessed track cavity inside the bevelled brass frame.
  float frameT = max(p_bevel * 0.45, 0.035);
  vec2 innerBox = max(box - vec2(frameT * aspect * 0.42, frameT * 1.12), vec2(0.02));
  float innerR = max(cornerR * 0.55, 0.02);
  vec2 qi = abs(iso) - max(innerBox - vec2(innerR), vec2(0.0));
  float dInner = (length(max(qi, vec2(0.0))) + min(max(qi.x, qi.y), 0.0) - innerR) / aspect;

  // Crisp cutoff on flat themes once the bar thins shut during release, avoiding a 1px needle.
  float flatAlive = step(max(0.75 * px, 0.075), halfH);
  float alive = mix(flatAlive, 1.0, step(0.2, EDGE));
  float bodyCov = fill(dOuter) * alive;

  // Subtle sextant-arm slant across the vertical bar height so the ghost edge reads like a swung caliper arm.
  float yRel = uv.y / max(halfH, 0.05);
  float xNorm = clamp((uv.x + halfW) / max(2.0 * halfW, 1e-4), 0.0, 1.0);
  float xSlant = xNorm - yRel * 0.024;
  float fillLvl = clamp(p_fill, 0.02, 0.96);
  float ghostLvl = clamp(max(p_ghost, fillLvl), fillLvl, 0.98);
  float ghostSpan = max(ghostLvl - fillLvl, 0.0);

  // Soft outer instrument glow on soft themes only, strongest around the active ghost sliver.
  float inSliverBand = smoothstep(fillLvl - 0.04, fillLvl + 0.01, xNorm) * (1.0 - smoothstep(ghostLvl - 0.01, ghostLvl + 0.04, xNorm));
  float outerFade = (1.0 - smoothstep(0.9, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.82, 1.0, abs(uv.y)));
  float haloAmt = EDGE * p_bloom * (0.24 + 0.5 * inSliverBand * clamp(p_sliver, 0.2, 1.6)) * halo(max(dOuter, 0.0), 0.19) * outerFade * step(0.04, halfH);
  float cover = max(bodyCov, haloAmt);

  // Three clean zones inside the recessed cavity along xSlant:
  // 1) Live health fill: 0 .. fillLvl (c0)
  // 2) Lagging ghost drain sliver: fillLvl .. ghostLvl (c2)
  // 3) Empty recessed rail with vernier ticks: ghostLvl .. 1 (c1)
  float inside = (1.0 - smoothstep(-0.012, 0.012, dInner));
  float liveMask = (1.0 - smoothstep(fillLvl - 0.008, fillLvl + 0.008, xSlant)) * inside;
  float ghostMask = smoothstep(fillLvl - 0.006, fillLvl + 0.006, xSlant)
                  * (1.0 - smoothstep(ghostLvl - 0.008, ghostLvl + 0.008, xSlant))
                  * step(0.012, ghostSpan) * inside;

  // Graduated brass sextant vernier ticks etched along the top and bottom of the gauge.
  float tickCount = max(2.0, floor(p_ticks + 0.5));
  float tickCell = fract(xNorm * tickCount);
  float tickLine = (1.0 - smoothstep(0.03, 0.11, abs(tickCell - 0.5))) * smoothstep(0.18, 0.44, abs(yRel));

  // Crisp bright hairline notches along the fill separation and trailing sextant edge.
  float fillEdge = (1.0 - smoothstep(0.0, 0.018, abs(xSlant - fillLvl))) * inside;
  float ghostEdge = (1.0 - smoothstep(0.0, 0.022, abs(xSlant - ghostLvl))) * step(0.012, ghostSpan) * inside;

  // Vertical metallic sheen band across the gauge face.
  float sheen = (1.0 - smoothstep(-0.15, 0.55, yRel)) * 0.22;

  vec3 frameCol = mix(c1, c0, 0.34 + 0.28 * tickLine);
  vec3 trackCol = c1 * (0.62 + 0.36 * tickLine);
  vec3 liveCol = c0 * (0.9 + sheen);

  // Ghost sliver (c2) brightened purely from role colours so every recolour holds over dark and light.
  float sliverProg = clamp((xSlant - fillLvl) / max(ghostSpan, 0.02), 0.0, 1.0);
  float sliverBoost = clamp(p_sliver, 0.35, 1.6);
  vec3 sliverHot = clamp(c2 * (1.12 + 0.24 * EDGE) + c0 * 0.14 * EDGE, vec3(0.0), vec3(1.0));
  vec3 sliverCol = mix(c2 * 0.84, sliverHot, 0.32 + 0.68 * sliverProg * min(sliverBoost, 1.2));

  vec3 innerCol = mix(trackCol, liveCol, liveMask);
  innerCol = mix(innerCol, sliverCol, ghostMask * clamp(0.68 + 0.32 * sliverBoost, 0.58, 1.0));
  vec3 seamTint = clamp(mix(c2, c0, 0.22) * (1.15 + 0.25 * EDGE), vec3(0.0), vec3(1.0));
  innerCol = mix(innerCol, seamTint, clamp(fillEdge * 0.65 + ghostEdge * 0.88, 0.0, 1.0));

  vec3 bodyRgb = mix(frameCol, innerCol, inside);
  float inkScale = max(1.0, 0.09 / max(halfH, 1e-4));
  vec3 inkedRgb = inked(bodyRgb, dOuter * inkScale);

  vec3 haloCol = mix(c0, c2, 0.55 * inSliverBand);
  vec3 finalRgb = mix(haloCol, inkedRgb, clamp(bodyCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
