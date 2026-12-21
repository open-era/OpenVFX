import { defineShape } from '../core/define.ts';

export const gatheredPouch = defineShape({
  name: 'gathered-pouch',
  about: 'Round gusset, gathered shoulders and a fluted hem that crease as the bag loses pressure.',
  params: { pressure: 1, folds: 5, lean: 0, mouth: 0.25, crumple: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float slack = 1.0 - p_pressure;
  float v = uv.y;
  float x = uv.x - p_lean * smoothstep(-0.7, 0.56, v);
  float y = v + p_crumple * (0.08 * sin(11.0*x + PLAY*4.0) + 0.13*x) * smoothstep(-0.86,0.2,v);
  float t = smoothstep(-0.2, 0.55, y);
  float radius = mix(0.86, p_mouth, t * (0.52 + 0.48*t));
  float coord = x / max(radius,0.05);
  float pleat = cos((coord + 0.05*sin(6.0*y+PLAY*5.0))*p_folds*3.14159);
  float rumple = sin(16.0*y + 3.0*sin(x*4.0) + 5.0*PLAY);
  float side = abs(x) - radius + slack * (rumple*0.038 + 0.018*sin(18.0*x+7.0*y));
  vec2 base = vec2(x, (y+0.23)*1.32);
  float bottom = (length(base) - 0.86) * 0.76;
  float bag = max(mix(bottom,side,smoothstep(-0.27,-0.09,y)),y-0.55);
  float lip = 0.85 + 0.043*cos(x*21.0+PLAY*4.0) + 0.066*x;
  float flare = p_mouth + 0.55*(y-0.48);
  float frill = max(max(abs(x)-flare, y-lip),0.46-y);
  float d = min(bag,frill);
  float folds = mix(pleat,cos(17.0*x+0.8*y),smoothstep(0.49,0.56,y));
  float ridge = smoothstep(-0.24,0.42,y + 0.13*cos(x*12.0));
  float shadow = smoothstep(0.32,0.9,length(vec2(x+0.22, y-0.04)));
  float lightness = 0.97 - 0.86*shadow + ridge*(0.33*folds-0.28) + slack*0.21*rumple;
  vec3 fabric = mix(c1,c0,clamp(lightness,0.0,1.0));
  float shine = length(vec2((x+0.57-0.58*y-0.8*y*y)*10.0, (y+0.06)*4.5));
  fabric = mix(fabric,c2,(1.0-smoothstep(0.58,1.0,shine))*(0.25+0.55*p_pressure));
  float seam = y+0.67-0.28*x*x;
  float thread = stroke(seam,0.022)*smoothstep(0.28,0.38,fract((x+1.0)*9.0));
  fabric = mix(fabric,c2,max(thread,1.0-smoothstep(0.035,0.054,lip-y)));
  return vec4(inked(fabric,d*1.5),fillw(d,0.34));
}`,
});

export const pouchInert = defineShape({
  name: 'pouch-inert-fallback',
  about: 'Draws nothing: a placeholder fallback for the collapsed heap solid so it adds no Canvas shape.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  return vec4(0.0);
}`,
});

export const pouchTie = defineShape({
  name: 'pouch-drawcord',
  about: 'A wrapped cord tied in a little side bow with two hanging ends.',
  params: { swing: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv*2.0;
  float band = length(vec2(max(abs(p.x)-0.89,0.0),p.y-0.11*p.x*p.x))-0.22;
  vec2 q = p-vec2(0.71,0.02);
  float a = p_swing;
  vec2 s = vec2(q.x+a*q.y,q.y);
  float loopR = abs(length(vec2((s.x-0.46)*0.75,(s.y-0.28)-0.48*(s.x-0.46)))-0.32)-0.095;
  float loopL = abs(length(vec2((s.x+0.34)*0.86,(s.y-0.33)+0.58*(s.x+0.34)))-0.28)-0.095;
  float tail = max(abs(s.x+0.18*sin(4.0*s.y)+0.31*s.y)-0.098,max(s.y,-1.24-s.y));
  float end = max(abs(s.x-0.43*s.y+0.09*sin(6.0*s.y))-0.096,max(s.y,-0.88-s.y));
  float knot = length(q)-0.26;
  float d = min(min(band,knot),min(min(loopR,loopL),min(tail,end)));
  vec3 cord = mix(c1,c0,0.68+0.32*smoothstep(-0.17,0.03,p.y-0.11*p.x*p.x));
  cord = mix(cord,c2,0.75*stroke(p.y-0.11*p.x*p.x-0.08,0.06)*fill(band));
  cord = mix(cord,c0,fillw(knot,0.2));
  cord = mix(cord,c2,fillw(length(q-vec2(-0.065,0.09))-0.085,0.1));
  return vec4(inked(cord,d*1.4),fillw(d,0.18));
}`,
});
