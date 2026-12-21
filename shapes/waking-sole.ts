import { defineShape } from '../core/define.ts';

export const wakingSole = defineShape({
  name: 'waking-sole',
  about: 'A mirrored bare footprint with an arched instep and a travelling heel-to-toe light.',
  params: { side: 1, heat: 1, front: -1.2, aura: 0, spread: 0.16 },
  glsl: `float joinPads(float a, float b, float k) {
  float h = max(k - abs(a-b), 0.0) / k;
  return min(a,b) - k*h*h*0.25;
}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * p_side);
  float heel = length((q - vec2(-0.48,0.012))*vec2(0.82,1.0)) - 0.208;
  float arch = length((q - vec2(-0.105,0.145))*vec2(0.36,1.0)) - 0.112;
  float ball = length(vec2((q.x - 0.225 + 0.22*q.y)*1.21,q.y)) - 0.323;
  float sole = joinPads(joinPads(heel,arch,0.082),ball,0.09);
  float toes = length((q - vec2(0.672,-0.238))*vec2(0.82,1.0)) - 0.112;
  toes = min(toes,length(q - vec2(0.704,-0.028))-0.082);
  toes = min(toes,length(q - vec2(0.645,0.142))-0.072);
  toes = min(toes,length(q - vec2(0.542,0.272))-0.063);
  toes = min(toes,length(q - vec2(0.405,0.357))-0.055);
  float d = min(sole,toes);
  float front = p_front - q.x - 0.32*q.y*q.y;
  float power = max(p_heat,smoothstep(-0.07,0.12,front));
  float crest = 1.0-smoothstep(0.0,0.22,abs(front));
  if (p_aura > 0.5) {
    float reach = p_spread * (0.58+0.42*power);
    float radiance = halo(max(d,0.0),reach);
    float rim = stroke(sole - 0.41*reach,0.32*reach) * step(0.5,power);
    return vec4(mix(c0,c1,crest), EDGE > 0.2 ? radiance : rim);
  }
  float border = 1.0 - smoothstep(0.0,0.075,-d);
  float pad = smoothstep(0.025,0.24,-d);
  vec3 lit = mix(c0,c2,0.25+0.63*pad);
  lit = mix(lit,c2,max(border,crest));
  vec3 paint = mix(c1,lit,power);
  float cover = fillw(d,0.19);
  return vec4(inked(paint,d*1.85),cover);
}`,
});
