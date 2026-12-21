import { defineShape } from '../core/define.ts';

/** A stretched film with a real aperture. The same edge profile locates the needle holes in the effect. */
export const tornFilm = defineShape({
  name: 'torn-film',
  about: 'A rippled membrane drawing shut from the lower tip of a jagged slit.',
  params: { gap: 0.23, phase: 0, bend: 0.07, breadth: 0.66, front: -1, softness: 0.35 },
  glsl: `vec4 shape(vec2 uv) {
  float y = uv.y;
  float a = p_phase;
  float spine = 0.21*y + p_bend*(sin(7.0*y+a) + 0.32*sin(19.0*y-a));
  float x = uv.x - spine;
  float wing = abs(x);
  float span = max(0.0, 1.0 - y*y/0.49);
  float open = smoothstep(p_front-p_softness, p_front, y);
  float gap = p_gap*span*(0.94+0.10*sin(31.0*y+a)+0.07*sin(53.0*y))*open;
  vec2 film = vec2((uv.x-0.16*y)/p_breadth, y/0.90);
  float angle = atan(film.y, film.x);
  float edge = (length(film)-0.95+0.048*sin(5.0*angle+a)+0.032*sin(9.0*angle-a))*0.72;
  float slit = min(gap-wing, 0.70-abs(y));
  float d = max(edge, mix(-0.15, slit, smoothstep(0.0,0.015,gap)));
  float rim = wing-gap;
  float ripple = y - 0.24*wing + 0.034*sin(9.0*wing+a+5.0*y) + 0.055*sin(5.0*y+a);
  float fold = 0.5 + 0.5*cos(21.0*ripple+1.6*x+sin(11.0*y+a));
  float fibres = pow(fold, 15.0)*smoothstep(0.08,0.34,wing);
  float grain = pow(0.5+0.5*sin(59.0*ripple+4.0*sin(8.0*y-a)+x),9.0);
  float lip = (1.0-smoothstep(0.012,0.075,abs(rim)))*smoothstep(0.0,0.18,span)*open;
  float rimLight = 1.0-smoothstep(0.0,0.045,abs(edge));
  float sheen = 0.16+0.16*fold+0.28*fibres+0.22*rimLight+0.09*grain;
  vec3 body = mix(c1,c0,sheen)*(0.56+0.09*fold+0.14*rimLight+0.11*grain);
  body = mix(body,c2,clamp(0.82*lip+0.52*rimLight+0.23*fibres+0.11*grain,0.0,1.0));
  float coverage = (EDGE > 0.2) ? 0.65+0.35*max(max(fibres,lip),rimLight) : 1.0;
  return vec4(inked(body, d*2.4),fillw(d,0.24)*coverage);
}`,
});
