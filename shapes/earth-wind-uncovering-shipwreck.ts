import { defineShape } from '../core/define.ts';

// The wreck sits still. The moving lip of sand in front of it is the reveal mask.
export const strandedHull = defineShape({
  name: 'stranded-hull',
  about: 'Listing timber hull with exposed ribs, snapped mast and torn pennant.',
  params: { beam: 0.8, rake: 0.19, phase: 0 },
  glsl: `float spar(vec2 q, vec2 a, vec2 b) {
  vec2 span = b-a;
  return length(q-a-span*clamp(dot(q-a,span)/dot(span,span),0.0,1.0));
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x/p_beam, uv.y+0.055*uv.x);
  float x = q.x;
  float y = q.y;
  float sheer = 0.29+0.14*x*x;
  float keel = 0.005+0.10*x*x+0.33*pow(abs(x),6.0);
  float rail = sheer+0.075*smoothstep(0.54,0.62,-x);
  float split = max(0.0, 1.0-abs(x-0.27)*3.8);
  float notch = split*(0.19+0.055*sin(54.0*x));
  float hull = max(max(keel-y,y-rail+notch),-0.935-x);
  float bay = fract((x+0.04)*6.0)-0.5;
  float ribs = max(max(abs(bay-0.32*(y-sheer))*.166-0.021,abs(x)-0.86),
                   max(keel-y,y-sheer-0.046-0.035*cos(32.0*x+PLAY*6.28)));
  float board = fract((y-0.12*x*x)*15.0);
  vec3 wood = mix(c0,c1,0.12+0.27*board+0.055*sin(x*20.0+PLAY*6.28));
  wood *= 0.35+0.31*smoothstep(0.02,0.19,board);
  float ports = length(vec2(bay*0.166,y-sheer+0.074));
  wood = mix(wood,c2,fillw(ports-0.04,0.06));
  wood *= 1.0-0.85*fillw(ports-0.027,0.04);
  wood = mix(wood,c1,fillw(ribs,0.07));
  wood = mix(wood,c2,fillw(abs(y-rail+0.019)-0.015,0.05));
  vec2 foot = vec2(-0.14,0.2);
  vec2 top = vec2(-0.14-p_rake,0.79);
  vec2 yard = mix(foot,top,0.68);
  float mast = spar(q,foot,top)-0.036+0.014*y;
  vec2 sail = q-yard;
  float drop = 0.35*sail.x-sail.y;
  float fold = sail.x-0.42*drop-0.032*sin(13.0*drop);
  float tatters = max(max(-drop,drop-0.22+0.075*sin(33.0*fold)+0.045*cos(49.0*fold)),abs(fold-0.16)-0.118+0.16*drop);
  float crossbar = spar(q,yard-vec2(0.24,0.084),yard+vec2(0.32,0.112))-0.021;
  float prow = spar(q,vec2(0.77,0.35),vec2(1.125,0.54))-0.019;
  float timbers = min(prow,min(mast,crossbar));
  float stay = min(spar(q,top,vec2(-0.83,0.46)),spar(q,top,vec2(0.68,0.345)))-0.006;
  vec2 flag = q-top;
  flag.y += 0.067+0.026*sin(18.0*flag.x+p_phase);
  float cloth = max(max(-flag.x,flag.x-0.31+0.07*cos(53.0*flag.y)),abs(flag.y)-0.061+0.084*flag.x);
  cloth = min(cloth,tatters);
  float wreck = min(hull,ribs);
  float d = min(wreck,min(min(timbers,stay),cloth));
  vec3 paint = mix(c1,c2,fillw(min(stay,cloth),0.055));
  paint = mix(paint,wood,fillw(wreck,0.16));
  return vec4(inked(paint,d*3.5), fillw(d,0.09));
}`,
});

export const scouredDune = defineShape({
  name: 'scoured-dune',
  about: 'A moving slip face sheds its striped crest downwind, leaving a low sandbank.',
  params: { front: 0, height: 0.8, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float bank = max(0.0,1.0-x*x*1.14);
  float grain = vnoise(vec2(x*12.0+p_phase,y*27.0));
  float ridge = 0.018*sin(13.0*x+p_phase)+0.011*sin(25.0*x+0.2*p_phase);
  float wall = smoothstep(p_front-0.34,p_front+0.34,x+ridge);
  float top = bank*(0.096+ridge+p_height*wall*(0.98-0.24*abs(x+0.22)))+0.012*grain;
  float bottom = -0.07*bank;
  float d = max(abs(x)-0.94,max(bottom-y,y-top));
  float line = (top-y)*0.32-y+0.043*sin(x*5.0+y*4.0)+0.008*grain;
  float bands = fract(line*8.5);
  vec3 sand = mix(c0,c1,0.12+0.33*bands+0.11*grain);
  sand = mix(sand,c1,0.52*smoothstep(0.74,0.95,bands));
  sand = mix(sand,c2,0.9*fillw(top-y-0.037,0.055));
  return vec4(inked(sand,d*2.4),fillw(d,0.14));
}`,
});
