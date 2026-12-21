import { defineShape } from '../core/define.ts';

export const fossilResin = defineShape({
  name: 'fossil-resin',
  about: 'A polished irregular nugget with a broad light window, folded edges and pockets of air.',
  params: { breadth: 0.9, rim: 0.12, lean: 0, sweep: 0, natural: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2((uv.x - p_lean * uv.y) / p_breadth, uv.y);
  float cut = max(max(dot(q, vec2(-0.86,0.51))-0.76, dot(q, vec2(0.71,0.71))-0.77),
                  max(dot(q, vec2(0.94,-0.34))-0.81, dot(q, vec2(-0.54,-0.84))-0.79));
  float shell = length(q*vec2(1.05+0.12*q.y,0.96))-0.89;
  float d = max(cut,shell) + 0.012*sin(12.0*q.x+5.0*q.y);
  float z = sqrt(clamp(-d*2.1,0.0,1.0));
  float edge = 1.0-smoothstep(0.0,p_rim,-d);
  float fold = stroke(d+p_rim*(1.0+0.28*q.x),0.024);
  float light = clamp(0.66+0.25*q.y-0.35*q.x,0.0,1.0);
  vec3 shade = mix(c1, c0*0.27, p_natural);
  vec3 fire = mix(c2, c0*1.36, p_natural);
  vec3 base = mix(shade,c0,0.16+0.56*z);
  base = mix(base,fire,0.16*light+0.23*fold);
  base = mix(base, mix(shade,fire,light*light),edge);
  float beam = q.x-0.35*q.y-p_sweep;
  float gleam = halo(abs(beam),0.19)*(0.19+0.52*edge);
  float shine = stroke(d+0.067,0.042)*smoothstep(0.62,0.88,light);
  float bubble = min(abs(length(q-vec2(-0.56,-0.37))-0.056),abs(length(q-vec2(0.38,0.55))-0.038));
  float pin = max(stroke(bubble,0.018), fillw(length(q-vec2(-0.45,-0.49))-0.022,0.04));
  base = mix(base,fire*1.32,clamp(gleam+shine+pin,0.0,1.0));
  float transmission = EDGE > 0.2 ? 0.62+0.35*max(edge,max(fold,shine)) : 1.0;
  return vec4(inked(base,d),fillw(d,0.18)*transmission);
}`,
});

export const trappedGlint = defineShape({
  name: 'trapped-glint',
  about: 'A pin of light caught on a fracture, with four tapering rays.',
  params: { x: 0, y: 0, reach: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv-vec2(p_x,p_y));
  float d = (max(q.x,q.y)+3.8*min(q.x,q.y)-p_reach)*0.28;
  float a = fillw(d,0.035);
  float heart = fillw(d+0.012,0.025);
  return vec4(mix(c1,c0*1.4,heart),a);
}`,
});

export const resinWasp = defineShape({
  name: 'resin-wasp',
  about: 'A still insect seen from above with veined wings, hooked legs and banded abdomen.',
  params: { wings: 1, natural: 1, glint: 0 },
  glsl: `float legDist(vec2 p, vec2 a, vec2 b) {
  vec2 v = b-a;
  return length(p-a-v*clamp(dot(p-a,v)/dot(v,v),0.0,1.0));
}
float ovalDist(vec2 p, vec2 r) { return (length(p/r)-1.0)*min(r.x,r.y); }
vec4 shape(vec2 uv) {
  vec2 p = vec2(abs(uv.x),uv.y);
  vec2 w = vec2(p.x/p_wings,p.y);
  vec2 a = w-vec2(0.443,0.233);
  vec2 b = w-vec2(0.37,-0.105);
  float wing = min(ovalDist(vec2(dot(a,vec2(0.91,0.415)),dot(a,vec2(-0.415,0.91))),vec2(0.438,0.16)),
                   ovalDist(vec2(dot(b,vec2(0.95,-0.312)),dot(b,vec2(0.312,0.95))),vec2(0.33,0.122)));
  float vein = min(legDist(w,vec2(0.12,0.065),vec2(0.797,0.40)),legDist(w,vec2(0.41,0.21),vec2(0.57,0.12)));
  float feeler = min(legDist(p,vec2(0.055,0.395),vec2(0.145,0.607)),legDist(p,vec2(0.145,0.607),vec2(0.275,0.672)));
  float feet = min(legDist(p,vec2(0.08,0.15),vec2(0.31,0.39)),legDist(p,vec2(0.31,0.39),vec2(0.36,0.53)));
  feet = min(feet,min(legDist(p,vec2(0.075,0.02),vec2(0.38,-0.21)),legDist(p,vec2(0.38,-0.21),vec2(0.56,-0.38))));
  feet = min(feet,min(legDist(p,vec2(0.04,-0.11),vec2(0.275,-0.33)),legDist(p,vec2(0.275,-0.33),vec2(0.32,-0.59))));
  float limbs = min(feet-0.024,feeler-0.018);
  float head = ovalDist(p-vec2(0.0,0.344),vec2(0.149,0.145));
  float waist = ovalDist(p-vec2(0.0,0.07),vec2(0.166,0.218));
  float tail = ovalDist(p-vec2(0.0,-0.414),vec2(0.166+0.09*(p.y+0.414),0.313));
  float body = min(min(head,waist),tail);
  float bands = stroke(abs(p.y+0.421-0.9*p.x*p.x)-0.075,0.048)*fillw(tail+0.021,0.06);
  vec3 shell = mix(c1,c0,p_natural)*0.23;
  vec3 film = mix(c2,c0,p_natural);
  vec3 col = mix(shell,film*(1.04+0.28*p_glint),fillw(wing+0.032,0.09)*(1.0-stroke(vein,0.016)));
  col = mix(col,shell,fillw(min(body,limbs),0.09));
  float eye = fillw(length(p-vec2(0.088,0.37))-0.037,0.04);
  float crest = fillw(ovalDist(uv-vec2(-0.047,0.116),vec2(0.042,0.081)),0.08);
  col = mix(col,c0,0.79*bands+0.94*eye+0.56*crest);
  float d = min(min(body,limbs),wing);
  return vec4(col,fillw(d,0.072));
}`,
});
