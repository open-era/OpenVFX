import { defineShape } from '../core/define.ts';

// Shared row layout for the masks and their shadow: the faces stand side by side above the fan pivot.
// p is the shape's own plane: x in ASPECT units, y in half-height units; 0.4457 p units is one face unit.
const FACE_COMMON = `
float ovalS(vec2 p, vec2 r) { return (length(p / r) - 1.0) * min(r.x, r.y); }
vec2 faceCentre(float i, float count) {
  return vec2((i - (count - 1.0) * 0.5) * 1.0074, 0.0267);
}
float faceSilhouette(vec2 p, float count, float nod) {
  float d = 10.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    if (fi < count) {
      vec2 q = rot2(nod * (fi - (count - 1.0) * 0.5)) * (p - faceCentre(fi, count));
      vec2 t = q / 0.44574;
      float hair = min(ovalS(t - vec2(0.0, 0.14), vec2(1.10, 1.28)),
                       ovalS(vec2(abs(t.x) - 0.92, t.y + 0.18), vec2(0.30, 0.72)));
      float face = ovalS(t - vec2(0.0, 0.01), vec2(0.84, 1.08));
      d = min(d, min(hair, face) * 0.44574);
    }
  }
  return d;
}
`;

const FACE_PAINT = `
vec3 paintMask(vec2 q, out float dOut) {
  vec2 t = q / 0.44574;
  float hairD = min(ovalS(t - vec2(0.0, 0.14), vec2(1.10, 1.28)),
                    ovalS(vec2(abs(t.x) - 0.92, t.y + 0.18), vec2(0.30, 0.72)));
  float faceD = ovalS(t - vec2(0.0, 0.01), vec2(0.84, 1.08));
  float body = min(hairD, faceD);
  dOut = body * 0.44574;
  vec3 lineCol = mix(c1, c0, 0.12) * 0.22;
  vec3 hair = mix(c1, c0, 0.14 + 0.22 * smoothstep(-0.2, 1.1, t.y));
  float strands = abs(fract((t.y * 0.9 - abs(t.x) * 0.5) * 3.5) - 0.5);
  hair = mix(hair, c1 * 0.70, 0.55 * fillw(strands - 0.33, 0.07) * fillw(hairD, 0.20));
  vec3 rgb = hair;
  vec3 skin = mix(c0, c1, 0.08 + 0.17 * smoothstep(-0.9, 0.9, -t.x));
  float cheekD = ovalS(vec2(abs(t.x) - 0.50, t.y + 0.28), vec2(0.19, 0.12));
  skin = mix(skin, c2, 0.48 * fillw(cheekD, 0.14));
  float jewelD = abs(t.x) * 0.8 + abs(t.y - 0.70) - 0.085;
  skin = mix(skin, lineCol, fillw(jewelD - 0.038, 0.09));
  skin = mix(skin, c2, fillw(jewelD, 0.09));
  rgb = mix(rgb, skin, fillw(faceD, 0.14));
  float browD = max(abs(t.y - 0.33 - 0.32 * (abs(t.x) - 0.34)) - 0.044, abs(abs(t.x) - 0.34) - 0.17);
  rgb = mix(rgb, lineCol, fillw(browD, 0.06));
  vec2 ec = vec2(abs(t.x) - 0.34, t.y - 0.10);
  float eyeD = ovalS(ec, vec2(0.185, 0.105));
  rgb = mix(rgb, lineCol, fillw(eyeD, 0.07));
  vec2 ic = ec - vec2(0.012, -0.008);
  float irisD = length(ic) - 0.074;
  rgb = mix(rgb, c2, fillw(irisD, 0.07));
  float pupilD = length(ic) - 0.034;
  rgb = mix(rgb, lineCol, fillw(pupilD, 0.05));
  float glintD = length(ic - vec2(-0.027, 0.027)) - 0.016;
  rgb = mix(rgb, c0, fillw(glintD, 0.04));
  float lashD = max(abs(t.y - 0.10 - 0.10 * cos(clamp(ec.x / 0.185, -1.0, 1.0) * 1.45)) - 0.020, abs(ec.x) - 0.185);
  rgb = mix(rgb, lineCol, fillw(lashD, 0.05));
  float nx = t.x + 0.10 * (t.y + 0.24) * (t.y + 0.24) - 0.01;
  float noseD = max(abs(nx) - 0.024, max(-t.y - 0.40, t.y - 0.10));
  rgb = mix(rgb, lineCol, 0.78 * fillw(noseD, 0.05));
  float nostrilD = ovalS(t - vec2(0.015, -0.39), vec2(0.10, 0.042));
  rgb = mix(rgb, lineCol, 0.66 * fillw(nostrilD, 0.06));
  float lipD = ovalS(t - vec2(0.0, -0.645), vec2(0.225, 0.090));
  rgb = mix(rgb, c2, fillw(lipD, 0.07));
  float mouthD = max(abs(t.y + 0.642) - 0.018, abs(t.x) - 0.205);
  rgb = mix(rgb, lineCol, fillw(mouthD, 0.05));
  float lipHi = ovalS(t - vec2(0.0, -0.680), vec2(0.105, 0.030));
  rgb = mix(rgb, c0, 0.55 * fillw(lipHi, 0.05) * fillw(lipD, 0.07));
  rgb = mix(rgb, mix(c1, c0, 0.2) * 0.45, 0.35 * fillw(faceD, 0.10) * (1.0 - fillw(faceD + 0.09, 0.10)));
  return rgb;
}
`;

export const fanMasks = defineShape({
  name: 'folding-fan-masks',
  about: 'A row of paper masks with painted brows, jewelled foreheads and flushed cheeks.',
  params: { faces: 3, nod: 0 },
  glsl: `${FACE_COMMON}${FACE_PAINT}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float n = p_faces;
  float d = 10.0;
  vec3 rgb = c0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    if (fi < n) {
      vec2 q = rot2(p_nod * (fi - (n - 1.0) * 0.5)) * (p - faceCentre(fi, n));
      float fd;
      vec3 fc = paintMask(q, fd);
      rgb = mix(rgb, fc, fillw(fd, 0.16));
      d = min(d, fd);
    }
  }
  return vec4(inked(rgb, d * 2.4), fillw(d, 0.16));
}`,
});

export const fanVeil = defineShape({
  name: 'folding-fan-veil',
  about: 'Pleated fan shadow sweeping in wedge-shaped folds across a row of masks.',
  params: { faces: 3, nod: 0, pleats: 8, span: 2.5, open: 1, turn: 0, sweep: 0, shade: 0.72, flat: 0 },
  glsl: `${FACE_COMMON}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float cover = fillw(faceSilhouette(p, p_faces, p_nod), 0.16);
  vec2 q = p - vec2(0.0, -1.0074);
  float r = length(q);
  float ang = atan(q.x, q.y) - p_turn;
  float halfW = 0.66;
  float wedge = 1.0 - smoothstep(halfW - 0.18, halfW, abs(ang - p_sweep));
  float halfSpan = max(0.5 * p_span * clamp(p_open, 0.15, 1.0), 0.85);
  float P = max(round(p_pleats), 3.0);
  float f = ang * P / (2.0 * halfSpan);
  float wave = 0.5 + 0.5 * sin(f * 6.2831853);
  if (p_flat > 0.5) {
    // Flat styles have no see-through paint: lay the pleats down as opaque shadow bands.
    float band = smoothstep(0.44, 0.56, wave);
    float m = cover * wedge * band;
    if (PIXEL > 0.0) m = cover * step(0.5, wedge) * step(0.5, wave);
    vec3 shade = mix(c0, c1, 0.40) * (0.18 + 0.34 * p_shade);
    return vec4(shade, m);
  }
  float fall = 1.0 - smoothstep(1.0, 2.6, r);
  float stripe = smoothstep(0.10, 0.86, wave);
  float a = cover * wedge * stripe * p_shade * (0.75 + 0.25 * fall);
  vec3 tint = mix(c0, c1, 0.38) * 0.20;
  return vec4(tint, a);
}`,
});

export const foldingFan = defineShape({
  name: 'folding-fan-prop',
  about: 'An open pleated folding fan with guard sticks, rib tips and a riveted handle.',
  params: { pleats: 8, span: 2.5, open: 1, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  vec2 q = rot2(p_turn) * (p - vec2(0.0, -0.559));
  float r = length(q);
  float a = atan(q.x, q.y);
  float P = max(round(p_pleats), 3.0);
  float halfSpan = max(0.5 * p_span * clamp(p_open, 0.15, 1.0), 0.25);
  float R = 0.833;
  float rIn = 0.16;
  float stepA = 2.0 * halfSpan / P;
  float fold = (a + halfSpan) / stepA;
  float panel = floor(fold);
  float frac = fract(fold);
  float dLeaf = max(max(r - R, rIn - r), (abs(a) - halfSpan) * max(r, 0.2));
  float nb = floor(fold + 0.5);
  float delta = (fold - nb) * stepA;
  float ribW = mix(0.008, 0.016, clamp(r / R, 0.0, 1.0));
  float ribD = max(r * sin(abs(delta)) - ribW, max(r - R * 1.045, 0.025 - r));
  float gdelta = min(abs(a - halfSpan), abs(a + halfSpan));
  float guardD = max(r * sin(gdelta) - 0.032, r - R * 1.07);
  float pivotD = length(q) - 0.060;
  float handleD = max(abs(q.x) - 0.036, max(-q.y - 0.22, q.y - 0.0));
  float d = min(min(dLeaf, ribD), min(min(guardD, pivotD), handleD));
  vec3 sun = mix(c0, c2, 0.55 + 0.30 * smoothstep(0.0, 0.7, frac) * (0.6 + 0.4 * smoothstep(rIn, R, r)));
  vec3 panelShade = mix(c1, c0, 0.30 + 0.22 * frac);
  vec3 leaf = mod(panel, 2.0) < 0.5 ? sun : panelShade;
  float creaseD = r * sin(min(frac, 1.0 - frac) * stepA) - 0.010;
  leaf = mix(leaf, c1 * 0.72, 0.55 * fillw(creaseD, 0.08) * fillw(dLeaf, 0.25));
  float arc1 = abs(r - R * 0.80) - 0.020;
  float arc2 = abs(r - R * 0.55) - 0.016;
  leaf = mix(leaf, c2, 0.62 * fillw(min(arc1, arc2), 0.10) * fillw(dLeaf, 0.25));
  vec3 wood = mix(c1, c0, 0.14 + 0.26 * clamp(r / R, 0.0, 1.0));
  vec3 rgb = leaf;
  rgb = mix(rgb, wood, fillw(ribD, 0.08));
  rgb = mix(rgb, mix(c1, c0, 0.12), fillw(guardD, 0.10));
  rgb = mix(rgb, mix(c1, c0, 0.10), fillw(handleD, 0.10));
  rgb = mix(rgb, mix(c2, c0, 0.35), fillw(pivotD - 0.016, 0.08));
  rgb = mix(rgb, mix(c2, c1, 0.50), fillw(pivotD, 0.08));
  return vec4(inked(rgb, d * 2.6), fillw(d, 0.15));
}`,
});

export const fanFloorCast = defineShape({
  name: 'folding-fan-floor-cast',
  about: 'The pleated shadow of the folding fan spread across the floor.',
  params: { pleats: 8, span: 2.5, open: 1, turn: 0, shade: 0.72, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  vec2 q = rot2(p_turn) * (p - vec2(0.0, 0.172));
  float r = length(q);
  float a = atan(q.x, -q.y);
  float P = max(round(p_pleats), 3.0);
  float halfSpan = max(0.5 * p_span * clamp(p_open, 0.15, 1.0), 0.85);
  float R = 1.02;
  float edge = 1.0 - smoothstep(halfSpan - 0.11, halfSpan, abs(a));
  float radial = (1.0 - smoothstep(R - 0.11, R + 0.07, r)) * smoothstep(0.04, 0.20, r);
  float mask = edge * radial;
  float stepA = 2.0 * halfSpan / P;
  float f = (a + halfSpan) / stepA;
  float wave = 0.5 + 0.5 * sin(f * 6.2831853);
  float stripe = smoothstep(0.16, 0.84, wave);
  float nb = floor(f + 0.5);
  float delta = (f - nb) * stepA;
  float rib = 1.0 - smoothstep(0.0, 0.035, r * sin(abs(delta)) - 0.012);
  float pivot = 1.0 - smoothstep(0.05, 0.14, length(p - vec2(0.0, 0.172)));
  if (p_flat > 0.5) {
    // Opaque pleated blocks for flat styles.
    float band = smoothstep(0.44, 0.56, wave);
    float m = mask * max(band, 0.8 * rib);
    if (PIXEL > 0.0) m = step(0.5, edge * radial) * max(step(0.5, wave), step(0.6, rib));
    vec3 shade = mix(c0, c1, 0.42) * (0.20 + 0.32 * p_shade);
    return vec4(shade, max(m, step(0.5, pivot) * 0.9));
  }
  float aLeaf = mask * (0.30 + 0.54 * stripe + 0.16 * rib);
  vec3 tint = mix(c0, c1, 0.44) * 0.28;
  float alpha = max(aLeaf, pivot * 0.62) * p_shade;
  return vec4(tint, alpha);
}`,
});
