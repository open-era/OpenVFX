import { defineShape } from '../core/define.ts';

/** The card: rounded card stock, an inset printed frame, a medallion, printed bars and a travelling sheen band. */
export const slipCard = defineShape({
  name: 'slip-card',
  about: 'A rounded paper card with a printed frame, medallion, text bars and a diagonal sheen band.',
  params: { halfW: 0.633, halfH: 0.878, round: 0.075, sheen: -2, sheenW: 0.17, sheenAmt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 hc = vec2(p_halfW, p_halfH);
  vec2 q = abs(uv) - hc + p_round;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - p_round;

  // Paper stock: bright face shaded toward the second colour at the bottom and outer edges.
  float fy = clamp((p_halfH - uv.y) / (2.0 * p_halfH), 0.0, 1.0);
  float fx = clamp(abs(uv.x) / p_halfW, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, 0.07 + 0.30 * fy * fy + 0.11 * fx * fx * fx);

  // Printed inner frame following the card's rounded corners.
  float inset = 0.088;
  float rr = p_round - inset * 0.72;
  vec2 qf = abs(uv) - (hc - inset) + rr;
  float df = length(max(qf, 0.0)) + min(max(qf.x, qf.y), 0.0) - rr;
  rgb = mix(rgb, c2, 0.95 * fillw(abs(df) - 0.024, 0.09));

  // Medallion: accent ring around a solid diamond.
  vec2 e = uv - vec2(0.0, 0.20);
  float r = length(e);
  rgb = mix(rgb, c2, 0.95 * fillw(abs(r - 0.250) - 0.038, 0.12));
  rgb = mix(rgb, c2, 0.95 * fillw(abs(e.x) + abs(e.y) - 0.150, 0.12));

  // Printed bars: an accent heading above the medallion and two lines below it.
  float bh = max(abs(uv.x) - 0.24, abs(uv.y - 0.60) - 0.034);
  float b1 = max(abs(uv.x) - 0.30, abs(uv.y + 0.34) - 0.032);
  float b2 = max(abs(uv.x) - 0.20, abs(uv.y + 0.47) - 0.028);
  rgb = mix(rgb, c2, 0.95 * fillw(bh, 0.08));
  rgb = mix(rgb, c1, 0.94 * fillw(min(b1, b2), 0.08));

  // Diagonal sheen band sweeping across the face.
  float s = uv.x * 0.78 - uv.y * 0.62;
  float band = smoothstep(p_sheenW, 0.0, abs(s - p_sheen));
  band *= band;
  rgb = mix(rgb, mix(c0, c2, 0.55), 0.95 * band * p_sheenAmt);

  return vec4(inked(rgb, d), fill(d));
}`,
});

/** The shadowed inner wall of the paper sleeve, seen through its thumb notch. */
export const slipInner = defineShape({
  name: 'slip-inner',
  about: 'The dark inner wall of a paper sleeve, shaded lighter toward its open mouth.',
  params: { halfW: 0.667, halfH: 0.889, round: 0.055 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 hc = vec2(p_halfW, p_halfH);
  vec2 q = abs(uv) - hc + p_round;
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - p_round;
  float fy = clamp((p_halfH - uv.y) / (2.0 * p_halfH), 0.0, 1.0);
  float fx = clamp(abs(uv.x) / p_halfW, 0.0, 1.0);
  vec3 rgb = mix(c1 * 0.26, c1 * 0.58, fy * fy);
  rgb = mix(rgb, c1 * 0.72, 0.35 * fx * fx);
  return vec4(inked(rgb, d), fill(d));
}`,
});

/** The wrapping: a paper sleeve with a folded lip, an overlap flap, a printed band and an open thumb notch. */
export const slipWrapper = defineShape({
  name: 'slip-wrapper',
  about: 'A paper sleeve with a folded lip, an overlap flap, a coloured band and a thumb notch cut into its mouth.',
  params: { halfW: 0.667, halfH: 0.889, round: 0.055, notch: 0.17, band: 0.18, lip: 0.075 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 hc = vec2(p_halfW, p_halfH);
  vec2 q = abs(uv) - hc + p_round;
  float top = p_halfH;
  // Thumb notch bitten out of the top edge so the card (or the dark sleeve inside) shows through.
  float notchD = length(uv - vec2(0.0, top)) - p_notch;
  float cut = p_notch - length(uv - vec2(0.0, top));
  float d = max(length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - p_round, cut);

  float fy = clamp((top - uv.y) / (2.0 * top), 0.0, 1.0);
  float fx = clamp(abs(uv.x) / p_halfW, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, 0.10 + 0.34 * fy * fy + 0.16 * fx * fx);

  // Outer flap overlapped on the left, with its crease and a lit edge.
  float seamX = -p_halfW * 0.44;
  float flap = step(uv.x, seamX);
  rgb = mix(rgb, mix(rgb, c1, 0.32), flap);
  rgb = mix(rgb, c1, 0.88 * fillw(abs(uv.x - seamX) - 0.010, 0.05));
  rgb = mix(rgb, c0, 0.70 * fillw(abs(uv.x - seamX + 0.042) - 0.008, 0.05));

  // Coloured band printed across the lower part, with a thin rule above it.
  float bandY = -top * 0.50;
  rgb = mix(rgb, c2, 0.94 * fillw(abs(uv.y - bandY) - p_band * 0.5, 0.10));
  rgb = mix(rgb, c2, 0.82 * fillw(abs(uv.y - (bandY + p_band * 0.5 + 0.052)) - 0.011, 0.05));

  // Folded lip at the mouth: lit strip with a crease shadow underneath.
  float lipD = (top - p_lip) - uv.y;
  rgb = mix(rgb, mix(c0, c2, 0.45), 0.82 * fillw(lipD, 0.06));
  rgb = mix(rgb, c1, 0.88 * fillw(abs(lipD - 0.010) - 0.010, 0.05));

  // Folded edge highlight ringed around the thumb notch.
  rgb = mix(rgb, mix(c0, c2, 0.25), 0.80 * fillw(abs(notchD - 0.050) - 0.012, 0.05));

  return vec4(inked(rgb, d), fill(d));
}`,
});
