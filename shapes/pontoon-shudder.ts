import { defineShape } from '../core/define.ts';

/** A low three-quarter view. The two floats and the planking rock as a single piece. */
export const pontoon = defineShape({
  name: 'pontoon-deck',
  about: 'A slatted landing stage on cylindrical floats with banded end caps and a pair of mooring posts.',
  params: { boards: 7 },
  glsl: `float dockBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0);
}
vec4 shape(vec2 uv) {
  vec2 p = uv;
  // The near ends of the drums project beyond the front beam.
  vec2 f = vec2(p.x + .133 - .515 * sign(p.x + .03), p.y + .191);
  vec2 axis = vec2(.275, .302);
  float run = clamp(dot(f, axis) / dot(axis, axis), 0.0, 1.0);
  vec2 radial = f - axis * run;
  float barrel = length(radial) - .155;
  float cap = length(f);
  float band = step(.36, run) - step(.49, run);
  vec3 rgb = mix(c1, c0, .28 + .55 * smoothstep(-.12, .1, radial.y));
  rgb = mix(rgb, c2, band);
  rgb = mix(rgb, c2, fillw(cap - .139, .08));
  rgb = mix(rgb, mix(c1,c0,.25), fillw(cap - .105,.07));
  rgb = mix(rgb, c0, fillw(cap - .068,.05));
  rgb = mix(rgb, c2, fillw(length(f - vec2(-.022,.023)) - .027,.03));
  // Shear the deck away from the viewer but keep its front edge vertical in section.
  float z = clamp((p.y + .047) / .33, 0.0, 1.0);
  float x = p.x - .258 * (z - .5);
  float plank = dockBox(vec2(x, p.y - .118),vec2(.774,.155)) - .012;
  float beam = dockBox(vec2(p.x + .129, p.y + .098),vec2(.774,.046)) - .012;
  float side = dockBox(vec2(p.x - .782 - .78*(p.y-.06),p.y-.06),vec2(.041,.212));
  float base = min(beam,side);
  rgb = mix(rgb, mix(c1,c0,.15), fillw(base,.12));
  float board = (x / 1.57 + .5) * p_boards;
  float seam = abs(fract(board) - .5);
  vec3 wood = mix(c0,c2,.16 + .22 * fract(floor(board)*.618));
  wood = mix(wood,c1,smoothstep(.39,.47,seam));
  wood = mix(wood,c2,1.0-smoothstep(.013,.031,p.y+.049));
  vec2 nail = vec2((fract(board)-.5)*1.57/p_boards,abs(p.y-.118)-.108);
  wood = mix(wood,c1,fillw(length(nail)-.017,.022));
  rgb = mix(rgb,wood,fillw(plank,.13));
  float body = min(min(barrel,base),plank);
  vec2 b = vec2(abs(p.x - .074) - .62, p.y - .3);
  float post = min(dockBox(b,vec2(.045,.105)),dockBox(b-vec2(0.,.092),vec2(.075,.026)));
  rgb = mix(rgb,mix(c1,c2,step(.07,b.y)),fillw(post,.06));
  float d = min(body,post);
  return vec4(inked(rgb,d*1.8),fillw(d,.18));
}`,
});
