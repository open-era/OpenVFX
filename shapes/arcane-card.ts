// A playing card that can be turned over, for fans and flips. Colour only through c0, c1 and c2 (the layer's colours).
import { defineShape } from '../core/define.ts';

/**
 * A card with rounded corners, drawn to fill a quad of any width: squash the quad's width to turn the card about its
 * vertical axis. face 0 is the back (c0 with a lattice and frame in c2), face 1 the front (pale c1 with a diamond and
 * corner pips in c2, a frame in c0). gleam sweeps a diagonal band of light over it from 0 to 1 (outside that, none).
 * edge brightens the card's edges, and turn (1 when it is edge-on) turns the whole card white-hot, so a card passing
 * through its edge catches the light.
 */
export const playingCard = defineShape({
  name: 'playing-card',
  about: 'A turnable playing card: back in c0, front in c1, marks in c2; gleam sweeps light over it, edge and turn catch it.',
  params: { face: 0, gleam: -1, edge: 0.5, turn: 0, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  vec2 hb = vec2(ASPECT * 0.92, 0.92);
  float rad = min(0.16, hb.x * 0.8);
  vec2 b = abs(q) - hb + rad;
  float d = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - rad;
  float frame = fillw(abs(d + 0.17) - 0.035, 0.05);
  // Back: a diamond lattice and a frame, in the marks' colour.
  float lat = min(abs(fract((q.x + q.y) * 2.6) - 0.5), abs(fract((q.x - q.y) * 2.6) - 0.5));
  float lines = fillw(lat - 0.08, 0.05);
  vec3 back = mix(c0, c2, max(lines * 0.8, frame));
  // Front: a pale face, a diamond in the middle and a pip in each corner.
  float dia = fillw(abs(q.x) * 1.15 + abs(q.y) * 0.62 - 0.4, 0.06);
  vec2 pc = abs(q) - vec2(hb.x - 0.3, 0.64);
  float pip = fillw(max(pc.x, pc.y) - 0.06, 0.05);
  vec3 front = mix(mix(c1 * 0.88 + c0 * 0.06, c0, frame), c2, max(dia, pip));
  vec3 col = mix(back, front, p_face);
  // A band of light sweeping over the card along a diagonal.
  float s = (q.x * 0.6 + q.y * 0.8);
  float at = mix(-1.3, 1.3, clamp(p_gleam, 0.0, 1.0));
  float on = step(-0.001, p_gleam) * step(p_gleam, 1.0);
  float band = on * (1.0 - smoothstep(0.0, 0.22, abs(s - at)));
  col = min(col + c1 * band * 0.35 * p_edge, vec3(1.0));
  // The edges catch light, and a card edge-on is one bright line.
  float rim = fillw(abs(d + 0.05) - 0.05, 0.05);
  col = mix(col, mix(c0 * 0.5, c1, max(p_face, p_turn)), clamp(rim * (1.0 - p_face), 0.0, 1.0));
  col = mix(col, c1, clamp(rim * p_face * p_edge * (0.35 + 0.65 * p_turn), 0.0, 1.0));
  col = mix(col, c1, p_turn * 0.85);
  float a = max(fill(d), EDGE * 0.18 * p_bloom * p_edge * halo(max(d, 0.0), 0.3));
  return vec4(inked(col, d), a);
}`,
});
