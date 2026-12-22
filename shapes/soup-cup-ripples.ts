import { defineShape } from '../core/define.ts';

export const soupCup = defineShape({
  name: 'soup-cup-ceramic',
  about: 'A flared earthenware cup with an open loop handle, a dipped stripe and a rolled lip.',
  params: { tilt: 0.57, depth: 0.38, part: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = p_tilt;
  float h = p_depth;
  vec2 grip = (uv - vec2(0.694, -0.36*h)) / vec2(1.0, 0.84);
  grip.y -= grip.x * 0.26;
  float handle = abs(length(grip) - 0.202) - 0.054;
  float lip = length(uv / vec2(1.0,t)) - 0.684;
  float y = clamp(-uv.y/h, 0.0, 1.0);
  float wall = abs(uv.x) - (0.67 - 0.14*y*y);
  float base = length(vec2(uv.x, min(uv.y+h,0.0)/(t*0.84))) - 0.53;
  float bowl = min(lip, max(uv.y, uv.y < -h ? base : wall));
  float sweep = uv.y + t*0.84*sqrt(max(0.0, 0.53*0.53 - uv.x*uv.x*0.68));
  float side = 1.0 - smoothstep(0.03,0.69,abs(uv.x+0.21));
  vec3 ceramic = mix(c1,c0,0.15+0.84*side);
  ceramic = mix(ceramic,c2,0.74*fillw(abs(sweep+h*0.64)-0.021,0.05));
  ceramic = mix(ceramic,c2,0.44*fillw(abs(uv.x+0.375+uv.y*0.12)-0.039,0.08));
  vec3 handleColor = mix(c1,c0,smoothstep(-0.09,0.14,grip.y));
  if (p_part > 2.5) {
    vec3 shell = mix(c1, ceramic, 0.42);
    return vec4(shell * 0.88, fillw(bowl, 0.16));
  }
  if (p_part > 1.5) return vec4(inked(handleColor, handle*2.3), fillw(handle, 0.16));
  vec3 bowlRgb = mix(ceramic,c1,fillw(lip-0.008,0.05));
  bowlRgb = mix(bowlRgb,mix(c0,c2,0.78+0.2*uv.x),fillw(abs(lip+0.043)-0.031,0.06));
  if (p_part > 0.5) return vec4(inked(bowlRgb, bowl*2.3), fillw(bowl, 0.16));
  float d = min(bowl,handle);
  vec3 rgb = mix(handleColor,ceramic,fillw(bowl,0.12));
  rgb = mix(rgb,c1,fillw(lip-0.008,0.05));
  rgb = mix(rgb,mix(c0,c2,0.78+0.2*uv.x),fillw(abs(lip+0.043)-0.031,0.06));
  return vec4(inked(rgb, d*2.3),fillw(d,0.16));
}`,
});

export const soupSurface = defineShape({
  name: 'soup-cup-broth',
  about: 'A pool of broth with floating scallion slices and small cubes carried by the swell.',
  params: { tilt: 0.57, phase: 0, flecks: 6, drift: 0.02 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x,uv.y/p_tilt);
  float r = length(q);
  float d = r-0.593;
  float sheen = smoothstep(0.06,0.62,length(q+vec2(0.12,-0.14)));
  vec3 rgb = mix(c0,c1,0.22+0.52*sheen);
  rgb = mix(rgb,c1,0.72*fillw(0.535-r,0.08));
  rgb = mix(rgb,c2,0.55*fillw(abs(r-0.558)-0.01,0.03)*smoothstep(0.14,0.47,q.y));
  for (int i=0; i<8; ++i) {
    float f = float(i);
    float a = p_phase + f * 2.4 + 0.08*sin(f*3.1+p_phase);
    vec2 dir = vec2(cos(a),sin(a));
    float dist = 0.36 + 0.098*sin(12.3*a+f) + p_drift*sin(14.0*U-6.0*f);
    vec2 z = q-dir*dist;
    vec2 cut = vec2(dot(z,dir),dot(z,vec2(-dir.y,dir.x)));
    float onion = abs(length(cut*vec2(1.32,0.86))-0.043)-0.014;
    float cube = max(abs(cut.x)-0.037,abs(cut.y)-0.054)-0.006;
    float piece = i%2 == 0 ? onion : cube;
    float show = step(f+0.5,p_flecks);
    rgb = mix(rgb,c1,show*fillw(piece-0.012,0.03));
    rgb = mix(rgb,mix(c2,c0, i%2 == 0 ? 0.0 : 0.38),show*fillw(piece,0.03));
  }
  return vec4(inked(rgb, d*3.0),fillw(d,0.1));
}`,
});

export const soupWave = defineShape({
  name: 'soup-cup-wave',
  about: 'A widening meniscus with a trailing trough and two glancing reflections.',
  params: { tilt: 0.57, front: 0.3, band: 0.03, phase: 0, strength: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x,uv.y/p_tilt);
  float r = length(q);
  float x = r-p_front;
  float w = max(p_band, min(0.045, PIXEL*0.9/p_tilt));
  float facing = dot(q,vec2(cos(p_phase),sin(p_phase)))/max(0.001,r);
  float glint = smoothstep(0.65,0.96,abs(facing));
  float ridge = abs(x) - w*(0.55+0.23*glint);
  float trough = abs(x+w*0.76) - 0.39*w;
  float edge = min(ridge,trough);
  vec3 rgb = mix(c1,mix(c0,c2,0.38*glint),fillw(ridge,0.018));
  float coat = fillw(edge,0.035);
  float light = EDGE*0.38*halo(abs(x),w*2.1);
  return vec4(mix(rgb,c0,light),max(coat,light)*p_strength);
}`,
});
