// Screen shapes for transition.jump-cut-pov: a wide room establishing view that snaps hard into a
// first-person corridor view with two reaching hands, a reticle and a brief cut mark.
// uv is -1..1 across the screen; q = (uv - ANCHOR) * vec2(ASPECT, 1.0) is round screen space with
// the screen 2 high. Paint is in c0/c1/c2 (primary, secondary, accent); INK is used only for the
// theme's own dark cover when the effect is not recoloured.
import { defineShape } from '../core/define.ts';

const COMMON = `
float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}
float segLine(vec2 p, vec2 a, vec2 b, float w) {
  return stroke(segDist(p, a, b), w);
}
float rectSdf(vec2 p, vec2 c, vec2 h) {
  vec2 d = abs(p - c) - h;
  return max(d.x, d.y);
}
float cel(float t, float isFlat) {
  float q = clamp(floor(t * 4.0 + 0.5) / 4.0, 0.0, 1.0);
  return mix(t, q, isFlat);
}
vec2 sway(vec2 q, float calm) {
  vec2 s = vec2(sin(T * 5.3 + PLAY * 6.2831853), sin(T * 4.1 + 1.3 + PLAY * 3.1)) * 0.011;
  return q + s * (1.0 - calm);
}
`;

/**
 * The wide room view: a dark one-point interior with a back wall, side walls, floor, ceiling,
 * a door, a window, a rug, a hanging lamp and widescreen letterbox bars. Opaque over the screen.
 */
export const jumpRoom = defineShape({
  name: 'jump-room',
  about: 'Opaque room establishing shot for a jump-cut transition: walls, floor, ceiling, door, window, rug, lamp and letterbox bars. Animate the layer alpha in and cut out at the scene swap.',
  params: { width: 1, bars: 0.15, units: 4.32, recol: 0, flat: 0, calm: 0 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float A = ASPECT;
  float k = max(0.25, UNIT * p_units);
  float isFlat = p_flat;
  float recol = step(0.5, p_recol);
  float cal = p_calm;

  vec3 base = recol > 0.5 ? c1 : mix(INK, c1, mix(0.30, 0.17, cal));
  vec3 colWall = recol > 0.5 ? c1 : mix(base, c1, mix(0.46, 0.30, cal));
  vec3 colBack = recol > 0.5 ? c1 : mix(base, c1, mix(0.36, 0.24, cal));
  vec3 colFloor = recol > 0.5 ? c0 : mix(base, c0, mix(0.40, 0.22, cal));
  vec3 colFloorNear = recol > 0.5 ? c0 : mix(base, c0, mix(0.58, 0.20, cal));
  vec3 colCeil = recol > 0.5 ? c2 : mix(base, c2, mix(0.30, 0.12, cal));
  vec3 colDoor = recol > 0.5 ? c2 : mix(base, c2, mix(0.62, 0.30, cal));
  vec3 colPane = recol > 0.5 ? c0 : mix(base, c0, mix(0.72, 0.22, cal));
  vec3 colRug = recol > 0.5 ? c2 : mix(base, c2, mix(0.50, 0.26, cal));
  vec3 colLine = recol > 0.5 ? c2 : mix(base, c0, mix(0.85, 0.24, cal));
  vec3 colLine2 = recol > 0.5 ? c0 : mix(base, c2, mix(0.68, 0.22, cal));
  vec3 colBar = recol > 0.5 ? c1 : mix(INK, c1, 0.14);
  vec3 colBarEdge = recol > 0.5 ? c2 : mix(INK, c2, mix(0.72, 0.22, cal));
  vec3 colLamp = recol > 0.5 ? c0 : mix(base, c0, mix(0.84, 0.24, cal));

  float rw = clamp(p_width, 0.65, 1.45);
  float bw = 0.56 * rw * A;
  float ty = 0.46;
  float fy = -0.40;
  float ax = abs(q.x);
  float t = clamp((ax - bw) / max(A - bw, 1e-3), 0.0, 1.0);
  float yTop = mix(ty, 1.0, t);
  float yBot = mix(fy, -1.0, t);
  float dB = max(ax - bw, max(q.y - ty, fy - q.y));
  float dC = yTop - q.y;
  float dF = q.y - yBot;
  float dS = max(bw - ax, max(q.y - yTop, yBot - q.y));

  vec3 col = base;
  col = mix(col, colCeil, fillw(dC, 0.3));
  float fl = fillw(dF, 0.3);
  float depth = cel(clamp((fy - q.y) / (fy + 1.0), 0.0, 1.0), isFlat);
  vec3 floorC = mix(colFloor, colFloorNear, depth * (1.0 - recol));
  col = mix(col, floorC, fl);
  col = mix(col, colWall, fillw(dS, 0.3));
  col = mix(col, colBack, fillw(dB, 0.3));

  // Floorboards fan out from the back wall toward the viewer.
  for (int i = 0; i < 5; i++) {
    float f = -0.66 + 0.33 * float(i);
    float line = segLine(q, vec2(f * bw, fy), vec2(f * A, -1.0), 0.008 * k);
    col = mix(col, colLine, line * fl * 0.42);
  }

  // Rug in the middle of the floor.
  float ry = clamp((fy - q.y) / (fy + 0.92), 0.0, 1.0);
  float rhw = mix(0.20 * A * rw, 0.36 * A, ry);
  float dRug = max(ax - rhw, max(q.y - fy, -0.92 - q.y));
  col = mix(col, colRug, fillw(dRug, 0.2) * fl);
  col = mix(col, colLine2, stroke(abs(dRug + 0.045), 0.010 * k) * fl * 0.8);

  // Side wall skirting, chair rail and cornice in perspective.
  float sideMask = fillw(dS, 0.15);
  col = mix(col, colLine2, stroke(abs(q.y - mix(yBot, yTop, 0.07)), 0.010 * k) * sideMask * 0.6);
  col = mix(col, colLine2, stroke(abs(q.y - mix(yBot, yTop, 0.42)), 0.007 * k) * sideMask * 0.42);
  col = mix(col, colLine2, stroke(abs(q.y - mix(yBot, yTop, 0.93)), 0.008 * k) * sideMask * 0.55);

  // Back wall frame.
  col = mix(col, colLine, stroke(abs(dB), 0.010 * k) * 0.75);

  // Door on the back wall, standing on the floor line.
  float jit = PLAY - 0.5;
  float dcx = (-0.22 + jit * 0.10) * rw * A;
  float dhw = 0.15 * rw * A;
  float dTop = fy + 0.64;
  float dDoor = max(abs(q.x - dcx) - dhw, max(q.y - dTop, fy - q.y));
  col = mix(col, colDoor, fillw(dDoor, 0.18));
  float inDoor = fillw(dDoor, 0.08);
  float dP1 = rectSdf(q, vec2(dcx, fy + 0.46), vec2(dhw * 0.6, 0.13));
  float dP2 = rectSdf(q, vec2(dcx, fy + 0.17), vec2(dhw * 0.6, 0.10));
  col = mix(col, colLine2, stroke(abs(dP1), 0.008 * k) * inDoor * 0.8);
  col = mix(col, colLine2, stroke(abs(dP2), 0.008 * k) * inDoor * 0.8);
  col = mix(col, colLine, stroke(abs(dDoor), 0.011 * k) * 0.9);
  col = mix(col, colPane, fillw(length(q - vec2(dcx + dhw * 0.76, fy + 0.30)) - 0.020 * k, 0.04));

  // Window on the back wall with a cross mullion.
  float wcx = (0.27 - jit * 0.06) * rw * A;
  float whw = 0.13 * rw * A;
  float wcy = 0.12;
  float whh = 0.16;
  float dWin = max(abs(q.x - wcx) - whw, abs(q.y - wcy) - whh);
  float inBack = fillw(dB, 0.1);
  col = mix(col, colPane, fillw(dWin, 0.15) * inBack);
  float vbar = stroke(abs(q.x - wcx), 0.010 * k) * fillw(dWin, 0.05) * inBack;
  float hbar = stroke(abs(q.y - wcy), 0.010 * k) * fillw(dWin, 0.05) * inBack;
  col = mix(col, colWall, max(vbar, hbar));
  col = mix(col, colLine, stroke(abs(dWin), 0.011 * k) * inBack);

  // Ceiling pendant lamp.
  float lampBand = fillw(max(0.34 - q.y, q.y - 1.0), 0.15);
  col = mix(col, colLine2, stroke(abs(q.x), 0.007 * k) * lampBand * 0.85);
  float ly = clamp((q.y - 0.24) / 0.10, 0.0, 1.0);
  float lhw = mix(0.11 * A, 0.045 * A, ly);
  float dShade = max(ax - lhw, max(q.y - 0.34, 0.24 - q.y));
  float haloLamp = halo(max(dShade, 0.0), 0.30) * (1.0 - isFlat) * (1.0 - cal);
  col = mix(col, colLamp, haloLamp * 0.28);
  col = mix(col, colLamp, fillw(dShade, 0.12));
  col = mix(col, colPane, fillw(length(q - vec2(0.0, 0.235)) - 0.028 * A, 0.04));

  // Widescreen letterbox bars with a bright inner hairline.
  float b = clamp(p_bars, 0.02, 0.42);
  float barMask = max(fillw((1.0 - b) - q.y, 0.2), fillw(q.y - (-1.0 + b), 0.2));
  col = mix(col, colBar, barMask);
  col = mix(col, colBarEdge, stroke(abs(abs(q.y) - (1.0 - b)), 0.010 * k) * 0.95);
  return vec4(col, 1.0);
}`,
});

/**
 * The first-person view: a corridor receding to a bright doorway, panel frames on the walls,
 * ceiling beams, floor seams and a central runner rug. Opaque over the screen; a faint handheld
 * sway plays unless calm.
 */
export const jumpPov = defineShape({
  name: 'jump-pov',
  about: 'Opaque first-person corridor view for a jump-cut transition: receding side walls, ceiling, floor, panel frames, beams and a bright doorway ahead. Animate the layer alpha out after the cut.',
  params: { corridor: 1, units: 4.32, recol: 0, flat: 0, calm: 0 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  vec2 q = sway((uv - ANCHOR) * vec2(ASPECT, 1.0), p_calm);
  float A = ASPECT;
  float k = max(0.25, UNIT * p_units);
  float isFlat = p_flat;
  float recol = step(0.5, p_recol);
  float cal = p_calm;

  vec3 base = recol > 0.5 ? c1 : mix(INK, c1, mix(0.30, 0.16, cal));
  vec3 colWall = recol > 0.5 ? c1 : mix(base, c1, mix(0.46, 0.26, cal));
  vec3 colCeil = recol > 0.5 ? c2 : mix(base, c2, mix(0.34, 0.12, cal));
  vec3 colFloor = recol > 0.5 ? c0 : mix(base, c0, mix(0.36, 0.18, cal));
  vec3 colDoor = recol > 0.5 ? mix(c2, c0, 0.32) : mix(base, c0, mix(0.74, 0.24, cal));
  vec3 colFrame = recol > 0.5 ? c0 : mix(base, c0, mix(0.86, 0.24, cal));
  vec3 colLine = recol > 0.5 ? c2 : mix(base, c2, mix(0.66, 0.26, cal));
  vec3 colLine2 = recol > 0.5 ? c0 : mix(base, c0, mix(0.60, 0.22, cal));
  vec3 colRug = recol > 0.5 ? c2 : mix(base, c2, mix(0.55, 0.22, cal));

  float cor = clamp(p_corridor, 0.55, 1.5);
  float dw = 0.185 * cor * A;
  float yt = 0.36;
  float yb = -0.30;
  float ax = abs(q.x);
  float tt = clamp((ax - dw) / max(A - dw, 1e-3), 0.0, 1.0);
  float yTop = mix(yt, 1.0, tt);
  float yBot = mix(yb, -1.0, tt);
  float dCeil = yTop - q.y;
  float dFloor = q.y - yBot;
  float dSide = max(dw - ax, max(q.y - yTop, yBot - q.y));
  float dDoor = max(ax - dw, max(q.y - yt, yb - q.y));

  vec3 col = base;
  col = mix(col, colCeil, fillw(dCeil, 0.3));
  float fl = fillw(dFloor, 0.3);
  col = mix(col, colFloor, fl);
  float sm = fillw(dSide, 0.3);
  col = mix(col, colWall, sm);

  // Wall panel frames: vertical struts and a chair rail in perspective.
  for (int i = 0; i < 4; i++) {
    float f = 0.16 + 0.225 * float(i);
    float xf = dw + f * (A - dw);
    float ybF = mix(yb, -1.0, f);
    float ytF = mix(yt, 1.0, f);
    float vline = segLine(vec2(ax, q.y), vec2(xf, ybF), vec2(xf, ytF), 0.010 * k);
    col = mix(col, colLine, vline * sm * 0.8);
  }
  col = mix(col, colLine2, stroke(abs(q.y - mix(yBot, yTop, 0.42)), 0.009 * k) * sm * 0.55);
  col = mix(col, colLine2, stroke(abs(q.y - mix(yBot, yTop, 0.06)), 0.011 * k) * sm * 0.68);

  // Ceiling beams across the corridor.
  for (int i = 0; i < 3; i++) {
    float f = 0.30 + 0.24 * float(i);
    float yb0 = mix(yt, 1.0, f);
    float xb = dw + f * (A - dw);
    float beam = segLine(q, vec2(-xb, yb0), vec2(xb, yb0), 0.010 * k);
    col = mix(col, colLine, beam * fillw(dCeil, 0.1) * 0.62);
  }

  // Floor seams and a runner rug leading to the doorway.
  for (int i = 0; i < 5; i++) {
    float f = -0.6 + 0.3 * float(i);
    float line = segLine(q, vec2(f * dw, yb), vec2(f * A, -1.0), 0.008 * k);
    col = mix(col, colLine, line * fl * 0.38);
  }
  float ryn = clamp((yb - q.y) / (yb + 1.0), 0.0, 1.0);
  float rhw = mix(0.55 * dw, 0.32 * A, ryn);
  float dRug = max(ax - rhw, max(q.y - yb, -1.0 - q.y));
  col = mix(col, colRug, fillw(dRug, 0.2) * fl);
  col = mix(col, colLine2, stroke(abs(dRug + 0.04), 0.010 * k) * fl * 0.8);

  // Door frame around the bright far doorway.
  float dOuter = max(ax - (dw + 0.045), max(q.y - (yt + 0.045), (yb - 0.045) - q.y));
  col = mix(col, colFrame, fillw(dOuter, 0.2));
  col = mix(col, colLine2, stroke(abs(dOuter), 0.009 * k) * 0.7);
  col = mix(col, colDoor, fillw(dDoor, 0.16));
  // A thin inner reveals line around the opening.
  col = mix(col, colFrame, stroke(abs(dDoor + 0.018), 0.007 * k) * 0.65);
  float glow = halo(max(dDoor, 0.0), 0.34) * (1.0 - isFlat) * (1.0 - cal);
  col = mix(col, colDoor, glow * 0.32);
  return vec4(col, 1.0);
}`,
});

/**
 * Two first-person forearms and mitten hands rising from the bottom corners, with a cuff band and a
 * thumb each. Transparent except where the arms are drawn.
 */
export const jumpHands = defineShape({
  name: 'jump-hands',
  about: 'Two first-person forearms and hands rising from the bottom corners of the frame, with thumb and palm, swaying faintly. Animate the layer alpha out after the cut.',
  params: { reach: 0.55, units: 4.32, recol: 0, flat: 0, calm: 0 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  vec2 q = sway((uv - ANCHOR) * vec2(ASPECT, 1.0), p_calm);
  float A = ASPECT;
  float k = max(0.25, UNIT * p_units);
  float recol = step(0.5, p_recol);
  float cal = p_calm;

  vec3 base = recol > 0.5 ? c1 : mix(INK, c1, mix(0.30, 0.16, cal));
  vec3 colSleeve = recol > 0.5 ? c0 : mix(base, c0, mix(0.82, 0.22, cal));
  vec3 colHand = recol > 0.5 ? c2 : mix(base, c2, mix(0.84, 0.22, cal));
  vec3 colCuff = recol > 0.5 ? c1 : mix(base, c1, mix(0.88, 0.24, cal));
  vec3 colShade = recol > 0.5 ? c1 : mix(base, c1, mix(0.40, 0.18, cal));

  float reach = clamp(p_reach, 0.05, 0.95);
  float yC = -0.95 + 0.58 * reach;
  float xC = 0.45 * A;
  float jit = (PLAY - 0.5) * 0.04;
  vec2 pL = vec2(-xC, yC + jit);
  vec2 pR = vec2(xC, yC + 0.04 - jit);
  vec2 sL = vec2(-0.88 * A, -1.52);
  vec2 sR = vec2(0.88 * A, -1.49);
  float armR = 0.135 * k;

  // Sleeves with a cuff band near each wrist.
  float dSL = segDist(q, sL, pL) - armR;
  float dSR = segDist(q, sR, pR) - armR;
  float dArm = min(dSL, dSR);
  // Cuff: a thick cross band close to the wrist.
  vec2 cL = mix(sL, pL, 0.74);
  vec2 cR = mix(sR, pR, 0.74);
  vec2 dirL = normalize(pL - sL);
  vec2 dirR = normalize(pR - sR);
  vec2 perpL = vec2(-dirL.y, dirL.x);
  vec2 perpR = vec2(-dirR.y, dirR.x);
  float dCuff = min(segDist(q, cL - perpL * (armR + 0.03 * k), cL + perpL * (armR + 0.03 * k)),
                    segDist(q, cR - perpR * (armR + 0.03 * k), cR + perpR * (armR + 0.03 * k))) - 0.030 * k;

  // Open hands posed toward the centre: a palm, three fanned fingers and a thumb.
  vec2 fL = normalize(vec2(0.66, 0.75));
  vec2 fR = normalize(vec2(-0.66, 0.75));
  vec2 gL = vec2(-fL.y, fL.x);
  vec2 gR = vec2(fR.y, -fR.x);
  float dPalm = min(length(q - pL), length(q - pR)) - 0.135 * k;
  float dFing = min(
    min(segDist(q, pL + fL * 0.05 * k + gL * 0.075 * k, pL + fL * 0.27 * k + gL * 0.085 * k),
        segDist(q, pL + fL * 0.05 * k, pL + fL * 0.31 * k)),
        segDist(q, pL + fL * 0.05 * k - gL * 0.075 * k, pL + fL * 0.27 * k - gL * 0.085 * k)) - 0.048 * k;
  float dFingR = min(
    min(segDist(q, pR + fR * 0.05 * k + gR * 0.075 * k, pR + fR * 0.27 * k + gR * 0.085 * k),
        segDist(q, pR + fR * 0.05 * k, pR + fR * 0.31 * k)),
        segDist(q, pR + fR * 0.05 * k - gR * 0.075 * k, pR + fR * 0.27 * k - gR * 0.085 * k)) - 0.048 * k;
  dFing = min(dFing, dFingR);
  float dThumb = min(
    segDist(q, pL + gL * 0.09 * k + fL * 0.02 * k, pL + gL * 0.20 * k + fL * 0.15 * k),
    segDist(q, pR + gR * 0.09 * k + fR * 0.02 * k, pR + gR * 0.20 * k + fR * 0.15 * k)) - 0.055 * k;
  float dHand = min(min(dPalm, dFing), dThumb);

  float aArm = fillw(dArm, 0.14);
  float aHand = fillw(dHand, 0.14);
  float aCuff = fillw(dCuff, 0.08) * aArm;
  float edge = 0.014 * k;
  float aOuter = max(fillw(dArm - edge, 0.12), fillw(dHand - edge, 0.12));

  vec3 cArm = inked(mix(colSleeve, colCuff, aCuff), dArm);
  vec3 cHnd = inked(colHand, dHand);
  vec3 colEdge = recol > 0.5 ? c1 : mix(INK, c1, mix(0.24, 0.12, cal));
  vec3 col = colEdge;
  col = mix(col, cArm, aArm);
  col = mix(col, cHnd, aHand);

  // Finger separation lines on each hand.
  float sep = min(
    min(segDist(q, pL + fL * 0.10 * k + gL * 0.036 * k, pL + fL * 0.26 * k + gL * 0.042 * k),
        segDist(q, pL + fL * 0.10 * k - gL * 0.036 * k, pL + fL * 0.26 * k - gL * 0.042 * k)),
    min(segDist(q, pR + fR * 0.10 * k + gR * 0.036 * k, pR + fR * 0.26 * k + gR * 0.042 * k),
        segDist(q, pR + fR * 0.10 * k - gR * 0.036 * k, pR + fR * 0.26 * k - gR * 0.042 * k)));
  float crease = stroke(sep, 0.007 * k) * aHand;
  col = mix(col, colShade, crease * 0.6);

  float alpha = max(aOuter, max(aArm, aHand));
  return vec4(col, alpha);
}`,
});

/**
 * First-person sight: an eye-mask vignette, four viewfinder corner brackets, a ring reticle, four
 * tick marks and a centre dot. Reticle and brackets stay centred while the corridor sways behind.
 */
export const jumpSight = defineShape({
  name: 'jump-sight',
  about: 'First-person viewfinder overlay: a dark eye-mask vignette, corner brackets and a central ring reticle with ticks and dot. Animate the layer alpha out after the cut.',
  params: { focus: 0.085, vignette: 0.55, units: 4.32, recol: 0, flat: 0, calm: 0 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float A = ASPECT;
  float k = max(0.25, UNIT * p_units);
  float isFlat = p_flat;
  float recol = step(0.5, p_recol);
  float cal = p_calm;

  vec3 base = recol > 0.5 ? c1 : mix(INK, c1, mix(0.30, 0.16, cal));
  vec3 colVig = recol > 0.5 ? c1 : mix(INK, c1, mix(0.12, 0.08, cal));
  vec3 colRing = recol > 0.5 ? c0 : mix(base, c0, mix(0.86, 0.24, cal));
  vec3 colAccent = recol > 0.5 ? c2 : mix(base, c2, mix(0.82, 0.22, cal));

  // Eye-mask vignette, stepped into bands in flat themes.
  vec2 nn = vec2(q.x / A, q.y);
  float rad = length(nn);
  float vg = smoothstep(0.56, 1.12, rad);
  float bands = step(0.28, vg) * 0.45 + step(0.62, vg) * 0.55;
  vg = mix(vg, bands, isFlat);
  float vigA = clamp(vg * clamp(p_vignette, 0.0, 0.95), 0.0, 0.95);

  // Corner viewfinder brackets.
  float m = 0.13;
  float arm = 0.15 * k;
  vec2 p = vec2(abs(q.x), abs(q.y));
  vec2 corner = vec2(A - m, 1.0 - m);
  float dH = segDist(p, vec2(corner.x - arm, corner.y), corner);
  float dV = segDist(p, vec2(corner.x, corner.y - arm), corner);
  float bracket = stroke(min(dH, dV), 0.011 * k);

  // Central ring reticle, ticks and dot.
  float r0 = clamp(p_focus, 0.04, 0.16) * k;
  float lw = 0.010 * k;
  float rl = length(q);
  float ring = stroke(abs(rl - r0), lw);
  float gap = 0.030 * k;
  float tickLen = 0.062 * k;
  vec2 pt = rot2((PLAY - 0.5) * 0.5) * p;
  float dTick = min(segDist(pt, vec2(r0 + gap, 0.0), vec2(r0 + gap + tickLen, 0.0)),
                    segDist(pt, vec2(0.0, r0 + gap), vec2(0.0, r0 + gap + tickLen)));
  float ticks = stroke(dTick, lw * 0.85);
  float dotC = fillw(length(q) - 0.017 * k, 0.04);

  float marks = max(max(ring, ticks), max(dotC, bracket));
  vec3 markCol = mix(colAccent, colRing, max(ring, ticks));
  float a = max(vigA, marks);
  vec3 col = a > 1e-4 ? mix(colVig, markCol, marks / max(a, 1e-4)) : colAccent;
  return vec4(col, a);
}`,
});

/**
 * The jump-cut mark: a bright horizontal cutting line that snaps out from the centre of the frame
 * across the full width, with a short upright tick at its middle.
 */
export const jumpSnap = defineShape({
  name: 'jump-snap',
  about: 'A bright angled cutting line that snaps out from the centre of the frame with a small upright tick, marking the exact cut. Animate its layer alpha in quickly at the cut and out again.',
  params: { snap: 0.035, units: 4.32, recol: 0, flat: 0 },
  glsl: `${COMMON}
vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float A = ASPECT;
  float k = max(0.25, UNIT * p_units);
  float recol = step(0.5, p_recol);
  float prog = clamp(U, 0.0, 1.0);
  vec3 base = recol > 0.5 ? c1 : mix(INK, c1, 0.20);
  vec3 colLine = recol > 0.5 ? c2 : mix(base, c2, 0.86);
  vec3 colCore = recol > 0.5 ? c0 : mix(base, c0, 0.90);
  vec3 col = mix(colLine, colCore, 0.25);

  float grow = clamp(prog / 0.30, 0.0, 1.0);
  float e = 1.0 - pow(1.0 - grow, 3.0);
  float halfW = A * e;
  float thin = 1.0 - 0.6 * smoothstep(0.35, 1.0, prog);
  float w = max(0.004, p_snap * k * thin);
  // A slight diagonal tilt makes the cut read as a camera edit mark.
  vec2 pq = vec2(q.x, q.y - q.x * 0.06);
  float dLine = max(abs(pq.y) - w, abs(pq.x) - halfW);
  float aLine = fillw(dLine, 0.08);
  float dTick = max(abs(q.x) - 0.018 * k, abs(q.y) - 0.13 * k);
  float aTick = fillw(dTick, 0.05);
  float alpha = max(aLine, aTick);
  vec3 c = mix(col, colCore, aTick * 0.7);
  return vec4(c, alpha);
}`,
});
