// Shapes for screen.magnifier-halftone-focus:
// 1. halftonePatch: printed rounded card of halftone dots forming a comic starburst picture, soft and blurred outside the lens, magnified and crisp inside it.
// 2. magnifierGlass: glass sheen, inner bevel band, curved rim arc, oval window glint and travelling specular sweep.
// 3. magnifierRim: round metal bezel ring with shaded gradient, bright inner lip and travelling glint.
// 4. magnifierHandle: rounded cylindrical grip with a metal collar near the rim and a banded end cap.
// 5. magnifierFocusRing: contracting focus ring with bracket dashes and a dashed lock-flash ring.
import { defineShape } from '../core/define.ts';

const MH_SHARED = `
vec4 mhOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
float mhRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - max(b - vec2(r), vec2(0.0001));
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float mhFlat(float d) {
  if (PIXEL > 0.0) return step(d, 0.0);
  float aa = max(fwidth(d) * 0.35, 0.0005);
  return 1.0 - smoothstep(-aa, 0.0, d);
}
float mhTone(vec2 p, float turn, float picR) {
  vec2 t = rot2(-turn) * p / max(picR, 0.02);
  float rr = length(t);
  float ang = atan(t.y, t.x);
  float burstR = 0.68 + 0.22 * cos(6.0 * ang) + 0.04 * cos(12.0 * ang);
  float burst = 1.0 - smoothstep(burstR - 0.14, burstR + 0.06, rr);
  float hot = 1.0 - smoothstep(0.18, 0.30, rr);
  burst *= 1.0 - 0.92 * hot;
  float base = 0.34 + 0.26 * smoothstep(-0.95, 0.95, p.x * 0.74 - p.y * 0.68);
  float rays = smoothstep(0.84, 0.96, cos(6.0 * ang)) * smoothstep(0.95, 1.05, rr) * (1.0 - smoothstep(1.05, 1.20, rr));
  return clamp(max(base, burst * 0.96) + 0.38 * rays, 0.0, 1.0);
}
float mhDotSdf(vec2 p, float pitch, float angle, vec2 off, float turn, float picR, float radScale) {
  vec2 r = rot2(-angle) * (p + off);
  vec2 g = r / pitch;
  vec2 id = floor(g);
  vec2 f = fract(g) - 0.5;
  float dist = length(f) * pitch;
  vec2 center = rot2(angle) * ((id + 0.5) * pitch) - off;
  float tone = mhTone(center, turn, picR);
  float rad = pitch * mix(0.17, 0.42, tone) * radScale;
  return dist - rad;
}
`;

export const halftonePatch = defineShape({
  name: 'magnifier-halftone-patch',
  about:
    'A printed halftone card forming a comic starburst picture: soft blurred dots outside a round magnifying lens, ' +
    'the same dots magnified and brought into crisp focus inside it.',
  params: {
    lensR: 0.92,
    lensX: 0,
    lensY: 0,
    zoom: 1.9,
    dots: 11,
    angle: 0.73,
    focus: 1,
    blur: 0.6,
    offX: 0,
    offY: 0,
    turn: 0,
    picR: 0.21,
    swim: 0,
  },
  glsl: `${MH_SHARED}
vec4 shape(vec2 uv) {
  float dCard = mhRoundBox(uv, vec2(0.95), 0.10);
  float card = fill(dCard);
  if (card <= 0.001) return vec4(c0, 0.0);
  float flatMode = step(EDGE, 0.2);
  float pitch = 2.0 / max(1.0, floor(p_dots + 0.5));
  if (PIXEL > 0.0) {
    float stepPx = max(PIXEL * 2.0, 0.02);
    pitch = max(stepPx, floor(pitch / stepPx + 0.5) * stepPx);
  }
  vec2 off = vec2(p_offX, p_offY);
  float blur = clamp(p_blur, 0.0, 1.0);
  float focus = clamp(p_focus, 0.0, 1.0);
  float zoom = max(1.01, p_zoom);

  // Out-of-focus print outside the lens: smaller, softer and faded towards the paper.
  float dOut = mhDotSdf(uv, pitch, p_angle, off, p_turn, p_picR, mix(1.0, 0.72, blur));
  float covOut;
  if (flatMode > 0.5) {
    covOut = mhFlat(dOut) * mix(1.0, 0.90, blur);
  } else {
    float soft = pitch * (0.055 + 0.46 * blur);
    covOut = 1.0 - smoothstep(-soft, soft, dOut);
    covOut = clamp(covOut * mix(0.96, 0.76, blur) + 0.34 * blur * halo(max(dOut, 0.0), pitch * 1.05), 0.0, 1.0);
  }
  vec3 outCol = mix(c0, c1, covOut);

  // Inside the lens: dots magnified, swimming while out of focus, crisp accent dots at focus.
  vec2 L = vec2(p_lensX, p_lensY) / max(SIZE, vec2(1e-4));
  float rL = p_lensR / max(SIZE.x, 1e-4);
  float distL = length(uv - L);
  float inLens = flatMode > 0.5 ? step(distL, rL) : 1.0 - smoothstep(rL - 0.012, rL + 0.012, distL);
  vec2 qIn = L + (uv - L) / zoom;
  float sway = (1.0 - focus) * p_swim;
  qIn += vec2(sin(uv.y * 8.0 + T * 7.0), cos(uv.x * 7.0 - T * 6.0)) * (0.014 * sway);
  float dIn = mhDotSdf(qIn, pitch, p_angle, off, p_turn, p_picR, mix(0.68, 1.0, focus));
  float covIn;
  if (flatMode > 0.5) {
    covIn = mhFlat(dIn);
  } else {
    float softIn = pitch * mix(0.36, 0.016, focus);
    covIn = 1.0 - smoothstep(-softIn, softIn, dIn);
    covIn = clamp(covIn + 0.30 * focus * halo(max(dIn, 0.0), pitch * 0.6), 0.0, 1.0);
  }
  vec3 dotIn = mix(mix(c1, c0, 0.30), c2, smoothstep(0.0, 0.9, focus));
  vec3 inCol = mix(c0, dotIn, covIn);
  vec3 paint = mix(outCol, inCol, inLens);
  return vec4(inked(paint, dCard * 1.4), card);
}
`,
});

export const magnifierGlass = defineShape({
  name: 'magnifier-halftone-glass',
  about: 'Glass sheen and bevel inside a round magnifier: inner bevel band, rim arc, oval window glint and a travelling specular sweep.',
  params: { bevel: 0.075, sweep: 0, sweepAmt: 0, angle: 2.25 },
  glsl: `${MH_SHARED}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float R = 0.82;
  if (r > R + 0.03) return vec4(c0, 0.0);
  float soft = step(0.2, EDGE);
  vec2 ld = vec2(cos(p_angle), sin(p_angle));
  float side = dot(uv, ld) / max(r, 0.001);
  float inLens = fillw(r - R, 0.2);

  vec4 acc = vec4(0.0);
  if (soft > 0.5) {
    vec3 tint = mix(c1, c2, smoothstep(-0.7, 0.8, side));
    acc = vec4(tint, 0.05 * inLens);
  }

  // Inner bevel band hugging the rim.
  float b = clamp(p_bevel, 0.02, 0.30);
  float dBevel = r - (R - b * 0.5);
  float aBevel = stroke(dBevel, b * 0.5) * fillw(r - R, 0.2);
  vec3 bevelCol = mix(c1, c0, smoothstep(-0.45, 0.75, side));
  bevelCol = mix(bevelCol, c2, 0.28 * smoothstep(0.1, 1.0, -side));
  acc = mhOver(vec4(bevelCol, aBevel), acc);

  // Curved reflection arc in the lit upper sector.
  float dArc = r - R * 0.865;
  float arcFlat = step(0.45, side);
  float arcSoft = smoothstep(0.25, 0.72, side);
  float arcSector = mix(arcFlat, arcSoft, soft);
  float aArc = stroke(dArc, 0.032) * arcSector * inLens;
  acc = mhOver(vec4(mix(c1, c0, 0.6), aArc), acc);

  // Oval window glint.
  vec2 gq = rot2(-0.85) * (uv - vec2(-0.225, 0.255) * (R / 0.82));
  float dOval = length(gq * vec2(1.0, 2.15)) - 0.19;
  float aOval = fillw(dOval, 0.16) * inLens;
  acc = mhOver(vec4(inked(mix(c0, c1, 0.25), dOval * 1.6), aOval), acc);

  // Travelling specular sweep band.
  float sw = clamp(p_sweep, 0.0, 1.0);
  float amt = clamp(p_sweepAmt, 0.0, 1.0);
  vec2 sq = rot2(-0.72) * uv;
  float pos = mix(-1.05, 1.05, sw);
  float dSweep = abs(sq.x - pos) - mix(0.032, 0.13, soft);
  float aSweep = fillw(dSweep, 0.24) * amt * inLens;
  vec3 sweepCol = mix(c0, c1, 0.25 + 0.3 * smoothstep(-0.3, 0.3, sq.y));
  acc = mhOver(vec4(sweepCol, aSweep), acc);

  return acc;
}
`,
});

export const magnifierRim = defineShape({
  name: 'magnifier-halftone-rim',
  about: 'A round metal bezel ring with a lit-to-shaded gradient, a bright inner lip and a travelling glint.',
  params: { width: 0.098, angle: 2.25, glint: 0, glintAmt: 0 },
  glsl: `${MH_SHARED}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float R = 0.82;
  float w = clamp(p_width, 0.02, 0.34);
  float dr = r - R;
  float d = abs(dr) - 0.5 * w;
  float cov = stroke(dr, 0.5 * w);
  if (cov <= 0.001) return vec4(c0, 0.0);
  vec2 ld = vec2(cos(p_angle), sin(p_angle));
  float side = dot(uv, ld) / max(r, 0.001);
  vec3 metal = mix(c2, c0, smoothstep(-0.65, 0.65, side));
  float innerLip = smoothstep(0.05, 0.55, -dr / max(w, 0.001));
  metal = mix(metal, c1, 0.5 * innerLip * smoothstep(-0.4, 0.7, side));
  vec2 gd = vec2(cos(p_glint), sin(p_glint));
  float gl = pow(max(dot(uv, gd) / max(r, 0.001), 0.0), 14.0) * clamp(p_glintAmt, 0.0, 1.0);
  metal = mix(metal, c1, clamp(gl, 0.0, 1.0));
  return vec4(inked(metal, d * 1.55), cov);
}
`,
});

export const magnifierHandle = defineShape({
  name: 'magnifier-halftone-handle',
  about: 'A rounded magnifier grip with a metal collar near the rim and a banded end cap, shaded as a cylinder.',
  params: { collar: 0.58 },
  glsl: `${MH_SHARED}
vec4 shape(vec2 uv) {
  vec2 q = vec2(max(abs(uv.x) - 0.28, 0.0), uv.y);
  float d = length(q) - 0.64;
  float w = fillw(d, 0.35);
  if (w <= 0.001) return vec4(c0, 0.0);
  float cyl = smoothstep(-0.62, 0.62, uv.y / 0.64);
  vec3 body = mix(c0, c1, 0.14 + 0.42 * cyl);
  float collar = smoothstep(-0.74, -0.66, uv.x) * (1.0 - smoothstep(-0.38, -0.30, uv.x));
  float bandPos = mix(-0.02, 0.40, p_collar);
  float band = 1.0 - smoothstep(0.027, 0.040, abs(uv.x - bandPos));
  vec3 metal = mix(c2, c1, 0.25 + 0.45 * cyl);
  body = mix(body, metal, clamp(collar + band, 0.0, 1.0));
  body = mix(body, c1, 0.30 * smoothstep(0.22, 0.58, uv.y / 0.64) * (1.0 - collar));
  return vec4(inked(body, d * 0.42), w);
}
`,
});

export const magnifierFocusRing = defineShape({
  name: 'magnifier-halftone-focus-ring',
  about: 'A contracting focus ring with four diagonal bracket dashes and a dashed lock-flash ring that flares when the dots snap sharp.',
  params: { width: 0.05, spark: 0, flash: 0 },
  glsl: `${MH_SHARED}
vec4 shape(vec2 uv) {
  float r = length(uv);
  float R = 0.88;
  float w = clamp(p_width, 0.012, 0.12);
  float ang = atan(uv.y, uv.x);
  vec2 ld = vec2(cos(2.25), sin(2.25));
  float side = dot(uv, ld) / max(r, 0.001);
  float soft = step(0.2, EDGE);
  vec4 acc = vec4(0.0);

  float dRing = r - R;
  float aRing = stroke(dRing, 0.5 * w);
  vec3 ringCol = mix(c1, c0, smoothstep(-0.55, 0.65, side));
  acc = mhOver(vec4(ringCol, aRing), acc);

  float diag = mix(step(0.84, abs(sin(2.0 * ang))), smoothstep(0.76, 0.90, abs(sin(2.0 * ang))), soft);
  float dBracket = r - (R - 0.105);
  float aBracket = stroke(dBracket, 0.5 * w * 0.9) * diag;
  acc = mhOver(vec4(c2, aBracket), acc);

  float sp = clamp(p_spark, 0.0, 1.0);
  float fl = clamp(p_flash, 0.0, 1.0);
  if (sp > 0.01) {
    float spoke = mix(step(0.90, abs(cos(4.0 * ang))), smoothstep(0.82, 0.94, abs(cos(4.0 * ang))), soft);
    float dOuter = r - (R + 0.052 * sp);
    float aOuter = stroke(dOuter, 0.5 * w * 0.62) * spoke * sp;
    acc = mhOver(vec4(c0, aOuter), acc);
  }
  if (soft > 0.5 && fl > 0.01) {
    float glow = halo(abs(dRing) - 0.5 * w, 0.085) * fl * 0.30;
    acc = mhOver(vec4(c0, clamp(glow, 0.0, 1.0)), acc);
  }
  return acc;
}
`,
});
