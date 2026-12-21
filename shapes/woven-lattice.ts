import { defineShape } from '../core/define.ts';

// Each family of splints undulates in depth by half a turn between joints.
// Project the nearer face over its partner and shade the receding shoulders.
export const trellis = defineShape({
  name: 'woven-lattice',
  about: 'Diamond weave of split wooden laths with bevels and a growing, staggered cut edge.',
  params: { cells: 4, rows: 4, band: 0.28, rise: 1, phase: 0, grain: 3, arch: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x / 0.94;
  float y = (uv.y + 0.96) * 0.52 * p_rise;
  float bow = p_arch * x * x;
  vec2 grid = vec2((x + 1.0) * 0.5 * p_cells, y * p_rows - bow);
  vec2 axes = vec2(grid.x + grid.y, grid.x - grid.y);
  vec2 id = floor(axes + 0.5);
  vec2 side = axes - id;
  vec2 z = cos(3.141593 * (id + axes.yx)) * vec2(1.0, -1.0);
  vec2 rnd = 0.5 + 0.5 * sin(id * vec2(7.2, 4.7) + p_phase);
  vec2 endY = vec2(p_rise) - (0.032 + 0.07 * rnd + 0.064 * x * x);
  vec2 width = p_band * (0.47 + rnd * 0.055 + z * 0.025);
  vec2 edges = abs(side) - width;
  vec2 cut = (y - endY) * p_rows + 0.42 * abs(side) + side * vec2(0.18, -0.21);
  vec2 dist = max(edges, cut);
  float front = step(z.x,z.y);
  float b = dist.x > 0.0 ? 1.0 : (dist.y > 0.0 ? 0.0 : front);
  float depth = mix(z.x,z.y,b);
  float across = mix(side.x / width.x, side.y / width.y, b);
  float lane = mix(rnd.x,rnd.y,b);
  float along = grid.y * 5.0 + lane * 24.0;
  float fibre = across * p_grain + 0.33 * sin(along) + 0.17 * sin(along * 2.3 + across);
  float score = smoothstep(0.52,0.99,sin(3.14 * fibre));
  float bevel = smoothstep(0.62,0.85,abs(across));
  float under = smoothstep(-0.84,-0.05,depth);
  vec3 face = mix(c0,c1,0.08 + b * 0.24 + 0.1 * lane);
  face *= (0.83 + 0.17 * lane - 0.24 * score) * (0.34 + 0.66 * under);
  face = mix(face,c2,bevel * (0.22 + 0.24 * under) * step(across,0.0));
  face *= 1.0 - 0.46 * bevel * step(0.0,across);
  float fresh = smoothstep(-0.13,0.0,mix(cut.x,cut.y,b));
  face = mix(face,c2,0.76 * fresh);
  float d = max(min(dist.x,dist.y) * 1.35 / p_cells, max(abs(x) - 1.0,-y));
  return vec4(inked(face, d * 3.6), fillw(d,0.105));
}`,
});

export const boundStake = defineShape({
  name: 'woven-lattice-stake',
  about: 'Split stake with a chisel tip and paired turns of binding cord.',
  params: { phase: 0, turns: 3 },
  glsl: `vec4 shape(vec2 uv) {
  float t = (uv.y + 0.96) * 0.52;
  float x = uv.x + 0.046 * sin(t * 11.0 + p_phase);
  float wrap = abs(fract(t * p_turns + 0.32 + 0.028 * x) - 0.5);
  float cord = 1.0 - smoothstep(0.048,0.062,abs(wrap - 0.063));
  float d = max(abs(x) - 0.69 - 0.18 * cord, max(-t,t - 0.99 + 0.061 * abs(x + 0.23)) * 6.0);
  float grain = sin(x * 14.0 + 1.5 * sin(13.0 * t + p_phase));
  vec3 wood = mix(c0,c1,0.2 + 0.22 * x) * (0.74 + 0.09 * grain - 0.26 * x);
  wood = mix(wood,c2 * (0.84 - x * 0.24),cord);
  return vec4(inked(wood,d),fillw(d,0.22));
}`,
});
