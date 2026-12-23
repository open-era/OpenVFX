// A net of bright lines on a floor, like sunlight through a choppy water surface: cells whose seeds drift on small
// orbits, so the net slides, merges and splits. Every animated term reads U and repeats a whole number of times per
// layer period (it never reads T or SEED), so a looping layer closes with no jump at the seam.
import { defineShape } from '../core/define.ts';

export const causticNet = defineShape({
  name: 'caustic-net',
  about:
    'A net of bright cell edges on a floor: c0 the net, c1 its hot core, c2 a faint tint inside the cells. The net ' +
    'thins to nothing at the edge of the quad.',
  params: {
    /** Cells across the quad, in x and in y. */
    sx: 6,
    sy: 4,
    /** Whole orbits the cell seeds make per period; negative runs them the other way. Rounded. */
    turns: 1,
    /** How far each seed wanders from its cell's middle, 0..0.45. */
    amp: 0.3,
    /** Strength of the surface chop that bends the whole net, 0..1. */
    chop: 0.5,
    /** Half-width of the net's lines, in cell units. */
    line: 0.07,
    /** Waves of light that pass over the net per period; 0 for none. Rounded. */
    waves: 1,
    /** Brightness of the core and the halo, 0..2. */
    bright: 1,
    /** Phase of the seeds, a constant per play. */
    phase: 0,
  },
  thin: 'line',
  glsl: `
vec2 causticEdges(vec2 p, float turns, float amp, float phase) {
  vec2 ip = floor(p);
  vec2 fp = fract(p);
  float d1 = 8.0;
  float d2 = 8.0;
  for (int j = -1; j <= 1; j++) {
    for (int i = -1; i <= 1; i++) {
      vec2 g = vec2(float(i), float(j));
      vec2 id = ip + g;
      float h = hash21(id + vec2(17.3, 4.1));
      float k = hash21(id + vec2(5.7, 29.9));
      float a = 6.2831853 * (U * turns + k + phase);
      vec2 o = vec2(0.5) + amp * vec2(sin(a + 6.2831853 * h), cos(2.0 * a + 6.2831853 * k));
      vec2 r = g + o - fp;
      float d = dot(r, r);
      d2 = min(d2, max(d1, d));
      d1 = min(d1, d);
    }
  }
  return vec2(sqrt(d1), sqrt(d2));
}
vec4 shape(vec2 uv) {
  float turns = floor(p_turns + 0.5);
  float waves = floor(p_waves + 0.5);
  // The chop: the whole net is bent by a slow swell, once per period.
  vec2 warp = p_chop * 0.13 * vec2(sin(6.2831853 * (uv.y * 1.3 + U)), sin(6.2831853 * (uv.x * 1.1 - U)));
  // Flat themes draw lines no thinner than a pixel and pixel art draws them whole art pixels wide, so there the net
  // gets fewer, larger cells and thicker lines.
  float flatTheme = EDGE < 0.2 ? 1.0 : 0.0;
  float coarse = PIXEL > 0.0 ? 0.4 : 1.0;
  vec2 p = (uv + warp) * vec2(p_sx, p_sy) * coarse;
  vec2 f = causticEdges(p, turns, p_amp, p_phase);
  float e = (f.y - f.x) * 0.5;
  float cell = 0.5 * (p_sx + p_sy) * coarse;
  // A wave of light travelling across the floor, brightening and widening the net as it passes.
  float wv = waves > 0.5 ? 0.5 + 0.5 * sin(6.2831853 * (U * waves - dot(uv, vec2(0.6, 0.35)) * 0.8)) : 0.5;
  float edge = max(abs(uv.x), abs(uv.y));
  float room = (1.0 - smoothstep(0.72, 1.0, edge));
  float w = p_line * (0.55 + 0.9 * wv) * room * (1.0 + 1.4 * flatTheme * (PIXEL > 0.0 ? 0.0 : 1.0));
  float wUv = w / cell;
  float d = e / cell;
  float body = stroke(d, wUv) * step(0.001, room);
  float core = stroke(d, wUv * 0.4) * step(0.001, room) * (PIXEL > 0.0 ? step(0.75, wv) : 1.0);
  // Soft themes only: a glow along the lines and a faint tint inside the cells.
  float halo1 = EDGE * 0.5 * p_bright * halo(max(d - wUv, 0.0), wUv * 3.0 + 0.012) * room;
  float tint = EDGE * 0.07 * (0.4 + wv) * smoothstep(0.0, 0.8, f.y - f.x) * room;
  float a = max(max(body, halo1), tint);
  // Patches of the net take the third colour, and so does the crest of each wave of light.
  float third = max(step(0.72, hash21(floor(p * 0.4) + vec2(3.0, 8.0))), smoothstep(0.7, 0.95, wv) * step(0.5, waves));
  vec3 line = mix(mix(c0, c2, third), c1, clamp(core * p_bright, 0.0, 1.0));
  vec3 col = mix(c2, line, clamp(max(body, halo1) / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});
