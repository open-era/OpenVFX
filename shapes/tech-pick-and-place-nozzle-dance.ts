// Custom shapes for tech.pick-and-place-nozzle-dance: the shallow glossy flux dish, the expanding wet-light dip
// rings, the stepped precision steel pick-and-place nozzle, and the glistening clinging flux bead.
// All geometry stays well inside the quad borders so halos never clip, and flat themes draw crisp solid bands.
import { defineShape } from '../core/define.ts';

/**
 * Shallow circular dish of glossy flux seen in clean 3/4 bench perspective with a metallic rim and curved lamp gloss.
 * Paint with color 'primary', color2 'secondary', color3 'accent'.
 */
export const fluxDishPool = defineShape({
  name: 'flux-dish-pool',
  about: 'A shallow circular dish of glossy amber flux with a metallic rim and overhead-lamp specular crescent.',
  params: { scale: 1, gloss: 1, disturb: 0, px: 0, noHalo: 0, shade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  if (sc <= (cel > 0.5 ? 0.16 : 0.04)) return vec4(c0, 0.0);

  vec2 p = uv / max(sc, 0.1);
  float r = length(p);
  if (r > 0.94) return vec4(c0, 0.0);

  // Outer shallow metallic rim and inner glossy liquid pool.
  float outerR = 0.84;
  float poolR = 0.74;
  float dOuter = r - outerR;
  float dPool = r - poolR;

  float outerMask = mix(fillw(dOuter, 0.25), step(dOuter, 0.0), hard);
  float poolMask = mix(fillw(dPool, 0.25), step(dPool, 0.0), hard);

  // Curved overhead-lamp specular gloss crescent floating on the upper-left quadrant of the flux pool.
  float ripple = 0.03 * p_disturb * sin(r * 24.0 - T * 14.0);
  float glossArc = length(p - vec2(-0.18, 0.16)) - (0.36 + ripple);
  float glossCut = length(p - vec2(-0.04, 0.02)) - 0.34;
  float dGloss = max(glossArc, -glossCut);
  float glossMask = mix(fillw(dGloss, 0.32), step(dGloss, 0.0), hard) * poolMask;

  // Smaller secondary reflection dot opposite the crescent.
  float dDot = length(p - vec2(0.32, -0.22)) - 0.11;
  float dotMask = mix(fillw(dDot, 0.30), step(dDot, 0.0), hard) * poolMask;

  // Depth shading across the dish bowl: richer in the centre, deeper near the rim.
  float bowlDepth = smoothstep(0.12, poolR, r);
  float edgeFade = 1.0 - smoothstep(0.80, 0.94, r);
  float haloAmt = (1.0 - p_noHalo) * (1.0 - cel) * halo(max(dOuter, 0.0), 0.14) * 0.45 * edgeFade;

  float a = clamp(max(outerMask, haloAmt), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  // Rim uses brushed metallic secondary c1 with subtle accent lip; pool uses rich primary c0 shaded to c1.
  float rimSheen = smoothstep(-0.3, 0.7, p.x * 0.6 + p.y * 0.8);
  vec3 rimCol = mix(c1 * 0.78, mix(c1, c2, 0.35), rimSheen);
  vec3 poolCol = mix(c0, c1, mix(bowlDepth * 0.55, step(0.55, bowlDepth) * 0.48, cel));
  float gAmt = clamp(p_gloss, 0.25, 1.9);
  poolCol = mix(poolCol, c2, clamp(glossMask * 0.65 * gAmt + dotMask * 0.45 * gAmt, 0.0, 0.92));

  vec3 col = mix(rimCol, poolCol, poolMask) * p_shade;
  if (uStyle.z > 0.0 && outerMask > 0.05) {
    col = inked(col, dOuter);
  }
  return vec4(col, a);
}`,
});

/**
 * Concentric pale rings of wet light spreading smoothly across the flux dish where the nozzle broke the surface.
 * Paint with color 'accent', color2 'primary', color3 'secondary'.
 */
export const fluxDipRings = defineShape({
  name: 'flux-dip-rings',
  about: 'Concentric rings of wet light spreading outward across the flux dish surface and settling flat.',
  params: { radius: 0.4, width: 0.1, count: 2, gloss: 1, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float minW = cel > 0.5 ? 0.028 : 0.004;
  float w = p_width >= minW ? p_width : 0.0;
  if (w <= 0.0) return vec4(c0, 0.0);
  if (hard > 0.5) w = max(w, PIXEL * 1.15);

  float r = length(uv);
  if (r > 0.92) return vec4(c0, 0.0);

  // Primary expanding wet-light ring plus up to 3 trailing harmonic ripples.
  float lead = 0.0;
  float trail = 0.0;
  float glowSum = 0.0;
  float cnt = clamp(p_count, 1.0, 4.0);
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, cnt);
    float ri = p_radius - fi * 0.17;
    float wi = w * (1.0 - fi * 0.18);
    float ok = on * step(0.06, ri) * step(minW, wi);
    float di = abs(r - ri) - wi * 0.5;
    float mi = mix(fillw(di, 0.28), step(di, 0.0), hard) * ok;
    float gi = (1.0 - cel) * halo(max(di, 0.0), 0.12) * 0.48 * ok;
    if (i == 0) lead = max(lead, mi);
    else trail = max(trail, mi);
    glowSum = max(glowSum, gi);
  }

  float edgeFade = 1.0 - smoothstep(0.78, 0.92, r);
  float mask = max(lead, trail);
  float a = clamp(max(mask, glowSum * edgeFade * clamp(p_gloss, 0.3, 1.6)), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  // Lead ring in pale wet light c0 (accent), trailing ripples in c1/c2; un-inked so rings stay bright in toon.
  vec3 col = mix(c2, c1, clamp(trail + glowSum * 0.8, 0.0, 1.0));
  col = mix(col, c0, clamp(lead * 0.92 + trail * 0.35, 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * Precision stepped industrial pick-and-place steel nozzle pointing straight downward (-y), with knurled upper
 * collar, tapered shoulder, status indicator band, and slender needle tip ending at uv.y = -0.82.
 * Paint with color 'secondary', color2 'primary', color3 'accent'.
 */
export const smtNozzleHead = defineShape({
  name: 'smt-nozzle-head',
  about: 'A stepped precision pick-and-place steel nozzle with knurled collar, status band and slender needle tip.',
  params: { scale: 1, wetTip: 0, px: 0, noHalo: 0, shade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  if (sc <= (cel > 0.5 ? 0.24 : 0.04)) return vec4(c0, 0.0);

  // Scale around the needle tip (uv.y = -0.82) so the tip stays locked onto the clinging flux bead as it scales.
  float s = max(sc, 0.1);
  vec2 p = vec2(uv.x / s, (uv.y + 0.82) / s - 0.82);
  if (abs(p.x) > 0.90 || abs(p.y) > 0.90) return vec4(c0, 0.0);

  // 3 stepped precision segments along y (top = +0.82, needle tip = -0.82):
  // 1) Upper cylindrical chuck collar: y in [0.28, 0.82], half-width 0.36
  vec2 d1 = abs(p - vec2(0.0, 0.55)) - vec2(0.36, 0.27);
  float sdCollar = length(max(d1, vec2(0.0))) + min(max(d1.x, d1.y), 0.0) - 0.03;
  // 2) Tapered conical shoulder: y in [-0.14, 0.32], tapering from 0.31 down to 0.14
  float tSh = clamp((p.y + 0.14) / 0.46, 0.0, 1.0);
  float shW = mix(0.14, 0.31, tSh);
  float sdShoulder = max(abs(p.x) - shW, max(-0.14 - p.y, p.y - 0.32));
  // 3) Slender steel needle shaft: y in [-0.82, -0.08], half-width 0.11 tapering to 0.075 at tip
  float tTip = clamp((p.y + 0.82) / 0.74, 0.0, 1.0);
  float tipW = mix(0.075, 0.11, tTip);
  if (hard > 0.5) tipW = max(tipW, (PIXEL * 1.15) / max(s, 0.24));
  float sdNeedle = max(abs(p.x) - tipW, max(-0.82 - p.y, p.y + 0.08));

  float dNozzle = min(min(sdCollar, sdShoulder), sdNeedle);
  float mask = mix(fillw(dNozzle, 0.24), step(dNozzle, 0.0), hard);

  float edgeMargin = (1.0 - smoothstep(0.76, 0.92, abs(p.x))) * (1.0 - smoothstep(0.82, 0.94, abs(p.y)));
  float haloAmt = (1.0 - p_noHalo) * (1.0 - cel) * halo(max(dNozzle, 0.0), 0.12) * 0.38 * edgeMargin;

  float a = clamp(max(mask, haloAmt), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  // Cylindrical machined-steel shading across x: cool metallic c0 -> bright specular highlight strip c2!
  float localW = p.y > 0.28 ? 0.36 : p.y > -0.14 ? shW : tipW;
  float nx = clamp(p.x / max(localW, 0.05), -1.0, 1.0);
  float sheenSoft = exp(-pow(abs((nx + 0.28) / 0.32), 2.0));
  float sheenStep = step(-0.52, nx) * (1.0 - step(-0.08, nx));
  float sheen = mix(sheenSoft, sheenStep, cel);

  // Crisp LED status ring around the chuck collar (y around 0.44) + wet flux coating near the needle tip.
  float ledBand = step(0.39, p.y) * (1.0 - step(0.49, p.y)) * step(abs(p.x), 0.38);
  float wetZone = (1.0 - smoothstep(-0.82, -0.56, p.y)) * clamp(p_wetTip, 0.0, 1.0);

  vec3 col = mix(c0, c1, 0.45 + 0.35 * (1.0 - abs(nx)));
  col = mix(col, c2, clamp(sheen * 0.65 + ledBand * 0.85, 0.0, 0.92));
  col = mix(col, mix(c1, c2, 0.45), wetZone * 0.78);
  col *= p_shade;
  if (uStyle.z > 0.0 && mask > 0.05) {
    col = inked(col, dNozzle);
  }
  return vec4(col, a);
}`,
});

/**
 * Glistening flux bead clinging to the rising nozzle tip, plus a brief stretching liquid meniscus neck as it lifts
 * off the dish surface.
 * Paint with color 'primary', color2 'accent', color3 'secondary'.
 */
export const nozzleFluxBead = defineShape({
  name: 'nozzle-flux-bead',
  about: 'A glistening bead of amber flux clinging to the rising nozzle tip with a stretching meniscus thread.',
  params: { swell: 1, neck: 0, gloss: 1, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sw = clamp(p_swell, 0.0, 1.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  if (sw <= (cel > 0.5 ? 0.14 : 0.04)) return vec4(c0, 0.0);

  // Plump teardrop bead hanging right below the nozzle tip (centred at y = 0.08).
  vec2 bp = uv - vec2(0.0, 0.08);
  float dropStretch = 1.0 + 0.20 * clamp(bp.y, -0.5, 0.5);
  float beadR = 0.48 * sw;
  float dBead = length(vec2(bp.x * dropStretch, bp.y * 0.86)) - beadR;

  // Brief stretching liquid meniscus neck reaching down toward the dish as the nozzle pulls away.
  float nk = clamp(p_neck, 0.0, 1.0);
  float neckH = 0.62 * nk;
  float neckW = mix(0.06, 0.22, clamp((uv.y + neckH) / max(neckH, 0.05), 0.0, 1.0)) * nk * sw;
  float dNeck = nk > 0.04 ? max(abs(uv.x) - neckW, max(-neckH - uv.y, uv.y - 0.05)) : 1.0;

  float dDrop = min(dBead, dNeck);
  float mask = mix(fillw(dDrop, 0.28), step(dDrop, 0.0), hard);
  float edgeFade = 1.0 - smoothstep(0.76, 0.94, length(uv));
  float haloAmt = (1.0 - cel) * halo(max(dDrop, 0.0), 0.24) * 0.62 * edgeFade * sw;

  float a = clamp(max(mask, haloAmt), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  // Crisp bright wet lamp glint dot on the upper-left side of the hanging bead.
  float dGlint = length(bp - vec2(-0.15 * sw, 0.14 * sw)) - 0.16 * sw * clamp(p_gloss, 0.4, 1.4);
  float glintMask = mix(fillw(dGlint, 0.28), step(dGlint, 0.0), hard) * mask;

  float rimShade = smoothstep(0.18 * sw, beadR, length(bp));
  vec3 col = mix(c0, c2, rimShade * 0.55);
  col = mix(col, c1, clamp(glintMask * 0.95 + (1.0 - rimShade) * 0.25, 0.0, 0.95));
  if (uStyle.z > 0.0 && mask > 0.05) {
    col = inked(col, dDrop);
  }
  return vec4(col, a);
}`,
});
