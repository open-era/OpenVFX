import { defineShape } from '../core/define.ts';

/**
 * A summoning ring for the floor: two rings, radial ticks and twelve blocky capital letters spelling LETTERBLOCKS
 * around the annulus. Soft themes add a glow around the bands and the letters.
 */
export const alphabetRing = defineShape({
  name: 'alphabet-ring',
  about: 'A glowing floor circle with two rings, radial ticks and twelve blocky alphabet letters round it.',
  params: { radius: 0.8, width: 0.07, inner: 0.36, spin: 0, glow: 1, pulse: 0, ticks: 0.013, letters: 1 },
  thin: 'width',
  glsl: `vec4 overC(vec4 dst, vec4 src) {
  float a = src.a + dst.a * (1.0 - src.a);
  vec3 rgb = a > 1e-4 ? (src.rgb * src.a + dst.rgb * dst.a * (1.0 - src.a)) / a : vec3(0.0);
  return vec4(rgb, a);
}
uint ringGlyph(int i) {
  if (i == 0) return 0x1F84210u;
  if (i == 1) return 0x1F87A1Fu;
  if (i == 2) return 0x042109Fu;
  if (i == 3) return 0x042109Fu;
  if (i == 4) return 0x1F87A1Fu;
  if (i == 5) return 0x1197A3Eu;
  if (i == 6) return 0x1E8FA3Eu;
  if (i == 7) return 0x1F84210u;
  if (i == 8) return 0x0E8C62Eu;
  if (i == 9) return 0x0F8420Fu;
  if (i == 10) return 0x1197251u;
  if (i == 11) return 0x1E0BA0Fu;
  return 0u;
}
float cellLit(int idx, int col, int row) {
  if (col < 0 || col > 4 || row < 0 || row > 4) return 0.0;
  uint code = ringGlyph(idx);
  uint bit = (code >> uint(row * 5 + 4 - col)) & 1u;
  return float(bit);
}
float cellHalo(int idx, ivec2 ci, vec2 fr, int ox, int oy, float cw, float hr) {
  float l = cellLit(idx, ci.x + ox, ci.y + oy);
  return l * halo(length(fr - vec2(float(ox), float(oy))) * cw, hr);
}
vec4 shape(vec2 uv) {
  float TAU = 6.28318531;
  float r = length(uv);
  float ang = atan(uv.y, uv.x) - p_spin;
  float glowK = p_glow * (1.0 + 0.55 * p_pulse);
  vec4 outC = vec4(0.0);
  // Soft wash inside the circle (soft themes only).
  float dW = r - p_inner;
  outC = overC(outC, vec4(mix(c1, c2, 0.3), EDGE * 0.26 * glowK * halo(max(dW, 0.0), p_inner * 1.1)));
  // Outer band.
  float dOut = abs(r - p_radius) - p_width * 0.5;
  float aOut = fillw(dOut, 0.16);
  float haloOut = EDGE * 0.5 * glowK * halo(max(dOut, 0.0), p_width * (1.0 + 0.6 * p_pulse));
  vec3 colOut = inked(mix(c0, c1, clamp(0.5 + dOut / max(p_width, 1e-4), 0.0, 1.0) * 0.3), dOut * 14.0);
  outC = overC(outC, vec4(c1, haloOut));
  outC = overC(outC, vec4(colOut, aOut));
  // Inner ring.
  float wIn = p_width * 0.42;
  float dIn = abs(r - p_inner) - wIn * 0.5;
  float aIn = fillw(dIn, 0.14);
  outC = overC(outC, vec4(c2, EDGE * 0.38 * glowK * halo(max(dIn, 0.0), wIn * 2.4)));
  outC = overC(outC, vec4(inked(mix(c1, c0, 0.25), dIn * 22.0), aIn));
  // Radial ticks at the sector boundaries.
  float sec = TAU / 12.0;
  float a = mod(ang, TAU);
  float idxF = floor(a / sec);
  int idx = int(mod(idxF, 12.0));
  float rel = mod(a, sec) - sec * 0.5;
  float ray = abs(rel) * r;
  float band = smoothstep(p_inner + wIn + 0.01, p_inner + wIn + 0.05, r) * smoothstep(p_radius - p_width * 0.5 - 0.01, p_radius - p_width * 0.5 - 0.05, r);
  float aTick = fillw(ray - p_ticks, 0.3) * band;
  outC = overC(outC, vec4(mix(c1, c2, 0.35), aTick));
  // Blocky letters between the rings.
  float midR = mix(p_inner, p_radius, 0.5);
  float ann = max(0.08, p_radius - p_inner);
  float gw = ann * 0.32 * p_letters;
  float gh = gw;
  vec2 gp = vec2(-rel * r / gw, (r - midR) / gh);
  vec2 cellUv = vec2(gp.x * 0.5 + 0.5, 0.5 - gp.y * 0.5) * 5.0;
  ivec2 ci = ivec2(floor(cellUv));
  vec2 fr = fract(cellUv) - vec2(0.5);
  float cw = 2.0 * gw / 5.0;
  float lit = cellLit(idx, ci.x, ci.y);
  float inside = step(0.0, float(ci.x)) * step(float(ci.x), 4.0) * step(0.0, float(ci.y)) * step(float(ci.y), 4.0);
  float dCell = (max(abs(fr.x), abs(fr.y)) - 0.37) * cw;
  float aLetter = fillw(dCell, 0.5) * lit * inside;
  float haloR = cw * 1.6;
  float hsum = 0.0;
  hsum += cellHalo(idx, ci, fr, -1, -1, cw, haloR);
  hsum += cellHalo(idx, ci, fr, 0, -1, cw, haloR);
  hsum += cellHalo(idx, ci, fr, 1, -1, cw, haloR);
  hsum += cellHalo(idx, ci, fr, -1, 0, cw, haloR);
  hsum += cellHalo(idx, ci, fr, 0, 0, cw, haloR);
  hsum += cellHalo(idx, ci, fr, 1, 0, cw, haloR);
  hsum += cellHalo(idx, ci, fr, -1, 1, cw, haloR);
  hsum += cellHalo(idx, ci, fr, 0, 1, cw, haloR);
  hsum += cellHalo(idx, ci, fr, 1, 1, cw, haloR);
  outC = overC(outC, vec4(c2, EDGE * 0.5 * glowK * clamp(hsum, 0.0, 1.0)));
  outC = overC(outC, vec4(inked(c2, dCell * 6.0), aLetter));
  return outC;
}`,
});

/** A square letter block for hosts that draw no meshes: a bevelled glowing tile with a five-by-five letter. */
export const letterBlock = defineShape({
  name: 'letter-block',
  about: 'A glowing bevelled square block with a blocky five-by-five letter on its face.',
  params: { r0: 31, r1: 31, r2: 31, r3: 31, r4: 31, glow: 0.8 },
  glsl: `float rowBits(float row) {
  if (row < 0.5) return p_r0;
  if (row < 1.5) return p_r1;
  if (row < 2.5) return p_r2;
  if (row < 3.5) return p_r3;
  return p_r4;
}
vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.72);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.12;
  float aBody = fill(d);
  vec2 q2 = abs(uv) - vec2(0.55);
  float d2 = length(max(q2, 0.0)) + min(max(q2.x, q2.y), 0.0) - 0.10;
  float inset = fillw(d2, 0.5);
  vec3 body = mix(c1, c0, inset);
  vec3 col = inked(body, d);
  vec2 g = uv / 0.5;
  vec2 cell = vec2(g.x * 0.5 + 0.5, 0.5 - g.y * 0.5) * 5.0;
  float colI = floor(cell.x);
  float rowI = floor(cell.y);
  float inside = step(0.0, colI) * step(colI, 4.0) * step(0.0, rowI) * step(rowI, 4.0);
  float mask = rowBits(clamp(rowI, 0.0, 4.0));
  float bit = mod(floor(mask / exp2(4.0 - clamp(colI, 0.0, 4.0)) + 0.0001), 2.0);
  vec2 fr = fract(cell) - 0.5;
  float cw = 2.0 * 0.5 / 5.0;
  float dCell = (max(abs(fr.x), abs(fr.y)) - 0.38) * cw;
  float aLetter = fillw(dCell, 0.5) * bit * inside;
  col = mix(col, c2, aLetter);
  float aHalo = EDGE * p_glow * halo(max(d, 0.0), 0.18);
  float a = max(aBody, aHalo);
  return vec4(mix(c2, col, aBody), a);
}`,
});
