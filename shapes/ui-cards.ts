// A stack of playing cards seen from the side, edge on: each card is a band of its own colour with a bright upper
// edge, and the whole stack can arch (bent cards), shuffle sideways card by card and carry a light up its edges.
import { defineShape } from '../core/define.ts';

export const cardStack = defineShape({
  name: 'card-stack',
  about:
    'A stack of cards seen edge on, standing on the quad at 0.8 below its middle: c0 the body of each card, c1 its bright ' +
    'upper edge and the travelling light, c2 the band along its lower edge and the lines between cards. count may be fractional: the top card is cut short.',
  params: {
    /** Half-width of a card, in uv units. */
    w: 0.4,
    /** Thickness of one card, in uv units. */
    pitch: 0.1,
    /** Cards in the stack; fractional, 0 draws nothing. */
    count: 8,
    /** How high the middle of the stack arches over its two ends, in uv units (bent cards). */
    bend: 0,
    /** Most a card slides sideways from the column, in uv units. */
    jog: 0,
    /** Where a band of light is up the stack, 0 the bottom card to 1 the top; outside 0..1 it is off. */
    glint: -1,
    /** uv units in one effect unit (1 over the quad half-size), so lines keep their size in units. */
    unit: 0.8,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0, -0.8);
  float arch = p_bend * (1.0 - min(1.0, (q.x * q.x) / (p_w * p_w)));
  float yy = q.y - arch;
  float hgt = p_pitch * p_count;
  float kf = floor(yy / p_pitch);
  float k = clamp(kf, 0.0, max(ceil(p_count) - 1.0, 0.0));
  float f = clamp(yy / p_pitch - kf, 0.0, 1.0);
  float shift = p_jog * (hash21(vec2(k, 3.7)) * 2.0 - 1.0);
  float d = max(max(abs(q.x - shift) - p_w, yy - hgt), -yy);

  // The body of a card, its bright upper edge and the thin dark line between two cards.
  float hi = smoothstep(0.5, 0.78, f);
  float lit = clamp(yy / max(hgt, 1e-3), 0.0, 1.0);
  float g = exp(-pow(abs((lit - p_glint) / 0.1), 2.0)) * step(-0.001, p_glint) * step(p_glint, 1.001);
  vec3 col = mix(c0, c2, 1.0 - smoothstep(0.22, 0.34, f));
  col = mix(col, c1, max(hi * 0.85, g));
  float db = min(f, 1.0 - f) * p_pitch;
  float line = stroke(db, 0.018 * p_unit) * step(0.5, p_count);
  col = mix(col, c2, line * 0.85 * (1.0 - 0.7 * g));

  float on = step(0.02, p_count);
  float a = max(fill(d), EDGE * 0.22 * halo(max(d, 0.0), 0.07)) * on;
  return vec4(inked(col, d), a);
}`,
});
