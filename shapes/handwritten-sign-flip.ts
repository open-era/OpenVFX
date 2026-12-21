import { defineShape } from '../core/define.ts';

/** A hand-cut cardboard message sign on a wooden grip stick, taped at two corners and the stick joint. */
export const flipPlacard = defineShape({
  name: 'flip-placard',
  about:
    'A hand-cut cardboard sign on a wooden grip stick, taped at two corners, with a painted border and a sheen band that sweeps across as it turns.',
  params: { persp: 0, front: 1, sheen: 4 },
  glsl: `float sdBox(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
float sdRoundBox(vec2 p, vec2 b, float r) {
  return sdBox(p, b - vec2(r)) - r;
}
vec4 shape(vec2 uv) {
  // The back face is seen turned around, so its geometry mirrors left to right.
  float s = p_front > 0.5 ? 1.0 : -1.0;
  vec2 root = vec2(uv.x * s, uv.y);
  vec2 q = vec2(root.x, root.y / (1.0 + p_persp * root.x));
  float wob = 0.016 * sin(q.x * 8.0 + 0.7) + 0.011 * sin(q.y * 12.0 + PLAY * 5.0);
  float dBoard = sdRoundBox(q - vec2(0.0, 0.16), vec2(0.86, 0.60), 0.07) + wob;
  float dStick = sdRoundBox(q - vec2(0.0, -0.55), vec2(0.085, 0.29), 0.03) + wob * 0.5;
  vec2 t1 = rot2(-0.58) * (q - vec2(-0.68, 0.60));
  float dTape1 = sdRoundBox(t1, vec2(0.19, 0.065), 0.022);
  vec2 t2 = rot2(0.62) * (q - vec2(0.68, -0.32));
  float dTape2 = sdRoundBox(t2, vec2(0.18, 0.062), 0.022);
  float dTape3 = sdRoundBox(q - vec2(0.0, -0.38), vec2(0.17, 0.05), 0.018);
  float dTape = min(min(dTape1, dTape2), dTape3);
  float dAll = min(min(dBoard, dStick), dTape);
  float rimW = 0.058 + wob * 1.6;
  float dRim = max(dBoard + 0.010, -(dBoard + 0.010 + rimW));
  // Paper grain and a soft light fall across the card.
  vec2 gp = q + vec2(PLAY * 9.3, PLAY * 4.7);
  float softEdge = smoothstep(0.10, 0.50, EDGE);
  float grain = 0.95 + mix(0.07, 0.14, softEdge) * (vnoise(gp * 24.0) - 0.5);
  float fibre = 0.985 + 0.03 * (vnoise(gp * vec2(58.0, 10.0)) - 0.5);
  float lit = smoothstep(-0.40, 0.72, q.y - 0.16);
  vec3 frontCol = c0 * grain * fibre * (0.90 + 0.13 * lit);
  vec3 backCol = c1 * grain * fibre * (1.02 - 0.11 * lit);
  float rules = fillw(abs(fract((q.y - 0.16) * 3.6 + 0.5) - 0.5) - 0.010, 0.08);
  backCol = mix(backCol, mix(c1, c0, 0.55), rules * 0.26);
  vec3 faceCol = mix(backCol, frontCol, p_front);
  // Painted hand-drawn border just inside the card edge.
  float rimT = clamp((-dBoard - 0.010) / max(rimW, 0.001), 0.0, 1.0);
  vec3 rimCol = mix(mix(c2, c1, 0.24), mix(c2, c0, 0.32), p_front);
  rimCol = mix(rimCol, c0, smoothstep(0.72, 1.0, rimT) * 0.30);
  rimCol *= 0.94 + 0.10 * grain;
  // Masking tape strips.
  vec3 tapeCol = mix(c2, c1, 0.34 + 0.16 * clamp(-dTape / 0.04, 0.0, 1.0));
  tapeCol = mix(tapeCol, c0, fillw(abs(dTape + 0.012) - 0.008, 0.06) * 0.38);
  tapeCol *= 0.95 + 0.08 * grain;
  // Wooden grip stick with a lit edge and grain along its length.
  float sx = clamp(q.x / 0.085, -1.0, 1.0);
  float wood = 0.96 + 0.06 * (vnoise(vec2(q.x * 30.0, q.y * 12.0) + PLAY * 8.0) - 0.5);
  vec3 stickCol = mix(mix(c0, c1, 0.25), mix(c0, c1, 0.80), 0.5 + 0.5 * sx) * wood * (0.86 + 0.16 * smoothstep(-0.84, -0.30, q.y));
  // A diagonal sheen crosses the card while it turns.
  float diag = q.x * 0.85 + (q.y - 0.16) * 0.52 - p_sheen;
  float sheenBand = exp(-diag * diag * 11.0);
  vec3 sheenCol = mix(c1, c2, 0.35 + 0.25 * p_front);
  // Compose the pieces.
  float cBoard = fillw(dBoard, 0.16);
  float cStick = fillw(dStick, 0.14);
  float cRim = fillw(dRim, 0.14) * cBoard;
  float cTape = fillw(dTape, 0.12);
  vec3 col = stickCol;
  col = mix(col, faceCol, cBoard);
  col = mix(col, rimCol, cRim);
  col = mix(col, tapeCol, cTape);
  col = mix(col, sheenCol, sheenBand * 0.28 * max(cBoard, cTape));
  vec3 outCol = inked(col, dAll);
  float a = fillw(dAll, 0.20);
  float edgeMask = 1.0 - smoothstep(0.80, 0.96, max(abs(uv.x), abs(uv.y)));
  float haloA = EDGE * 0.30 * halo(max(dAll, 0.0), 0.11) * edgeMask;
  vec3 haloCol = mix(c2, c1, 0.40);
  float outA = max(a, haloA);
  vec3 rgb = mix(haloCol, outCol, clamp(a / max(outA, 1e-4), 0.0, 1.0));
  return vec4(rgb, outA);
}`,
});

/** Hand-drawn marker flourishes for one sign face: a wavy underline that draws on, a rough star and two ink dots. */
export const flipMarker = defineShape({
  name: 'flip-marker',
  about:
    'Hand-drawn marker flourishes for a sign face: a wavy underline that draws on, a rough sparkle star and two ink dots.',
  params: { persp: 0, front: 1, run: 1, pop: 1, span: 0.5, drop: -0.15, weight: 1 },
  glsl: `float sdStar4(vec2 p, float r) {
  vec2 a = abs(p);
  return max(a.x + a.y * 1.75, a.y + a.x * 1.75) - r;
}
float waveLine(float x) {
  return p_drop + 0.022 * sin(x * 8.2 + 0.6 + (1.0 - p_front) * 1.9) + 0.012 * sin(x * 16.5 + 2.1);
}
vec4 shape(vec2 uv) {
  float s = p_front > 0.5 ? 1.0 : -1.0;
  vec2 root = vec2(uv.x * s, uv.y);
  vec2 q = vec2(root.x, root.y / (1.0 + p_persp * root.x));
  // Wavy marker underline, drawn from left to right as p_run opens.
  float wHalf = p_span;
  float ex = clamp(q.x, -wHalf, wHalf);
  float thick = (0.040 + 0.011 * sin(q.x * 11.0 + 0.7 + (1.0 - p_front) * 0.9)) * p_weight;
  float dLine = length(vec2(q.x - ex, q.y - waveLine(ex))) - thick;
  dLine += 0.006 * (vnoise(q * 28.0 + PLAY * 7.0) - 0.5);
  float cut = mix(-wHalf - 0.14, wHalf + 0.10, p_run);
  dLine = max(dLine, q.x - cut);
  float cLine = fillw(dLine, 0.14);
  // Rough hand-drawn sparkle star and two ink dots in the top right of the card.
  vec2 sc = vec2(0.54 * s, 0.46) - q;
  vec2 sr = rot2(0.24 * s) * sc;
  float rad = max(0.0001, 0.104 * p_pop * (0.62 + 0.38 * p_weight));
  float dStar = sdStar4(sr, rad) + 0.006 * (vnoise(q * 24.0 + 3.3 + PLAY * 5.0) - 0.5);
  float cStar = fillw(dStar, 0.11) * step(0.01, p_pop);
  float dCore = sdStar4(sr, rad * 0.44);
  float cCore = fillw(dCore, 0.06) * step(0.01, p_pop);
  // Two ink dots trailing the star.
  float dDot1 = length(q - vec2(0.37 * s, 0.61)) - 0.022 * p_pop * (0.6 + 0.4 * p_weight);
  float dDot2 = length(q - vec2(0.68 * s, 0.31)) - 0.017 * p_pop * (0.6 + 0.4 * p_weight);
  float cDots = fillw(min(dDot1, dDot2), 0.09) * step(0.01, p_pop);
  // Colour: underline sweeps accent into primary, sparkle is accent with a primary heart.
  vec3 lineCol = mix(c0, c1, 0.26 * smoothstep(-wHalf, wHalf, q.x));
  vec3 col = lineCol;
  float cov = cLine;
  col = mix(col, c0, cStar);
  cov = max(cov, cStar);
  col = mix(col, c1, cCore * cStar * 0.70);
  col = mix(col, c1, cDots);
  cov = max(cov, cDots);
  return vec4(col, cov);
}`,
});
