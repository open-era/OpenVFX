// Shapes for the open-fridge light: a wedge of light across the floor tiles, the shadow bars of the shelves inside
// it, glossy streaks where the tiles reflect it, and a chair whose leg the shadow bars climb.
// The three floor shapes share one frame: the fridge gap is at uv (-0.8, 0) and the light runs along +x, so a layer
// of each, drawn in one box, lines up. `open` is the wedge's half-angle in radians, `len` its length in uv.
import { defineShape } from '../core/define.ts';

/** A wedge of light on the floor, hot near the gap and cooler at its far end, with the joints of the floor tiles in it. */
export const fridgeWedge = defineShape({
  name: 'fridge-wedge',
  about: 'A cone of light that fans out from a gap at the left: c1 hot near the gap, c0 through the middle, c2 at the far end; tile joints cut it. Animate open (half-angle) from 0 for a door swinging open.',
  params: { open: 0.5, len: 1.1, tile: 0.26, lum: 1, fall: 0.9, joint: 0.5, gap: 0.2, thick: 0.35, phase: 1, cut: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(-0.8, 0.0);
  float r = length(q);
  float ang = atan(abs(q.y), q.x);
  float soft = smoothstep(0.1, 0.5, EDGE);
  float d = max((ang - p_open) * max(r, 0.02), r - p_len);
  float t = clamp(r / p_len, 0.0, 1.0);
  float side = 1.0 - 0.3 * smoothstep(0.4, 1.0, ang / max(p_open, 0.01));
  float lit = mix(1.0, (0.2 + 0.8 * pow(1.0 - t, p_fall)) * side * p_lum, soft);
  float bd = (abs(fract(q.x / p_gap - p_phase + 0.5) - 0.5) - 0.5 * p_thick) * p_gap;
  lit *= 1.0 - p_cut * soft * (1.0 - smoothstep(-0.01, 0.03, bd)) * smoothstep(0.03, 0.14, q.x);
  float a = fill(d) * lit * step(0.004, p_open);
  float near = mix(step(0.4 * p_lum, t), smoothstep(0.0, 0.6, t), soft);
  float far = mix(step(0.74, t), smoothstep(0.4, 1.0, t), soft);
  vec3 col = mix(mix(c1, c0, near), c2, far);
  vec2 g = abs(fract(uv / p_tile + 0.5) - 0.5) * p_tile;
  float joint = stroke(min(g.x, g.y), 0.006 + 0.006 * (1.0 - soft));
  col = mix(col, col * 0.7, joint * p_joint);
  return vec4(inked(col, d), a);
}`,
});

/** The dark bars the shelves leave in the light: bands across the wedge that can slide away along it. */
export const shelfShadow = defineShape({
  name: 'shelf-shadow',
  about: 'Bands across a light wedge, in the wedge frame of fridge-wedge. phase slides them along the light.',
  params: { open: 0.5, len: 1.1, gap: 0.2, thick: 0.35, phase: 0, dim: 0.8, fall: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(-0.8, 0.0);
  float r = length(q);
  float ang = atan(abs(q.y), q.x);
  float soft = smoothstep(0.1, 0.5, EDGE);
  float dw = max((ang - p_open) * max(r, 0.02), r - p_len);
  float t = clamp(r / p_len, 0.0, 1.0);
  float s = q.x / p_gap - p_phase;
  float bd = (abs(fract(s + 0.5) - 0.5) - 0.5 * p_thick) * p_gap;
  float lead = smoothstep(0.03, 0.14, q.x);
  float d = max(bd, dw + 0.01);
  float a = fill(d) * lead * step(0.004, p_open);
  a *= mix(1.0, (0.2 + 0.8 * pow(1.0 - t, p_fall)) * p_dim, soft);
  return vec4(c0, a);
}`,
});

/** Long glossy streaks on the floor tiles where the open door's light is mirrored. */
export const floorSheen = defineShape({
  name: 'floor-sheen',
  about: 'Three lens-shaped highlights along a light wedge, in the wedge frame of fridge-wedge; gloss sets their size.',
  params: { open: 0.5, len: 1.1, gloss: 0.5 },
  glsl: `float lens(vec2 q, vec2 c, vec2 ab) {
  return (length((q - c) / ab) - 1.0) * min(ab.x, ab.y);
}
vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(-0.8, 0.0);
  float soft = smoothstep(0.1, 0.5, EDGE);
  float sp = sin(p_open);
  float g = p_gloss;
  float d0 = lens(q, vec2(0.46 * p_len, 0.0), vec2(0.2 * p_len * (0.5 + g), 0.025 + 0.04 * g));
  float d1 = lens(q, vec2(0.72 * p_len, 0.5 * sp * 0.72 * p_len), vec2(0.1 * p_len * (0.5 + g), 0.02 + 0.03 * g));
  float d2 = lens(q, vec2(0.72 * p_len, -0.5 * sp * 0.72 * p_len), vec2(0.1 * p_len * (0.5 + g), 0.02 + 0.03 * g));
  float d = min(d0, min(d1, d2));
  float a = max(fill(d), soft * 0.5 * halo(max(d, 0.0), 0.08)) * step(0.004, p_open);
  a *= mix(1.0, 0.35 + 0.65 * g, soft);
  return vec4(mix(c0, c1, (1.0 - smoothstep(-0.05, 0.0, d))), a);
}`,
});

/** A chair seen from the side: two legs under a seat, lit from the left, with shelf shadows riding up the legs. */
export const chairLeg = defineShape({
  name: 'chair-leg',
  about: 'Two chair legs and a seat edge in a tall box, lit from the left, with bars that climb the legs (phase) and pinch off before the seat.',
  params: { gap: 0.35, thick: 0.35, phase: 0, half: 0.7, lum: 1 },
  glsl: `float box(vec2 p, vec2 c, vec2 h) {
  vec2 e = abs(p - c) - h;
  return length(max(e, 0.0)) + min(max(e.x, e.y), 0.0);
}
vec4 shape(vec2 uv) {
  float d1 = box(uv, vec2(-0.45, -0.07), vec2(0.2, 0.93));
  float d2 = box(uv, vec2(0.62, -0.07), vec2(0.18, 0.93));
  float ds = box(uv, vec2(0.1, 0.9), vec2(0.8, 0.1));
  float legs = min(d1, d2);
  float d = min(legs, ds);
  float soft = smoothstep(0.1, 0.5, EDGE);
  float inSeat = step(ds, legs);
  float inRear = (1.0 - inSeat) * (1.0 - step(d1, d2));
  vec3 body = c0 * mix(1.0, 0.62, inRear);
  body = mix(body, c0 * 0.82, inSeat);
  float s = (uv.y + 1.0) * p_half / p_gap - p_phase;
  float top = (uv.y + 1.0) * 0.5;
  float thick = p_thick * (1.0 - smoothstep(0.35, 0.84, top));
  float bd = (abs(fract(s + 0.5) - 0.5) - 0.5 * thick) * p_gap / p_half;
  float bar = fillw(max(bd, legs + 0.02), 0.1) * (1.0 - inSeat);
  vec3 col = mix(body, c1, bar);
  float rim = stroke(uv.x + 0.45 + 0.2 - 0.035, 0.035) * step(d1, 0.0) * step(uv.y, 0.78) * (1.0 - bar);
  col = mix(col, c2, rim * mix(0.85, 0.6, soft));
  col *= mix(1.0, p_lum, 0.5 * soft);
  return vec4(inked(col, d), fill(d));
}`,
});
