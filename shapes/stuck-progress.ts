// Shapes for ui.stuck-progress-bar-jitter: recessed track, stuck fill, leading plug and stall clamp.
import { defineShape } from '../core/define.ts';

/** The capsule track with a bright rim and tick notches. The bar spans [-p_len, p_len] with radius p_thick. */
export const stuckTrack = defineShape({
  name: 'stuck-progress-track',
  about: 'A recessed capsule progress track with a bright rim and evenly spaced tick notches.',
  params: { ratio: 5.3, len: 4.4, thick: 0.7, rim: 0.24, ticks: 6 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_ratio, 1.0);
  float bx = clamp(q.x, -p_len, p_len);
  float d = length(q - vec2(bx, 0.0)) - p_thick;
  float rimW = max(p_thick * p_rim, PIXEL * 1.1);
  float bodyCov = fillw(d, 0.3);
  float innerCov = fillw(d + rimW, 0.22);
  float rimMask = clamp(bodyCov - innerCov, 0.0, 1.0);
  float tPos = clamp((q.x + p_len) / max(2.0 * p_len, 1e-4), 0.0, 1.0);
  float tickPhase = abs(fract(tPos * max(p_ticks, 1.0) + 0.5) - 0.5);
  float showTicks = step(1.5, p_ticks) * step(0.03, tPos) * step(tPos, 0.97);
  float tickMask = showTicks * (1.0 - smoothstep(0.018, 0.06, tickPhase)) * innerCov;
  vec3 groove = mix(c0, INK, EDGE > 0.2 ? 0.5 : 0.4);
  vec3 rimRgb = mix(c0, c1, 0.58);
  vec3 tickRgb = mix(groove, c2, 0.62);
  vec3 baseRgb = mix(groove, tickRgb, tickMask);
  baseRgb = mix(baseRgb, rimRgb, rimMask);
  vec3 outRgb = inked(baseRgb, d * 1.5);
  float edgeMask = (1.0 - smoothstep(0.84, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.99, abs(uv.y)));
  vec3 haloRgb = mix(c0, c1, 0.35);
  float glowA = EDGE > 0.2 ? EDGE * 0.24 * halo(max(d, 0.0), 0.3) * edgeMask : 0.0;
  float solidA = EDGE > 0.2 ? bodyCov * mix(0.74, 0.96, rimMask) : bodyCov;
  float cov = max(solidA, glowA);
  vec3 rgb = mix(haloRgb, outRgb, clamp(solidA / max(cov, 1e-4), 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});

/** The filled part of the bar, from the left cap to p_fill, with a three-role gradient and sliding chevrons. */
export const stuckFill = defineShape({
  name: 'stuck-progress-fill',
  about: 'A capsule bar filling from the left to p_fill with a three-role gradient and diagonal stall stripes.',
  params: { ratio: 5.3, len: 4.4, thick: 0.7, inset: 0.24, fill: 0.62, hold: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_ratio, 1.0);
  float r = max(p_thick * (1.0 - p_inset), 0.02);
  float f = clamp(p_fill, 0.0, 1.0);
  float hasFill = step(0.003, f);
  float x1 = -p_len + 2.0 * p_len * f;
  float bx = clamp(q.x, -p_len, x1);
  float d = length(q - vec2(bx, 0.0)) - r;
  float along = clamp((q.x + p_len) / max(x1 + p_len, 1e-4), 0.0, 1.0);
  float across = clamp(q.y / max(r, 1e-4), -1.0, 1.0);
  vec3 grad = mix(c1, c0, smoothstep(0.0, 0.46, along));
  grad = mix(grad, c2, smoothstep(0.5, 0.88, along));
  grad = mix(grad, c2, 0.3 * clamp(p_hold, 0.0, 1.0) * smoothstep(0.68, 1.0, along));
  float ph = fract((q.x - x1 + q.y * 0.8) * 1.45);
  float stripe = smoothstep(0.4, 0.5, ph) * (1.0 - smoothstep(0.84, 0.94, ph));
  grad = mix(grad, c2, stripe * (0.1 + 0.2 * clamp(p_hold, 0.0, 1.0)));
  float bevel = smoothstep(0.1, 0.8, across);
  grad = mix(grad, mix(c1, c2, 0.5), 0.22 * bevel);
  vec3 bodyRgb = inked(grad, d * 1.5);
  float edgeMask = (1.0 - smoothstep(0.84, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.99, abs(uv.y)));
  float glowA = EDGE > 0.2 ? EDGE * 0.36 * halo(max(d, 0.0), 0.28) * edgeMask * hasFill : 0.0;
  float solidCov = fillw(d, 0.26) * hasFill;
  float cov = max(solidCov, glowA);
  vec3 haloRgb = mix(c0, c2, 0.55);
  vec3 rgb = mix(haloRgb, bodyRgb, clamp(solidCov / max(cov, 1e-4), 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});

/** The bright leading plug that caps the fill edge, with a four-point glint and soft halo. */
export const stuckHead = defineShape({
  name: 'stuck-progress-head',
  about: 'A bright rounded leading plug with a core highlight, a four-point glint and a soft halo.',
  params: { arm: 0.48, haloGain: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float dPlug = length(vec2(max(abs(q.x) - 0.20, 0.0), max(abs(q.y) - 0.56, 0.0))) - 0.22;
  float dCore = length(vec2(max(abs(q.x) - 0.08, 0.0), max(abs(q.y) - 0.44, 0.0))) - 0.14;
  float arm = max(p_arm, 0.2);
  float dRayH = length(vec2(max(abs(q.x) - arm, 0.0), q.y * 4.2)) - 0.055;
  float dRayV = length(vec2(q.x * 4.2, max(abs(q.y) - arm, 0.0))) - 0.055;
  float dStar = min(dRayH, dRayV);
  float d = min(dPlug, dStar);
  float solidCov = fillw(d, 0.3);
  float gain = clamp(p_haloGain, 0.0, 2.0);
  float edgeMask = (1.0 - smoothstep(0.8, 0.99, abs(q.x))) * (1.0 - smoothstep(0.8, 0.99, abs(q.y)));
  float glowA = EDGE > 0.2 ? EDGE * 0.42 * gain * halo(max(dPlug * 0.9, 0.0), 0.55) * edgeMask : 0.0;
  float cov = max(solidCov, glowA);
  vec3 body = mix(c0, c1, fillw(dCore, 0.18));
  body = mix(body, c1, fillw(dStar, 0.16));
  vec3 outRgb = inked(body, d * 1.35);
  vec3 haloRgb = mix(c0, c2, 0.35);
  vec3 rgb = mix(haloRgb, outRgb, clamp(solidCov / max(cov, 1e-4), 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});

/** Two gripping brake jaws with inner teeth that clamp around the stuck point and pulse. */
export const stuckClamp = defineShape({
  name: 'stuck-progress-clamp',
  about: 'A pair of vertical brake jaws with inner teeth that clamp the bar on both sides of the stuck edge.',
  params: { ratio: 1, pulse: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(p_ratio, 1.0);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float jawX = max(p_ratio - 0.19, 0.25);
  float dJaw = length(vec2(abs(q.x) - jawX, max(abs(q.y) - 0.5, 0.0))) - 0.13;
  float toothLen = 0.04 + 0.05 * pulse;
  float px = clamp(abs(q.x), jawX - 0.13 - toothLen, jawX - 0.13);
  float dTooth = length(vec2(abs(q.x) - px, abs(q.y) - 0.30)) - 0.065;
  float d = min(dJaw, dTooth);
  float solidCov = fillw(d, 0.3);
  float edgeMask = (1.0 - smoothstep(0.86, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.99, abs(uv.y)));
  float glowA = EDGE > 0.2 ? EDGE * (0.2 + 0.14 * pulse) * halo(max(d, 0.0), 0.17) * edgeMask : 0.0;
  float cov = max(solidCov, glowA);
  vec3 shade = mix(c0, INK, 0.28 * (1.0 - smoothstep(-0.8, 0.3, uv.y)));
  vec3 body = mix(shade, c2, 0.18 * smoothstep(-0.2, 0.7, uv.y));
  body = mix(body, c1, clamp(0.15 * pulse + fillw(dTooth, 0.18) * 0.5, 0.0, 1.0));
  vec3 outRgb = inked(body, d * 1.4);
  vec3 haloRgb = mix(c0, c1, 0.3);
  vec3 rgb = mix(haloRgb, outRgb, clamp(solidCov / max(cov, 1e-4), 0.0, 1.0));
  return vec4(rgb, cov);
}`,
});
