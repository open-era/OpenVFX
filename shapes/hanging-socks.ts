import { defineShape } from '../core/define.ts';

export const dryingSock = defineShape({
  name: 'drying-sock',
  about: 'A cuff pinned at the top with a soft bent ankle, contrasting heel and toe, and knitted stripes.',
  params: { swing: 0, curl: 0, foot: 0.54, stripe: 0.064, facing: 1, hang: 1 },
  glsl: `float sockBox(vec2 v, vec2 halfSize, float r) {
  vec2 q = abs(v) - halfSize + r;
  return length(max(q, vec2(0.0))) + min(max(q.x,q.y),0.0) - r;
}
vec4 shape(vec2 uv) {
  // Measure down from the peg. The foot lags the leg and tips up at the turn.
  float shrink = max(p_hang,0.001);
  float drop = (0.70 - uv.y) / shrink;
  float bend = clamp(drop,0.0,1.68);
  float x = ((uv.x + 0.16*p_facing)/shrink - bend*(p_swing + bend*p_curl))*p_facing;
  float y = drop + x*(p_swing*p_facing + p_curl) + 0.36*bend*p_swing*p_swing;
  float ankle = 0.211 - 0.021*smoothstep(0.28,0.90,y);
  float leg = sockBox(vec2(x,y-0.562),vec2(ankle,0.538),0.078);
  vec2 axis = vec2(p_foot,0.265);
  vec2 v = vec2(x,y-1.055);
  float t = clamp(dot(v,axis)/dot(axis,axis),0.0,1.0);
  float sole = length(v-axis*t) - mix(0.205,0.18,t);
  float join = max(0.0,0.115-abs(sole-leg));
  float body = min(leg,sole) - join*join/0.46;
  float cuff = sockBox(vec2(x,y-0.086),vec2(0.244,0.105),0.042);
  float d = min(cuff,body);
  float cap = min(length(v-vec2(-0.18,0.11))-0.203, (0.76-t)*p_foot);
  float bands = min(abs(y-0.282),abs(y-0.435))-p_stripe*0.5;
  vec3 dye = mix(c0,c1,fillw(cap,0.17));
  dye = mix(dye,c2,fillw(bands,0.065));
  float rim = 0.85 + 0.15*cos(87.0*x);
  dye = mix(dye,c1*rim,fillw(cuff,0.14));
  float motif = abs(x) + abs(y-0.676)*0.81;
  dye = mix(dye,c2,fillw(abs(motif-0.086)-0.027,0.07));
  float fold = 0.76 + 0.24*smoothstep(-0.21,0.035,x+0.023*sin(17.0*y));
  return vec4(inked(dye*fold,d*1.55),fillw(d,0.27));
}`,
});

export const sockPeg = defineShape({
  name: 'sock-peg',
  about: 'Two tapered jaws and a small spring pin where the cuff meets the line.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x)-0.235-0.095*uv.y,uv.y);
  vec2 b = abs(q)-vec2(0.143,0.79);
  float jaw = length(max(b,vec2(0.0))) + min(max(b.x,b.y),0.0) - 0.065;
  float pin = length(uv)-0.295;
  float d = min(jaw,pin);
  vec3 wood = mix(c0,c1,step(0.0,uv.x));
  return vec4(inked(mix(wood,c2,fill(pin)),d),fill(d));
}`,
});
