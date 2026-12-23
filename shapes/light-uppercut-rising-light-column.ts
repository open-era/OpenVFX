// Shapes for light.uppercut-rising-light-column: inward-spiraling lacquered gong charge rings and a rising harmonic light column.
import { defineShape } from '../core/define.ts';

/**
 * Concentric gong resonance rings spiraling inward toward the glowing strike point.
 * c0 is the main lacquer ring body (primary), c1 the alternating harmonic spiral bands (accent), c2 the hot inner crest (core).
 */
export const gongChargeRings = defineShape({
  name: 'gong-charge-rings',
  about: 'Concentric gong charge rings with spiral harmonic arcs tightening toward the centre.',
  thin: 'width',
  params: {
    progress: 0.35,
    rings: 4,
    tone: 3,
    spin: 0,
    width: 0.065,
    outer: 0.84,
    focal: 0.17,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float count = clamp(floor(p_rings + 0.5), 1.0, 7.0);
  float lobes = clamp(floor(p_tone + 0.5), 1.0, 6.0);
  float wBase = p_width;

  float minD = 10.0;
  float minW = 0.025;
  float mixAcc = 0.0;
  float mixCore = 0.0;
  float glowSum = 0.0;

  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    if (fi < count) {
      float frac = (fi + 0.5) / count;
      // Each ring contracts inward with progress, inner rings tightening slightly ahead.
      float lag = frac * 0.22;
      float localP = clamp((p_progress - lag * 0.32) / max(1.0 - lag * 0.32, 0.2), 0.0, 1.0);
      float beat = 0.032 * sin(p_progress * lobes * 6.2831853 - fi * 1.15) * (1.0 - 0.45 * localP);
      float startR = mix(p_outer * 0.38, p_outer, frac);
      float endR = mix(p_focal * 0.58, p_focal * 1.65, frac);
      float ringR = max(0.035, mix(startR, endR, localP * localP) + beat);

      // Spiral harmonic modulation around each ring so bands visibly coil inward as they spin.
      float spiralPhase = ang * lobes - p_spin * (1.0 + 0.4 * (1.0 - frac)) - fi * 1.45 + r * 2.8;
      float flute = 0.5 + 0.5 * cos(spiralPhase);
      // Keep minimum half-width generous so flat/toon themes always show vivid colour inside each ring.
      float halfW = wBase * (0.72 + 0.52 * flute) * mix(1.1, 0.84, frac);
      float dRing = abs(r - ringR) - halfW;

      if (dRing < minD) {
        minD = dRing;
        minW = max(halfW, 0.006);
        float oddRing = mod(fi, 2.0);
        mixAcc = clamp(oddRing * 0.9 + (1.0 - oddRing) * 0.32 * flute, 0.0, 1.0);
        mixCore = clamp((1.0 - frac) * 0.48 * flute + smoothstep(0.68, 1.0, localP) * 0.32, 0.0, 1.0);
      }

      glowSum += halo(max(dRing, 0.0), halfW * 2.2 + 0.04) * (0.38 + 0.36 * flute);
    }
  }

  // Central focal ring node at the fist strike point that tightens and brightens as charge nears full.
  float nodeR = max(0.025, p_focal * (0.5 + 0.58 * p_progress));
  float dNode = r - nodeR;
  float visible = step(0.65 * px, wBase);
  float edgeSafe = 1.0 - smoothstep(0.86, 0.98, max(abs(uv.x), abs(uv.y)));
  float nodeCover = fillw(dNode, max(nodeR, 0.09)) * visible;
  float ringFill = fillw(minD, max(minW * 2.0, 0.07)) * visible * edgeSafe;
  float solidCov = max(ringFill, nodeCover);

  // Soft-theme halo fades cleanly before quad border so edges never clip.
  float edgeFade = 1.0 - smoothstep(0.82, 0.97, r);
  float bloom = EDGE * 0.5 * clamp(glowSum, 0.0, 1.4) * edgeFade * edgeSafe * visible;
  float cover = max(solidCov, bloom);

  vec3 bandRgb = mix(c0, c1, mixAcc);
  bandRgb = mix(bandRgb, c2, mixCore * (0.4 + 0.5 * EDGE));

  // Scale ink distance strongly on rings so toon keeps a thin crisp outline with vivid coloured centres.
  float inkD = minD * max(1.0, 0.14 / max(minW, 1e-4));
  vec3 ringCol = inked(bandRgb, inkD);
  vec3 nodeCol = inked(mix(c1, c2, 0.62), dNode * max(1.0, 0.11 / max(nodeR, 1e-4)));
  float isNode = smoothstep(-0.015, 0.015, minD - dNode);
  vec3 solidRgb = mix(ringCol, nodeCol, isNode);

  vec3 bloomRgb = mix(c0, c1, 0.45);
  vec3 finalRgb = mix(bloomRgb, solidRgb, clamp(solidCov / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * A sculpted vertical rising light column with smooth climbing gong-harmonic bands and a hot central spine.
 * c0 is the main pillar body (primary), c1 the outer mantle (secondary), c2 the hot spine & climbing harmonic crests (core).
 */
export const uppercutLightColumn = defineShape({
  name: 'uppercut-light-column',
  about: 'A taut vertical rising shaft of light with climbing harmonic gong-ring bands, outer mantle and bright spine.',
  thin: 'width',
  params: {
    rise: 1.0,
    base: 0.0,
    width: 0.42,
    tone: 3.0,
    scroll: 0.0,
    core: 0.34,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  // Keep vertical column strictly inside [-0.84, 0.84] so tip, base and halo never clip the quad border.
  float ySpan = 0.84;
  float hRaw = (uv.y + ySpan) / (2.0 * ySpan);
  float h = clamp(hRaw, 0.0, 1.0);
  float ax = abs(uv.x);

  float span = max(p_rise - p_base, 0.001);
  float inY = clamp((h - p_base) / span, 0.0, 1.0);
  float tipTaper = smoothstep(0.0, 0.22, 1.0 - inY);
  float baseTaper = smoothstep(0.0, 0.08, inY);

  // Smooth harmonic bands climbing the shaft; gentle contour ripple so SDF stays Euclidean and artifact-free.
  float tiers = clamp(p_tone, 1.0, 6.0);
  float wave = 0.5 + 0.5 * sin((h * tiers * 1.45 - p_scroll) * 6.2831853);
  float midMask = smoothstep(0.04, 0.18, inY) * (1.0 - smoothstep(0.78, 1.0, inY));
  float collar = pow(wave, 2.4) * midMask;
  float baseFlare = 0.22 * exp(-inY * 7.0);
  float shaftProfile = (1.0 - 0.3 * inY * inY + baseFlare) * tipTaper * baseTaper;

  float outerW = p_width * shaftProfile * (0.97 + 0.06 * collar);
  float innerW = p_width * shaftProfile * (0.64 + 0.05 * collar);
  float coreW = p_width * shaftProfile * clamp(p_core, 0.14, 0.62) * (0.9 + 0.14 * collar);

  float yTop = mix(-ySpan, ySpan, p_rise);
  float yBot = mix(-ySpan, ySpan, p_base);
  float dVert = max(uv.y - yTop, yBot - uv.y);

  float dOuter = max(ax - outerW, dVert);
  float dInner = max(ax - innerW, dVert + 0.015);
  float dCore = max(ax - coreW, dVert + 0.035);

  float visible = step(0.75 * px, p_width) * step(0.015, p_rise - p_base);
  float borderSafe = (1.0 - smoothstep(0.84, 0.97, ax)) * (1.0 - smoothstep(0.86, 0.98, abs(uv.y)));

  float covOuter = fillw(dOuter, max(outerW * 1.4, 0.07)) * visible * borderSafe;
  float covInner = fillw(dInner, max(innerW * 1.35, 0.06)) * visible * borderSafe;
  float covCore = fillw(dCore, max(coreW * 1.3, 0.05)) * visible * borderSafe;

  // Soft-theme outer halo, strictly faded to 0 well before quad border.
  float bloom = EDGE * 0.54 * halo(max(dOuter, 0.0), p_width * 0.62 + 0.07) * borderSafe * visible;
  float cover = max(covOuter, bloom);

  // Outer mantle is secondary (c1), pillar body is primary (c0), climbing harmonic bands & spine catch core (c2).
  vec3 mantleCol = mix(c1, c0, 0.35 * collar);
  vec3 bodyCol = mix(c0, c2, 0.48 * collar * (0.55 + 0.45 * EDGE));
  vec3 spineCol = mix(c0, c2, 0.8 + 0.2 * EDGE);

  vec3 insideRgb = mix(mantleCol, bodyCol, covInner);
  insideRgb = mix(insideRgb, spineCol, covCore);

  float inkD = dOuter * max(1.0, 0.09 / max(outerW, 1e-4));
  vec3 solidRgb = inked(insideRgb, inkD);
  vec3 finalRgb = mix(c1, solidRgb, clamp(covOuter / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
