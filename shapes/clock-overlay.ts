// Shapes for ui.clock-corner-slide: a rounded HUD clock widget with a recessed dial and hour ticks, its hands and
// hub, a crown knob, and corner brackets framing the corner it docks into. Colour comes only from the layer's roles
// (c0, c1, c2).
import { defineShape } from '../core/define.ts';

/** The rounded square clock plate: bezel rim, recessed dial face, hour ticks and a slim status bar at the bottom. */
export const clockOverlayFace = defineShape({
  name: 'clock-overlay-face',
  about: 'Rounded HUD clock plate with a bezel rim, recessed dial face, hour tick marks and a bottom bar; c0 plate, c1 bezel and ticks, c2 dial face.',
  params: { marks: 12 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 h = abs(uv) - vec2(0.78) + 0.26;
  float dPlate = length(max(h, 0.0)) + min(max(h.x, h.y), 0.0) - 0.26;
  float plate = fill(dPlate);
  float inner = fillw(dPlate + 0.10, 0.09);
  float body = fillw(dPlate + 0.16, 0.09);
  vec2 p = uv - vec2(0.0, 0.02);
  float r = length(p);
  float face = fillw(r - 0.515, 0.10);
  float a = atan(p.x, p.y + 0.00001);
  float stepA = 6.2831853 / max(p_marks, 1.0);
  float idx = floor(a / stepA + 0.5);
  float ca = idx * stepA;
  float sn = sin(ca);
  float cs = cos(ca);
  vec2 tp = vec2(p.x * cs - p.y * sn, p.x * sn + p.y * cs);
  float quarter = step(0.95, cos(4.0 * a));
  float thw = max(mix(0.030, 0.046, quarter), 0.55 * PIXEL);
  float thl = max(mix(0.058, 0.090, quarter), 0.55 * PIXEL);
  vec2 tb = abs(tp - vec2(0.0, 0.335 + thl)) - vec2(thw, thl);
  float dTick = length(max(tb, 0.0)) + min(max(tb.x, tb.y), 0.0);
  float tick = fillw(dTick, 0.05);
  vec2 pq = abs(uv - vec2(0.0, -0.585)) - vec2(0.235, 0.026);
  float dBar = length(max(pq, 0.0)) + min(max(pq.x, pq.y), 0.0) - 0.026;
  float bar = fillw(dBar, 0.045);
  vec3 faceCol = mix(c2, c0, 0.40 * smoothstep(0.0, 0.52, r));
  vec3 col = c0;
  col = mix(col, mix(c1, c0, 0.55), inner * (1.0 - body));
  col = mix(col, c1, clamp(plate - inner, 0.0, 1.0));
  col = mix(col, faceCol, face);
  col = mix(col, c1, bar * inner);
  col = mix(col, c1, tick);
  float glow = EDGE * 0.42 * halo(max(dPlate, 0.0), 0.085);
  return vec4(inked(col, dPlate), max(plate, glow));
}`,
});

/** The hour hand, longer minute hand, slim second hand and central hub. Angles are clockwise from 12 o'clock. */
export const clockOverlayHands = defineShape({
  name: 'clock-overlay-hands',
  about: 'Hour, minute and second hands on a central hub, angles in radians clockwise from 12 o\'clock; c0 hands, c1 hour and hub, c2 accent.',
  params: { hour: 5.3, minute: 1.05, second: 0.4, weight: 1 },
  glsl: `float hand(vec2 p, float a, float reach, float w, float tail) {
  vec2 axis = vec2(sin(a), cos(a));
  float x = abs(dot(p, vec2(axis.y, -axis.x)));
  float y = dot(p, axis);
  float k = clamp(y / reach, 0.0, 1.0);
  float ww = w * (1.0 - 0.58 * k);
  return max(x - ww, max(-y - tail, y - reach + 1.7 * x));
}
vec4 shape(vec2 uv) {
  vec2 p = uv - vec2(0.0, 0.02);
  float hr = hand(p, p_hour, 0.285, 0.062 * p_weight, 0.075);
  float mn = hand(p, p_minute, 0.425, 0.042 * p_weight, 0.095);
  float sc = hand(p, p_second, 0.465, 0.016 * p_weight, 0.120);
  float hub = length(p) - 0.055;
  float d = min(min(hr, mn), min(sc, hub));
  vec3 col = c0;
  col = mix(col, c1, fillw(hr, 0.05));
  col = mix(col, c1, fillw(hub, 0.045));
  return vec4(inked(col, d * 3.0), fillw(d, 0.055));
}`,
});

/** The watch crown and stem sitting on the top edge of the clock plate. */
export const clockOverlayCrown = defineShape({
  name: 'clock-overlay-crown',
  about: 'A small watch crown and stem on top of the clock plate; c0 body, c1 crest highlight.',
  params: { ridge: 0.045 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 s = abs(uv - vec2(0.0, 0.785)) - vec2(0.075 - 0.03, 0.065 - 0.03);
  float dStem = length(max(s, 0.0)) + min(max(s.x, s.y), 0.0) - 0.03;
  vec2 q = abs(uv - vec2(0.0, 0.875)) - vec2(0.165 - 0.065, 0.075 - 0.065);
  float dKnob = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.065;
  float d = min(dStem, dKnob);
  float crest = fillw(abs(uv.y - 0.895) - 0.015, p_ridge) * fillw(abs(uv.x) - 0.105, 0.04);
  vec3 col = mix(c0, c1, crest);
  return vec4(inked(col, d * 2.4), fillw(d, 0.06));
}`,
});

/** Four HUD corner brackets framing the dock square: the corner slot the clock slides into. */
export const clockOverlayDock = defineShape({
  name: 'clock-overlay-dock',
  about: 'Four HUD corner brackets framing a square dock slot; c0 bracket, c1 inner highlight.',
  params: { box: 0.80, arm: 0.26, thick: 0.085 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = abs(uv);
  float bx = p_box;
  float arm = p_arm;
  float th = p_thick;
  float dH = max(abs(p.x - (bx - arm * 0.5)) - arm * 0.5, abs(p.y - bx) - th * 0.5);
  float dV = max(abs(p.x - bx) - th * 0.5, abs(p.y - (bx - arm * 0.5)) - arm * 0.5);
  float d = min(dH, dV);
  float core = fillw(d - th * 0.22, 0.05);
  vec3 col = mix(c0, c1, core);
  float body = fillw(d, 0.08);
  float glow = EDGE * 0.5 * halo(max(d, 0.0), th * 0.9 + 0.025);
  return vec4(inked(col, d * 2.0), max(body, glow));
}`,
});
