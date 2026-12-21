import { defineShape } from '../core/define.ts';

// A rounded wall mirror: beveled frame around a sheet of glass with a broad diagonal reflection band.
// c0, c1, c2 are the layer's three colours: the frame and deep glass, the bright glass, and the sheen.
export const cornerMirror = defineShape({
  name: 'corner-mirror',
  about: 'A rounded rectangular mirror with a beveled frame, a diagonal reflection band and a corner that catches light.',
  params: { rim: 0.12, shift: 0.05, lit: 0 },
  glsl: `float cpBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float d = cpBox(uv, vec2(0.92, 0.92), 0.10);
  float inner = d + p_rim;
  float glassM = fillw(inner, 0.12);
  float frameM = fillw(d, 0.16);
  float gx = uv.x / 0.92;
  float gy = uv.y / 0.92;
  float g = smoothstep(-1.05, 1.05, gx * 0.62 + gy * 0.78);
  vec3 glass = mix(c0 * 0.62, c1, 0.14 + 0.62 * g);
  float band = gx * 0.72 - gy * 0.69 + p_shift;
  float broad = fillw(abs(band) - 0.14, 0.5);
  float lineA = fillw(abs(band + 0.215) - 0.026, 0.06);
  float lineB = fillw(abs(band - 0.2) - 0.016, 0.05);
  float fineA = fillw(abs(band + 0.43) - 0.012, 0.04);
  float fineB = fillw(abs(band - 0.44) - 0.011, 0.04);
  glass = mix(glass, c2, 0.68 * broad + 0.62 * lineA + 0.4 * lineB);
  glass = mix(glass, c1, 0.45 * fineA + 0.38 * fineB);
  vec2 corner = vec2(0.89, 0.89);
  float nearCorner = halo(length(uv - corner), 0.82);
  glass = mix(glass, c1, 0.62 * nearCorner * p_lit);
  glass = mix(glass, c2, 0.3 * halo(length(uv - corner), 0.54) * p_lit);
  float depth = clamp(-d / max(p_rim, 0.01), 0.0, 1.0);
  float ridge = fillw(abs(depth - 0.46) - 0.13, 0.24);
  float outerEdge = fillw(abs(depth - 0.16) - 0.05, 0.08);
  float innerEdge = fillw(0.84 - depth, 0.2);
  vec3 frame = mix(c0 * 0.68, c0, 0.55 + 0.45 * smoothstep(-0.9, 0.9, gx * 0.4 + gy * 0.9));
  frame = mix(frame, c1, 0.68 * ridge);
  frame = mix(frame, c2, 0.42 * outerEdge);
  frame = mix(frame, c0 * 0.5, 0.5 * innerEdge);
  frame = mix(frame, c1, 0.72 * p_lit * halo(length(uv - corner), 0.82));
  vec3 col = mix(frame, glass, glassM);
  col = mix(col, mix(c1, c2, 0.3), 0.35 * fillw(abs(inner + 0.012) - 0.016, 0.05));
  return vec4(inked(col, d), frameM);
}`,
});

// The light of the corner pulse reflected as a tapered streak running diagonally into the glass.
// The quad is centred on the corner, so a flat theme shrinking the layer shrinks it toward the corner.
export const cornerSheen = defineShape({
  name: 'corner-sheen',
  about: 'A tapered diagonal streak of light running from a corner into the glass.',
  params: { wid: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 v = -uv;
  float along = (v.x + v.y) * 0.70710678;
  float across = (v.x - v.y) * 0.70710678;
  float t = clamp(along, 0.0, 1.0);
  float taper = 1.0 - t;
  float w = p_wid * (0.22 + 0.78 * taper);
  float d = max(abs(across) - w, max(-along, along - 1.0));
  float body = fillw(d, max(0.12, p_wid * 0.7));
  float glow = EDGE * 0.5 * halo(max(d, 0.0), max(0.32, p_wid * 3.2));
  float heat = 1.0 - t;
  vec3 beam = mix(c2, c0, smoothstep(0.1, 0.95, heat));
  beam = mix(beam, c1, 0.45 * clamp(abs(across) / max(w, 1e-3), 0.0, 1.0));
  return vec4(beam, max(body, glow));
}`,
});

// The white pulse itself: an eight-point glint with a hot core and a soft halo.
// c0 is the hot core, c1 and c2 the coloured points and halo.
export const cornerPulse = defineShape({
  name: 'corner-pulse',
  about: 'An eight-point white glint with a hot centre and a soft halo.',
  params: { star: 0.88, core: 0.25 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = abs(uv);
  float d4 = sqrt(a.x * 0.88) + sqrt(a.y * 0.88) - p_star;
  vec2 b = abs(rot2(0.78539816) * uv);
  float dDiag = sqrt(b.x * 0.88) + sqrt(b.y * 0.88) - p_star * 0.56;
  float d = min(d4, dDiag);
  float rad = length(uv);
  float starA = fillw(d, 0.16);
  float haloA = EDGE * 0.62 * halo(rad, 0.98);
  vec3 starCol = mix(c1, c2, smoothstep(0.08, 0.85, rad));
  starCol = mix(starCol, c0, fillw(rad - p_core, 0.2));
  vec3 haloCol = mix(c2, c0, 0.5 * halo(rad, 0.72));
  vec3 col = mix(haloCol, inked(starCol, d), starA);
  return vec4(col, max(starA, haloA));
}`,
});
