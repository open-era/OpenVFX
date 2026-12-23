// Custom shapes for light.blinking-tiny-warm-ring: a compact blinking warm indicator ring,
// its breathing warm halo cushion, and rim-mounted 4-point star glints.
import { defineShape } from '../core/define.ts';

/**
 * Compact warm halo cushion sitting behind the blinking ring.
 * In soft themes: smooth radial warm bloom hugging the ring (strictly 0 before the quad edge).
 * In flat themes (solid >= 0.5): crisp opaque stepped outer aura band that pulses with the blink
 * so toon and pixel never show a translucent grey patch or checkerboard.
 */
export const warmRingHalo = defineShape({
  name: 'warm-ring-halo',
  about: 'Warm breathing halo cushion behind a tiny blinking ring; draws a crisp outer aura band in flat themes.',
  params: { radius: 0.48, spread: 1.0, blink: 0.5, rest: 0.16, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float b = clamp(p_blink, 0.0, 1.0);
  float lvl = mix(p_rest, 1.0, b);
  if (p_solid >= 0.5) {
    float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
    // Flat themes: crisp concentric outer corona ring hugging outside the main ring,
    // swelling cleanly on blink-on and thinning down at rest so the blink reads unmistakably.
    float rad = p_radius * (1.20 + 0.12 * b);
    float rawHw = (0.014 + 0.052 * b + 0.018 * p_rest) * p_spread;
    float hw = rawHw * step(0.032, rawHw);
    float dr = r - rad;
    float d = abs(dr) - hw;
    float inkD = d * max(1.0, 0.12 / max(hw, 1e-4));
    vec3 col = mix(c2, c0, step(0.0, dr));
    col = mix(col, c1, 0.30 * b);
    float a = stroke(dr, max(hw, 0.78 * PIXEL)) * step(0.75 * px, hw);
    return vec4(inked(col, inkD), a);
  }
  // Soft themes: hollow-centre annular warm glow around the ring (never fills the hollow middle).
  float ringR = p_radius * (0.95 + 0.07 * b);
  float dr = abs(r - ringR);
  float sigma = max(0.055, 0.16 * p_spread * (0.72 + 0.38 * lvl));
  float ringGlow = exp(-(dr * dr) / (2.0 * sigma * sigma));
  float hollowMask = smoothstep(ringR * 0.22, ringR * 0.78, r);
  float edgeCut = (1.0 - smoothstep(0.50, 0.96, r));
  float a = clamp(ringGlow * hollowMask * edgeCut * (0.14 + 0.44 * lvl), 0.0, 0.62);
  vec3 col = mix(c0, c1, smoothstep(sigma * 1.75, 0.0, dr));
  col = mix(col, c2, 0.30 * smoothstep(ringR * 0.48, 0.0, abs(r - ringR * 1.22)));
  return vec4(col, a);
}`,
});

/**
 * The hero blinking tiny warm ring: an outer warm bevel (c1), luminous main ring band (c0),
 * and incandescent inner filament ridge (c2) that flares warmly on each blink beat and settles
 * to a cozy ember ring at rest.
 */
export const warmBlinkRing = defineShape({
  name: 'warm-blink-ring',
  about: 'A compact blinking warm ring with outer rim, luminous body and incandescent inner filament ridge.',
  params: { radius: 0.60, width: 0.12, blink: 0.5, rest: 0.16, phase: 0, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float b = clamp(p_blink, 0.0, 1.0);
  float lvl = mix(p_rest, 1.0, b);
  float rad = p_radius * (0.93 + 0.09 * b);
  float hw = max(0.0, p_width * (0.28 + 0.28 * lvl));
  float dr = r - rad;
  float d = abs(dr) - hw;

  float ang = atan(uv.y, uv.x) + p_phase;
  float shimmer = 0.5 + 0.5 * sin(ang * 3.0 + T * 3.14159265);
  float normDr = clamp(dr / max(hw, 1e-4), -1.0, 1.0);

  // Outer bevel shifts toward c1 (secondary), inner filament core flares to c2 (core) on blink.
  float rimT = smoothstep(-0.05, 0.92, normDr) * (0.48 + 0.44 * (1.0 - lvl));
  float coreMask = (1.0 - smoothstep(0.0, 0.54, abs(normDr)));
  float hot = coreMask * (0.08 + 0.62 * b + 0.10 * shimmer * b);

  vec3 col = mix(c0, c1, clamp(rimT, 0.0, 1.0));
  col = mix(col, c2, clamp(hot, 0.0, 1.0));

  if (p_solid >= 0.5) {
    float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
    // Crisp flat shading: outer ember bevel, golden ring body, bright hot core band when lit.
    vec3 flatCol = mix(c0, c1, step(0.28, normDr) * (0.42 + 0.58 * (1.0 - b)));
    flatCol = mix(flatCol, c2, step(abs(normDr), 0.34 * b));
    float inkD = d * max(1.0, 0.12 / max(hw, 1e-4));
    float a = stroke(dr, max(hw, 0.95 * PIXEL)) * step(0.75 * px, hw);
    return vec4(inked(flatCol, inkD), a);
  }

  float body = fillw(d, max(p_width * 1.25, 0.06)) * (0.42 + 0.58 * lvl);
  float bloom = EDGE * (0.16 + 0.42 * b) * halo(max(d, 0.0), p_width * (0.75 + 0.65 * b) + 0.025);
  float a = clamp(max(body, bloom), 0.0, 0.96);
  return vec4(col, a);
}`,
});

/**
 * Rim-mounted 4-point star glints spaced cleanly around the ring circumference, flaring
 * brightly at each blink peak and contracting to tiny jewel pinpoints at rest.
 */
export const warmRingGlints = defineShape({
  name: 'warm-ring-glints',
  about: 'Up to eight crisp 4-point star glints twinkling along a ring rim in sync with its blink.',
  params: { radius: 0.56, count: 4, blink: 0.5, size: 0.11, phase: 0, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float b = clamp(p_blink, 0.0, 1.0);
  float rad = p_radius * (0.93 + 0.09 * b);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minD = 10.0;
  float bestGs = 0.001;
  float bestNormR = 1.0;

  float n = clamp(floor(p_count + 0.5), 0.0, 8.0);
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float on = step(fi + 0.5, n);
    float ang = p_phase + fi * (6.2831853 / max(n, 1.0));
    vec2 gp = vec2(cos(ang), sin(ang)) * rad;
    float alt = 1.0 - 0.24 * mod(fi, 2.0);
    float gs = max(0.0, p_size * alt * (0.16 + 0.84 * pow(b, 0.8))) * on;
    vec2 q = uv - gp;
    float ax = abs(q.x);
    float ay = abs(q.y);
    float dStar = mix(10.0, ((ax + ay) * 0.68 + min(ax, ay) * 1.15 - gs) * 0.85, on);
    if (dStar < minD) {
      minD = dStar;
      bestGs = max(gs, 1e-4);
      bestNormR = length(q) / max(gs * 1.35, 1e-4);
    }
  }

  if (n < 0.5 || p_size <= 0.002) {
    return vec4(c0, 0.0);
  }

  vec3 col = mix(c1, c0, smoothstep(0.16, 0.62, bestNormR));
  col = mix(col, c2, smoothstep(0.58, 1.12, bestNormR) * 0.55);

  if (p_solid >= 0.5) {
    float vis = step(0.75 * px, bestGs);
    float inkD = minD * max(1.0, 0.14 / max(bestGs, 1e-4));
    float a = fillw(minD, max(bestGs * 2.0, 0.05)) * vis;
    return vec4(inked(col, inkD), a);
  }

  float body = fillw(minD, max(bestGs * 2.0, 0.05)) * (0.35 + 0.65 * b);
  float glowA = EDGE * (0.14 + 0.44 * b) * halo(max(minD, 0.0), bestGs * 1.15 + 0.018);
  return vec4(col, clamp(max(body, glowA), 0.0, 0.94));
}`,
});
