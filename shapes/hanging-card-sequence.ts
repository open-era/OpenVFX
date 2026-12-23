import { defineShape } from '../core/define.ts';

/** A portrait card face with a border frame, inset line, central emblem, corner pips and a light bar that sweeps across when lit. */
export const hangingCard = defineShape({
  name: 'hanging-card-sequence',
  about: 'A hanging card face with frame, inset border, emblem, corner pips, sheen and a flash light sweep.',
  params: { lit: 0, shine: -1, suit: 0 },
  glsl: `float cardDiamond(vec2 p, float ax, float ay) {
  vec2 q = abs(p);
  return (q.x / ax + q.y / ay - 1.0) / length(vec2(1.0 / ax, 1.0 / ay));
}
vec4 shape(vec2 uv) {
  float A = ASPECT;
  vec2 q = vec2(uv.x * A, uv.y);
  float hx = A * 0.96;
  float hy = 0.96;
  float rad = 0.14;
  vec2 dq = abs(q) - vec2(hx - rad, hy - rad);
  float sdf = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - rad;
  float lit = clamp(p_lit, 0.0, 1.0);
  float v = uv.y * 0.5 + 0.5;
  vec3 field = mix(c1 * 0.70, c0, 0.32 + 0.52 * v);
  vec2 lat = vec2(q.x + q.y * 0.62, q.x - q.y * 0.62);
  float lattice = abs(fract(lat.x * 4.2 + 0.5) - 0.5) * abs(fract(lat.y * 4.2 + 0.5) - 0.5);
  field *= 0.94 + 0.12 * smoothstep(0.0, 0.16, lattice);
  // A flash lifts the field toward the main colour and a touch of hot light, keeping it a colour rather than white.
  field = mix(field, mix(c0, c2, 0.16), 0.42 * lit);
  field = mix(field, c2, 0.08 * lit * lit);
  float face = sdf + 0.105;
  float frameD = abs(sdf + 0.052) - 0.030;
  vec3 frameCol = mix(c1, c0, 0.35);
  frameCol = mix(frameCol, c2, 0.25 + 0.45 * lit);
  float insetD = abs(face + 0.016) - 0.016;
  vec3 insetCol = mix(c1, c2, 0.25 + 0.65 * lit);
  float emblem;
  if (p_suit < 0.5) {
    float outer = abs(cardDiamond(q, 0.30, 0.37)) - 0.036;
    float heart = cardDiamond(q, 0.135, 0.17);
    emblem = min(outer, heart);
  } else if (p_suit < 1.5) {
    float outer = abs(length(q) - 0.27) - 0.036;
    float heart = length(q) - 0.10;
    emblem = min(outer, heart);
  } else {
    float ang = atan(q.y + 1e-5, q.x);
    float edge = 0.36 * (0.30 + 0.70 * pow(abs(cos(2.0 * ang)), 3.0));
    emblem = length(q) - edge;
  }
  vec2 pip = vec2(A - 0.30, 0.70);
  float pips = min(
    min(length(q - vec2(pip.x, pip.y)), length(q + vec2(pip.x, pip.y))),
    min(length(q - vec2(pip.x, -pip.y)), length(q + vec2(pip.x, -pip.y)))
  ) - 0.044;
  float detail = min(emblem, pips);
  vec3 emblemCol = mix(c2, c0, 0.18);
  emblemCol = mix(emblemCol, c2, 0.35 * lit);
  vec3 col = field;
  col = mix(col, frameCol, fillw(frameD, 0.09));
  col = mix(col, insetCol, fillw(insetD, 0.06));
  col = mix(col, emblemCol, fillw(detail, 0.16));
  if (p_shine >= 0.0) {
    float bandX = mix(-0.95, 0.95, clamp(p_shine, 0.0, 1.0));
    float s = q.x + q.y * 0.36;
    float band = exp(-pow(abs((s - bandX) / 0.16), 2.0));
    col = mix(col, c0, 0.55 * band * (0.35 + 0.65 * lit));
    col = mix(col, c2, 0.58 * band * lit);
  }
  col = mix(col, c2, 0.10 * lit * lit);
  float cov = fill(sdf);
  return vec4(inked(col, sdf), cov);
}`,
});

/** A rounded plate behind a lit card: a soft halo in smooth styles and a crisp bright backing in flat ones. */
export const cardHalo = defineShape({
  name: 'hanging-card-halo',
  about: 'A rounded backing glow that follows a card silhouette.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float A = ASPECT;
  vec2 q = vec2(uv.x * A, uv.y);
  float rad = 0.16;
  vec2 h = vec2(A * 0.86, 0.86);
  vec2 dq = abs(q) - (h - rad);
  float sdf = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - rad;
  float cov = fill(sdf);
  float haze = EDGE * 0.55 * halo(max(sdf, 0.0), 0.07);
  float a = max(cov, haze);
  float inner = clamp(1.0 - length(q / vec2(A, 1.0)), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.10, 0.85, inner));
  return vec4(col, a);
}`,
});

/** A rounded ripple ring echoing the card outline as a card lights up. */
export const cardRipple = defineShape({
  name: 'hanging-card-ripple',
  about: 'A rounded rectangular ring around a card that expands and thins.',
  params: { width: 0.13 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float A = ASPECT;
  vec2 q = vec2(uv.x * A, uv.y);
  float rad = 0.16;
  vec2 h = vec2(A * 0.72, 0.72);
  vec2 dq = abs(q) - (h - rad);
  float sdf = length(max(dq, 0.0)) + min(max(dq.x, dq.y), 0.0) - rad;
  float w = max(p_width, 0.004);
  float d = abs(sdf) - w * 0.5;
  float cov = fillw(d, 0.22 + w);
  float haze = EDGE * 0.55 * halo(max(d, 0.0), 0.05 + w * 0.25);
  float a = max(cov, haze);
  float across = clamp(0.5 + sdf / max(w, 0.001), 0.0, 1.0);
  vec3 ringCol = mix(c0, c1, across);
  ringCol = mix(ringCol, c2, 0.25 + 0.5 * (1.0 - across));
  float inkD = d * max(1.0, 0.11 / max(p_width, 1e-4));
  vec3 outCol = mix(mix(c0, c2, 0.65), inked(ringCol, inkD), clamp(cov / max(a, 0.001), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/** A four-point sparkle with a hot heart and two satellite flecks. */
export const cardGlint = defineShape({
  name: 'hanging-card-glint',
  about: 'A four-point star glint with a bright heart and two small satellite flecks.',
  params: { radius: 0.74 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float r = length(p);
  float ang = atan(p.y + 1e-5, p.x);
  float ray = abs(cos(2.0 * ang));
  float edge = p_radius * (0.13 + 0.87 * pow(ray, 5.0));
  float dStar = r - edge;
  float dCore = r - 0.20 * p_radius;
  float dSat = min(length(p - vec2(0.52, 0.46)) - 0.095, length(p + vec2(0.56, -0.34)) - 0.072);
  float d = min(min(dStar, dCore), dSat);
  vec3 col = mix(c0, c1, smoothstep(0.05, 0.85 * p_radius, r));
  col = mix(col, c2, 1.0 - smoothstep(0.0, 0.30 * p_radius, r));
  float cov = max(max(fillw(dStar, 0.22), fillw(dCore, 0.22)), fillw(dSat, 0.12));
  float haze = EDGE * 0.65 * halo(max(min(dStar, dCore), 0.0), 0.16 * p_radius + 0.05);
  float a = max(cov, haze);
  vec3 outCol = mix(mix(c0, c1, 0.25), inked(col, d * 1.3), clamp(cov / max(a, 0.001), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});
