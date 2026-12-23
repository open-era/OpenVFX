// Stage fire shapes: a whole row of upright jets drawn in ONE quad, each lit a little after the one before it.
import { defineShape } from '../core/define.ts';

/**
 * A row of flame columns, ignited one after another. The quad spans the row (its half-width is half the row's width, its
 * half-height is the room above the floor) and the floor of the jets sits 0.4 units above the quad's bottom edge.
 * `sweep` and `burn` are shares of the layer's time: jet k (0 first lit, the back rank) starts at k / (count - 1) of
 * `sweep` and burns for `burn`. `persp` makes the first jets smaller and further back (higher up the picture).
 * Each jet shoots up, holds, and draws in to nothing: it shrinks away instead of fading, so flat themes show no ghost.
 * Colour: c0 the white-hot base, c1 the body, c2 the tail.
 */
export const pyroRow = defineShape({
  name: 'pyro-row',
  about: 'A row of upright flame columns that light in turn: white-hot at the base, a body, and a thin tail.',
  params: { count: 7, sweep: 0.3, burn: 0.3, height: 3.6, width: 0.5, flicker: 0.6, persp: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float n = max(p_count, 1.0);
  float cellW = 2.0 * SIZE.x / n;
  float k = clamp(floor((w.x + SIZE.x) / cellW), 0.0, n - 1.0);
  float f = n > 1.5 ? k / (n - 1.0) : 0.5;
  float cx = -SIZE.x + (k + 0.5) * cellW;
  float sc = mix(1.0 - 0.45 * p_persp, 1.0, f);
  float baseY = -SIZE.y + 0.4 + 0.5 * p_persp * (1.0 - f);
  float lt = (U - f * p_sweep) / max(p_burn, 0.01);
  if (lt <= 0.0 || lt >= 1.0) return vec4(0.0);
  float grow = 1.0 - pow(1.0 - clamp(lt / 0.2, 0.0, 1.0), 3.0);
  float gone = 1.0 - smoothstep(0.55, 1.0, lt);
  float shiver = 1.0 + 0.12 * p_flicker * (vnoise(vec2(T * 13.0, k * 3.7)) - 0.5) * 2.0;
  float H = max(p_height * sc * grow * gone * shiver, 0.001);
  float h = clamp((w.y - baseY) / H, 0.0, 1.0);
  float w0 = 0.5 * cellW * p_width * sc * (1.0 - 0.45 * smoothstep(0.6, 1.0, lt));
  float hw = w0 * pow(max(1.0 - h, 0.0), 0.5) * (0.75 + 0.25 * smoothstep(0.0, 0.12, h));
  float sway = (vnoise(vec2(h * 3.0 - T * 6.0, k * 7.1)) - 0.5) * 2.0 * p_flicker * w0 * 0.45 * h;
  float dx = abs(w.x - cx - sway) - hw;
  float dy = max(baseY - w.y, w.y - (baseY + H));
  float d = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0);
  float a = (1.0 - 0.35 * EDGE * smoothstep(0.75, 1.0, h)) * fillw(d * 0.5, 0.3);
  float across = abs(w.x - cx - sway) / max(hw, 0.001);
  vec3 col = mix(c1, c0, (1.0 - smoothstep(0.0, 0.45, h * 0.9 + across * 0.4)));
  col = mix(col, c2, smoothstep(0.45, 0.95, h + 0.2 * across));
  return vec4(inked(col, d * 0.5), a);
}`,
});

/**
 * The white flare at the foot of each jet of a row, drawn like `pyroRow` (same quad, same `count`, `sweep`, `burn` and
 * `persp`): a hot flattened disc that flashes as the jet lights and shrinks away. c0 is its centre, c1 its rim.
 */
export const pyroFlare = defineShape({
  name: 'pyro-flare',
  about: 'A row of hot flashes at the feet of flame columns, one per column, each as its column lights.',
  params: { count: 7, sweep: 0.3, burn: 0.3, size: 1, persp: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 w = uv * SIZE;
  float n = max(p_count, 1.0);
  float cellW = 2.0 * SIZE.x / n;
  float k = clamp(floor((w.x + SIZE.x) / cellW), 0.0, n - 1.0);
  float f = n > 1.5 ? k / (n - 1.0) : 0.5;
  float cx = -SIZE.x + (k + 0.5) * cellW;
  float sc = mix(1.0 - 0.45 * p_persp, 1.0, f);
  float baseY = -SIZE.y + 0.4 + 0.5 * p_persp * (1.0 - f);
  float lt = (U - f * p_sweep) / max(p_burn, 0.01);
  if (lt <= 0.0 || lt >= 0.5) return vec4(0.0);
  float env = (1.0 - pow(1.0 - clamp(lt / 0.08, 0.0, 1.0), 3.0)) * (1.0 - smoothstep(0.15, 0.5, lt));
  float R = max(0.5 * cellW * 0.6 * p_size * sc * env, 0.001);
  vec2 q = (w - vec2(cx, baseY - 0.3 + R * 1.5)) / vec2(1.0, 1.5);
  float r = length(q);
  float d = r - R;
  float a = fillw(d * 0.5, 0.3);
  vec3 col = mix(c0, c1, smoothstep(0.0, R, r));
  return vec4(inked(col, d * 0.5), a);
}`,
});
