// Shapes for ui.cloud-save-upload: beveled wooden keepsake shelf with recessed slot wells, faceted keepsake tokens, and warm pulsing slot halo.
import { defineShape } from '../core/define.ts';

/** Horizontal beveled shelf with corbel brackets and recessed amber slot wells aligned beneath each keepsake token. */
export const keepsakeShelf = defineShape({
  name: 'keepsake-shelf',
  about: 'A beveled horizontal shelf with recessed glowing slot dishes aligned beneath keepsake tokens.',
  params: { span: 0.8, slots: 3, sel: 1, warmth: 1, pulse: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float hw = max(0.001, p_span);
  float on = smoothstep(0.04, 0.12, hw);
  // Main horizontal shelf plank with a beveled top lip.
  vec2 plankQ = abs(uv - vec2(0.0, 0.04)) - vec2(hw - 0.04, 0.24);
  float dPlank = length(max(plankQ, 0.0)) + min(max(plankQ.x, plankQ.y), 0.0) - 0.04;
  // Two sturdy underside corbel brackets near the shelf ends.
  vec2 brkQ = abs(vec2(abs(uv.x) - hw * 0.72, uv.y + 0.34)) - vec2(0.085, 0.15);
  float dBrk = length(max(brkQ, 0.0)) + min(max(brkQ.x, brkQ.y), 0.0) - 0.02;
  float dShelf = min(dPlank, dBrk);

  // Evenly spaced glowing recessed slot wells along the top face of the shelf.
  float n = max(1.0, floor(p_slots + 0.5));
  float innerSpan = hw * 0.86;
  float dx = (2.0 * innerSpan) / n;
  float idx = clamp(floor((uv.x + innerSpan) / dx), 0.0, n - 1.0);
  float cx = -innerSpan + (idx + 0.5) * dx;
  float selIdx = clamp(floor(p_sel + 0.5), 0.0, n - 1.0);
  float isSel = 1.0 - step(0.5, abs(idx - selIdx));
  float wellW = min(dx * 0.34, 0.24);
  vec2 wellQ = abs(uv - vec2(cx, 0.18)) - vec2(wellW, 0.085);
  float dWell = length(max(wellQ, 0.0)) + min(max(wellQ.x, wellQ.y), 0.0) - 0.02;

  float aShelf = fillw(dShelf, 0.3);
  float aWell = fillw(dWell, 0.22);
  // Woodgrain bevel shading: primary top edge, secondary main body & brackets, accent glowing slot wells.
  float topLip = smoothstep(0.08, 0.24, uv.y) * step(dPlank, dBrk + 0.02);
  float grain = 0.5 + 0.5 * sin(uv.y * 26.0 + sin(uv.x * 5.0 + PLAY * 6.2831853) * 1.4);
  vec3 wood = mix(c0, c1, clamp(topLip * 0.65 + grain * 0.18, 0.0, 1.0));
  vec3 shelfCol = inked(wood, dShelf);
  float lit = clamp((0.44 + 0.56 * isSel * (0.65 + 0.35 * p_pulse)) * clamp(p_warmth, 0.35, 1.8), 0.25, 1.0);
  vec3 wellCol = inked(mix(c1, c2, lit), dWell);

  vec3 col = mix(shelfCol, wellCol, aWell);
  float aOut = max(aShelf, aWell);
  float haloA = EDGE * (0.24 + 0.32 * isSel * p_pulse) * clamp(p_warmth, 0.3, 1.4) * halo(max(dWell, 0.0), 0.18);
  float edgeMask = (1.0 - smoothstep(0.86, 0.98, max(abs(uv.x), abs(uv.y))));
  return vec4(col, on * edgeMask * max(aOut, haloA));
}`,
});

/** Row of aspect-true faceted keepsake medallions above the shelf; the selected token hovers higher and pulses brightly (loop-free analytic SDF). */
export const keepsakeTokens = defineShape({
  name: 'keepsake-tokens',
  about: 'A row of aspect-true faceted keepsake medallions where the selected token hovers higher and glows with a steady pulse.',
  params: { span: 0.8, slots: 3, sel: 1, tokSize: 0.26, bob: 0.34, warmth: 1, pulse: 0.5 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float hw = max(0.001, p_span);
  float asp = max(0.4, ASPECT);
  float on = smoothstep(0.02, 0.07, p_tokSize);
  float n = max(1.0, floor(p_slots + 0.5));
  float innerSpan = hw * 0.86;
  float dx = (2.0 * innerSpan) / n;
  float idx = clamp(floor((uv.x + innerSpan) / dx), 0.0, n - 1.0);
  float cx = -innerSpan + (idx + 0.5) * dx;
  float selIdx = clamp(floor(p_sel + 0.5), 0.0, n - 1.0);
  float isSel = 1.0 - step(0.5, abs(idx - selIdx));

  // Resting medallions sit right above their shelf niches at y = -0.30; selected medallion floats higher with seamless sine hover.
  float hoverWave = 0.78 + 0.22 * sin(U * 6.2831853);
  float cy = -0.3 + isSel * min(0.68, p_bob * hoverWave);
  // Aspect-corrected local coordinates (in vertical-uv units) so medallions are geometrically round/octagonal, never squashed ovals.
  vec2 q = vec2((uv.x - cx) * asp, uv.y - cy);
  float maxCellR = dx * asp * 0.42;
  float rad = min(p_tokSize, maxCellR) * (1.0 + 0.12 * isSel);

  // Faceted octagonal keepsake medallion SDF.
  vec2 a = abs(q);
  float dMed = max(max(a.x, a.y), (a.x + a.y) * 0.7071068) - rad;
  // Inlaid circular crest ring and central diamond keepsake gem.
  float dInlay = abs(length(q) - rad * 0.58) - rad * 0.1;
  float dGem = (a.x + a.y * 0.82) - rad * 0.34;
  // Crisp selection diamond pip hovering just above the selected medallion.
  vec2 crQ = q - vec2(0.0, rad * 1.38);
  float dCrown = (abs(crQ.x) * 1.05 + abs(crQ.y) * 1.35) - rad * 0.26 * isSel;
  // Subtle warm lift-cradle beam rising from the selected shelf niche up under the hovering medallion (soft themes).
  float cradleX = abs((uv.x - cx) * asp);
  float inCradleY = smoothstep(-0.52, -0.32, uv.y) * (1.0 - smoothstep(cy - 0.18, cy, uv.y));
  float cradleGlow = isSel * smoothstep(0.18, 0.55, EDGE) * (1.0 - smoothstep(0.0, max(rad * 0.85, 1e-4), cradleX)) * inCradleY * 0.38 * (0.65 + 0.35 * p_pulse);

  float aMed = fillw(dMed, 0.28);
  float aInlay = fillw(dInlay, 0.18) * aMed;
  float aGem = fillw(dGem, 0.2) * aMed;
  float aCrown = isSel * fillw(dCrown, 0.16);

  float glowT = clamp((0.34 + 0.66 * isSel * (0.65 + 0.35 * p_pulse)) * clamp(p_warmth, 0.4, 1.6), 0.2, 1.0);
  vec3 medBody = mix(c1, c0, 0.34 + 0.58 * isSel);
  medBody = mix(medBody, c2, aInlay * (0.38 + 0.46 * isSel));
  medBody = mix(medBody, mix(c0, c2, glowT), aGem);
  vec3 medCol = inked(medBody, dMed);
  vec3 crownCol = inked(c2, dCrown);

  float aBody = max(aMed, aCrown);
  vec3 col = mix(medCol, crownCol, aCrown);
  float haloA = EDGE * (0.18 + 0.46 * isSel * (0.6 + 0.4 * p_pulse)) * clamp(p_warmth, 0.35, 1.5) * halo(max(dMed, 0.0), 0.15);
  float aFinal = max(max(aBody, haloA), cradleGlow);
  vec3 finalCol = mix(c2, col, clamp(aBody / max(aFinal, 1e-4), 0.0, 1.0));
  float edgeMask = (1.0 - smoothstep(0.86, 0.98, max(abs(uv.x), abs(uv.y))));
  return vec4(finalCol, on * edgeMask * aFinal);
}`,
});

/** Warm pulsing glory halo & crisp 4-point crest behind the selected keepsake token. */
export const keepsakeHalo = defineShape({
  name: 'keepsake-halo',
  about: 'A warm steady pulsing halo with a crisp four-point star crest behind a selected keepsake token.',
  params: { radius: 0.64, pulse: 0.5, warmth: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float on = smoothstep(0.03, 0.1, p_radius);
  float rad = p_radius * (0.88 + 0.12 * p_pulse);
  // Bold crisp halo ring + four cardinal star points so flat themes read heroically with zero soft smudge.
  float ringW = 0.062 * (0.85 + 0.15 * p_pulse);
  float dRing = abs(r - rad * 0.76) - ringW * 0.5;
  vec2 a = abs(uv);
  float dRayH = max(a.y - 0.03, a.x - rad * 0.96);
  float dRayV = max(a.x - 0.03, a.y - rad * 0.96);
  float dCross = max(min(dRayH, dRayV), rad * 0.52 - r);
  float dShape = min(dRing, dCross);

  float aCrisp = fillw(dShape, 0.24);
  float softBloom = smoothstep(0.18, 0.55, EDGE) * pow(clamp(1.0 - r / max(rad, 0.1), 1e-5, 1.0), 1.8)
                  * (0.58 + 0.4 * p_pulse) * clamp(p_warmth, 0.4, 1.4);
  float aOut = max(aCrisp, softBloom);
  vec3 col = mix(c1, mix(c0, c2, (1.0 - smoothstep(0.0, max(rad, 1e-4), r))), 0.5 + 0.5 * aCrisp);
  float edgeMask = (1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y))));
  return vec4(col, on * edgeMask * aOut);
}`,
});
