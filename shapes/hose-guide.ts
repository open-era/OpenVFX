import { defineShape } from '../core/define.ts';

/** A bevelled mounting plate, with inset screws and a deep hose guide at its centre. */
export const hoseGuide = defineShape({
  name: 'hose-guide',
  about: 'Bolted wall escutcheon with a flared rim and a recessed socket.',
  params: { shutter: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(1., 1.38);
  vec2 q = abs(p) - vec2(.72, 1.05);
  float edge = length(max(q, vec2(0.))) + min(max(q.x, q.y), 0.) - .17;
  float bevel = smoothstep(-.13, -.07, edge);
  vec3 paint = mix(c0, c1, .24 + .14*p.y);
  paint = mix(paint, mix(c0*.54, c2, smoothstep(-.1, .2, p.y-p.x)), bevel);
  vec2 bolt = abs(p) - vec2(.61, .93);
  float screw = length(bolt);
  paint = mix(paint, c0*.38, fillw(screw-.126, .12));
  paint = mix(paint, c2, fillw(screw-.093, .1));
  paint = mix(paint, c0, fillw(max(screw-.074, abs(bolt.x+bolt.y)-.024), .06));
  float r = length(p);
  float facing = smoothstep(-.6, .65, p.y-p.x);
  paint = mix(paint, c0*.36, fillw(r-.77, .7));
  paint = mix(paint, mix(c1, c2, facing), fillw(r-.7, .6));
  paint = mix(paint, mix(c0, c1, 1.-facing), fillw(r-.56, .5));
  float bore = .47*(1.-p_shutter);
  paint = mix(paint, c0*(.1+.34*r), fillw(r-bore, .4));
  return vec4(inked(paint, edge), fill(edge));
}`,
});
