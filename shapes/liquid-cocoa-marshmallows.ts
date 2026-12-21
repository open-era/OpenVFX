import { defineShape } from '../core/define.ts';

export const cocoaMug = defineShape({
  name: 'cocoa-mug',
  about: 'A rounded ceramic cup with a loop handle, glazed lip and a band of lozenges.',
  params: { weave: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.55, 1.28) - vec2(0.0, 0.38);
  float x = abs(q.x);
  float side = x - 0.985 + 0.105*q.y*q.y;
  float foot = -q.y - 1.25 + 0.25*x*x;
  vec2 b = vec2(side,foot) + 0.19;
  float bowl = length(max(b,vec2(0.0))) + min(max(b.x,b.y),0.0) - 0.19;
  float lip = (length(vec2(q.x, q.y / 0.42)) - 0.985)*0.48;
  bowl = min(max(bowl,q.y),lip);
  float handle = abs(length((q-vec2(0.995,-0.55))*vec2(1.0,0.93))-0.345)-0.097;
  float d = min(bowl,handle);
  float lane = q.y + 0.14*(1.0-q.x*q.x);
  float band = abs(lane + 0.57);
  float diamond = abs(fract(q.x*3.3 + p_weave)-0.5)*0.26 + band;
  vec3 glaze = mix(c0,c1,smoothstep(-0.19,0.93,q.x)*0.85);
  glaze *= 0.68 + 0.32*smoothstep(-1.24,-0.88,lane);
  glaze = mix(glaze,c2,fillw(diamond-0.092,0.09));
  glaze = mix(glaze,c2,stroke(band-0.14,0.027)*0.8);
  glaze = mix(glaze,c2,0.42*fillw(length((q-vec2(-0.75,-0.49))*vec2(1.0,0.23))-0.052,0.08));
  if (handle < bowl) glaze = mix(c1,c0,smoothstep(-0.9,-0.14,q.y));
  if (lip < 0.0) glaze = mix(c2,c0,0.18+0.38*smoothstep(-0.1,0.4,q.y));
  return vec4(inked(glaze,d),fillw(d,0.4));
}`,
});

export const cocoaSurface = defineShape({
  name: 'cocoa-surface',
  about: 'A dark drink with a lighter caramel meniscus and curling streaks of cream.',
  params: { phase: 0, toast: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.93;
  float swirl = sin(uv.y*7.0 + p_phase + 4.0*r + 1.5*uv.x);
  float foam = r + 0.032*swirl + 0.018*sin(11.0*uv.x+p_phase);
  vec3 base = mix(c0,c0*c0,p_toast);
  vec3 drink = base * (0.38 + 0.17*swirl + 0.24*uv.y);
  drink = mix(drink,c1,0.12+0.15*(1.0-p_toast));
  drink = mix(drink,mix(base,c2,0.27),0.83*stroke(foam-0.81,0.082));
  drink = mix(drink,c2,0.71*stroke(foam-0.69,0.042)*smoothstep(0.1,0.56,-uv.x));
  return vec4(inked(drink,d),fillw(d,0.28));
}`,
});

export const cocoaPuff = defineShape({
  name: 'cocoa-puff',
  about: 'Soft barrel-shaped marshmallow with a pillowy cap and a dipping waterline.',
  params: { dip: 0, roll: 0, sugar: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x *= 1.0 + 0.095*q.y*q.y;
  float cap = 0.48 + 0.09*p_roll;
  float edge = length(vec2(q.x, max(0.0,abs(q.y)-cap)*2.18))-0.765;
  float top = length(vec2(q.x,(q.y-cap)*2.18))-0.725;
  float wet = -q.y - 0.97 + p_dip + 0.09*q.x*q.x;
  float d = max(edge,wet);
  float shade = smoothstep(-0.22,0.89,q.x-0.4*q.y);
  vec3 ivory = mix(c0,pow(max(c0,vec3(0.0)),vec3(0.095)),p_sugar);
  vec3 sugar = mix(ivory,c1,0.1 + shade*0.38);
  sugar = mix(sugar,ivory,fillw(top,0.25));
  sugar = mix(sugar,c2,0.54*fillw(-0.11-wet,0.08)*step(0.1,p_dip));
  sugar *= 1.0 - 0.32*smoothstep(-0.13,0.0,d);
  return vec4(inked(sugar,d),fillw(d,0.38));
}`,
});
