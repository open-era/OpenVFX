// A slanted steel chute seen from the side, for ambient.metal-loops-chute. The bed line is uv.y = 0: the tall far
// plate rises behind it, the bright lip and plated near side hang below it, and raised end stops cap both ends.
import { defineShape } from '../core/define.ts';

export const metalChute = defineShape({
  name: 'metal-chute',
  about: 'A slanted steel channel from the side: a tall far plate, a bright lip, a plated near side and raised end stops.',
  params: { x0: -0.92, x1: 0.92, wall: 0.88, depth: 0.84, lip: 0.07, plate: 0.5, stop: 0.9, stopW: 0.1, panel: 0.32, section: 0 },
  glsl: `float sdBox(vec2 p, vec2 c, vec2 h, float r) {
  vec2 q = abs(p - c) - h + r;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float hw = 0.5 * (p_x1 - p_x0);
  float mx = 0.5 * (p_x0 + p_x1);
  float edgeW = max(0.016, 0.9 * PIXEL);
  float rivetR = max(0.03, 0.8 * PIXEL);
  float dWall = sdBox(uv, vec2(mx, 0.5 * p_wall), vec2(hw, 0.5 * p_wall), 0.06);
  float dSide = sdBox(uv, vec2(mx, 0.5 * (p_lip - p_depth)), vec2(hw, 0.5 * (p_lip + p_depth)), 0.05);
  float dStopL = sdBox(uv, vec2(p_x0 + p_stopW, 0.5 * p_stop), vec2(p_stopW, 0.5 * p_stop), 0.05);
  float dStopR = sdBox(uv, vec2(p_x1 - p_stopW, 0.5 * p_stop), vec2(p_stopW, 0.5 * p_stop), 0.05);
  float dStops = min(dStopL, dStopR);
  float d = min(min(dWall, dSide), dStops);

  float u = (uv.x - p_x0) / max(0.12, p_panel);
  float seamD = (0.5 - abs(fract(u) - 0.5)) * p_panel;
  float centreD = abs(fract(u) - 0.5) * p_panel;
  float insideX = step(abs(uv.x - mx), hw - 0.28);
  float inLip = fillw(-(uv.y + p_lip), 0.08);
  float inFlange = fillw(uv.y + p_plate, 0.08);
  float inPlate = clamp(1.0 - inLip - inFlange, 0.0, 1.0);
  float aboveLip = fillw(p_lip - uv.y, 0.08);

  // Far plate behind the bed: accent with panel seams, a dark foot, a raised rail and rivets.
  vec3 wallCol = mix(c2 * 0.62, c2, clamp(uv.y / max(p_wall, 0.1), 0.0, 1.0));
  wallCol = mix(wallCol, c2 * 0.38, fillw(uv.y - (p_lip + 0.07), 0.07) * 0.85);
  wallCol = mix(wallCol, c2 * 0.42, stroke(seamD, edgeW) * insideX * aboveLip * 0.85);
  wallCol = mix(wallCol, c1, fillw((p_wall - 0.085) - uv.y, 0.10) * 0.95);
  wallCol = mix(wallCol, c1 * 0.82, fillw(length(vec2(centreD, uv.y - (p_wall - 0.2))) - rivetR, 0.12) * insideX * aboveLip * 0.9);

  // Near side: brushed primary plate, lower secondary flange, bright lip, seams and bolts.
  float brush = vnoise(vec2(uv.x * 4.0, uv.y * 24.0));
  vec3 sideCol = mix(c0 * 0.82, c0, 0.25 + 0.75 * brush);
  sideCol = mix(sideCol, c1 * 0.7, inFlange);
  sideCol = mix(sideCol, c1, inLip);
  sideCol = mix(sideCol, c0 * 0.42, stroke(seamD, edgeW) * inPlate * insideX * 0.8);
  sideCol = mix(sideCol, c1, fillw(length(vec2(centreD, uv.y + 0.5 * p_plate + 0.03)) - rivetR, 0.12) * inPlate * insideX * 0.9);
  sideCol = mix(sideCol, c2, fillw(abs(uv.y + p_lip * 0.45) - 0.014, 0.16) * insideX * 0.85);

  // End stops standing above the bed at both ends.
  vec3 stopCol = mix(c1 * 0.72, c1, clamp(uv.y / max(p_stop, 0.1), 0.0, 1.0));
  stopCol = mix(stopCol, c2, fillw((p_stop - 0.075) - uv.y, 0.10) * 0.9);
  stopCol = mix(stopCol, c1 * 0.35, stroke(dStops + 0.045, max(0.015, 0.8 * PIXEL)) * 0.85);

  vec3 col = wallCol;
  float dd = dWall;
  if (dSide < dd) { col = sideCol; dd = dSide; }
  if (dStops < dd) { col = stopCol; dd = dStops; }
  // The far rail, solid bed lip and near plating meet on the same line in side view.
  if (p_section < -0.5) { d = min(dWall, dStops); col = dStops < dWall ? stopCol : wallCol; }
  if (p_section > 0.5) { d = min(dSide, dStops); col = dStops < dSide ? stopCol : sideCol; }
  if (p_section > 1.5) { d = max(dSide, abs(uv.y) - p_lip); col = sideCol; }
  return vec4(inked(col, d), fillw(d, 0.10));
}`,
});

// A thick metal hoop seen face-on, for ambient.metal-loops-chute. The quad turns with the loop, so the highlight arc
// and the weld seam sweep round as it tumbles; the hole is left transparent so the chute shows through it.
export const metalLoop = defineShape({
  name: 'metal-loop',
  about: 'A thick metal hoop seen face-on: bevelled band, machined groove, a bright highlight arc and a weld seam.',
  params: { rad: 0.56, half: 0.15, seam: 0.55, hi: 2.25, arc: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = abs(r - p_rad) - p_half;
  float t = clamp((r - (p_rad - p_half)) / max(2.0 * p_half, 0.001), 0.0, 1.0);
  float ang = atan(uv.y, uv.x);
  float edgeW = max(0.018, 1.1 * PIXEL);

  // Round bevel: darker toward both rims of the band.
  float bevel = fillw(abs(t - 0.5) - 0.3, 0.22);
  vec3 col = mix(c0, c1, bevel * 0.82);
  // Machined groove around the middle of the band.
  col = mix(col, c1 * 0.55, fillw(abs(t - 0.5) - 0.035, 0.16) * 0.7);
  // Highlight arc fixed on the hoop: it sweeps round as the hoop tumbles.
  float da = abs(atan(sin(ang - p_hi), cos(ang - p_hi)));
  float hiMask = fillw(da - p_arc * 0.85, 0.3) * fillw(abs(t - 0.36) - 0.12, 0.24);
  col = mix(col, c2, hiMask * 0.95);
  // A smaller glint opposite it.
  float dg = abs(atan(sin(ang - p_hi - 3.14159), cos(ang - p_hi - 3.14159)));
  float gl2 = fillw(dg - 0.24, 0.3) * fillw(abs(t - 0.64) - 0.11, 0.24);
  col = mix(col, c2, gl2 * 0.5);
  // Weld seam across the band.
  float ds = abs(atan(sin(ang - p_seam), cos(ang - p_seam)));
  col = mix(col, c1 * 0.42, stroke(ds * max(r, 0.05), edgeW) * 0.85);
  return vec4(inked(col, d), fillw(d, 0.12));
}`,
});
