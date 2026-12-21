import { defineShape } from '../core/define.ts';

export const stoneRuneCog = defineShape({
  name: 'stone-rune-cog',
  about: 'A bevelled stone wheel with a square mortise and a register of deeply cut signs.',
  params: { teeth: 12, scale: 1.2, angle: 0, cut: 0.036, roughness: 0.8, seed: 0, front: 0, layer: 0 },
  glsl: `float notchLine(vec2 q, vec2 a, vec2 b) {
  vec2 v = b - a;
  return length(q - a - v * clamp(dot(q-a, v) / dot(v,v), 0.0, 1.0));
}
float cogRim(vec2 q) {
  float pitch = 6.2831853 / p_teeth;
  float a = mod(atan(q.y,q.x + 0.00001) - p_angle + pitch*0.5, pitch) - pitch*0.5;
  float r = length(q);
  float unit = 12.0 / p_teeth;
  float x = r*cos(a);
  float side = r*abs(sin(a)) - 0.112*unit + 0.22*(x-1.0);
  float tip = x - 1.0 - 0.103*unit;
  float tooth = max(max(side,tip), (side + tip + 0.034*unit)*0.707);
  return min(r - 1.0 + 0.13*unit, tooth);
}
vec4 shape(vec2 uv) {
  vec2 q = uv*p_scale;
  float r = length(q);
  float a = atan(q.y,q.x + 0.00001) - p_angle;
  vec2 local = vec2(cos(a),sin(a))*r;
  float stepAngle = 12.5663706/p_teeth;
  float part = mod(a + 0.5*stepAngle, 6.2831853) / stepAngle;
  float sector = floor(part);
  float b = (fract(part)-0.5)*stepAngle;
  vec2 g = vec2(sin(b)*r, cos(b)*r - 0.557);
  g.x *= p_teeth/12.0;
  float signId = mod(sector + floor(p_seed*5.0), 3.0);
  float mark = notchLine(g,vec2(0.0,-0.163),vec2(0.0,0.165));
  if (signId < 0.5) {
    mark = min(mark,notchLine(vec2(abs(g.x),g.y),vec2(0.0,0.148),vec2(0.121,0.015)));
    mark = min(mark,notchLine(g,vec2(-0.088,-0.096),vec2(0.0,-0.036)));
  } else if (signId < 1.5) {
    mark = min(mark,notchLine(vec2(abs(g.x),g.y),vec2(0.0,-0.025),vec2(0.126,0.108)));
  } else {
    mark = min(mark,notchLine(g,vec2(0.0,0.162),vec2(0.121,0.053)));
    mark = min(mark,notchLine(g,vec2(0.121,0.053),vec2(-0.088,-0.074)));
  }
  float coarse = smoothstep(0.023,0.065,PIXEL);
  float cut = max(p_cut, min(0.064,PIXEL*0.53));
  float channel = min(abs(r-0.766),abs(r-0.331));
  if (p_layer > 0.5) {
    float advance = (p_front - sector)*0.57 - g.y - 0.18;
    float d = max(mark-cut, -advance);
    float streak = max(channel-0.012, (part-p_front)*0.27);
    float lit = min(d,streak + coarse*0.1);
    vec3 fire = mix(c0,c1,1.0-smoothstep(0.0,0.095,advance));
    fire = mix(fire,c2,0.94*(1.0-smoothstep(cut*0.36,cut,mark)));
    // A dark inscription on a daylight palette needs a lit bevel rather than more bloom.
    float darkCut = 1.0-smoothstep(0.28,0.65,max(c2.r,max(c2.g,c2.b)));
    vec3 lipColor = max(c0,c1)*2.3;
    float bevel = smoothstep(0.36*cut,0.9*cut,mark);
    fire = mix(fire,lipColor,darkCut*bevel);
    float coverage = max(fillw(lit,0.055),EDGE*0.42*halo(max(0.0,lit),0.066));
    return vec4(fire,coverage);
  }
  vec2 rock = local + p_seed;
  float grit = vnoise(rock*39.0);
  float chips = (max(0.0,grit-0.58)*0.095 + (vnoise(rock*13.0)-0.5)*0.026)*p_roughness;
  float rim = cogRim(q) + chips;
  float socket = 0.13 - max(abs(local.x),abs(local.y));
  float face = max(rim,socket);
  float back = cogRim(q + vec2(-0.022,0.067)) + chips;
  float d = max(min(rim,back),socket);
  float strata = vnoise(rock*7.0 + grit*0.32);
  float key = dot(q,vec2(-0.34,0.44));
  float grain = ((strata-0.5)*0.4 + (grit-0.5)*0.21)*p_roughness;
  vec3 stone = mix(c1,c0,clamp(0.78+key*0.27+grain,0.0,1.0));
  stone = mix(stone,c2,0.13+0.21*strata);
  stone *= 0.66 + key*0.24 + grain;
  float lip = 1.0-smoothstep(0.0,0.059,-face);
  stone = mix(stone,c0,lip*(0.58+0.39*key));
  float joint = (0.5-abs(fract(part)-0.5))*stepAngle*r;
  float split = max(joint-0.009-0.014*grit,0.34-r);
  float gouge = min(min(channel-0.021,split)+0.08*coarse,mark-cut-0.026);
  stone *= 1.0-0.83*fillw(gouge,0.052);
  stone = mix(stone,c2,0.74*fillw(abs(r-0.25)-0.036,0.075));
  vec3 body = mix(c1*0.32,stone,fillw(face,0.05));
  return vec4(inked(body,d*1.55),fillw(d,0.11));
}`,
});
