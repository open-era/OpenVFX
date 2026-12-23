// Shapes for energy.air-ripple-flash: concentric chromatic air ripples and a prismatic radial color flash.
import { defineShape } from '../core/define.ts';

/** Concentric expanding air ripples with chromatic leading/trailing dispersion and crisp flat-theme bands. */
export const airRipple = defineShape({
  name: 'air-ripple',
  about: 'Concentric expanding air ripples with chromatic edge separation and gentle wave shimmer.',
  params: { radius: 0.72, width: 0.14, rings: 3, shimmer: 0.55, bloom: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_width <= 0.002 || p_radius <= 0.002) return vec4(0.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float phase = fract(SEED * 13.7) * 6.2831853;
  // Subtle organic air-wave shimmer that stays sleek and circular (never polygonal).
  float wave = (sin(ang * 7.0 + U * 6.0 + phase) * 0.55 + sin(ang * 13.0 - U * 8.0 + phase * 1.9) * 0.45)
    * p_shimmer * 0.0085 * p_radius;
  float bestA = 0.0;
  vec3 col = c0;
  float soft = step(0.2, EDGE);
  float minFlatW = max(PIXEL * 1.35, 0.018);
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float presence = clamp(p_rings - fi, 0.0, 1.0);
    if (presence > 0.01) {
      float spacing = p_width * 1.28 + 0.075;
      float ri = p_radius - fi * spacing;
      float wi = p_width * (1.0 - fi * 0.14) * (0.45 + 0.55 * presence);
      if (ri > 0.035 && wi > 0.003) {
        if (soft >= 0.5 || wi >= minFlatW) {
          float rMid = ri + wave * (1.0 + fi * 0.45);
          float signedBand = (r - rMid) / max(wi * 0.5, 0.001);
          float d = abs(r - rMid) - wi * 0.5;
          float coreFill = fillw(d, max(wi, 0.055));
          float glowA = soft * EDGE * 0.58 * p_bloom * halo(max(d, 0.0), wi * 1.45 + 0.028);
          float a = max(coreFill, glowA) * (1.0 - fi * 0.11) * presence;
          if (soft < 0.5) a = coreFill;
          if (a > bestA) {
            bestA = a;
            // Chromatic dispersion across each air wave: c1 leading crest, c0 body, c2 trailing refraction.
            vec3 bandCol = signedBand >= 0.0
              ? mix(c0, c1, clamp(signedBand * 0.9 + 0.15 * fi, 0.0, 1.0))
              : mix(c0, c2, clamp(-signedBand * 0.9 + 0.2 * fi, 0.0, 1.0));
            if (fi >= 1.5) bandCol = mix(bandCol, c2, 0.48);
            if (fi >= 2.5) bandCol = mix(bandCol, c1, 0.38);
            float inkD = d * max(1.0, 0.13 / max(wi, 0.001));
            col = inked(bandCol, inkD);
          }
        }
      }
    }
  }
  return vec4(col, clamp(bestA, 0.0, 1.0));
}`,
});

/** Prismatic radial color flash: crisp multi-ray lens flare nested inside a chromatic flash halo. */
export const colorFlash = defineShape({
  name: 'color-flash',
  about: 'A bright chromatic starburst flash with alternating prism rays and an outer color halo.',
  params: { radius: 0.85, points: 6, sharp: 3.0, width: 0.14, inner: 0.2, bloom: 0.95 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_radius <= 0.008) return vec4(0.0);
  float soft = step(0.2, EDGE);
  if (soft < 0.5 && p_radius < max(PIXEL * 2.0, 0.035)) return vec4(0.0);
  float r = length(uv);
  float pts = max(3.0, floor(p_points + 0.5));
  float ang = atan(uv.y, uv.x) + fract(SEED * 7.3) * 6.2831853;
  float turn = fract(ang / 6.2831853 * pts);
  float s = abs(turn - 0.5) * 2.0;
  float mainRay = pow(1.0 - s, p_sharp);
  float turn2 = fract(ang / 6.2831853 * pts + 0.5);
  float s2 = abs(turn2 - 0.5) * 2.0;
  float subRay = pow(1.0 - s2, p_sharp * 1.2) * 0.52;
  float lobe = max(mainRay, subRay);
  float starR = mix(p_inner, 1.0, lobe) * p_radius;
  float dStar = r - starR;
  float haloR = p_radius * (0.48 + 0.36 * U);
  float haloW = p_width;
  float minFlatW = max(PIXEL * 1.35, 0.018);
  float useHalo = (haloW > 0.003 && (soft >= 0.5 || haloW >= minFlatW)) ? 1.0 : 0.0;
  float dHalo = abs(r - haloR) - max(haloW, 0.001) * 0.5;
  float d = useHalo > 0.5 ? min(dStar, dHalo) : dStar;
  float a = fillw(d, max(p_radius * 0.25, 0.06));
  if (soft > 0.5) {
    // Luminous halo around the flash rays, tapered smoothly to zero well inside the quad edge.
    float edgeGuard = (1.0 - smoothstep(0.72, 0.96, r));
    float softBloom = EDGE * 0.6 * p_bloom * halo(max(dStar, 0.0), 0.18) * edgeGuard;
    a = max(a, softBloom);
  }
  float rNorm = clamp(r / max(p_radius, 0.001), 0.0, 1.0);
  float prism = 0.5 + 0.5 * sin(ang * (pts * 0.5) + 0.9);
  vec3 outerCol = mix(c1, c2, clamp(prism * 0.65 + smoothstep(0.32, 0.85, rNorm) * 0.55, 0.0, 1.0));
  vec3 bodyCol = mix(c0, outerCol, smoothstep(p_inner * 0.4, p_inner * 1.35, rNorm));
  if (useHalo > 0.5 && dHalo < dStar) {
    bodyCol = mix(c2, c1, prism * 0.45);
  }
  float inkD = d * max(1.0, 0.12 / max(min(p_radius * 0.5, max(haloW, 0.07)), 0.001));
  return vec4(inked(bodyCol, inkD), clamp(a, 0.0, 1.0));
}`,
});
