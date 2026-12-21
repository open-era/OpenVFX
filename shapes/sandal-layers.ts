// Shapes for signature.sandal-layers-apart: a stylised side-view sandal split into its stacked parts.
// Every layer is drawn in isotropic quad-height coordinates (p = uv * vec2(ASPECT, 1)) so outlines, pixel
// snapping and soft rims stay even around long silhouettes. Colours are always the layer's three roles.
import { defineShape } from '../core/define.ts';

const COMMON = `float sdRBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
float smin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float edgeFade(vec2 uv) {
  return (1.0 - smoothstep(0.90, 0.995, abs(uv.y))) * (1.0 - smoothstep(0.93, 0.995, abs(uv.x)));
}
`;

/**
 * The bottom rubber sole: a rounded chunky slab with a lifted toe, a bright wetted welt and top seam, and a
 * scalloped row of tread lugs cut along the bottom. c0 body, c1 welt and tread lugs, c2 seam highlight.
 */
export const sandalOutsole = defineShape({
  name: 'sandal-outsole',
  about: 'Side view of a chunky rubber outsole with a lifted toe, a top welt and a row of tread lugs along the bottom.',
  params: { lift: 0.30, lugs: 7 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float A = max(ASPECT, 0.5);
  float xn = p.x / A;
  float toe = smoothstep(-0.05, 0.86, xn);
  float qy = p.y - p_lift * toe;
  float dSlab = sdRBox(vec2(p.x, qy + 0.16), vec2(0.82 * A, 0.42), 0.28);
  float n = clamp(floor(p_lugs + 0.5), 2.0, 12.0);
  float span = 1.56 * A;
  float spacing = span / n;
  float cell = fract((p.x + span * 0.5) / spacing) - 0.5;
  float lx = abs(cell) * spacing;
  float lugR = min(0.30, spacing * 0.34);
  float dLug = sdRBox(vec2(lx, qy + 0.58), vec2(lugR, 0.20), 0.10);
  dLug = max(dLug, abs(p.x) - 0.78 * A);
  float d = min(dSlab, dLug);
  float welt = smoothstep(0.07, 0.13, qy);
  vec3 rgb = mix(c0, c1, welt);
  float capF = smoothstep(0.70, 0.80, xn);
  float capB = 1.0 - smoothstep(-0.82, -0.72, xn);
  rgb = mix(rgb, c1, max(capF, capB) * 0.85);
  float lw = max(0.045, 0.55 * PIXEL);
  float line = smoothstep(0.01, 0.035, qy) * (1.0 - smoothstep(0.035 + lw, 0.07 + lw, qy));
  rgb = mix(rgb, c2, line * 0.9);
  float lugBand = 1.0 - smoothstep(-0.56, -0.48, qy);
  rgb = mix(rgb, c1, lugBand);
  float cover = max(fill(d), EDGE * 0.45 * halo(max(d, 0.0), 0.16) * edgeFade(uv));
  return vec4(inked(rgb, d * 0.24), cover);
}`,
});

/**
 * The cushioned midsole: a thick rounded slab with the same lifted toe, a rolling accent stripe across its side
 * and a bright bevel along its top. c0 cushion body, c1 wavy side stripe, c2 top bevel highlight.
 */
export const sandalMidsole = defineShape({
  name: 'sandal-midsole',
  about: 'Side view of a thick cushion midsole with a lifted toe, a rolling side stripe and a bright top bevel.',
  params: { lift: 0.30, wave: 1 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float A = max(ASPECT, 0.5);
  float xn = p.x / A;
  float toe = smoothstep(-0.05, 0.86, xn);
  float qy = p.y - p_lift * toe;
  float d = sdRBox(vec2(p.x, qy + 0.05), vec2(0.79 * A, 0.40), 0.34);
  float w = -0.05 + p_wave * 0.13 * sin(xn * 5.0 + 0.6);
  float st = fillw(abs(qy - w) - 0.14, 0.22);
  float top = smoothstep(0.16, 0.24, qy);
  vec3 rgb = mix(c0, c1, st);
  rgb = mix(rgb, c2, top * 0.9);
  float cover = max(fill(d), EDGE * 0.42 * halo(max(d, 0.0), 0.16) * edgeFade(uv));
  return vec4(inked(rgb, d * 0.24), cover);
}`,
});

/**
 * The contoured footbed: a thin insole with a rounded heel cup lip, a bright rim and a dashed stitch line.
 * c0 bed surface, c1 raised rim and heel lip, c2 stitched dashes.
 */
export const sandalFootbed = defineShape({
  name: 'sandal-footbed',
  about: 'Side view of a thin contoured insole with a raised heel cup, bright rim and dashed stitching.',
  params: { lift: 0.22 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float A = max(ASPECT, 0.5);
  float xn = p.x / A;
  float toe = smoothstep(-0.05, 0.86, xn);
  float qy = p.y - p_lift * toe;
  float dSlab = sdRBox(vec2(p.x, qy + 0.02), vec2(0.80 * A, 0.28), 0.24);
  float dHeel = sdRBox(vec2(p.x + 0.66 * A, qy - 0.20), vec2(0.13 * A, 0.22), 0.18);
  float d = smin(dSlab, dHeel, 0.16);
  float rim = smoothstep(0.08, 0.14, qy);
  vec3 rgb = mix(c0, c1, rim);
  float m = fract(p.x * 0.68);
  float dash = smoothstep(0.0, 0.10, m) * (1.0 - smoothstep(0.42, 0.54, m));
  float lw = max(0.045, 0.5 * PIXEL);
  float stitch = (1.0 - smoothstep(lw * 0.5, lw, abs(qy + 0.05))) * dash;
  rgb = mix(rgb, c2, stitch * 0.95);
  float seam = 1.0 - smoothstep(0.012, 0.032, abs(qy + 0.20 + 0.03 * sin(xn * 5.0)));
  rgb = mix(rgb, c1, seam * 0.8);
  float cover = max(fill(d), EDGE * 0.40 * halo(max(d, 0.0), 0.16) * edgeFade(uv));
  return vec4(inked(rgb, d * 0.24), cover);
}`,
});

/**
 * The upper: a forefoot arch and a heel arch with round posts, a piping highlight along each band and a framed
 * buckle on the heel strap. c0 strap bands, c1 piping highlight, c2 buckle frame.
 */
export const sandalStraps = defineShape({
  name: 'sandal-straps',
  about: 'Two arched sandal straps with a piping highlight and a framed buckle on the heel strap.',
  params: { width: 0.23 },
  glsl: `${COMMON}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
float sdQuad(vec2 p, vec2 a, vec2 b, vec2 c) {
  float d = 1e5;
  vec2 prev = a;
  for (int i = 1; i <= 6; i++) {
    float t = float(i) / 6.0;
    vec2 q = mix(mix(a, b, t), mix(b, c, t), t);
    d = min(d, sdSeg(p, prev, q));
    prev = q;
  }
  return d;
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float hw = clamp(p_width, 0.08, 0.36);
  float dF = sdQuad(p, vec2(-0.02, -0.56), vec2(1.02, 0.90), vec2(2.06, -0.56));
  float dH = sdQuad(p, vec2(-2.16, -0.56), vec2(-1.47, 0.92), vec2(-0.78, -0.56));
  vec2 bc = vec2(-1.86, -0.052);
  float dB = sdRBox(p - bc, vec2(0.24, 0.30), 0.10);
  float dSlot = sdRBox(p - bc - vec2(0.03, 0.0), vec2(0.11, 0.05), 0.04);
  float d = min(min(dF - hw, dH - hw), dB);
  vec3 rgb = c0;
  float pipeW = max(0.028, 0.45 * PIXEL);
  float pipe = max(1.0 - smoothstep(pipeW * 0.6, pipeW, abs(dF - hw * 0.55)),
                   1.0 - smoothstep(pipeW * 0.6, pipeW, abs(dH - hw * 0.55)));
  rgb = mix(rgb, c1, pipe * 0.85);
  rgb = mix(rgb, c2, step(dB, 0.0));
  rgb = mix(rgb, c0, step(dSlot, 0.0));
  float cover = max(fill(d), EDGE * 0.50 * halo(max(d, 0.0), 0.10) * edgeFade(uv));
  return vec4(inked(rgb, d * 0.30), cover);
}`,
});
