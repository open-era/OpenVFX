// Shapes for tech.keycard-access-denied: the red denial cross emblem, the rejection pulse rings that spread
// from the card slot, the rattle ticks that flank the shaking card, the reader status lamp lens and the red
// light pool the refused reader throws onto the floor.
import { defineShape } from '../core/define.ts';

/** Soft-edged glow or clean body depending on the theme: S is 1 in flat themes, 0 in soft ones. */

/** A bold red denied cross with a hot core, ringed by a prohibition circle. c0 cross, c1 hot core, c2 ring & halo. */
export const deniedCross = defineShape({
  name: 'denied-cross',
  about: 'A bold rounded cross inside a thin circle, with a pale hot core and a soft halo: the access-denied emblem.',
  params: { arm: 0.62, thick: 0.145, ring: 0.84, ringW: 0.052, solid: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  vec2 q = uv;
  float n1 = (q.y - q.x) * 0.70710678;
  float t1 = (q.x + q.y) * 0.70710678;
  float n2 = (q.y + q.x) * 0.70710678;
  float t2 = (q.x - q.y) * 0.70710678;
  float d1 = max(abs(n1) - p_thick, abs(t1) - p_arm);
  float d2 = max(abs(n2) - p_thick, abs(t2) - p_arm);
  float dX = min(d1, d2);
  float core1 = max(abs(n1) - p_thick * 0.36, abs(t1) - (p_arm - 0.02));
  float core2 = max(abs(n2) - p_thick * 0.36, abs(t2) - (p_arm - 0.02));
  float dCore = min(core1, core2);
  float dRing = abs(length(q) - p_ring) - p_ringW;
  float dRingCore = abs(length(q) - p_ring) - p_ringW * 0.34;

  float crossA = fillw(dX, 0.35);
  float ringA = fillw(dRing, 0.16);
  float coreA = fillw(dCore, 0.24) * crossA;
  float ringCoreA = fillw(dRingCore, 0.12) * ringA;

  vec3 crossCol = inked(mix(c0, c1, clamp(coreA, 0.0, 1.0) * 0.85), dX);
  vec3 ringCol = inked(mix(c2, c1, clamp(ringCoreA, 0.0, 1.0) * 0.55), dRing * max(1.0, 0.11 / max(p_ringW * 2.0, 1e-4)));

  float body = max(crossA, ringA);
  vec3 col = mix(crossCol, ringCol, clamp(ringA / max(body, 1e-4), 0.0, 1.0));
  float glowA = (1.0 - S) * 0.55 * halo(max(min(dX, dRing), 0.0), 0.16);
  float a = clamp(max(body, glowA), 0.0, 1.0);
  col = mix(c2, col, clamp(body / max(a, 1e-4), 0.0, 1.0));
  float edgeMask = 1.0 - smoothstep(0.86, 0.995, max(abs(uv.x), abs(uv.y)));
  return vec4(col, clamp(body + glowA * edgeMask, 0.0, 1.0));
}`,
});

/** A pair of concentric rejection pulse rings: c0 outer ring, c1 hot edge, c2 inner ring and bloom. */
export const deniedPulse = defineShape({
  name: 'denied-pulse',
  about: 'Two concentric rings that spread outward from a refusal, a wide outer shock ring and a thin inner echo.',
  params: { radius: 0.3, width: 0.16, inner: 0.55, bloom: 1, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  float w = max(p_width, 1e-4);
  float dOuter = abs(r - p_radius) - w * 0.5;
  float dInner = abs(r - p_radius * p_inner) - w * 0.32;
  float bodyO = fillw(dOuter, 0.35);
  float bodyI = fillw(dInner, 0.25);
  float bloomA = (1.0 - S) * EDGE * 0.62 * p_bloom * halo(max(dOuter, 0.0), w * 1.7 + 0.02);
  vec3 colO = mix(c0, c1, clamp(dOuter / w + 0.5, 0.0, 1.0));
  vec3 colI = mix(c2, c1, clamp(dInner / max(w * 0.32, 1e-4) + 0.5, 0.0, 1.0) * 0.55);
  vec3 rgbO = inked(colO, dOuter * max(1.0, 0.12 / w));
  vec3 rgbI = inked(colI, dInner * max(1.0, 0.12 / max(w * 0.32, 1e-4)));
  float body = max(bodyO, bodyI);
  vec3 col = mix(rgbO, rgbI, clamp(bodyI / max(body, 1e-4), 0.0, 1.0));
  float a = clamp(max(body, bloomA), 0.0, 1.0);
  col = mix(mix(c0, c1, 0.5), col, clamp(body / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

/** Trailing vibration dashes beside the card: c0 dashes, c1 hot centre, c2 tip. */
export const rattleTicks = defineShape({
  name: 'rattle-ticks',
  about: 'Three short vibration dashes on the trailing side of a shaking card, pulsing with every swing.',
  params: { aspect: 1.903, edge: 0.658, swing: 0, power: 0, solid: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  vec2 q = uv * vec2(p_aspect, 1.0);
  float ex = p_edge * p_aspect;
  float sw = clamp(p_swing, -1.0, 1.0);
  float pw = clamp(p_power, 0.0, 1.0);
  float strength = pw * abs(sw);
  float on = S > 0.5 ? step(0.20, strength) : smoothstep(0.02, 0.18, strength);
  // Dashes trail behind the swing: on the left when the card heads right, on the right when it heads left.
  float side = sw >= 0.0 ? step(q.x, 0.0) : step(0.0, q.x);
  vec2 s = vec2(abs(q.x), q.y);
  float grow = 0.30 + 0.70 * pw;
  float th = 0.070 * (0.35 + 0.65 * clamp(pw, 0.0, 1.0)) * on;
  float off = ex + 0.17 + 0.14 * abs(sw);
  float hlA = 0.108 * grow * on;
  float hlB = 0.140 * grow * on;
  float dA = max(abs(s.y - 0.46) - th, abs(s.x - off) - hlA);
  float dB = max(abs(s.y) - th, abs(s.x - (off + 0.14 * abs(sw))) - hlB);
  float dC = max(abs(s.y + 0.46) - th, abs(s.x - off) - hlA);
  float d = min(min(dA, dB), dC);
  float body = fillw(d, 0.22) * side * on;
  float hot = fillw(max(abs(s.y) - th * 0.42, abs(s.x - off) - hlA * 0.55), 0.14) * side * on;
  vec3 col = inked(mix(c0, c1, clamp(hot, 0.0, 1.0) * 0.8), d);
  float edgeMask = 1.0 - smoothstep(0.88, 0.995, max(abs(uv.x), abs(uv.y)));
  return vec4(col, clamp(body * edgeMask, 0.0, 1.0));
}`,
});

/** Reader status lamp: a red lens with a pale hot centre and a soft halo; ring in flat themes. c0 red, c1 core, c2 accent. */
export const readerLed = defineShape({
  name: 'reader-led',
  about: 'A round status lamp lens that flares red on refusal, with a hot centre and a soft halo or a crisp ring.',
  params: { lens: 0.17, ring: 0.52, lit: 1, solid: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float L = clamp(p_lit, 0.0, 1.0);
  float r = length(uv);
  float dLens = r - p_lens;
  vec3 dim = c0 * 0.34;
  vec3 bright = mix(c0, c1, smoothstep(p_lens, 0.0, r) * 0.85);
  vec3 lensCol = mix(dim, bright, smoothstep(0.0, 0.45, L));
  float lensA = fillw(dLens, 0.24);
  float glowA = (1.0 - S) * L * (0.34 * halo(max(dLens, 0.0), 0.62) + 0.18 * halo(r, 1.0));
  float dRing = abs(r - p_ring) - 0.038;
  float ringA = S * smoothstep(0.05, 0.35, L) * fillw(dRing, 0.12);
  float a = clamp(max(max(lensA, glowA), ringA), 0.0, 1.0);
  vec3 col = lensCol;
  col = mix(col, c2, clamp(glowA * 0.85, 0.0, 0.9));
  col = mix(col, inked(c2, dRing * 2.0), clamp(ringA / max(a, 1e-4), 0.0, 1.0));
  col = mix(col, inked(lensCol, dLens), clamp(lensA / max(a, 1e-4), 0.0, 1.0));
  float edgeMask = 1.0 - smoothstep(0.9, 0.995, max(abs(uv.x), abs(uv.y)));
  return vec4(col, clamp(a * edgeMask, 0.0, 1.0));
}`,
});

/** Red light pool on the floor beneath the refused reader, with an expanding floor ring. c0 pool, c1 hot centre, c2 ring. */
export const floorPool = defineShape({
  name: 'floor-pool',
  about: 'A pool of red light thrown on the floor with an expanding ripple ring across it.',
  params: { ring: 0.2, ringW: 0.16, alive: 1, ringLive: 0, solid: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  float alive = clamp(p_alive, 0.0, 1.0);
  float live = clamp(p_ringLive, 0.0, 1.0);
  float grow = 0.62 + 0.38 * alive;
  float dPool = r - 0.58 * grow;
  float poolBody = S * fill(dPool);
  float poolGlow = (1.0 - S) * alive * pow(clamp(1.0 - r, 0.0, 1.0), 2.7);
  float w = max(p_ringW, 1e-4);
  float dRing = abs(r - p_ring) - w * 0.5;
  float ringBody = fillw(dRing, 0.25) * live;
  float ringGlow = (1.0 - S) * EDGE * 0.5 * live * halo(max(dRing, 0.0), w * 1.5 + 0.02);
  vec3 poolCol = mix(c0, c1, clamp(1.0 - r / max(0.58 * grow, 1e-4), 0.0, 1.0) * 0.65);
  vec3 ringCol = mix(c2, c1, clamp(1.0 - abs(r - p_ring) / w, 0.0, 1.0) * 0.5);
  vec3 poolInk = inked(poolCol, dPool);
  vec3 ringInk = inked(ringCol, dRing * max(1.0, 0.12 / w));
  float aPool = clamp(max(poolBody, poolGlow), 0.0, 1.0);
  float aRing = clamp(max(ringBody, ringGlow), 0.0, 1.0);
  vec3 col = mix(poolInk, ringInk, clamp(aRing / max(aPool + aRing, 1e-4), 0.0, 1.0));
  float a = clamp(max(aPool, aRing), 0.0, 1.0);
  return vec4(col, a);
}`,
});
