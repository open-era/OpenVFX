import { defineShape } from '../core/define.ts';

/** The lower disc is offset just enough to expose the reeded edge beneath the die. */
export const struckCoin = defineShape({
  name: 'struck-coin',
  about: 'Milled edge, double bevel and a raised five-point mint mark under a passing reflection.',
  params: { rim: 0.14, sweep: 0, stamp: 0.42, edge: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(0.0,0.04);
  float r = length(q);
  float a = atan(q.y, q.x + 0.00001);
  float d = r - 0.88;
  float base = length(uv + vec2(0.0,0.04)) - 0.88;
  float key = clamp(0.5 + dot(q,vec2(-0.36,0.49)),0.0,1.0);
  float reed = smoothstep(-0.25,0.2,cos(58.0*a));
  vec3 edge = mix(c1,c0,0.13 + 0.38*reed);
  if (p_edge > 0.5) return vec4(inked(edge, d*2.0), fillw(d, 0.18));
  float line = q.x + 0.47*q.y - p_sweep;
  float sheen = 1.0-smoothstep(0.02,0.23,abs(line));
  float bore = 0.88 - p_rim;
  vec3 face = mix(c1,c0,0.43+0.53*key);
  face = mix(face,c2,0.26*sheen+0.05*key);
  // Fold into one half-point of the star, then find the nearest edge of the die.
  float angle = abs(mod(a - 1.5707963 + 0.6283185,1.256637)-0.6283185);
  vec2 sp = r * vec2(cos(angle),sin(angle));
  vec2 side = vec2(-0.61,0.283)*p_stamp;
  vec2 rel = sp - vec2(p_stamp,0.0);
  float sd = length(rel-side*clamp(dot(rel,side)/dot(side,side),0.0,1.0));
  sd *= sign(side.y*rel.x-side.x*rel.y);
  vec3 badge = mix(c0,c2,0.12 + 0.33*step(0.0,sin(5.0*(a-1.5707963))) + 0.2*sheen);
  face = mix(face,mix(c1,c0,key*0.7),fillw(sd-0.032,0.13));
  face = mix(face,badge,fillw(sd,0.13));
  face = mix(face,c1,fillw(bore-r,0.12));
  float band = (r-bore)/p_rim;
  vec3 lip = mix(c0,c2,clamp(0.08+0.8*key*key+0.4*sheen,0.0,1.0));
  lip = mix(lip,c1,0.45*(1.0-key)*step(0.73,band));
  face = mix(face,lip,fillw(bore+0.23*p_rim-r,0.11));
  face = mix(face,c2,0.55*fillw(abs(r-0.853)-0.009,0.045));
  float outline = min(d,base);
  return vec4(inked(mix(edge,face,fillw(d,0.12)),outline*2.0),fillw(outline,0.18));
}`,
});

/** Three successive punches share a tight quad. A missing centre sits outside the quad. */
export const coinPit = defineShape({
  name: 'coin-pit',
  about: 'A short run of round recesses with bright cut edges and shaded inner walls.',
  params: { ax: 0, ay: 0, bx: 2, by: 2, cx: 2, cy: 2, radius: 0.22, progress: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(p_ax,p_ay);
  vec2 b = uv - vec2(p_bx,p_by);
  vec2 c = uv - vec2(p_cx,p_cy);
  float phase = p_progress;
  if (dot(b,b) < dot(q,q)) { q = b; phase = p_progress-1.0; }
  if (dot(c,c) < dot(q,q)) { q = c; phase = p_progress-2.0; }
  float age = clamp(phase,0.0,1.0);
  float size = max(0.001,p_radius*(1.0-pow(1.0-age,3.0)));
  vec2 local = q/size;
  float r = length(local);
  float bevel = smoothstep(-0.48,0.52,local.x-local.y);
  vec3 wall = mix(c1,c2,bevel);
  vec3 hole = mix(c1*0.18,c0*0.34,smoothstep(0.12,0.76,r));
  vec3 metal = mix(wall,hole,fillw((length(local-vec2(-0.06,0.08))-0.64)*size,0.36*size));
  float coverage = fillw(length(q)-0.84*size,0.46*size)*step(0.001,age);
  return vec4(inked(metal,r-0.84),coverage);
}`,
});
