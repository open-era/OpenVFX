// Shapes for ui.insert-coin: a coin door plate with a lit slot, a pair of downward chevrons and a gold token.
// Distances are in quad-height units (p = vec2(uv.x * ASPECT, uv.y)), so every proportion holds on any quad.
import { defineShape } from '../core/define.ts';

/** A metal coin door plate: beveled outer plate (c0), recessed panel (c1), slot with lit rim and bevel line (c2). */
export const coinDoor = defineShape({
  name: 'ui-insert-coin-door',
  about: 'A rounded coin door plate with a recessed panel, corner rivets and a vertical coin slot; pulse lights the slot rim and its glow.',
  params: { pulse: 0.7 },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 w = abs(p) - b + vec2(r);
  return length(max(w, 0.0)) + min(max(w.x, w.y), 0.0) - r;
}
float sdCapsuleV(vec2 p, float halfH, float r) {
  p.y = clamp(p.y, -halfH + r, halfH - r);
  return length(p) - r;
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float lit = clamp(p_pulse, 0.0, 1.0);
  // Outer plate, with a margin to the quad edge for the ink outline.
  vec2 ph = vec2(0.86 * ASPECT, 0.86);
  float dPlate = sdRoundBox(p, ph, 0.14);
  // Recessed inner panel, a little darker than the plate round it.
  vec2 pb = ph - vec2(0.13);
  float dPanel = sdRoundBox(p, pb, 0.09);
  // Vertical coin slot, a little below the plate's middle.
  vec2 sp = p - vec2(0.0, -0.05);
  float sw = max(0.10, PIXEL * 1.6);
  float dSlot = sdCapsuleV(sp, 0.40, sw);
  float rimW = max(0.075, PIXEL * 1.2);
  float dRim = abs(dSlot - rimW * 0.5) - rimW * 0.5;
  // Four small rivets near the panel corners.
  vec2 rp = abs(p) - (pb - vec2(0.10));
  float rivR = max(0.046, PIXEL * 0.75);
  float driv = length(rp) - rivR;
  // Outer plate in c0, recessed panel in c1 darkened.
  vec3 col = mix(c0, c1 * 0.82, 1.0 - smoothstep(-0.014, 0.006, dPanel));
  // Bright bevel line round the panel; it brightens with the pulse.
  float bevel = stroke(dPanel, 0.022);
  col = mix(col, mix(c1 * 0.75, c2, 0.4 + 0.6 * lit), bevel * 0.9);
  // A thin rim light just inside the outer plate edge.
  float dEdge = abs(dPlate + 0.042) - 0.018;
  col = mix(col, mix(c1 * 0.75, c2, 0.3 + 0.6 * lit), fillw(dEdge, 0.3) * 0.7);
  // Rivets.
  col = mix(col, mix(c1, c2, 0.7), fillw(driv, 0.2));
  // Slot: a dark recess cut into the panel.
  float slotA = fillw(dSlot, 0.2);
  vec3 slotCol = c1 * 0.25;
  col = mix(col, slotCol, slotA);
  // A little light catches the top of the slot's inner lip when the prompt is lit.
  vec2 lp = sp - vec2(0.0, 0.26);
  float lip = (1.0 - smoothstep(0.0, 0.12, length(lp * vec2(1.0, 1.8)))) * slotA;
  col = mix(col, mix(c1 * 0.45, c2, lit * 0.8), lip * (0.25 + 0.45 * lit));
  // Slot rim: dim secondary when dark, bright c2 when the prompt lights.
  float rimA = fillw(dRim, 0.2) * (1.0 - slotA);
  col = mix(col, mix(c1 * 0.6, c2, lit), rimA);
  // Soft glow around the slot, on glowing styles only (never flat paint).
  float soft = step(0.2, EDGE);
  float g = soft * lit * halo(max(dSlot - rimW, 0.0), 0.5) * (1.0 - slotA);
  col = mix(col, c2, g * 0.45);
  col = inked(col, dPlate);
  return vec4(col, fillw(dPlate, 0.3));
}`,
});

/** Two stacked downward chevrons pointing at the slot; on is 0..1, dimming or hiding them with the prompt. */
export const coinArrow = defineShape({
  name: 'ui-insert-coin-arrow',
  about: 'Two stacked downward chevrons pointing at the slot: c0 body, c1 soft glow; on 0..1 is how lit they are.',
  params: { on: 1 },
  glsl: `float sdSegment(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float on = clamp(p_on, 0.0, 1.0);
  float t = max(0.12, PIXEL * 0.85);
  vec2 pa = vec2(-0.58, 0.24);
  vec2 pb = vec2(0.0, -0.24);
  vec2 pc = vec2(0.58, 0.24);
  vec2 o1 = vec2(0.0, 0.36);
  vec2 o2 = vec2(0.0, -0.34);
  float d1 = min(sdSegment(p - o1, pa, pb), sdSegment(p - o1, pb, pc)) - t;
  float d2 = min(sdSegment(p - o2, pa, pb), sdSegment(p - o2, pb, pc)) - t;
  float d = min(d1, d2);
  float body = fillw(d, 0.3) * on;
  float soft = step(0.2, EDGE);
  float g = soft * 0.5 * halo(max(d, 0.0), 0.24) * on;
  float alpha = max(body, g);
  vec3 col = mix(c1, c0, clamp(body, 0.0, 1.0));
  return vec4(col, alpha);
}`,
});

/** A gold coin: shaded face, raised rim ring, embossed star and a diagonal glint sweeping across once a period. */
export const coinToken = defineShape({
  name: 'ui-insert-coin-token',
  about: 'A round coin with a raised rim, an embossed star and a glint sweeping across; c0 metal, c1 rim and glint, c2 hot highlight; lit 0..1.',
  params: { lit: 1 },
  glsl: `float sdStar(vec2 p, float r, float inner) {
  float a = atan(p.y, p.x);
  float rr = r * mix(inner, 1.0, 0.5 + 0.5 * cos(5.0 * a));
  return length(p) - rr;
}
vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * ASPECT, uv.y);
  float lit = clamp(p_lit, 0.0, 1.0);
  float R = 0.84;
  float r = length(p);
  float dDisc = r - R;
  float rimR = R - 0.155;
  float bw = max(0.05, PIXEL * 0.75);
  float dRim = abs(r - rimR) - bw;
  float inR = rimR - bw - 0.035;
  float dInner = r - inR;
  float dStar = sdStar(p, 0.33, 0.44);
  // One diagonal glint sweeps across the face per period, clear at both ends of the loop.
  float sweep = mix(-1.30, 1.30, clamp((U - 0.22) / 0.52, 0.0, 1.0));
  float band = abs(dot(p, vec2(0.62, 0.785)) - sweep);
  float shine = (1.0 - smoothstep(0.0, 0.15, band)) * step(0.22, U) * step(U, 0.74);
  // Face: darker toward the bottom, warming with lit.
  vec3 face = mix(c0 * 0.72, c0, smoothstep(-0.82, 0.62, p.y));
  face = mix(face, face * 0.9 + c1 * 0.1, lit);
  vec3 col = face;
  // Recessed inner field.
  float innerA = fill(dInner);
  col = mix(col, face * 0.86, innerA * 0.75);
  // Raised rim ring.
  float rimA = fillw(dRim, 0.25);
  col = mix(col, mix(c0 * 0.8, c1, 0.3 + 0.7 * lit), rimA);
  // Embossed star in the centre.
  float starA = fill(dStar);
  col = mix(col, mix(c0, c2, 0.25 + 0.75 * lit), starA * 0.9);
  // Glint band.
  col = mix(col, c2, shine * innerA * 0.85);
  col = inked(col, dDisc);
  float aDisc = fillw(dDisc, 0.45);
  float soft = step(0.2, EDGE);
  float g = soft * (0.25 + 0.55 * lit) * halo(max(dDisc, 0.0), 0.14);
  return vec4(mix(c1, col, aDisc), max(aDisc, g));
}`,
});
