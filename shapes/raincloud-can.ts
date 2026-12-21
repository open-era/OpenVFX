import { defineShape } from '../core/define.ts';

/** A scalloped bank lit from above, with a darker shelf where the drops form. */
export const rainPillow = defineShape({
  name: 'rain-pillow',
  about: 'Small raincloud with a rolling crown and a low, shaded belly.',
  params: { roll: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.0, 0.68);
  vec2 a = q - vec2(-0.54, -0.045);
  vec2 b = q - vec2(-0.15 + p_roll, 0.125);
  vec2 c = q - vec2(0.29, 0.06 - p_roll);
  vec2 e = q - vec2(0.57, -0.075);
  float d = min(min(length(a)-0.29, length(b)-0.415), min(length(c)-0.34, length(e)-0.255));
  d = min(d, length(vec2(max(abs(q.x)-0.37,0.0), q.y+0.105))-0.235);
  float bank = min(min(length(a+vec2(0.04,-0.105))-0.24, length(b+vec2(0.04,-0.082))-0.38),
                   min(length(c+vec2(0.05,-0.085))-0.315, length(e+vec2(0.025,-0.09))-0.20));
  vec3 col = mix(c1, c0, fillw(bank, 0.33));
  float shine = max(length(b)-0.364, 0.375-length(b-vec2(0.085,-0.092)));
  float gleam = max(max(length(a)-0.245, 0.23-length(a-vec2(0.044,-0.054))), 0.435-length(b));
  col = mix(col, c2, fillw(min(shine,gleam),0.15)*0.77);
  return vec4(inked(col,d), fillw(d,0.62));
}`,
});

/** The curved seams and rolled ends follow the same cylindrical projection. */
export const catchTin = defineShape({
  name: 'catch-tin',
  about: 'Open ribbed metal can with a reflected strip and a recessed water surface.',
  params: { depth: 0.19 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float side = abs(x);
  float curve = sqrt(max(0.0, 1.0 - x*x/0.7744));
  float y = uv.y + p_depth * curve;
  float bore = length(vec2(x/0.88, (uv.y-0.68)/p_depth));
  float wall = max(side-0.828, max(-0.655-y, y-0.68));
  float lip = (bore - 1.0)*mix(p_depth,0.64,smoothstep(0.73,0.88,side));
  float foot = max(side-0.879, abs(y+0.642)-0.052);
  float d = min(wall,min(foot,lip));
  float rib = abs(abs(y+0.005)-0.41);
  float strip = fillw(abs(x+0.43)-0.095,0.16);
  vec3 col = mix(c0,c1,smoothstep(0.17,0.85,x)*0.75 + 0.2*smoothstep(0.65,0.84,side));
  col = mix(col,c2,strip*0.7);
  col = mix(col,c1,fillw(rib-0.049,0.08)*0.78);
  col = mix(col,c2,fillw(abs(rib-0.03)-0.013,0.035)*step(0.0,y*y-0.16));
  col = mix(col,c1,fillw(foot,0.11));
  col = mix(col,c2,fillw(abs(y+0.61)-0.023,0.05));
  col = mix(col,c2,fillw(lip,0.19));
  col = mix(col,c1,fillw((bore-0.78)*p_depth,0.11));
  float pool = length(vec2(x/0.64,(uv.y-0.634)/(p_depth*0.51)));
  col = mix(col,mix(c1,c0,0.35),fillw((pool-1.0)*p_depth,0.13));
  return vec4(inked(col,d*1.45), fillw(d,0.36));
}`,
});

export const hangingBead = defineShape({
  name: 'hanging-bead',
  about: 'Round drop with a drawn out neck and a small highlight.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y*1.42);
  float d = length(q-vec2(0.0,-0.29)) - 0.79;
  if (q.y > 0.1) d = max(abs(q.x)*0.87 + q.y*0.5 - 0.649, q.y-1.24);
  vec3 col = mix(c0,c1,smoothstep(-0.12,0.56,q.x-q.y*0.35));
  col = mix(col,c2,fillw(length(q-vec2(-0.28,-0.2))-0.215,0.4));
  return vec4(inked(col,d*0.45),fillw(d,0.65));
}`,
});
