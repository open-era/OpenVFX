import { defineShape } from '../core/index.ts';

// One hanging sheer cloth drawn in shared cloth coordinates so its panels, folds and weave overlay align:
//   layer 0: the sheer drape body, folds shaded between primary and secondary with a faint woven grain,
//   layer 1: the warp and weft threads plus the loose frayed strands hanging off the hem and side edges.
// Each panel of the cloth is a separate upright quad at its own place and angle in space; the shader maps
// its uv into shared cloth coordinates (X across the cloth, Y up from the floor, both in span units) so
// every panel's folds, weave grid, hem and fringe line up across the seams. The `fall` input drops the
// whole drape toward the floor as the play ends.
export const sheerFabric = defineShape({
  name: 'embers-sheer-fabric',
  about: 'A hanging sheer drape with a fine visible weave and frayed threads, split into spatial panels.',
  params: { layer: 0, x0: -1, x1: 1, y0: 0, y1: 1, hN: 1, folds: 4, billow: 0.16, phase: 0, weave: 26, fray: 0.5, sway: 0.06, calm: 1, fall: 1, side: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float TAU = 6.2831853;
  float w = TAU * (U + p_phase);
  float m = clamp(p_calm, 0.0, 1.0);
  float hw = 0.5 * (p_x1 - p_x0);
  float hh = 0.5 * (p_y1 - p_y0);
  float X = p_x0 + (uv.x + 1.0) * hw;
  // Squeeze the whole cloth toward the floor line as the fall input drops at the end of the play.
  float anchor = -p_y0 / hh - 1.0;
  float uy = (uv.y - anchor) / max(p_fall, 0.001) + anchor;
  float Y = p_y0 + (uy + 1.0) * hh;
  float sp = 2.0 / max(p_weave, 4.0);
  float awx = max(fwidth(X), 1e-5);
  float awy = max(fwidth(Y), 1e-5);
  float pip = max(awx, awy);
  // Shared hem and top edge so the panels meet seamlessly in 3D and in the flat view.
  float hemWave = cos(X * 3.14159265 * 0.5 * p_folds + 0.45 * w + 1.3 * TAU * p_phase);
  float hem = 0.02 + 0.03 * p_billow + 0.95 * p_billow * (0.5 - 0.5 * hemWave)
            + 0.04 * p_sway * m * sin(w + 1.6 * X);
  float top = p_hN - 0.045 * (1.0 - X * X) + 0.012 * sin(3.0 * X + 0.5 * w);
  float foldA = X * 3.14159265 * 0.5 * p_folds + 0.5 * w * (0.35 + 0.9 * m)
              + (0.35 + 0.65 * m) * 0.55 * sin(Y * 2.1 + 0.6 * w) + 0.9;
  float crest = 0.5 + 0.5 * cos(foldA);
  float dSide = abs(X) - 1.0;
  float dTop = Y - top;
  float dBot = hem - Y;
  float dUv = max(dSide / hw, max(dTop, dBot) / hh);
  // Seam crossfade: the centre panel owns the middle, the side panels own the wings, so no quad edge cuts the cloth.
  float seam = smoothstep(0.375, 0.445, abs(X));
  float own = p_side > 0.5 ? seam : 1.0 - seam;
  // A fine grid of warp (vertical) and weft (horizontal) threads, never thinner than a pixel.
  float tx = abs(fract(X / sp + 0.5) - 0.5) * sp;
  float ty = abs(fract(Y / sp + 0.5) - 0.5) * sp;
  float bodyHalf = max(sp * 0.12, pip * 0.6);
  float waBody = 1.0 - smoothstep(bodyHalf - awx, bodyHalf + awx, tx);
  float wbBody = 1.0 - smoothstep(bodyHalf - awy, bodyHalf + awy, ty);
  float lineHalf = max(sp * 0.085, pip * 0.55);
  float wa = 1.0 - smoothstep(lineHalf - awx, lineHalf + awx, tx);
  float wb = 1.0 - smoothstep(lineHalf - awy, lineHalf + awy, ty);
  if (p_layer < 0.5) {
    float yn = clamp((Y - hem) / max(top - hem, 0.001), 0.0, 1.0);
    float sheen = pow(crest, 4.0) * (0.55 + 0.45 * sin(yn * 3.14159265));
    float weaveM = max(waBody, wbBody);
    float crest2 = smoothstep(0.35, 0.95, crest);
    vec3 cloth = mix(c1, c0, 0.12 + 0.88 * crest);
    cloth = mix(cloth, c2, 0.52 * crest2 + 0.25 * sheen);
    cloth *= 0.82 + 0.26 * crest;
    cloth *= 1.0 - 0.12 * weaveM;
    float sheer = 0.20 + 0.34 * crest + 0.16 * weaveM + 0.16 * sheen;
    float cover = EDGE < 0.2 ? 1.0 : clamp(sheer, 0.0, 0.92);
    return vec4(inked(cloth, dUv), fill(dUv) * cover * own);
  }
  // Weave threads and loose frayed strands, drawn in front of the coals glowing behind the cloth.
  float inside = fill(dUv);
  float threadCov = max(wa, 0.68 * wb) * inside * own;
  vec3 tcol = mix(c0, c2, 0.22 * wb);
  if (EDGE < 0.2) tcol *= 0.62;
  // Hem fringe: unraveled warp threads hanging below the hem.
  float cell = floor(X / sp + 0.5);
  float h1 = hash21(vec2(cell, 3.7));
  float h2 = hash21(vec2(cell, 9.1));
  float keepH = step(0.4, h1);
  float L = sp * (0.5 + 1.9 * h2) * (0.25 + 0.85 * p_fray);
  float tHem = (hem - Y) / max(L, 1e-4);
  float wob = 0.18 * sp * sin(tHem * 2.2 + h1 * TAU) * clamp(tHem, 0.0, 1.0);
  float dwH = abs(X - (cell * sp + wob));
  float wH = max(sp * 0.08 * (1.0 - 0.55 * clamp(tHem, 0.0, 1.0)), awx * 0.55);
  float covHem = (1.0 - smoothstep(wH - awx, wH + awx, dwH)) * step(0.0, tHem) * (1.0 - smoothstep(0.82, 1.0, tHem)) * keepH;
  // Side fringe: unraveled weft threads sticking out along the vertical edges.
  float cellY = floor(Y / sp + 0.5);
  float g1 = hash21(vec2(cellY, 5.3));
  float g2 = hash21(vec2(cellY, 8.7));
  float keepS = step(0.46, g1);
  float L2 = sp * (0.4 + 1.5 * g2) * (0.25 + 0.85 * p_fray);
  float tSide = (abs(X) - 1.0) / max(L2, 1e-4);
  float wob2 = 0.16 * sp * sin(tSide * 2.0 + g1 * TAU) * clamp(tSide, 0.0, 1.0);
  float dwS = abs(Y - (cellY * sp + wob2));
  float wS = max(sp * 0.08 * (1.0 - 0.55 * clamp(tSide, 0.0, 1.0)), awy * 0.55);
  float band = step(hem, Y) * step(Y, top);
  float covSide = (1.0 - smoothstep(wS - awy, wS + awy, dwS)) * step(0.0, tSide) * (1.0 - smoothstep(0.82, 1.0, tSide)) * band * keepS;
  float frayCov = max(covHem, covSide) * own;
  float useHem = step(covSide, covHem);
  float tSel = mix(clamp(tSide, 0.0, 1.0), clamp(tHem, 0.0, 1.0), useHem);
  vec3 frayCol = mix(c1, c0, 0.25 + 0.65 * tSel);
  float fw = frayCov / max(frayCov + threadCov, 1e-4);
  vec3 rgb = mix(tcol, frayCol, fw);
  float threadLevel = EDGE < 0.2 ? 1.0 : 0.78;
  return vec4(rgb, max(threadCov * threadLevel, frayCov));
}`,
});

// One glowing coal: a lumpy hot body with crust veins and, in soft styles, a warm halo that bleeds out
// around it into the cloth. In flat styles it is a crisp inked lump so the weave threads crossing it read.
export const emberCoal = defineShape({
  name: 'embers-ember-coal',
  about: 'A single glowing coal lump with crust veins and a soft halo around it.',
  params: { phase: 0, heat: 1, halo: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float TAU = 6.2831853;
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float pulse = 0.5 + 0.5 * sin(TAU * (U * 2.0 + p_phase));
  float heat = clamp(p_heat * (0.82 + 0.18 * pulse), 0.0, 1.0);
  float wob = 0.78 + 0.12 * cos(a * 3.0 + TAU * PLAY) + 0.07 * cos(a * 5.0 - TAU * PLAY * 2.3 + T * 0.6);
  float lump = wob * (0.78 + 0.22 * heat) * 0.72;
  float d = r - lump;
  float inside = fill(d);
  float hot = clamp(1.0 - r / max(lump, 0.001), 0.0, 1.0);
  float n = fbm(uv * 2.6 + vec2(TAU * p_phase, T * 0.12) + 2.4);
  float crust = smoothstep(0.42, 0.72, n);
  float vein = 1.0 - smoothstep(0.01, 0.085, abs(n - 0.5));
  float glowT = clamp(hot * (0.6 + 0.55 * heat), 0.0, 1.0);
  vec3 body = mix(c2, c0, smoothstep(0.02, 0.48, glowT));
  body = mix(body, c1, smoothstep(0.52, 0.95, glowT));
  if (EDGE < 0.2) {
    vec3 flatBody = mix(c0, c1, smoothstep(0.12, 0.72, glowT));
    flatBody = mix(flatBody, c2, 0.45 * step(0.62, n) * inside);
    flatBody = mix(flatBody, c0, 0.8 * step(0.78, vein) * inside);
    return vec4(inked(flatBody, d), inside);
  }
  body = mix(body, c2, 0.5 * crust * (1.0 - 0.45 * glowT));
  body = mix(body, c1, 0.8 * vein);
  float haloA = pow(clamp(1.0 - r, 0.0, 1.0), 2.3) * clamp(p_halo * (0.35 + 0.65 * heat), 0.0, 1.0);
  vec3 haloCol = mix(c0, c1, 0.35 * hot);
  vec3 rgb = mix(haloCol, body, inside);
  return vec4(rgb, max(inside, haloA));
}`,
});
