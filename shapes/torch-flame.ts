// Compact, energetic torch flame tongue with a tight cupped base, snapping side-licks and wind-bent streaming tip.
// Strictly periodic in U (0..1) and fixed per PLAY so loops join cleanly.
// Colour slots: c0 = hot core, c1 = main flame body, c2 = outer rim & streaming tip.
import { defineShape } from '../core/define.ts';

export const torchPlume = defineShape({
  name: 'torch-plume',
  about:
    'A compact, vigorous torch flame rising from a cupped base into a snapping, wind-bent plume. ' +
    'c0 is the hot flickering core, c1 the main flame body, and c2 the deeper outer edge and whipping tip.',
  params: {
    /** Overall height inside the quad, 0..1.2; animate to 0 on stop. */
    tall: 1,
    /** Half-width of the compact torch base in uv space. */
    width: 0.38,
    /** Sideways lean of the torch tail in uv space (positive bends right). */
    wind: 0.16,
    /** Horizontal base anchor in uv space so wind-bent tips never clip the quad. */
    anchor: 0,
    /** Energy of the flame whip and turbulence, 0..2. */
    flicker: 1,
    /** Soft outer halo strength on glowing themes, 0..2. */
    bloom: 0.8,
    /** Per-play or per-vane phase offset, 0..1. */
    phase: 0,
    /** 1 draws the theme ink border around the outer silhouette; 0 keeps inner crossed vanes borderless in flat themes. */
    ink: 1,
    /** Scale of the inner core zone (0 leaves a smooth body for a separate core layer; 1 draws the full inner core). */
    coreSize: 1,
  },
  glsl: `float sminTorch(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float torchNoise(vec2 q, float u, float ph) {
  float t1 = fract(u);
  float t2 = fract(u + 0.5);
  float w1 = 0.5 - 0.5 * cos(6.2831853 * t1);
  float seed = fract(ph * 2.13 + PLAY * 0.83) * 23.0;
  float n1 = fbm(vec2(q.x * 2.8, q.y * 2.5 - t1 * 3.8) + vec2(seed, 3.7));
  float n2 = fbm(vec2(q.x * 2.8, q.y * 2.5 - t2 * 3.8) + vec2(seed + 7.4, 15.2));
  return mix(n1, n2, 1.0 - w1);
}

vec4 shape(vec2 uv) {
  if (p_tall <= 0.02) return vec4(0.0);
  float flk = clamp(p_flicker, 0.0, 2.0);
  float hScale = clamp(p_tall, 0.0, 1.2);
  float wSink = sqrt(clamp(hScale, 0.0, 1.0));
  float wBase = clamp(p_width, 0.14, 0.65) * wSink;
  float ph = (p_phase + PLAY) * 6.2831853;
  vec2 p = vec2(uv.x - p_anchor, uv.y);

  // Generous top and bottom margin inside uv -1..1 so the whipping tip and halo never clip the quad border.
  float base = -0.74;
  float hMax = (1.28 + 0.105 * flk * sin(6.2831853 * U + ph) + 0.048 * flk * sin(12.5663706 * U + ph * 1.9)) * hScale;
  float h = clamp((p.y - base) / max(hMax, 0.05), 0.0, 1.35);

  // Energetic whipping centreline: tight near the torch head, curving gracefully with wind and gusts higher up.
  float lean = p_wind * pow(h, 1.55) * 0.68;
  float whip = flk * (
    0.105 * sin(6.2831853 * U - h * 5.8 + ph) +
    0.05 * sin(12.5663706 * U - h * 10.4 + ph * 1.7)
  ) * smoothstep(0.06, 0.4, h);
  float xc = lean + whip;

  // Compact cupped rounded base swelling slightly then tapering into an agile whipping tip.
  float rx = max(wBase, 0.03);
  float capR = min(rx * 0.8, hMax * 0.24);
  float yCap = base + capR;
  float dBody;
  if (p.y < yCap) {
    float dy = (yCap - p.y) / max(capR, 0.02);
    float qx = abs(p.x - xc) / rx;
    dBody = (length(vec2(qx, dy)) - 1.0) * rx;
  } else {
    float hu = clamp((p.y - yCap) / max(hMax - capR, 0.04), 0.0, 1.25);
    float swell = 1.0 + 0.1 * sin(3.14159265 * clamp(hu * 2.2, 0.0, 1.0));
    float profile = swell * pow(clamp(1.0 - hu, 0.0, 1.0), 0.82);
    dBody = max((abs(p.x - xc) / rx - profile) * rx, p.y - (base + hMax));
  }

  float turb = torchNoise(vec2((p.x - lean * 0.8) / max(wBase * 1.5, 0.25), h), U, p_phase);
  float d = dBody - (turb - 0.47) * (0.095 + 0.14 * flk) * smoothstep(0.12, 0.84, h) * wSink;

  // Snapping flame licks detaching at the torch tail each cycle, comfortably inside quad height.
  for (int i = 0; i < 2; i += 1) {
    float off = float(i) * 0.5;
    float wu = fract(U + p_phase + off);
    float wh = (0.84 + 0.46 * wu) * hScale;
    float wLean = p_wind * pow(clamp(wh / max(hMax, 0.1), 0.0, 1.2), 1.5) * 0.62;
    float wx = wLean + (i == 0 ? 0.08 : -0.07) * wBase * sin(6.2831853 * wu * 2.0 + ph + off * 3.1);
    float wr = 0.074 * sin(3.14159265 * wu) * sqrt(max(wBase * 2.0, 0.1)) * clamp(flk, 0.35, 1.4) * hScale;
    float dw = length(vec2((p.x - wx) * 1.5, p.y - (base + wh))) - max(wr, 0.001);
    if (wr > 0.012) d = sminTorch(d, dw, 0.032 * wSink);
  }

  // Hot flickering inner heart seated at the bottom half of the torch flame.
  float coreH = 0.66 * hMax;
  float hc = clamp((p.y - base) / max(coreH, 0.04), 0.0, 1.3);
  float coreW = wBase * 0.6 * pow(clamp(1.0 - hc, 0.0, 1.0), 0.62) * smoothstep(-0.04, 0.12, hc);
  float dCore = max(abs(p.x - xc * 0.6) - coreW, max(base + 0.02 - p.y, p.y - (base + coreH)));
  dCore -= (turb - 0.5) * 0.048 * smoothstep(0.1, 0.7, hc) * wSink;

  float bodyMask = fillw(d, 0.48);
  float tipMix = smoothstep(0.28, 0.84, h);
  float rimMix = smoothstep(-0.15 * max(wBase * 2.0, 0.2), -0.015, d);
  float edgeBlend = clamp(EDGE * 1.4, 0.0, 1.0);
  float coreBand = p_coreSize <= 0.01 ? 0.0 : mix(step(dCore, 0.0), 1.0 - smoothstep(-0.07, 0.05, dCore), edgeBlend);
  float outerBand = mix(step(0.4, max(tipMix, rimMix * 0.86)), clamp(max(tipMix * 0.94, rimMix * 0.76), 0.0, 1.0), edgeBlend);

  vec3 rgb = mix(c1, c2, outerBand);
  rgb = mix(rgb, c0, coreBand);

  float borderFade = smoothstep(1.0, 0.8, max(abs(uv.x), abs(uv.y)));
  float glowA = EDGE * 0.46 * p_bloom * halo(max(d, 0.0), 0.18) * borderFade;
  float alpha = max(bodyMask, glowA);
  vec3 bodyRgb = mix(rgb, inked(rgb, d), clamp(p_ink, 0.0, 1.0));
  vec3 haloRgb = mix(c1, c2, tipMix);
  vec3 finalRgb = mix(haloRgb, bodyRgb, bodyMask);
  return vec4(finalRgb, alpha);
}`,
});
