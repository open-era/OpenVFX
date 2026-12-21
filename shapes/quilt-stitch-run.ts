// Shapes for arcane.quilt-stitch-run: a patchwork quilt seen from above, a wave of glowing running
// stitches chasing around its binding border, and the bright needle glints leading each front.
// Every colour comes from c0, c1 and c2; the shaders use short bounded loops and convert cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * Low-poly bevelled rounded-square cushion backing for the quilt in 3D space (right, away, height).
 * Spans [-1, 1] horizontally and [0, 0.11] in height; scaled by quilt half-width at draw time.
 */
export const quiltCushion: { readonly kind: 'custom'; readonly positions: readonly number[]; readonly indices: readonly number[] } = (() => {
  const cr = 0.04 / 0.72;
  const cornerSegs = 2;
  const ring2d: [number, number][] = [];
  const corners: [number, number, number][] = [
    [1 - cr, -(1 - cr), -Math.PI / 2],
    [1 - cr, 1 - cr, 0],
    [-(1 - cr), 1 - cr, Math.PI / 2],
    [-(1 - cr), -(1 - cr), Math.PI],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let j = 0; j <= cornerSegs; j++) {
      const a = a0 + (j / cornerSegs) * (Math.PI / 2);
      ring2d.push([cx + Math.cos(a) * cr, cy + Math.sin(a) * cr]);
    }
  }
  const n = ring2d.length;
  const levels: [number, number][] = [
    [0.945, 0],
    [0.985, 0.036],
    [0.985, 0.078],
    [0.96, 0.11],
  ];
  const positions: number[] = [];
  const indices: number[] = [];
  for (const [scale, z] of levels) {
    for (const [x, y] of ring2d) {
      positions.push(x * scale, y * scale, z);
    }
  }
  const botCenter = levels.length * n;
  const topCenter = botCenter + 1;
  positions.push(0, 0, 0, 0, 0, 0.11);
  for (let lv = 0; lv < levels.length - 1; lv++) {
    const a0 = lv * n;
    const b0 = (lv + 1) * n;
    for (let i = 0; i < n; i++) {
      const k = (i + 1) % n;
      indices.push(a0 + i, a0 + k, b0 + k, a0 + i, b0 + k, b0 + i);
    }
  }
  const top0 = (levels.length - 1) * n;
  for (let i = 0; i < n; i++) {
    const k = (i + 1) % n;
    indices.push(botCenter, k, i);
    indices.push(topCenter, top0 + i, top0 + k);
  }
  return { kind: 'custom', positions, indices };
})();

/**
 * A patchwork quilt seen from above: puffed fabric squares in the three layer colours, seam grooves between
 * them and a stitched binding border around the rounded square, with a faint soft halo in soft themes.
 * c0 and c1 and c2 are the three patch and binding cloth colours.
 */
export const quiltPatchwork = defineShape({
  name: 'quilt-patchwork',
  about: 'A patchwork quilt from above with puffed squares, seam grooves and a stitched binding border.',
  params: { patches: 4, margin: 0.098, puff: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2001, EDGE);
  float L = 0.72;
  float cr = 0.04;
  vec2 qv = abs(uv) - vec2(L - cr);
  float dOuter = length(max(qv, 0.0)) + min(max(qv.x, qv.y), 0.0) - cr;
  float body = fillw(dOuter, 0.10);
  float haloA = soft * 0.26 * halo(max(dOuter, 0.0), 0.10);
  if (body <= 0.001 && haloA <= 0.001) return vec4(c0, 0.0);

  float inside = max(-dOuter, 0.0);
  float m = clamp(p_margin, 0.015, 0.30);
  float inner = max(L - m, 0.12);
  vec2 p = (uv + inner) / (2.0 * inner);
  float n = clamp(floor(p_patches + 0.5), 2.0, 6.0);
  vec2 cellF = p * n;
  vec2 cell = floor(cellF);
  vec2 f = fract(cellF);
  float inPatch = step(abs(uv.x), inner) * step(abs(uv.y), inner);

  // Patchwork squares in the three cloth roles, with half-square triangles on some of them.
  float k = floor(PLAY * 3.0);
  float tone = mod(cell.x + 2.0 * cell.y + k, 3.0);
  vec3 pa = mix(c0, c1, step(0.5, tone));
  pa = mix(pa, c2, step(1.5, tone));
  float th = hash21(cell + vec2(11.3, 4.7) + k * 1.73);
  float tone2 = mod(tone + 1.0 + step(0.5, th), 3.0);
  vec3 pb = mix(c0, c1, step(0.5, tone2));
  pb = mix(pb, c2, step(1.5, tone2));
  float tri = step(0.52, th) * step(0.5, f.x + f.y);
  vec3 patchCol = mix(pa, pb, tri);
  patchCol *= 0.92 + 0.10 * hash21(cell + vec2(2.1, 9.3) + k);

  // Puffed fabric: each square darkens toward its seams as puff rises.
  float eDist = min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y));
  float edgeSh = smoothstep(0.0, 0.22, eDist);
  patchCol *= mix(1.0 - 0.30 * p_puff, 1.0, edgeSh);

  // Seam grooves between the squares.
  float cellUv = (2.0 * inner) / n;
  float dSeam = eDist * cellUv;
  float seamW = max(0.010, PIXEL * 0.85);
  float groove = fillw(dSeam - seamW, 0.04) * inPatch;
  patchCol *= 1.0 - 0.34 * groove;

  // Stitched binding border around the quilt: shaded band, centre fold and thin inner piping.
  vec3 bindCol = c2;
  bindCol *= 0.86 + 0.18 * clamp(inside / max(m, 0.001), 0.0, 1.0);
  float foldW = max(0.010, PIXEL * 0.7);
  float fold = 1.0 - smoothstep(0.0, foldW * 1.6, abs(inside - m * 0.5));
  bindCol *= 1.0 - 0.14 * fold;
  float pipeW = max(0.008, PIXEL * 0.6);
  float piping = fillw(abs(inside - m) - pipeW, 0.03);
  bindCol = mix(bindCol, c1, 0.42 * piping);

  vec3 col = mix(bindCol, patchCol, inPatch);
  return vec4(inked(col, dOuter), max(body, haloA));
}`,
});

/**
 * Running stitches around the quilt binding: each side carries a row of short rounded dashes. A wave of light
 * runs around the perimeter, brightening the dashes near its front and letting those behind fade back to plain
 * thread, with a soft glow around the lit stitches in soft themes.
 * c0 is plain thread, c1 a lit stitch and c2 the hot core of the glow.
 */
export const quiltStitchRun = defineShape({
  name: 'quilt-stitch-run',
  about: 'Running stitches around a quilt border, lit in a travelling wave with a soft glow.',
  params: { stitches: 6, length: 0.55, width: 0.05, fronts: 1, trail: 0.24, inset: 0.048, calm: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2001, EDGE);
  float L = 0.72;
  float inset = max(p_inset, 0.01);
  float dx = L - abs(uv.x);
  float dy = L - abs(uv.y);
  float vert = step(dx, dy);
  float side;
  float along;
  float perp;
  if (vert > 0.5) {
    float right = step(0.0, uv.x);
    side = mix(3.0, 1.0, right);
    along = mix((L - uv.y) / (2.0 * L), (uv.y + L) / (2.0 * L), right);
    perp = abs(uv.x) - (L - inset);
  } else {
    float top = step(0.0, uv.y);
    side = mix(0.0, 2.0, top);
    along = mix((uv.x + L) / (2.0 * L), (L - uv.x) / (2.0 * L), top);
    perp = abs(uv.y) - (L - inset);
  }

  // Running stitches: a row of dashes on each side, kept clear of the corners.
  float n = clamp(floor(p_stitches + 0.5), 2.0, 16.0);
  float g = clamp(inset / (2.0 * L) + 0.015, 0.02, 0.14);
  float ag = (along - g) / (1.0 - 2.0 * g);
  float inSide = step(0.0, ag) * step(ag, 1.0);
  float cellLen = (2.0 * L * (1.0 - 2.0 * g)) / n;
  float ac = (fract(ag * n) - 0.5) * cellLen;
  float hw = max(p_width * 0.5, PIXEL * 0.8);
  float hl = max(p_length * 0.5 * cellLen, PIXEL * 1.0);
  float rr = min(hw, hl) * 0.35;
  vec2 db = abs(vec2(ac, perp)) - vec2(max(hl - rr, 0.0), max(hw - rr, 0.0));
  float dd = length(max(db, 0.0)) + min(max(db.x, db.y), 0.0) - rr;

  // Keep the stitch bodies on the quilt silhouette, same rounded square as the quilt layer.
  float cr = 0.04;
  vec2 qc = abs(uv) - vec2(L - cr);
  float dQ = length(max(qc, 0.0)) + min(max(qc.x, qc.y), 0.0) - cr;
  float dash = fillw(dd, max(hw * 1.3, 0.03)) * inSide * fillw(dQ, 0.08);

  // The wave of light travelling around the perimeter; calm keeps every stitch softly breathing in place.
  float q = (side + along) * 0.25;
  float nf = clamp(floor(p_fronts + 0.5), 1.0, 4.0);
  float calm = step(0.5, p_calm);
  float behind = fract((U + p_phase - q) * nf);
  float litRun = exp(-behind / max(p_trail * nf, 0.02));
  float litCalm = 0.78 + 0.22 * sin(U * 12.56637);
  float lit = mix(litRun, litCalm, calm);
  float bright = smoothstep(0.02, 0.55, lit);

  float hGlow = soft * lit * 0.85 * halo(max(dd, 0.0), hw * 2.4 + 0.04) * inSide;
  float streak = soft * lit * 0.30 * halo(abs(perp), hw * 2.4 + 0.07)
    * inSide * smoothstep(0.0, 0.06, min(ag, 1.0 - ag));
  float haloA = max(hGlow, streak);
  float alpha = max(dash, haloA);
  if (alpha <= 0.001) return vec4(c0, 0.0);

  vec3 unlit = mix(c0, c2, 0.25) * 0.42;
  vec3 litCol = mix(c1, c2, bright);
  vec3 bodyCol = mix(unlit, litCol, bright);
  vec3 glowCol = mix(c1, c2, 0.64);
  vec3 col = mix(glowCol, bodyCol, clamp(dash / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(col, alpha);
}`,
});

/**
 * Bright four-point needle glints leading the stitch wave around the quilt border, one for each front.
 * In the calm version four glints rest at the side midpoints of the border.
 * c0 is accent, c1 is the hot core colour.
 */
export const quiltNeedles = defineShape({
  name: 'quilt-needles',
  about: 'Four-point needle glints leading the glowing stitch wave around a quilt border.',
  params: { fronts: 1, calm: 0, needle: 0.094, inset: 0.048, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2001, EDGE);
  float L = 0.72;
  float nf = clamp(floor(p_fronts + 0.5), 1.0, 4.0);
  float calm = step(0.5, p_calm);
  float inset = max(p_inset, 0.01);
  float size = max(p_needle, 0.02);
  float bestBody = 0.0;
  float bestCore = 0.0;
  float bestHalo = 0.0;
  for (int k = 0; k < 4; k++) {
    float fk = float(k);
    float am = mix(step(fk, nf - 0.5), 1.0, calm);
    float qF = mix(fract(U + p_phase - fk / nf), 0.125 + fk * 0.25, calm);
    float s = qF * 4.0;
    float sd = floor(s);
    float t = fract(s);
    vec2 pf;
    if (sd < 0.5) pf = vec2(-L + 2.0 * L * t, -(L - inset));
    else if (sd < 1.5) pf = vec2(L - inset, -L + 2.0 * L * t);
    else if (sd < 2.5) pf = vec2(L - 2.0 * L * t, L - inset);
    else pf = vec2(-(L - inset), L - 2.0 * L * t);
    vec2 d = uv - pf;
    vec2 ad = abs(d);
    // A pointed four-point sparkle: concave diamond with thin arms along both axes.
    float sp = pow(ad.x, 0.62) + pow(ad.y, 0.62) - pow(size, 0.62);
    float dstar = sp * size * 0.7;
    float body = fillw(dstar, size * 0.95) * am;
    float core = fillw(length(d) - size * 0.30, size * 0.5) * am;
    float hA = soft * 0.85 * halo(length(d), size * 1.8) * am;
    bestBody = max(bestBody, body);
    bestCore = max(bestCore, core);
    bestHalo = max(bestHalo, hA);
  }
  float a = max(max(bestBody, bestCore), bestHalo);
  if (a <= 0.001) return vec4(c0, 0.0);
  vec3 col = mix(c0, c1, max(bestCore, bestBody * 0.55));
  col = mix(col, c1, clamp(bestHalo * 0.8, 0.0, 1.0));
  return vec4(col, a);
}`,
});
