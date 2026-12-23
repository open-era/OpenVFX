// Custom shapes for ambient.mirror-echo-fade: an upright oval looking-glass, the banded ghost reflection it gives
// back, and the oval ripples pressed across its glass.
import { defineShape } from '../core/define.ts';

/** An upright oval looking glass with a bevelled frame, finial, foot, shaded pane and a sheen band gliding over it. */
export const mirrorGlass = defineShape({
  name: 'mirror-glass',
  about: 'An upright oval mirror on a small foot with a finial on top, a bevelled frame and a sheen band sweeping the pane.',
  params: { frame: 0.14, sheen: 0.55, sweep: -1.4, bloom: 1 },
  glsl: `float ovalSD(vec2 p, vec2 c, vec2 r) {
  vec2 q = abs(p - c) / r;
  return (pow(pow(q.x, 2.4) + pow(q.y, 2.4), 0.416667) - 1.0) * min(r.x, r.y);
}

float capsSD(vec2 p, vec2 a, vec2 b, float r) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h) - r;
}

vec4 shape(vec2 uv) {
  vec2 q = uv * 1.18;
  float frameW = max(p_frame, 0.05);
  vec2 c = vec2(0.0, 0.06);
  vec2 rad = vec2(0.6, 0.74);
  float dOval = ovalSD(q, c, rad);
  float dGlass = dOval + frameW;

  // Crown finial and stem above, tapered neck and pedestal foot below.
  float dFin = length(q - vec2(0.0, 0.91)) - 0.062;
  float dTopStem = capsSD(q, vec2(0.0, 0.78), vec2(0.0, 0.91), 0.038);
  float dBotNeck = capsSD(q, vec2(0.0, -0.66), vec2(0.0, -0.8), 0.05);
  float dFoot = capsSD(q, vec2(-0.21, -0.88), vec2(0.21, -0.88), 0.062);
  float dBody = min(min(dOval, dFin), min(min(dTopStem, dBotNeck), dFoot));

  float cover = fill(dBody);
  float pane = fill(dGlass);

  float bevel = clamp(dot(q, vec2(-0.58, 0.78)), -1.0, 1.0) * 0.5 + 0.5;
  float grain = fbm(q * 6.0 + vec2(2.3, 5.1));

  // Frame: c0 on the lit bevel, c1 in shade, c2 along the lip that hugs the glass.
  vec3 frameCol = mix(c1, c0, clamp(bevel * 0.8 + 0.2 * grain + 0.1 * smoothstep(-frameW, 0.0, -dOval), 0.0, 1.0));
  frameCol = mix(frameCol, c2, 0.66 * (1.0 - smoothstep(0.0, 0.034, abs(dGlass))) * (0.35 + 0.65 * bevel));
  frameCol = mix(frameCol, c1, 0.38 * smoothstep(-0.07, 0.0, dOval) * (1.0 - bevel));

  // Glass: deep c1 with a soft upper-left lift, a bright inner rim and the sweeping sheen band.
  vec3 glassCol = mix(c1, c0, 0.1 + 0.16 * bevel + 0.05 * grain);
  float rim = exp(-pow(abs(dGlass / 0.032), 2.0));
  glassCol = mix(glassCol, c2, rim * 0.72);
  float s = q.x * 0.72 + q.y * 0.52;
  float band = exp(-pow(abs((s - p_sweep) / 0.16), 2.0));
  float hot = exp(-pow(abs((s - p_sweep) / 0.05), 2.0));
  float echoBand = exp(-pow(abs((s - p_sweep - 0.42) / 0.2), 2.0));
  glassCol = mix(glassCol, c0, clamp(echoBand * p_sheen * 0.2, 0.0, 1.0));
  glassCol = mix(glassCol, c2, clamp(band * p_sheen * 0.85, 0.0, 1.0));
  glassCol = mix(glassCol, c0, clamp(hot * p_sheen * 0.55, 0.0, 1.0));

  vec3 col = mix(frameCol, glassCol, pane);
  float a = max(cover, EDGE * 0.55 * p_bloom * halo(max(dBody, 0.0), 0.12));
  return vec4(inked(col, dBody * 2.1), a);
}`,
});

/** A tall ghost of a reflection, its body streaked with glowing contour bands that echo outward. */
export const mirrorEcho = defineShape({
  name: 'mirror-echo',
  about: 'A tall banded ghost of a reflection that pulses with concentric echo contours.',
  params: { rings: 2.2, phase: 0, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * 1.75, uv.y);
  float r = length(p);
  float d = r - 0.84;
  float band = abs(fract(r * p_rings - p_phase) - 0.5) * 2.0;
  float line = (1.0 - smoothstep(0.0, 0.62, band));
  vec3 col = mix(c0, c1, smoothstep(0.05, 0.86, r));
  col = mix(col, c2, line * 0.82);
  col = mix(col, c0, exp(-r * r * 12.0) * 0.55);
  float a = max(fill(d), EDGE * 0.55 * p_bloom * halo(max(d, 0.0), 0.22));
  return vec4(inked(col, d * 1.6), a);
}`,
});

/** An oval ring pressed across a looking glass, spreading outward as a ripple. */
export const mirrorRipple = defineShape({
  name: 'mirror-ripple',
  about: 'An oval ring spreading outward across a looking-glass pane like a ripple in the glass.',
  params: { radius: 0.32, width: 0.12, bloom: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv * 1.18 - vec2(0.0, 0.06)) / vec2(0.6, 0.74);
  float r = pow(pow(q.x, 2.4) + pow(q.y, 2.4), 0.416667);
  float w = max(p_width, 1e-4);
  float d = abs(r - p_radius) - w * 0.5;
  float aCov = max(fill(d), EDGE * 0.55 * p_bloom * halo(max(d, 0.0), w * 1.6 + 0.03));
  float inkD = d * max(1.0, 0.1 / w);
  vec3 col = mix(c1, c0, clamp(d / w + 0.5, 0.0, 1.0));
  col = mix(col, c2, 0.6 * (1.0 - smoothstep(0.0, 0.55, abs(d / w))));
  return vec4(inked(col, inkD), aCov);
}`,
});
