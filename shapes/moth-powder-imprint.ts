import { defineShape } from '../core/define.ts';

// Shared wing outline used by the moth's own wings and by the powder print they press onto the surface.
// Local wing coordinates: s runs from the hinge (0) to the tip (1), c across the membrane in the same units.
const WING_PROFILE = `float wingProfile(float s, float wid) {
  return wid * pow(max(s, 0.0), 0.62) * pow(max(1.0 - s, 0.0), 0.72) * 3.20;
}`;

/** One dusty moth wing, hinged at the centre of its quad. */
export const mothWing = defineShape({
  name: 'moth-wing',
  about: 'One dusty moth wing hinged at the centre of its quad: a swept, pointed forewing over a rounder hindwing, with veins, an eye spot and a speckled powdery margin. c0 the membrane, c1 the outer band and hindwing, c2 veins, eye spot and loose scales.',
  params: { side: 1, dust: 1 },
  glsl: `${WING_PROFILE}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_side, uv.y * SIZE.y / SIZE.x);
  // Forewing: a swept, pointed blade rising out from the hinge.
  vec2 dF = q;
  vec2 wF = vec2(dF.x * 0.929 + dF.y * 0.371, -dF.x * 0.371 + dF.y * 0.929);
  float sF = wF.x, cF = wF.y;
  float WF = wingProfile(sF, 0.25);
  float distF = max(abs(cF) - WF, max(-sF, sF - 1.0));
  // Hindwing: rounder fan tucked below and behind the forewing.
  vec2 dH = q - vec2(0.02, -0.06);
  vec2 wH = vec2(dH.x * 0.878 - dH.y * 0.479, dH.x * 0.479 + dH.y * 0.878) / 0.62;
  float sH = wH.x, cH = wH.y;
  float WH = wingProfile(sH, 0.30);
  float distH = max(abs(cH) - WH, max(-sH, sH - 1.0)) * 0.62;
  // Loose scales fray the outer edge of the membrane.
  float fray = (vnoise(q * 24.0 + 1.7) - 0.5) * 0.075 + (vnoise(q * 62.0 + 4.3) - 0.5) * 0.035;
  float d = min(distF, distH) + fray * p_dust;

  // Forewing membrane: c0 inside, deepening to c1 across the outer band and margin.
  vec3 fore = mix(c0, c1, smoothstep(0.44, 0.98, sF));
  fore = mix(fore, c1, smoothstep(0.68, 0.78, sF) * 0.55);
  // Veins fan out from the hinge.
  float vein = 0.0;
  vein = max(vein, fillw(abs(cF + 0.55 * sF) - 0.012, 0.06));
  vein = max(vein, fillw(abs(cF + 0.25 * sF) - 0.012, 0.06));
  vein = max(vein, fillw(abs(cF - 0.04 * sF) - 0.012, 0.06));
  vein = max(vein, fillw(abs(cF - 0.34 * sF) - 0.012, 0.06));
  vein = max(vein, fillw(abs(cF - 0.62 * sF) - 0.011, 0.06));
  fore = mix(fore, c2, vein * 0.62);
  // Eye spot out on the forewing.
  vec2 ep = vec2(sF - 0.66, cF - 0.02);
  float er = length(ep);
  fore = mix(fore, c2, fillw(abs(er - 0.062) - 0.014, 0.08));
  fore = mix(fore, c1, fillw(er - 0.040, 0.08));
  fore = mix(fore, c0, fillw(er - 0.018, 0.06));
  // Hindwing: c1 at the root, c2 over the outer half, c1 again at the very rim.
  vec3 hind = mix(c1, c2, smoothstep(0.36, 0.86, sH) * 0.9);
  hind = mix(hind, c1, smoothstep(0.86, 1.0, sH) * 0.6);
  // Loose scales dusted near the margin.
  float rim = (1.0 - smoothstep(0.0, 0.20, -min(distF, distH)));
  float spk = step(0.62, hash21(floor(q * 52.0) + 3.7));
  vec3 col = mix(hind, fore, fillw(distF, 0.75));
  col = mix(col, c2, 0.55 * rim * spk * p_dust);
  return vec4(inked(col, d), fillw(d, 0.85));
}`,
});

/** A dust-furred moth body seen from above: thorax, banded abdomen, head, eyes and two comb feelers. */
export const mothBody = defineShape({
  name: 'moth-body',
  about: 'A dust-furred moth body seen from above: fluffy thorax, banded tapering abdomen, round head with eyes and two comb-like feelers. c0 the fur, c1 the shaded segments, c2 the eyes and feelers.',
  params: { sway: 0, dust: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x, y = uv.y;
  // Feelers: a curved shaft with comb barbs, curling up and away from the head.
  float t = clamp((y - 0.14) / 0.76, 0.0, 1.0);
  float xc = 0.13 + 0.30 * t + (0.34 + 0.06 * p_sway) * t * t;
  float hw = 0.05 + 0.11 * sin(3.14159 * t);
  float barb = 0.5 + 0.5 * sin(y * 34.0 + abs(x) * 9.0);
  float feeler = max(abs(abs(x) - xc) - hw * (0.66 + 0.34 * barb), max(0.12 - y, y - 0.92));
  // Head, thorax and abdomen down the centre line.
  float headD = length(vec2(x, y - 0.06)) - 0.19;
  float thoraxD = (length(vec2(x / 0.26, (y + 0.14) / 0.29)) - 1.0) * 0.26;
  float ta = clamp((-0.33 - y) / 0.56, 0.0, 1.0);
  float aw = 0.20 * pow(max(1.0 - ta, 0.0), 0.62) + 0.012;
  float abdD = max(abs(x) - aw, max(-0.33 - y, y + 0.90));
  // Fine fur fuzzes the outline.
  float fl = (vnoise(uv * 20.0 + 2.0) - 0.5) * 0.085 + (vnoise(uv * 52.0 + 7.0) - 0.5) * 0.035;
  float body = min(headD, min(thoraxD, abdD)) + fl * p_dust;
  float d = min(body, feeler);
  // Fur: c0 with c1 tufts, a banded abdomen, a paler thorax ruff.
  float tuft = smoothstep(0.34, 0.74, vnoise(uv * 26.0 + 5.0));
  vec3 fur = mix(c1, c0, 0.28 + 0.45 * tuft);
  float band = 0.5 + 0.5 * sin((y + 0.33) * 25.0);
  vec3 belly = mix(c1, c0, 0.55 * band);
  vec3 col = mix(belly, fur, fillw(thoraxD, 0.7));
  col = mix(col, mix(c1, c0, 0.40), fillw(headD, 0.7));
  // Eyes at the sides of the head.
  float eye = length(vec2(abs(x) - 0.10, y - 0.06)) - 0.055;
  col = mix(col, c2, fillw(eye, 0.25));
  // Feelers in c2 over c1.
  col = mix(col, mix(c1, c2, 0.45), fillw(feeler, 0.35) * 0.94);
  return vec4(inked(col, d), fillw(d, 0.80));
}`,
});

/** The powdery wing imprint the moth presses onto a surface. */
export const wingPrint = defineShape({
  name: 'wing-print',
  about: 'A powdery moth wing imprint pressed flat on a surface: two veined forewings, two hindwings, a fuzzy body streak and two feelers in dust, revealed outward from the body and breaking back into loose powder. c0 the forewing dust, c1 hindwings, outer band and body, c2 veins, eye spots and loose fringe.',
  params: { progress: 0, fade: 0, grain: 1, dusty: 1 },
  glsl: `${WING_PROFILE}
vec4 shape(vec2 uv) {
  vec2 su = uv * 1.06;
  vec2 q = vec2(abs(su.x), su.y);
  // Forewing, spread a little wider than the living wing.
  vec2 dF = q - vec2(0.035, 0.02);
  vec2 wF = vec2(dF.x * 0.905 + dF.y * 0.426, -dF.x * 0.426 + dF.y * 0.905);
  float sF = wF.x, cF = wF.y;
  float WF = wingProfile(sF, 0.29);
  float distF = max(abs(cF) - WF, max(-sF, sF - 1.0));
  // Hindwing.
  vec2 dH = q - vec2(0.05, -0.04);
  vec2 wH = vec2(dH.x * 0.887 - dH.y * 0.462, dH.x * 0.462 + dH.y * 0.887) / 0.64;
  float sH = wH.x, cH = wH.y;
  float WH = wingProfile(sH, 0.32);
  float distH = max(abs(cH) - WH, max(-sH, sH - 1.0)) * 0.64;
  // Body streak: head, thorax and tapering abdomen at the same scale as the living body; the powder spreads it a
  // little wider than the moth.
  vec2 bq = su / 0.50;
  float headD = (length(vec2(bq.x, bq.y - 0.06)) - 0.20) * 0.50;
  float thoraxD = (length(vec2(bq.x / 0.26, (bq.y + 0.14) / 0.30)) - 1.0) * 0.26 * 0.50;
  float ta = clamp((-0.33 - bq.y) / 0.56, 0.0, 1.0);
  float aw = 0.22 * pow(max(1.0 - ta, 0.0), 0.62) + 0.012;
  float abdD = max(abs(bq.x) - aw, max(-0.33 - bq.y, bq.y + 0.90)) * 0.50;
  float bodyD = min(headD, min(thoraxD, abdD));
  // Feelers, comb-like.
  float t = clamp((bq.y - 0.14) / 0.76, 0.0, 1.0);
  float xc = 0.13 + 0.30 * t + 0.36 * t * t;
  float hw = 0.045 + 0.10 * sin(3.14159 * t);
  float barb = 0.5 + 0.5 * sin(bq.y * 34.0 + abs(bq.x) * 9.0);
  float feeler = max(abs(abs(bq.x) - xc) - hw * (0.66 + 0.34 * barb), max(0.12 - bq.y, bq.y - 0.92)) * 0.50;

  // Powder fraying the edge of every silhouette.
  float fray = (vnoise(q * 22.0 + 1.3) - 0.5) * 0.10 + (vnoise(q * 58.0 + 3.1) - 0.5) * 0.05;
  float rawD = min(min(distF, distH), min(bodyD, feeler));
  float d = rawD + fray * p_grain;

  // Colours: c0 forewing dust, c1 hindwings, outer band and body, c2 veins, eye spots and loose fringe.
  vec3 fore = mix(c0, c1, smoothstep(0.46, 0.98, sF));
  fore = mix(fore, c1, smoothstep(0.70, 0.80, sF) * 0.5);
  float vein = 0.0;
  vein = max(vein, fillw(abs(cF + 0.55 * sF) - 0.013, 0.06));
  vein = max(vein, fillw(abs(cF + 0.25 * sF) - 0.013, 0.06));
  vein = max(vein, fillw(abs(cF - 0.04 * sF) - 0.013, 0.06));
  vein = max(vein, fillw(abs(cF - 0.34 * sF) - 0.013, 0.06));
  vein = max(vein, fillw(abs(cF - 0.62 * sF) - 0.012, 0.06));
  fore = mix(fore, c2, vein * 0.65);
  vec2 ep = vec2(sF - 0.64, cF - 0.02);
  float er = length(ep);
  fore = mix(fore, c2, fillw(abs(er - 0.068) - 0.015, 0.07));
  fore = mix(fore, c1, fillw(er - 0.045, 0.07));
  fore = mix(fore, c0, fillw(er - 0.021, 0.05));
  vec3 hind = mix(c1, c2, smoothstep(0.34, 0.82, sH) * 0.85);
  hind = mix(hind, c1, smoothstep(0.84, 1.0, sH) * 0.5);
  vec3 bod = mix(c1, c0, 0.35 + 0.30 * (0.5 + 0.5 * sin((bq.y + 0.1) * 20.0)));
  vec3 col = mix(hind, fore, fillw(distF, 0.75));
  col = mix(col, bod, fillw(bodyD, 0.7));
  col = mix(col, mix(c1, c2, 0.7), fillw(feeler, 0.35) * 0.9);

  // Loose powder dots dusted around the silhouette.
  vec2 cell = floor(su * 9.0);
  vec2 lf = fract(su * 9.0) - 0.5;
  float h = hash21(cell + 5.3);
  vec2 jit = vec2(hash21(cell + 11.7), hash21(cell + 23.1)) - 0.5;
  float drot = 0.10 + 0.12 * hash21(cell + 37.9);
  float dotD = (length(lf - jit * 0.5) - drot) / 9.0;
  float halo = smoothstep(-0.02, 0.06, rawD) * (1.0 - smoothstep(0.06, 0.34, rawD)) * step(0.45 + 0.35 * (1.0 - p_dusty), h);
  float aDot = fillw(dotD, 0.08) * halo;

  // Powdery grain: quiet holes in the dust, harder in flat styles so no grey film appears.
  float speck = vnoise(uv * 24.0 + 4.7) * 0.65 + vnoise(uv * 58.0 + 1.9) * 0.35;
  float th = 0.55 - 0.50 * p_dusty;
  float grainMask = EDGE < 0.2 ? step(th, speck) : mix(0.45 + 0.40 * p_dusty, 1.0, smoothstep(th - 0.10, th + 0.25, speck));

  // Reveal from the body outward as the wing lifts, then break back into loose powder.
  float front = p_progress * 1.9;
  float r = length(uv * vec2(0.85, 1.0));
  float mask = EDGE < 0.2 ? step(r, front) : 1.0 - smoothstep(front - 0.18, front, r);
  float fleck = vnoise(uv * 11.0 + 2.2) * 0.62 + vnoise(uv * 29.0 + 8.1) * 0.38;
  float keep = EDGE < 0.2 ? step(p_fade * 1.22 - 0.05, fleck)
    : smoothstep(p_fade * 1.25 - 0.22, p_fade * 1.25 + 0.02, fleck);

  float aShape = fillw(d, 0.85);
  float cov = max(aShape, aDot);
  col = mix(col, mix(c2, c0, 0.35), aDot * (1.0 - aShape));
  float a = cov * mask * keep * grainMask;
  return vec4(inked(col, d), a);
}`,
});
