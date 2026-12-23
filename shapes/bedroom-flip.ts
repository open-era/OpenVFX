// Custom shapes for ambient.bedroom-flip-upward: a side-on cutaway bedroom, its bed, nightstand and lamp.
// Each prop is painted with its three layer roles (c0, c1, c2) so a game's recolour reaches every part.
import { defineShape } from '../core/define.ts';

const BOX_GLSL = `
float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdRoundBox(vec2 p, vec2 b, float r) {
  return sdBox(p, b - vec2(r)) - r;
}`;

/** The room shell: wall with a dusk window and a framed picture, floorboards, skirting and ceiling trim. */
export const bedroomShell = defineShape({
  name: 'bedroom-shell',
  about: 'A side-on bedroom wall and floor: wall (c0), floorboards and trim (c1), window sky, moon and picture (c2).',
  params: {
    /** Soft rim glow around the room shell on soft themes (0..1). */
    bloom: 1,
  },
  glsl: `${BOX_GLSL}
vec4 shape(vec2 uv) {
  float px = PIXEL;
  float minT = max(px * 0.9, 0.02);

  // Overall silhouette: wall + floor + ceiling trim.
  float dSil = sdRoundBox(uv - vec2(0.0, -0.01), vec2(0.93, 0.89), 0.035);
  float cover = fillw(dSil, 0.5);

  // Regions of the room.
  float dWall = sdBox(uv - vec2(0.0, 0.04), vec2(0.91, 0.82));
  float wallMask = fillw(dWall, 0.55);
  float dFloor = sdBox(uv - vec2(0.0, -0.84), vec2(0.91, 0.06));
  float floorMask = fillw(dFloor, 0.35);
  float dCeil = sdBox(uv - vec2(0.0, 0.86), vec2(0.91, 0.02));
  float ceilMask = fillw(dCeil, max(0.12, px * 1.2));
  float dWain = sdBox(uv - vec2(0.0, -0.50), vec2(0.91, 0.28));
  float wainMask = fillw(dWain, 0.55);
  float dRail = sdBox(uv - vec2(0.0, -0.22), vec2(0.91, max(0.016, minT * 0.5)));
  float railMask = fillw(dRail, max(0.10, px * 1.2));

  // Wall: main role, lower wainscot a shade toward the secondary, subtle broad wallpaper bands.
  vec3 wallCol = mix(c0, c1, 0.07 + 0.32 * wainMask);
  float stripe = 0.5 + 0.5 * cos(uv.x * 24.0);
  wallCol = mix(wallCol, mix(c0, c1, 0.46), 0.14 * (1.0 - wainMask) * smoothstep(0.55, 0.9, stripe));
  wallCol *= 0.94 + 0.06 * smoothstep(-0.78, 0.86, uv.y);

  // Floorboards.
  vec3 floorCol = mix(c1, c0, 0.40);
  float seam = smoothstep(0.88, 1.0, abs(cos(uv.x * 22.0)));
  floorCol = mix(floorCol, mix(c0, c1, 0.55), 0.65 * seam * floorMask);
  float plank = smoothstep(0.86, 1.0, abs(cos(uv.y * 30.0)));
  floorCol = mix(floorCol, mix(c0, c1, 0.55), 0.35 * plank * floorMask);

  vec3 col = mix(wallCol, floorCol, clamp(floorMask, 0.0, 1.0));
  col = mix(col, mix(c1, c0, 0.34), 0.70 * ceilMask);
  col = mix(col, mix(c1, c0, 0.30), 0.60 * railMask);

  // ---- Window on the right wall, dusk sky and moon ----
  vec2 wc = vec2(0.55, 0.32);
  float dFrame = sdRoundBox(uv - wc, vec2(0.215, 0.275), 0.035);
  float frameMask = fillw(dFrame, max(0.24, px * 1.5));
  float dPane = sdBox(uv - wc, vec2(0.155, 0.215));
  float paneMask = fillw(dPane, max(0.25, px * 1.5));
  float grad = clamp((uv.y - (wc.y - 0.215)) / 0.43, 0.0, 1.0);
  vec3 sky = mix(mix(c2, c1, 0.28), mix(c1, c2, 0.24), grad);
  float starA = smoothstep(max(0.032, px * 0.7), max(0.014, px * 0.3), length(uv - vec2(0.475, 0.44)));
  float starB = smoothstep(max(0.026, px * 0.6), max(0.012, px * 0.25), length(uv - vec2(0.645, 0.50)));
  sky = mix(sky, c2, clamp(starA + starB, 0.0, 1.0) * 0.9);
  float moon = fillw(length(uv - vec2(0.605, 0.36)) - max(0.058, minT * 1.6), max(0.12, px * 1.2));
  sky = mix(sky, mix(c2, c0, 0.15), moon * 0.92);
  col = mix(col, mix(c1, c0, 0.22), frameMask * 0.93);
  col = mix(col, sky, paneMask * 0.96);
  // Window crossbars.
  float dBarV = sdBox(uv - wc, vec2(max(0.014, px * 0.55), 0.215));
  float dBarH = sdBox(uv - wc, vec2(0.155, max(0.014, px * 0.55)));
  float barMask = fillw(min(dBarV, dBarH), max(0.14, px * 1.4)) * paneMask;
  col = mix(col, mix(c1, c0, 0.18), barMask * 0.94);
  // Window sill.
  float dSill = sdBox(uv - vec2(wc.x, 0.028), vec2(0.255, max(0.022, minT * 0.65)));
  float sillMask = fillw(dSill, max(0.16, px * 1.3));
  col = mix(col, mix(c1, c0, 0.34), sillMask * 0.95);

  // ---- Framed picture on the left wall ----
  vec2 pc = vec2(-0.55, 0.42);
  float dPicFrame = sdRoundBox(uv - pc, vec2(0.175, 0.21), 0.025);
  float picFrameMask = fillw(dPicFrame, max(0.22, px * 1.5));
  float dPicInner = sdBox(uv - pc, vec2(0.125, 0.16));
  float picInnerMask = fillw(dPicInner, max(0.16, px * 1.3));
  vec3 picCol = mix(mix(c1, c2, 0.30), mix(c2, c1, 0.30), clamp((uv.y - (pc.y - 0.16)) / 0.32, 0.0, 1.0));
  float hill = fillw(length(uv - vec2(pc.x - 0.34, pc.y - 0.38)) - 0.46, max(0.22, px * 1.3));
  picCol = mix(picCol, c1, hill * 0.78);
  float sun = fillw(length(uv - vec2(pc.x + 0.03, pc.y + 0.08)) - max(0.045, minT * 1.2), max(0.12, px * 1.2));
  picCol = mix(picCol, c2, sun * 0.95);
  col = mix(col, mix(c1, c0, 0.26), picFrameMask * 0.94);
  col = mix(col, picCol, picInnerMask * 0.95);

  // Ink outline on the room silhouette and a tight soft rim on soft themes.
  vec3 finalCol = inked(col, dSil);
  float rim = EDGE * p_bloom * 0.12 * halo(max(dSil, 0.0), 0.085) * (1.0 - smoothstep(0.88, 1.0, max(abs(uv.x), abs(uv.y))));
  float a = max(cover, rim);
  vec3 outCol = mix(mix(c0, c1, 0.5), finalCol, clamp(cover / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/** The bed: headboard and footboard frame (c0), mattress and blanket (c1), pillow (c2). */
export const bedProp = defineShape({
  name: 'bed-prop',
  about: 'A side-on wooden bed: frame and posts (c0), mattress and folded blanket (c1), soft pillow (c2).',
  params: {
    /** Soft rim glow on soft themes (0..1). */
    bloom: 1,
  },
  glsl: `${BOX_GLSL}
vec4 shape(vec2 uv) {
  float px = PIXEL;
  float minT = max(px * 0.9, 0.036);

  // Frame: headboard (left, tall), footboard (right), rail and legs.
  float dHead = sdRoundBox(uv - vec2(-0.76, 0.02), vec2(0.085, 0.80), 0.03);
  float dHeadCap = sdRoundBox(uv - vec2(-0.76, 0.82), vec2(0.14, 0.075), 0.05);
  float dFoot = sdRoundBox(uv - vec2(0.74, -0.30), vec2(0.075, 0.50), 0.03);
  float dFootCap = sdRoundBox(uv - vec2(0.74, 0.20), vec2(0.12, 0.065), 0.045);
  float dRail = sdBox(uv - vec2(0.0, -0.47), vec2(0.77, 0.075));
  float dLegL = sdBox(uv - vec2(-0.72, -0.79), vec2(0.055, 0.16));
  float dLegR = sdBox(uv - vec2(0.72, -0.79), vec2(0.055, 0.16));
  float dFrame = min(min(min(dHead, dHeadCap), min(dFoot, dFootCap)), min(dRail, min(dLegL, dLegR)));
  float frameMask = fillw(dFrame, 0.30);

  // Mattress and blanket.
  float dMattress = sdRoundBox(uv - vec2(0.01, -0.33), vec2(0.71, 0.115), 0.06);
  float mattressMask = fillw(dMattress, 0.42);
  float dBlanket = sdRoundBox(uv - vec2(0.25, -0.285), vec2(0.47, 0.145), 0.055);
  float blanketMask = fillw(dBlanket, 0.42) * smoothstep(-0.195, -0.165, uv.y);
  float dFold = sdBox(uv - vec2(0.17, -0.165), vec2(0.55, max(0.032, minT * 0.8)));
  float foldMask = fillw(dFold, max(0.18, px * 1.3));
  // Pillow.
  float dPillow = sdRoundBox(uv - vec2(-0.44, -0.085), vec2(0.235, 0.115), 0.085);
  float pillowMask = fillw(dPillow, 0.36);

  // Blanket folds.
  float folds = smoothstep(0.55, 0.92, 0.5 + 0.5 * cos(uv.x * 17.0 + uv.y * 7.0));
  vec3 frameCol = mix(c0, c1, 0.10 + 0.14 * smoothstep(-0.5, 0.7, uv.y));
  vec3 blanketCol = mix(mix(c1, c0, 0.34), mix(c1, c0, 0.08), folds);
  vec3 sheetCol = mix(c1, c2, 0.42);
  vec3 mattCol = mix(c1, c0, 0.06);
  vec3 pillowCol = mix(c2, c1, 0.10 + 0.12 * smoothstep(-0.18, 0.02, uv.y));

  vec3 col = frameCol;
  col = mix(col, mattCol, mattressMask);
  col = mix(col, blanketCol, blanketMask);
  col = mix(col, sheetCol, foldMask);
  col = mix(col, pillowCol, pillowMask);

  float dAll = min(dFrame, min(dMattress, min(dBlanket, min(dFold, dPillow))));
  float inkD = dAll * max(1.0, 0.10 / max(minT, 0.01));
  vec3 finalCol = inked(col, inkD);
  float rim = EDGE * p_bloom * 0.10 * halo(max(dAll, 0.0), 0.08) * (1.0 - smoothstep(0.88, 1.0, max(abs(uv.x), abs(uv.y))));
  float cover = max(max(max(frameMask, mattressMask), max(blanketMask, pillowMask)), foldMask);
  float a = max(cover, rim);
  vec3 outCol = mix(mix(c0, c1, 0.4), finalCol, clamp(cover / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/** The nightstand: body and top (c0), drawer fronts (c1), knobs (c2). */
export const nightstandProp = defineShape({
  name: 'nightstand-prop',
  about: 'A small bedside cabinet: body and top lip (c0), two drawer fronts (c1), round knobs (c2).',
  params: {
    /** Soft rim glow on soft themes (0..1). */
    bloom: 1,
  },
  glsl: `${BOX_GLSL}
vec4 shape(vec2 uv) {
  float px = PIXEL;
  float minT = max(px * 0.9, 0.035);

  float dBody = sdRoundBox(uv - vec2(0.0, 0.01), vec2(0.74, 0.71), 0.045);
  float dTop = sdRoundBox(uv - vec2(0.0, 0.68), vec2(0.80, 0.065), 0.03);
  float dDraw1 = sdBox(uv - vec2(0.0, 0.33), vec2(0.60, 0.21));
  float dDraw2 = sdBox(uv - vec2(0.0, -0.31), vec2(0.60, 0.23));
  float dKnob1 = length(uv - vec2(0.0, 0.33)) - max(0.07, minT * 1.8);
  float dKnob2 = length(uv - vec2(0.0, -0.31)) - max(0.07, minT * 1.8);
  float dLegL = sdBox(uv - vec2(-0.60, -0.77), vec2(0.055, 0.08));
  float dLegR = sdBox(uv - vec2(0.60, -0.77), vec2(0.055, 0.08));

  float bodyMask = fillw(dBody, 0.50) * (1.0 - 0.0);
  float topMask = fillw(dTop, 0.22);
  float draw1Mask = fillw(dDraw1, 0.24) * fillw(dBody, 0.50);
  float draw2Mask = fillw(dDraw2, 0.24) * fillw(dBody, 0.50);
  float knobMask = fillw(min(dKnob1, dKnob2), max(0.12, px * 1.2));
  float legMask = fillw(min(dLegL, dLegR), max(0.16, px * 1.3));

  vec3 bodyCol = mix(c0, c1, 0.10 + 0.18 * smoothstep(-0.7, 0.7, uv.y));
  vec3 drawCol = mix(c1, c0, 0.12 + 0.10 * (1.0 - smoothstep(-0.5, 0.5, uv.y)));
  vec3 topCol = mix(c0, c1, 0.42);

  vec3 col = bodyCol;
  col = mix(col, drawCol, max(draw1Mask, draw2Mask));
  col = mix(col, mix(c0, c1, 0.25), legMask);
  col = mix(col, c2, knobMask);
  col = mix(col, topCol, topMask);

  float dAll = min(min(dBody, dTop), min(min(dDraw1, dDraw2), min(min(dKnob1, dKnob2), min(dLegL, dLegR))));
  float inkD = dAll * max(1.0, 0.10 / max(minT, 0.01));
  vec3 finalCol = inked(col, inkD);
  float cover = max(max(bodyMask, topMask), max(max(draw1Mask, draw2Mask), max(knobMask, legMask)));
  float rim = EDGE * p_bloom * 0.09 * halo(max(dAll, 0.0), 0.07) * (1.0 - smoothstep(0.88, 1.0, max(abs(uv.x), abs(uv.y))));
  float a = max(cover, rim);
  vec3 outCol = mix(mix(c0, c1, 0.4), finalCol, clamp(cover / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});

/** The table lamp: base and stem (c1), shade (c0), glowing bulb (c2). */
export const lampProp = defineShape({
  name: 'lamp-prop',
  about: 'A bedside table lamp: base and stem (c1), tapered shade (c0), warm bulb glow (c2).',
  params: {
    /** Soft rim glow on soft themes (0..1). */
    bloom: 1,
  },
  glsl: `${BOX_GLSL}
vec4 shape(vec2 uv) {
  float px = PIXEL;
  float minT = max(px * 0.9, 0.032);

  float dBase = sdRoundBox(uv - vec2(0.0, -0.74), vec2(0.36, 0.075), 0.05);
  float dStem = sdBox(uv - vec2(0.0, -0.35), vec2(0.045, 0.30));
  float yShade = clamp((uv.y - 0.02) / 0.50, 0.0, 1.0);
  float halfW = mix(0.50, 0.26, yShade);
  float dShade = max(abs(uv.x) - halfW, max(0.02 - uv.y, uv.y - 0.52));
  float dCap = length(uv - vec2(0.0, 0.56)) - max(0.055, minT * 1.4);
  float dBulb = length(uv - vec2(0.0, 0.12)) - max(0.125, minT * 2.6);
  float dBulbGlow = length(uv - vec2(0.0, 0.12)) - max(0.21, minT * 3.4);

  float baseMask = fillw(dBase, 0.28);
  float stemMask = fillw(dStem, max(0.18, px * 1.3));
  float shadeMask = fillw(dShade, 0.40);
  float capMask = fillw(dCap, max(0.14, px * 1.2));
  float bulbCore = fillw(dBulb, max(0.14, px * 1.2));

  vec3 shadeCol = mix(c0, c2, 0.42 * (1.0 - smoothstep(0.02, 0.52, uv.y)));
  vec3 baseCol = mix(c1, c0, 0.18);
  vec3 col = baseCol;
  col = mix(col, mix(c1, c0, 0.22), stemMask);
  col = mix(col, shadeCol, shadeMask);
  col = mix(col, mix(c1, c0, 0.35), capMask);
  // Warm light leaking from the shade's open underside and the bulb itself.
  float glowMask = max(fillw(dBulbGlow, max(0.18, px * 1.4)) * (1.0 - shadeMask * 0.55), bulbCore);
  col = mix(col, c2, clamp(glowMask, 0.0, 1.0) * 0.92);
  col = mix(col, mix(c2, c0, 0.12), bulbCore);

  float dAll = min(min(dBase, dStem), min(min(dShade, dCap), dBulb));
  float inkD = dAll * max(1.0, 0.10 / max(minT, 0.01));
  vec3 finalCol = inked(col, inkD);
  float cover = max(max(baseMask, stemMask), max(max(shadeMask, capMask), max(bulbCore, fillw(dBulbGlow, max(0.18, px * 1.4)) * 0.85)));
  float rim = EDGE * p_bloom * 0.24 * halo(max(dAll, 0.0), 0.10) * (1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y))));
  float a = max(cover, rim);
  vec3 outCol = mix(mix(c0, c1, 0.5), finalCol, clamp(cover / max(a, 1e-4), 0.0, 1.0));
  return vec4(outCol, a);
}`,
});
