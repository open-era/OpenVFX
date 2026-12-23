// A rammed-earth tower seen face on, built in horizontal courses of packed clay, with a line of low sun that
// slides down its face.
import { defineShape } from '../core/define.ts';

/**
 * The tower face. `front` is where the edge of the sunlight is, measured along the sun's direction: above it the clay is
 * lit (c0, with a hot edge in c2), below it the clay is in shade (c1). `tilt` leans that line so the sun is to one side.
 * Each course of clay has its own tone and a lit lip over a dark undercut that shows most in the raking light at the
 * edge of the sun. The timber formwork leaves board lines in shadow, which fade with `form`.
 */
export const tabiaTower = defineShape({
  name: 'tabia-tower',
  about: 'A tapering rammed-earth tower in courses. c0 lit clay, c1 clay in shade, c2 the hot edge of the sunlight.',
  params: { front: -1.5, tilt: 0.3, courses: 8, grain: 1, form: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float yb = -0.95;
  float yt = 0.85;
  float k = clamp((uv.y - yb) / (yt - yb), 0.0, 1.0);
  float half_ = mix(0.5, 0.41, k);
  // A slightly wider cap at the top, as a rammed-earth wall has.
  half_ += 0.03 * smoothstep(0.9, 0.97, k);
  vec2 q = vec2(abs(uv.x) - half_, abs(uv.y - (yb + yt) * 0.5) - (yt - yb) * 0.5);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.015;
  float a = fillw(d, 0.25);

  // Courses of packed clay, each with its own wavy joint.
  float n = max(p_courses, 1.0);
  float ch = (yt - yb) / n;
  float wob = (vnoise(vec2(uv.x * 4.0, floor((uv.y - yb) / ch) * 3.7)) - 0.5) * 0.3 * ch;
  float yy = (uv.y + wob - yb) / ch;
  float id = floor(yy);
  float f = fract(yy);
  float tone = hash21(vec2(id, 3.0));

  // The sun: lit above the front, in shade below it, with a soft edge.
  float s = uv.y - p_tilt * uv.x;
  float lit = smoothstep(p_front - 0.06, p_front + 0.06, s);
  float edge = exp(-pow(abs((s - p_front) / 0.07), 2.0)) * step(-1.2, p_front) * step(p_front, 1.45);
  // Raking light: the relief shows most close to the edge of the sun and softens in full light.
  float rake = mix(0.6, 1.0, exp(-max(s - p_front, 0.0) * 1.6));

  vec3 clay = mix(c0, c1, tone * 0.28);
  vec3 col = mix(c1 * 0.78, clay, lit);

  // Grain: speckle, long horizontal streaks of settled clay and the odd pebble.
  float speck = vnoise(uv * vec2(40.0, 70.0)) + 0.5 * vnoise(uv * vec2(95.0, 150.0));
  float streak = vnoise(vec2(uv.x * 7.0, uv.y * 90.0 + id));
  float pebble = step(0.965, hash21(floor(uv * vec2(34.0, 50.0)) + id));
  float rough = (speck - 0.75) * 0.5 + (streak - 0.5) * 0.35;
  col *= 1.0 + rough * 0.45 * p_grain;
  col = mix(col, c2, pebble * 0.35 * p_grain * lit);

  // Relief: the lit lip of each course over the dark undercut of the one above.
  float lip = smoothstep(0.72, 0.9, f) * (1.0 - smoothstep(0.9, 1.0, f));
  float under = 1.0 - smoothstep(0.0, 0.2, f);
  col = mix(col, c2, lip * 0.28 * lit * rake);
  col *= 1.0 - under * (0.3 + 0.2 * p_grain) * rake;

  // Formwork: the board lines between lifts, in shadow.
  float board = 1.0 - smoothstep(0.0, 0.045, abs(fract(yy * 0.5 + 0.5) - 0.5));
  float shadowLine = board;
  col *= 1.0 - 0.5 * shadowLine * p_form * (0.45 + 0.55 * lit);

  // The hot edge of the sunlight.
  col = mix(col, c2, edge * 0.6);

  // A flat top band that reads as the parapet.
  col = mix(col, col * 0.8, smoothstep(0.94, 0.985, k));
  return vec4(inked(col, d), a);
}`,
});
