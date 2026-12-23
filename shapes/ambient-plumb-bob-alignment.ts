// Custom WGSL-portable shapes for ambient.plumb-bob-alignment:
// a machined knurled brass plumb bob, its sweeping workbench glint, and the alignment reticle on the bench.
import { defineShape } from '../core/define.ts';

/**
 * A turned plumb bob with a top cord eyelet, a diamond-knurled cylindrical barrel, a beveled waist collar,
 * and a tapered conical tip. Shades across its cylindrical profile from c1 (deep) to c0 (body) with a
 * moving specular highlight in c2 that brightens as the bob swings past vertical.
 */
export const plumbBobBody = defineShape({
  name: 'plumb-bob-body',
  about: 'A knurled plumb bob with a top eyelet, diamond-knurled shoulder barrel and sharp conical tip.',
  thin: '',
  params: {
    knurl: 0.7,
    sheen: 0.18,
    flash: 0.25,
    bloom: 0.6,
  },
  glsl: `float sdFrustumBob(vec2 p, float y0, float y1, float r0, float r1) {
  vec2 q = vec2(abs(p.x), p.y);
  vec2 a = vec2(r0, y0);
  vec2 b = vec2(r1, y1);
  vec2 ba = b - a;
  vec2 pa = q - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  float dSide = length(pa - ba * h);
  float dTop = length(vec2(max(q.x - r1, 0.0), q.y - y1));
  float dBot = length(vec2(max(q.x - r0, 0.0), q.y - y0));
  float d = min(dSide, min(dTop, dBot));
  float ry = mix(r0, r1, clamp((q.y - y0) / max(y1 - y0, 1e-5), 0.0, 1.0));
  float sgn = (q.y >= y0 && q.y <= y1 && q.x <= ry) ? -1.0 : 1.0;
  return d * sgn;
}

vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float kAmt = clamp(p_knurl, 0.15, 1.4);
  float barrelR = 0.41 + 0.04 * kAmt;
  float collarR = barrelR + 0.036;

  // Tapered conical tip, beveled waist collar, knurled cylindrical barrel, crown cap, and top cord eyelet.
  float dCone = sdFrustumBob(q, -0.88, 0.12, 0.022, barrelR);
  float dCollar = sdFrustumBob(q, 0.09, 0.19, collarR, collarR);
  float dBarrel = sdFrustumBob(q, 0.17, 0.54, barrelR, barrelR);
  float dCrown = sdFrustumBob(q, 0.54, 0.69, barrelR, 0.15);
  float dNeck = sdFrustumBob(q, 0.67, 0.74, 0.105, 0.095);
  float dEye = abs(length(q - vec2(0.0, 0.80)) - 0.095) - 0.040;
  float d = min(min(min(dCone, dCollar), min(dBarrel, dCrown)), min(dNeck, dEye));

  // Local cylinder half-width for curved metallic shading across x.
  float rLocal = barrelR;
  if (q.y < 0.12) {
    float tCone = clamp((q.y + 0.88) / 1.0, 0.0, 1.0);
    rLocal = mix(0.04, barrelR, tCone);
  } else if (q.y > 0.54) {
    float tCap = clamp((q.y - 0.54) / 0.15, 0.0, 1.0);
    rLocal = mix(barrelR, 0.15, tCap);
  }
  float nx = clamp(q.x / max(rLocal, 0.05), -1.0, 1.0);

  // Turned brass shading: deep shadow on shaded side (c1), warm main body (c0), specular highlight (c2).
  float shade = 0.5 + 0.5 * nx;
  float flatStyle = step(EDGE, 0.2);
  float lit = mix(smoothstep(-0.62, 0.42, nx), step(-0.20, nx), flatStyle);
  vec3 rgb = mix(c1, c0, 0.24 + 0.76 * lit);

  // Bold machined diamond knurling band around the upper cylindrical barrel (readable at small sizes).
  float bandLo = 0.21 - 0.03 * kAmt;
  float bandHi = 0.51 + 0.03 * kAmt;
  float inBand = step(bandLo, q.y) * step(q.y, bandHi);
  float freq = 5.6;
  float dA = abs(fract((q.x + q.y) * freq) - 0.5);
  float dB = abs(fract((q.x - q.y) * freq) - 0.5);
  float groove = 1.0 - smoothstep(0.08, 0.21 + 0.06 * flatStyle, min(dA, dB));
  float knurlMix = inBand * groove * clamp(0.42 + 0.58 * kAmt, 0.0, 1.0);
  rgb = mix(rgb, c1, knurlMix * 0.90);
  // Bright diamond crests inside the knurling band on the lit side.
  float crest = inBand * (1.0 - groove) * smoothstep(-0.1, 0.55, shade) * clamp(kAmt * 0.65, 0.0, 0.75);
  rgb = mix(rgb, c2, crest * (0.32 + 0.42 * p_flash));

  // Turned lathe accent rings at the waist collar, crown shoulder, and lower cone.
  float g1 = 1.0 - smoothstep(0.015, 0.038, abs(q.y - 0.14));
  float g2 = 1.0 - smoothstep(0.014, 0.034, abs(q.y - 0.535));
  float g3 = 1.0 - smoothstep(0.012, 0.030, abs(q.y + 0.28));
  float rings = max(max(g1, g2), g3 * 0.78);
  rgb = mix(rgb, c1, rings * 0.72);

  // Specular brass highlight strip sweeping across the surface as the bob rocks.
  float specDist = abs(nx - p_sheen);
  float specW = mix(0.26, 0.19, flatStyle) + 0.10 * p_flash;
  float spec = 1.0 - smoothstep(specW * 0.35, specW, specDist);
  float tipGlint = (1.0 - smoothstep(0.0, 0.28, length(q - vec2(0.0, -0.74)))) * (0.38 + 0.62 * p_flash);
  float hi = clamp(spec * (0.48 + 0.52 * p_flash) + tipGlint * 0.62, 0.0, 1.0);
  rgb = mix(rgb, c2, mix(hi * 0.88, step(0.40, hi) * 0.88, flatStyle));

  float cov = fillw(d, 0.65);
  float edgeFade = (1.0 - smoothstep(0.86, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.88, 1.0, abs(uv.y)));
  float glowA = EDGE * 0.36 * p_bloom * (0.4 + 0.6 * p_flash) * halo(max(d, 0.0), 0.14) * edgeFade;
  float a = max(cov, glowA);
  vec3 outRgb = mix(c2, inked(rgb, d), smoothstep(0.0, 0.35, cov));
  return vec4(outRgb, a);
}`,
});

/**
 * The glint thrown across the workbench on each pass of the brass bob:
 * a sleek horizontal reflection streak and crisp 4-point specular star that sweeps across the bench
 * on each swing, flaring brightly on passes through vertical and settling beneath the plumb tip.
 */
export const plumbBenchGlint = defineShape({
  name: 'plumb-bench-glint',
  about: 'A sweeping horizontal glint blade and four-point star sparkle cast across a workbench surface.',
  thin: '',
  params: {
    gx: 0,
    span: 0.42,
    flash: 0.8,
    bloom: 0.9,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float gxClamped = clamp(p_gx, -0.54, 0.54);
  float cx = gxClamped * ASPECT;
  vec2 p = q - vec2(cx, 0.0);
  float fl = clamp(p_flash, 0.0, 1.35);
  if (fl < 0.04) return vec4(c0, 0.0);
  float flatStyle = step(EDGE, 0.2);

  // Keep the full glint blade and swept sheen strictly inside the quad border at every swing angle.
  float roomX = max(0.12, (0.92 - abs(gxClamped)) * ASPECT);
  float rawHw = max(0.14, p_span * ASPECT * (0.42 + 0.30 * fl));
  float barW = min(rawHw * 1.28, roomX * 0.86);
  float hw = min(rawHw, barW * 0.80);
  float hh = max(0.052, (0.075 + 0.065 * fl) * mix(1.0, 1.22, flatStyle));
  vec2 ap = abs(p);
  float dLens = (ap.x / hw + ap.y / hh - 1.0) * min(hw, hh);

  // Sleek vertical 4-point glint spike that flares on each pass through vertical without touching quad edges.
  float sw = max(0.042, (0.056 + 0.042 * fl) * mix(1.0, 1.22, flatStyle));
  float sh = min(0.62, max(0.14, 0.22 + 0.28 * fl));
  float dSpike = (ap.x / sw + ap.y / sh - 1.0) * min(sw, sh);

  float dStar = min(dLens, dSpike);

  // Swept sheen trail along the bench surface around the star.
  float barH = max(0.038, hh * 0.52);
  float dBar = (ap.x / barW + ap.y / barH - 1.0) * min(barW, barH);

  float edgeFade = (1.0 - smoothstep(0.72, 0.98, abs(uv.y))) * (1.0 - smoothstep(0.80, 0.98, abs(uv.x)));
  float coreCov = fillw(dStar, 0.38);
  float barCov = fillw(dBar, 0.42) * mix(0.68, 1.0, flatStyle) * mix(edgeFade, 1.0, flatStyle);
  float softGlow = EDGE * 0.54 * p_bloom * fl * halo(max(dStar, 0.0), 0.20) * edgeFade;

  float rNorm = clamp(length(vec2(ap.x / max(hw, 0.06), ap.y / max(sh, 0.06))), 0.0, 1.0);
  vec3 starRgb = mix(c0, c1, smoothstep(0.18, 0.82, rNorm));
  vec3 barRgb = mix(c1, c2, smoothstep(0.15, 0.92, ap.x / max(barW, 0.06)));
  vec3 rgb = mix(barRgb, starRgb, coreCov);

  float dVis = min(dStar, dBar);
  float cov = max(coreCov, barCov);
  float a = max(cov, softGlow);
  if (flatStyle > 0.5) {
    rgb = inked(rgb, dVis);
    a = cov;
  }
  return vec4(rgb, a * mix(clamp(fl * 1.25, 0.0, 1.0), 1.0, flatStyle));
}`,
});

/**
 * The mason's workbench plumb target mark directly beneath the vertical line:
 * delicate broken chalk graduation ticks flanking a central nail-head alignment ring that
 * tightens and pulses when the bob hangs dead vertical.
 */
export const plumbBenchMark = defineShape({
  name: 'plumb-bench-mark',
  about: 'A workbench plumb alignment target ring with broken chalk graduation ticks.',
  thin: '',
  params: {
    lock: 0,
    radius: 0.34,
    pulse: 0,
    bloom: 0.6,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float flatStyle = step(EDGE, 0.2);
  float minW = max(0.036, PIXEL * 0.8);

  // Center plumb nail-head target ring, tightening as alignment locks.
  float rTarget = max(0.14, p_radius * (1.0 - 0.26 * p_lock) + 0.16 * p_pulse);
  float ringW = max(minW * 1.1, (0.056 + 0.032 * p_pulse) * mix(1.0, 1.25, flatStyle));
  float dRing = abs(length(q) - rTarget) - ringW * 0.5;

  // Delicate broken chalk datum ticks on left & right of the target (leaves center open for glint).
  float span = ASPECT * 0.82;
  float innerGap = rTarget + 0.22;
  float segMid = (innerGap + span) * 0.5;
  float segHalf = max(0.08, (span - innerGap) * 0.5);
  float dWing = max(abs(abs(q.x) - segMid) - segHalf, abs(q.y) - max(minW * 0.8, 0.034));

  // Crisp end graduation cross-ticks on the bench.
  float tickW = max(minW * 0.85, 0.034);
  float dEndTick = max(abs(abs(q.x) - span) - tickW, abs(q.y) - 0.18);
  float dMidTick = max(abs(abs(q.x) - (innerGap + span * 0.22)) - tickW, abs(q.y) - 0.12);
  float dDatum = min(dWing, min(dEndTick, dMidTick));

  // Center plumb nail pip and vertical hairline tick.
  float dPip = length(q) - max(0.068, 0.088 * (0.75 + 0.50 * p_lock));
  float dVert = max(abs(q.x) - tickW, abs(q.y) - (0.28 + 0.18 * p_pulse));
  float dCenter = min(dPip, dVert);

  float covDatum = fillw(dDatum, 0.35);
  float covRing = fillw(dRing, 0.35);
  float covCenter = fillw(dCenter, 0.35);
  float softGlow = EDGE * 0.48 * p_bloom * (0.3 + 0.7 * p_pulse) * halo(max(min(dRing, dPip), 0.0), 0.26);

  vec3 rgb = c2;
  rgb = mix(rgb, c1, covCenter);
  rgb = mix(rgb, c0, covRing);

  float dAll = min(dDatum, min(dRing, dCenter));
  float cov = max(covDatum, max(covRing, covCenter));
  float a = max(cov, softGlow);
  if (flatStyle > 0.5) {
    rgb = inked(rgb, dAll);
    a = cov;
  }
  return vec4(rgb, a);
}`,
});
