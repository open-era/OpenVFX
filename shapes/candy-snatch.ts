import { defineShape } from '../core/define.ts';

export const lurkingShade = defineShape({
  name: 'lurking-shade',
  about: 'An inky floor shadow with two swept tufts, slanting eyes and a crescent grin.',
  params: { gaze: 0, squint: 0, grin: 0, curl: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x -= 0.12*q.y*q.y;
  float head = length(q*vec2(1.04, 0.95))-0.72;
  float ear = abs(q.x)-0.52-0.26*(q.y-0.32);
  float tuft = max(abs(ear) - 0.32*(0.93-q.y), max(q.y-0.93,0.22-q.y));
  float foot = max(abs(q.x)-0.57, -q.y-0.69-0.09*cos(q.x*15.0+p_curl));
  float d = min(min(head,tuft),max(foot,q.y+0.24));
  vec3 base = mix(c0,c1,0.16+0.84*smoothstep(-0.16,-0.045,d));
  vec2 v = q-vec2(p_gaze,0.02);
  vec2 eye = vec2(abs(v.x)-0.29, v.y-0.12);
  eye.y -= 0.48*eye.x;
  float lid = length(eye*vec2(0.74,1.0+1.65*p_squint))-0.135;
  float grin = max(length(v-vec2(0.0,-0.025))-0.41,0.405-length(v-vec2(0.0,0.045+0.085*p_grin)));
  grin = max(grin, v.y+0.16);
  float gleam = min(lid,grin);
  vec3 face = mix(base,c2,fillw(gleam,0.24));
  return vec4(inked(face,d),fillw(d,0.46));
}`,
});

export const wrappedDrop = defineShape({
  name: 'wrapped-drop',
  about: 'A two-flavour round sweet with a pair of crimped foil ends for flat hosts.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x),uv.y);
  float foil = max(abs(q.y)-0.075-0.47*(q.x-0.39), max(0.29-q.x,q.x-0.88+0.041*cos(32.0*q.y)));
  float ball = length(uv)-0.436;
  float d = min(foil,ball);
  vec3 wrap = mix(c1,c2,0.5+0.44*sin(q.y*24.0/(q.x+0.15)));
  vec3 candy = mix(c0,c1,smoothstep(-0.015,0.015,uv.x+uv.y*0.34));
  candy = mix(candy,c2,fillw(length((uv-vec2(-0.14,0.19))*vec2(0.72,1.3))-0.09,0.18));
  return vec4(inked(mix(wrap,candy,fillw(ball,0.4)),d),fillw(d,0.35));
}`,
});
