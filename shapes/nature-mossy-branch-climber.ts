import { defineShape } from '../core/define.ts';

export const mossBough = defineShape({
  name: 'moss-climber-bough',
  about: 'Tapered limb with split twigs, streaks of bark and paired leaf buds.',
  params: { girth: 0.1, grain: 0 },
  glsl: `float twig(vec2 p, vec2 a, vec2 b, float r) {
  vec2 v = b-a;
  float t = clamp(dot(p-a,v)/dot(v,v),0.0,1.0);
  return length(p-a-t*v)-r*(1.0-0.45*t);
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(dot(uv,vec2(0.8,0.6)),dot(uv,vec2(-0.6,0.8)));
  float x = q.x;
  float y = q.y - 0.021*sin(5.0*x);
  float r = p_girth*(1.0-0.43*x);
  float trunk = max(abs(y)-r,abs(x)-1.04);
  float fork = min(twig(q,vec2(0.27,0.0),vec2(0.54,-0.27),0.065),
                   twig(q,vec2(0.52,-0.26),vec2(0.86,-0.32),0.046));
  fork = min(fork,twig(q,vec2(0.59,-0.27),vec2(0.69,-0.5),0.024));
  fork = min(fork,twig(q,vec2(-0.82,0.0),vec2(-0.74,0.41),0.05));
  fork = min(fork,twig(q,vec2(0.8,0.03),vec2(0.96,0.23),0.037));
  float wood = min(trunk,fork);
  float grain = sin(72.0*y+2.2*sin(8.0*x+p_grain)+p_grain);
  vec3 bark = mix(c0*0.34,c0*0.78,smoothstep(-r,r,y));
  bark = mix(bark,c1*0.66,0.52*smoothstep(0.72,0.95,grain));
  bark = mix(bark,c1,fillw(0.66*r+0.011*sin(26.0*x+p_grain)-y,0.08)*fillw(trunk,0.1));
  float join = smoothstep(-0.055,0.036,trunk);
  bark = mix(bark,c0*(0.76+0.21*smoothstep(-0.04,0.0,fork)),join*fillw(fork,0.07));
  return vec4(inked(bark,wood*3.7),fillw(wood,0.12));
}`,
});

export const boughLichen = defineShape({
  name: 'moss-climber-lichen',
  about: 'Pairs of pointed leaves and interrupted shelves of lichen on the bark.',
  params: { girth: 0.1, grain: 0, leaf: 1 },
  glsl: `float bud(vec2 p, vec2 dir) {
  vec2 axis = normalize(dir);
  vec2 q = vec2(dot(p,axis),dot(p,vec2(-axis.y,axis.x)))/p_leaf;
  return length(vec2(q.x*0.52,q.y+abs(q.x)*0.25*sign(q.y)))-0.059;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(dot(uv,vec2(0.8,0.6)),dot(uv,vec2(-0.6,0.8)));
  float leaves = min(bud(q-vec2(0.9,-0.30),vec2(1.0,0.36)),bud(q-vec2(0.84,-0.36),vec2(-0.35,-1.0)));
  leaves = min(leaves,bud(q-vec2(0.68,-0.53),vec2(0.18,-1.0)));
  leaves = min(leaves,min(bud(q-vec2(-0.69,0.44),vec2(1.0,0.8)),bud(q-vec2(-0.78,0.45),vec2(-0.5,1.0))));
  leaves = min(leaves,min(bud(q-vec2(1.01,0.26),vec2(1.0,0.5)),bud(q-vec2(0.93,0.28),vec2(-0.4,1.0))));
  float top = p_girth*(1.0-0.43*q.x)+0.021*sin(5.0*q.x);
  float clump = sin(13.0*q.x+p_grain)+0.5*sin(39.0*q.x-p_grain);
  float lichen = max(abs(q.y-top+0.013)-0.012-0.021*clump,abs(q.x)-0.988);
  float d = min(lichen,leaves);
  vec3 col = mix(c0,c1,0.65*smoothstep(-0.05,-0.01,leaves));
  return vec4(inked(col,d*4.0),fillw(d,0.065));
}`,
});

export const sproutWalker = defineShape({
  name: 'moss-climber-walker',
  about: 'A moss cushion walking on short gripping legs under two springy shoots.',
  params: { stride: 0, bob: 0, shag: 1, seed: 0, blink: 1, lift: 1 },
  glsl: `float oval(vec2 p, vec2 r) {
  return (length(p/r)-1.0)*min(r.x,r.y);
}
float paw(vec2 p, float phase, float anchor) {
  float h = max(0.0,sin(phase))*p_lift;
  vec2 foot = vec2(anchor-0.155*cos(phase)*p_lift,-0.52+0.18*h);
  vec2 root = vec2(anchor,-0.18+p_bob);
  vec2 v = foot-root;
  float t = clamp(dot(p-root,v)/dot(v,v),0.0,1.0);
  return min(length(p-root-t*v)-0.083,oval(p-foot,vec2(0.147,0.085)));
}
vec4 shape(vec2 uv) {
  vec2 p = uv-vec2(0.0,p_bob);
  float legs = min(paw(uv,p_stride,-0.37),paw(uv,p_stride+3.141593,0.36));
  float farLegs = min(paw(uv,p_stride+3.141593,-0.22),paw(uv,p_stride,0.21));
  float body = oval(p-vec2(-0.045,0.0),vec2(0.64,0.42));
  float sway = 0.065*sin(p_stride)*p_lift;
  vec2 shoot = p-vec2(-0.17+sway,0.4);
  float stem = max(abs(shoot.x-sway*(shoot.y-0.15)*2.0)-0.044,abs(shoot.y-0.09)-0.24);
  vec2 a = shoot-vec2(-0.114,0.264);
  vec2 b = shoot-vec2(0.106,0.282);
  float sprig = min(oval(vec2(a.x,a.y+0.48*a.x),vec2(0.175,0.085)),
                    oval(vec2(b.x,b.y-0.7*b.x),vec2(0.15,0.092)));
  float moss = oval(p-vec2(-0.1,0.135),vec2(0.62,0.375));
  for (int i=0;i<7;i++) {
    float f = float(i);
    float x = -0.62+0.182*f;
    float lump = sin(3.7*f+p_seed);
    float y = 0.386-0.67*x*x+0.056*lump;
    moss = min(moss,length(p-vec2(x,y))-(0.159+0.022*lump)*p_shag);
    float fringe = -0.135+0.075*sin(f*2.3+p_seed);
    moss = min(moss,oval(p-vec2(x,fringe),vec2(0.1,0.19*p_shag)));
  }
  float hood = length(p-vec2(0.33,0.012))-0.397;
  float mask = oval(p-vec2(0.405,-0.028),vec2(0.315,0.269));
  float coat = min(moss,hood);
  float d = min(min(legs,farLegs),min(min(body,coat),min(stem,sprig)));
  vec3 col = c1*0.29;
  col = mix(col,c1*0.68,fillw(legs,0.15));
  col = mix(col,c1,fillw(body,0.45));
  col = mix(col,c0,fillw(stem,0.06));
  col = mix(col,c2,fillw(sprig,0.16));
  float flecks = sin(15.0*p.x+3.0*sin(9.0*p.y+p_seed))+sin(17.0*p.y);
  vec3 fur = mix(c0*0.58,c0,smoothstep(-0.27,0.24,p.y));
  fur = mix(fur,c2,0.77*smoothstep(1.05,1.52,flecks+0.91*p.y));
  col = mix(col,fur,fillw(coat,0.5));
  col = mix(col,c1*0.19,fillw(mask,0.32));
  vec2 eye = vec2(abs(p.x-0.438)-0.133,p.y-0.012);
  float eyes = oval(eye,vec2(0.056,0.096*p_blink));
  col = mix(col,c2,fillw(eyes,0.09));
  float grin = abs(length(p-vec2(0.44,-0.086))-0.067)-0.014;
  col = mix(col,c0,fillw(max(grin,p.y+0.11),0.04));
  return vec4(inked(col,d*1.38),fillw(d,0.36));
}`,
});
