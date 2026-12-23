// Shapes for teal paint bleeding into porous brick paving, lying on the floor:
// a staggered-brick paving patch with mortar joints, the paint stain soaking into the brick faces,
// the capillary wick creeping along the mortar joints ahead of it, and a glossy wet paint dollop.
import { defineShape } from '../core/define.ts';

/** Shared brick-course layout, brick-face relief shading and mortar groove for the ground shapes. */
const BRICK_COMMON = `
float brickInfo(vec2 q, out float edgeD, out vec2 grad) {
  vec2 off = vec2(fract(PLAY * 7.31), fract(PLAY * 3.17)) * vec2(p_brickLen, p_course);
  vec2 g = q + off;
  float row = floor(g.y / p_course);
  float jit = 0.5 * mod(row, 2.0) + 0.20 * (hash21(vec2(row * 2.7 + 4.1, 11.3 + PLAY * 7.0)) - 0.5);
  float cx = g.x / p_brickLen + jit;
  float col = floor(cx);
  vec2 f = vec2(cx - col, g.y / p_course - row);
  float dxL = f.x * p_brickLen;
  float dxR = (1.0 - f.x) * p_brickLen;
  float dyB = f.y * p_course;
  float dyT = (1.0 - f.y) * p_course;
  edgeD = min(min(dxL, dxR), min(dyB, dyT));
  grad = min(dxL, dxR) < min(dyB, dyT)
    ? vec2(dxL < dxR ? 1.0 : -1.0, 0.0)
    : vec2(0.0, dyB < dyT ? 1.0 : -1.0);
  return hash21(vec2(col * 1.93 + 3.0, row * 3.17 + 7.0) + PLAY * 5.0);
}

float mortarTone(vec2 q, float edgeD) {
  float mHalf = p_mortar * 0.5;
  return 0.46 + 0.18 * smoothstep(0.0, mHalf, edgeD) + (vnoise(q * 14.0 + 6.2) - 0.5) * 0.14;
}

vec3 brickLook(vec2 q, vec3 brick, vec3 mortar, out float edgeD, out float bh, out float faceTone) {
  vec2 grad;
  bh = brickInfo(q, edgeD, grad);
  float mHalf = p_mortar * 0.5;
  float jm = fillw(edgeD - mHalf, 0.06);
  float tone = 0.80 + 0.34 * bh;
  float pore = smoothstep(0.60, 0.82, vnoise(q * 19.0 + vec2(bh * 23.0, PLAY * 9.0)));
  float grain = (vnoise(q * 8.0 + vec2(3.1, bh * 4.0)) - 0.5) * 0.16
              + (vnoise(q * 33.0 + bh * 5.0) - 0.5) * 0.08;
  float b = clamp((edgeD - mHalf) / 0.085, 0.0, 1.0);
  float bm = b * (1.0 - b) * 4.0;
  float lit = dot(grad, normalize(vec2(-0.52, 0.85))) * bm * p_relief;
  float shade = (1.0 + max(lit, 0.0) * 0.55) * (1.0 - max(-lit, 0.0) * 0.42);
  faceTone = (tone + grain - 0.24 * pore) * shade;
  vec3 fc = brick * faceTone;
  vec3 mc = mortar * mortarTone(q, edgeD);
  return mix(fc, mc, jm);
}
`;

/**
 * A patch of staggered brick paving with recessed mortar joints, porous faces and lit bevels.
 * c0 brick face, c1 mortar, c2 unused.
 */
export const brickPaving = defineShape({
  name: 'brick-paving',
  about: 'A patch of staggered brick paving with mortar joints, porous brick faces and lit bevels, lying on the floor. c0 brick, c1 mortar.',
  params: { brickLen: 0.62, course: 0.32, mortar: 0.072, relief: 1, erode: 0, edgeNoise: 0.38 },
  glsl: `${BRICK_COMMON}
vec4 shape(vec2 uv) {
  float er = clamp(p_erode, 0.0, 1.0);
  if (er >= 1.0) return vec4(0.0);
  vec2 q = uv * SIZE;
  vec2 b = max(SIZE - vec2(0.10, 0.09), vec2(0.2));
  vec2 dd = abs(q) - b;
  float sd = length(max(dd, 0.0)) + min(max(dd.x, dd.y), 0.0);
  float en = vnoise(q * 2.6 + vec2(PLAY * 8.0, 1.9)) - 0.5;
  float cov = fillw(sd + en * 0.10 * p_edgeNoise, 0.28);
  float edgeD; float bh; float faceTone;
  vec3 col = brickLook(q, c0, c1, edgeD, bh, faceTone);
  col *= 1.0 - 0.26 * (1.0 - smoothstep(0.0, 0.055, abs(sd + 0.025)));
  float dis = fbm(q * 4.2 + vec2(PLAY * 11.0, PLAY * 5.0));
  float keep = fillw(er * 1.18 - dis, 0.22);
  return vec4(col, cov * keep);
}`,
});

/**
 * The spreading paint stain soaking into the porous bricks: an irregular wet front, capillary soak from the
 * joints inward scaled by each brick's own porosity, pore mottling and a tide line at the drying edge.
 * c0 pigment, c1 brick face, c2 mortar.
 */
export const paintStain = defineShape({
  name: 'paint-stain-brick',
  about: 'Paint spreading over porous brick paving: an irregular front, capillary soak from the joints inward per brick, pore mottling and a tide line. c0 paint, c1 brick, c2 mortar.',
  params: { brickLen: 0.62, course: 0.32, mortar: 0.072, relief: 1, radius: 1, porosity: 0.66, wick: 0.8, noise: 0.5, erode: 0 },
  glsl: `${BRICK_COMMON}
vec4 shape(vec2 uv) {
  float er = clamp(p_erode, 0.0, 1.0);
  if (er >= 1.0) return vec4(0.0);
  vec2 q = uv * SIZE;
  float edgeD; float bh; float faceTone;
  vec3 base = brickLook(q, c1, c2, edgeD, bh, faceTone);
  float mHalf = p_mortar * 0.5;
  float ph = PLAY * 6.2831853;
  float r = length(q);
  float F = max(p_radius, 0.0001);
  float w1 = fbm(q * 1.55 + vec2(ph, ph * 0.7)) - 0.5;
  float w2 = vnoise(q * 4.2 + vec2(5.1 + ph, 2.3)) - 0.5;
  float rn = r + (w1 * 0.72 + w2 * 0.22) * p_noise;
  float mainCov = fillw(rn - F, 0.14);
  float w3 = vnoise(q * 2.7 + vec2(ph * 1.9, 3.3)) - 0.5;
  float rn2 = r + (w3 * 0.55 + w2 * 0.24) * p_noise + (bh - 0.5) * 0.06;
  float Fs = F * (1.0 + 0.24 * p_wick) + 0.02 * p_wick;
  float edgeFront = fillw(rn2 - Fs, 0.11);
  float faceMask = 1.0 - fillw(edgeD - mHalf, 0.06);
  float depthIn = max(edgeD - mHalf, 0.0);
  float absorb = p_porosity * (0.22 + 0.95 * bh);
  float soakLen = 0.02 + 0.30 * absorb;
  float finger = 0.35 + 1.25 * vnoise(q * 11.0 + vec2(bh * 29.0, ph));
  float soak = edgeFront * faceMask * (1.0 - smoothstep(0.0, soakLen * finger + 0.012, depthIn));
  // Capillary-filled pores speckling the porous bricks ahead of the stain.
  float Fp = F * (1.0 + 0.32 * p_wick) + 0.03 * p_wick;
  float rn3 = r + (w3 * 0.45 + w1 * 0.30) * p_noise + (bh - 0.5) * 0.08;
  float poreFront = fillw(rn3 - Fp, 0.12);
  float porePts = smoothstep(0.70, 0.86, vnoise(q * 27.0 + vec2(bh * 19.0, ph * 0.8)));
  float poreCov = poreFront * faceMask * porePts * smoothstep(0.12, 0.5, bh);
  float mottle = 0.72 + 0.28 * vnoise(q * 8.0 + vec2(ph, 3.7));
  float poreFill = smoothstep(0.52, 0.78, vnoise(q * 22.0 + vec2(bh * 31.0, ph * 0.6)));
  float tide = smoothstep(F * 0.86, F * 0.995, rn) * mainCov;
  float mainS = mainCov * (0.60 + 0.26 * mottle + 0.12 * poreFill);
  float soakS = soak * (0.45 + 0.50 * bh) * (0.60 + 0.40 * poreFill);
  float strength = clamp(max(max(mainS, soakS), poreCov * 0.72), 0.0, 1.0);
  float deep = 1.0 - 0.18 * smoothstep(0.0, F, rn);
  float kin = clamp(0.55 + 0.36 * clamp(faceTone, 0.0, 1.6) + 0.14 * mottle + 0.08 * poreFill, 0.0, 1.18) * deep;
  vec3 pig = c0 * kin;
  pig *= mix(1.0, 0.62, tide);
  vec3 col = mix(base, pig, strength);
  float cov = max(max(mainCov, soak), poreCov);
  float dis = fbm(q * 4.2 + vec2(PLAY * 11.0, PLAY * 5.0));
  float keep = fillw(er * 1.18 - dis, 0.22);
  return vec4(col, cov * keep);
}`,
});

/**
 * Capillary wicking along the mortar network ahead of the main stain: pigment runs down the grooves,
 * tapering to a hair at the advancing front and mottled along each joint.
 * c0 pigment, c1 diluted pigment, c2 unused.
 */
export const mortarWick = defineShape({
  name: 'mortar-wick',
  about: 'Pigment creeping along mortar joints ahead of the main stain, tapering to a hair at its front and mottled along the grooves. c0 pigment, c1 diluted pigment.',
  params: { brickLen: 0.62, course: 0.32, mortar: 0.072, relief: 1, radius: 1.4, noise: 0.5, erode: 0 },
  glsl: `${BRICK_COMMON}
vec4 shape(vec2 uv) {
  float er = clamp(p_erode, 0.0, 1.0);
  if (er >= 1.0) return vec4(0.0);
  vec2 q = uv * SIZE;
  float edgeD; vec2 grad;
  float bh = brickInfo(q, edgeD, grad);
  float ph = PLAY * 6.2831853;
  float r = length(q);
  float Fm = max(p_radius, 0.0001);
  float n1 = vnoise(q * 3.3 + vec2(ph, 2.7)) - 0.5;
  float n2 = vnoise(q * 8.7 + vec2(4.1, ph * 1.3)) - 0.5;
  float rn = r + (n1 * 0.60 + n2 * 0.24) * p_noise + (bh - 0.5) * 0.10;
  float taper = clamp((Fm - rn) / Fm, 0.0, 1.0);
  float mHalf = p_mortar * 0.5;
  float lineW = mHalf * (0.25 + 0.75 * smoothstep(0.0, 0.5, taper));
  float joint = fillw(edgeD - lineW, 0.07);
  float dis = fbm(q * 4.2 + vec2(PLAY * 11.0, PLAY * 5.0));
  float keep = fillw(er * 1.18 - dis, 0.22);
  float mote = 0.55 + 0.45 * vnoise(q * 13.0 + vec2(bh * 17.0, ph));
  float tip = EDGE < 0.2 ? step(0.03, taper) : smoothstep(0.0, 0.05, taper);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.55, taper));
  col *= 0.85 + 0.18 * mote;
  return vec4(col, joint * keep * tip);
}`,
});

/**
 * A glossy wet dollop of paint pooled on the floor, used as the 2D fallback of the raised paint pool.
 * c0 paint, c1 deeper shade, c2 wet highlight.
 */
export const paintDollop = defineShape({
  name: 'paint-dollop',
  about: 'A glossy wet dollop of paint pooled on the ground with a lobed silhouette, a domed body and bright wet highlights. c0 paint, c1 deeper shade, c2 highlight.',
  params: { radius: 0.62, gloss: 0.85, wobble: 0.45, flare: 0.55, erode: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float er = clamp(p_erode, 0.0, 1.0);
  if (er >= 1.0) return vec4(0.0);
  vec2 q = uv * SIZE;
  float r = length(q);
  float a = atan(q.y, q.x);
  float ph = PLAY * 6.2831853;
  float R = max(p_radius, 0.02);
  float lobes = 0.10 * sin(a * 2.0 + ph) + 0.07 * sin(a * 3.0 - ph * 1.6) + 0.05 * sin(a * 5.0 + ph * 2.3);
  float n = (vnoise(q * 4.2 + vec2(ph, 1.3)) - 0.5) * p_wobble;
  float rr = r + n * 0.35 * R + lobes * R * 0.8;
  float d = rr - R;
  float cov = fillw(d, 0.22);
  float edge = smoothstep(R * 0.55, R, rr);
  vec3 col = mix(c0, c1, 0.18 + 0.55 * edge);
  col += c0 * (0.22 * (1.0 - edge));
  vec2 hq = (q - vec2(-0.24, 0.22) * R) / R;
  float spec = (1.0 - smoothstep(0.10, 0.46, length(hq * vec2(0.85, 1.5))));
  vec2 hq2 = (q - vec2(0.30, -0.26) * R) / R;
  float gleam = (1.0 - smoothstep(0.06, 0.26, length(hq2 * vec2(1.3, 0.7))));
  float sheen = (spec * 0.9 + gleam * 0.35) * clamp(p_gloss, 0.0, 1.0);
  col = mix(col, c2, clamp(sheen, 0.0, 0.92));
  float ring = smoothstep(0.86, 0.98, rr / R) * (1.0 - smoothstep(0.94, 1.02, rr / R));
  col = mix(col, c2, ring * p_flare * 0.55 * clamp(p_gloss, 0.0, 1.0));
  col = clamp(col, 0.0, 1.0);
  float dis = fbm(q * 4.2 + vec2(PLAY * 11.0, PLAY * 5.0));
  float keep = fillw(er * 1.18 - dis, 0.22);
  return vec4(col, cov * keep);
}`,
});
