// Custom WGSL-portable shapes for smoke.herbal-tea-steam-swirl:
// a handcrafted glazed ceramic tea mug with curved ear handle, steeping lemon-balm leaves,
// and warm slanting window light catching the glaze and rising steam.
import { defineShape } from '../core/define.ts';

/**
 * A glazed ceramic mug of herbal lemon-balm tea seen slightly from above:
 * rounded stoneware body, curved right-side ear handle, elliptical tea mouth with two steeping
 * herbal leaves, and a bright glossy window-light glaze glint on the curved ceramic shoulder.
 */
export const teaMugGlazed = defineShape({
  name: 'tea-mug-glazed',
  about: 'A glazed stoneware tea mug with an ear handle, elliptical tea surface and glossy shoulder glint.',
  thin: '',
  params: {
    glint: 1,
    shimmer: 0,
    bloom: 0.4,
  },
  glsl: `float sdEllipseMug(vec2 p, vec2 r) {
  vec2 e = p / max(r, vec2(1e-4));
  float k0 = length(e);
  float k1 = length(e / max(r, vec2(1e-4)));
  return k0 * (k0 - 1.0) / max(k1, 1e-4);
}

float sdRoundBoxMug(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float flatStyle = step(EDGE, 0.2);

  // Shift mug body slightly left so body + right ear handle balance visually around x = 0.
  vec2 m = q - vec2(-0.14, -0.02);

  // Ceramic body: softly rounded tapered stoneware cup from y = -0.72 up to mouth y = +0.52.
  float taper = mix(0.84, 1.0, smoothstep(-0.72, 0.42, m.y));
  vec2 bodyP = vec2(m.x / max(taper, 0.5), m.y + 0.08);
  float dBody = sdRoundBoxMug(bodyP, vec2(0.62, 0.62), 0.14) * taper;

  // Elliptical top mouth rim at m.y = +0.52.
  vec2 mouthC = vec2(0.0, 0.52);
  vec2 mouthR = vec2(0.60, 0.18);
  float dRimOuter = sdEllipseMug(m - mouthC, mouthR);
  float dRimInner = sdEllipseMug(m - mouthC, mouthR * vec2(0.86, 0.74));

  // Classic D-shaped ear handle on the right side of the mug with crisp negative-space opening.
  vec2 hP = m - vec2(0.57, 0.02);
  float dHandleRing = abs(sdEllipseMug(hP, vec2(0.35, 0.38))) - 0.082;
  // Keep only the outward-curving right loop of the handle.
  float dHandle = max(dHandleRing, -hP.x - 0.04);

  float dMug = min(min(dBody, dRimOuter), dHandle);

  // Ceramic cylindrical glaze shading: shaded right/bottom (c1) to warm lit stoneware (c0).
  float nx = clamp(m.x / 0.62, -1.0, 1.0);
  float lit = mix(smoothstep(-0.25, 0.72, -nx + 0.18), step(-0.15, -nx), flatStyle);
  vec3 rgb = mix(c1, c0, 0.26 + 0.74 * lit);

  // Decorative hand-thrown glaze band near the mug's foot and rim.
  float footStripe = 1.0 - smoothstep(0.018, 0.045, abs(m.y + 0.50));
  rgb = mix(rgb, c1, footStripe * 0.48);

  // Handle shading slightly deeper on inner loop.
  float onHandle = fillw(dHandle, 0.35) * (1.0 - fillw(dBody, 0.35));
  rgb = mix(rgb, mix(c1, c0, 0.45), onHandle * 0.65);

  // Elliptical mouth rim and warm steeped lemon-balm tea surface inside.
  float inRim = fillw(dRimOuter, 0.35);
  float inTea = fillw(dRimInner, 0.35);
  rgb = mix(rgb, mix(c0, c2, 0.42), inRim * (1.0 - inTea));
  vec3 teaCol = mix(c1, c0, 0.35 + 0.25 * smoothstep(-0.3, 0.3, -m.x));
  rgb = mix(rgb, teaCol, inTea);

  // Subtle floating lemon-balm leaf silhouettes and warm shimmer ripple on the tea surface.
  float leaf1 = sdEllipseMug(rot2(0.35) * (m - vec2(-0.16, 0.53)), vec2(0.11, 0.042));
  float leaf2 = sdEllipseMug(rot2(-0.45) * (m - vec2(0.14, 0.50)), vec2(0.095, 0.038));
  float leafCov = fillw(min(leaf1, leaf2), 0.30) * inTea;
  rgb = mix(rgb, c1, leafCov * 0.55);

  // Bright glossy window-light glaze glint along the curved left ceramic shoulder & rim.
  float gAmt = clamp(p_glint, 0.2, 2.0);
  float shim = 0.85 + 0.15 * sin(p_shimmer);
  vec2 gPos = vec2(-0.35, 0.10);
  float dGlazeMain = sdEllipseMug(rot2(-0.10) * (m - gPos), vec2(0.092 * (0.65 + 0.35 * gAmt), 0.30 * (0.70 + 0.30 * gAmt)));
  float dGlazeDot = length(m - vec2(-0.36, -0.30)) - 0.052 * (0.65 + 0.35 * gAmt);
  float dRimGlint = sdEllipseMug(m - vec2(-0.34, 0.44), vec2(0.20 * (0.65 + 0.35 * gAmt), 0.042));
  // Crisp miniature 4-point ceramic glaze star on the upper-left curved shoulder.
  vec2 sg = abs(m - vec2(-0.36, 0.32));
  float sR = 0.13 * (0.55 + 0.45 * gAmt);
  float sT = 0.032 * (0.65 + 0.35 * gAmt);
  float dGlazeStar = min((sg.x / sR + sg.y / sT - 1.0) * sT, (sg.x / sT + sg.y / sR - 1.0) * sT);
  float glazeCov = max(max(fillw(dGlazeMain, 0.35), fillw(dGlazeDot, 0.35)), max(fillw(dRimGlint, 0.30), fillw(dGlazeStar, 0.30)));
  float glintMix = glazeCov * clamp(0.42 + 0.48 * gAmt, 0.0, 0.98) * shim;
  rgb = mix(rgb, c2, mix(glintMix, step(0.35, glazeCov) * clamp(0.62 + 0.32 * gAmt, 0.0, 0.96), flatStyle));

  float cov = fillw(dMug, 0.55);
  float edgeFade = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.98, abs(uv.y)));
  float glowA = EDGE * 0.26 * p_bloom * gAmt * halo(max(dMug, 0.0), 0.14) * edgeFade;
  float a = max(cov, glowA);
  vec3 outRgb = mix(c2, inked(rgb, dMug), smoothstep(0.0, 0.35, cov));
  return vec4(outRgb, a);
}`,
});

/**
 * Warm slanting window light catching the rising steam ribbons above the tea mug.
 * Soft themes render feathered diagonal shafts; flat themes render crisp un-inked bright cel light bars
 * strictly inside the quad border.
 */
export const teaWindowSheen = defineShape({
  name: 'tea-window-sheen',
  about: 'Warm slanting window light shafts catching the rising curl of herbal tea steam.',
  thin: 'width',
  params: {
    width: 0.46,
    glint: 1,
    sway: 0,
    bloom: 0.75,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float flatStyle = step(EDGE, 0.2);

  // Gentle slanting window beam from upper-left toward the steam column and mug shoulder.
  vec2 p = rot2(0.38) * (q - vec2(p_sway * 0.16, 0.0));
  float wMain = max(0.05, p_width * 0.42);
  float wSub = wMain * 0.48;
  float gBoost = clamp(0.55 + 0.45 * p_glint, 0.35, 1.35);

  float endFade = (1.0 - smoothstep(0.32, 0.96, abs(uv.y))) * (1.0 - smoothstep(0.46, 0.96, abs(uv.x)));
  float c1Beam = (1.0 - smoothstep(-wMain * 0.15, wMain * 0.92, abs(p.x + 0.06))) * 0.46;
  float c2Beam = (1.0 - smoothstep(-wSub * 0.15, wSub * 0.95, abs(p.x - wMain * 1.45))) * 0.30;
  float softA = clamp((c1Beam + c2Beam) * gBoost, 0.0, 0.92) * endFade * p_bloom;

  vec3 rgb = mix(c1, c0, smoothstep(-0.55, 0.65, p.y));
  if (flatStyle > 0.5) {
    // Crisp bright un-inked cel-light slivers hovering gently beside the rising steam.
    float w1 = max(0.048, p_width * 0.14);
    float h1 = 0.44;
    vec2 a1 = abs(p - vec2(-0.18, 0.22));
    float dF1 = (a1.x / w1 + a1.y / h1 - 1.0) * w1;

    float w2 = max(0.034, p_width * 0.095);
    float h2 = 0.32;
    vec2 a2 = abs(p - vec2(0.24, 0.32));
    float dF2 = (a2.x / w2 + a2.y / h2 - 1.0) * w2;

    float dF = min(dF1, dF2);
    float cF = fillw(dF, 0.35) * step(abs(uv.x), 0.88) * step(abs(uv.y), 0.88);
    return vec4(rgb, cF);
  }
  return vec4(rgb, softA);
}`,
});
