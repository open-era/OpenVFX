import { defineShape } from '../core/define.ts';

export const manePony = defineShape({
  name: 'mane-pony',
  about: 'Horse in profile with pricked ears, a narrow blaze and a rounded muzzle.',
  params: { flick: 0 },
  glsl: `float maneBand(vec2 q, vec2 a, vec2 b, float base, float tip) {
  vec2 v = b - a;
  float s = clamp(dot(q - a, v) / dot(v, v), 0.0, 1.0);
  return length(q - a - s * v) - mix(base, tip, s);
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x -= p_flick * (q.y + 0.6);
  vec2 n = q;
  n.x -= 0.125 * (1.0 - 3.4 * q.y * q.y);
  float neck = maneBand(n, vec2(-0.34,-0.52), vec2(0.015,0.33), 0.34, 0.226);
  neck = max(neck, -q.y - 0.68 + 0.38 * (q.x + 0.46));
  float cheek = length(q - vec2(0.146,0.321)) - 0.264;
  float nose = maneBand(q, vec2(0.253,0.383), vec2(0.704,-0.047), 0.199, 0.126);
  float lip = length((q - vec2(0.665,-0.086)) * vec2(0.86,1.0)) - 0.135;
  float ear = min(maneBand(q,vec2(0.054,0.5),vec2(-0.053,0.823),0.098,0.009),
                  maneBand(q,vec2(0.18,0.529),vec2(0.235,0.768),0.075,0.008));
  float face = min(min(nose,lip),min(ear,cheek));
  float d = min(neck,face);
  float light = smoothstep(-0.31,0.26,q.x - q.y * 0.29);
  vec3 coat = mix(c1,c0,0.12 + 0.82 * light);
  coat = mix(coat,c0,fillw(face,0.23));
  float jaw = max(abs(cheek + 0.04) - 0.014, q.y - 0.24);
  float innerEar = maneBand(q,vec2(0.052,0.566),vec2(-0.033,0.767),0.048,0.004);
  float muzzle = length((q - vec2(0.725,-0.105)) * vec2(0.95,1.0)) - 0.173;
  coat = mix(coat,c1,fillw(min(min(innerEar,jaw),muzzle),0.09));
  float blaze = maneBand(q,vec2(0.316,0.528),vec2(0.683,0.066),0.068,0.022);
  coat = mix(coat,c2,fillw(blaze,0.08));
  vec2 eye = q - vec2(0.31,0.344);
  float iris = length(vec2(eye.x,eye.y * 1.28 - eye.x * 0.21)) - 0.054;
  float nostril = length((q - vec2(0.754,-0.035)) * vec2(1.3,1.0)) - 0.039;
  coat = mix(coat,0.32 * c1,fillw(min(iris,nostril),0.055));
  coat = mix(coat,c2,fillw(length(eye - vec2(0.017,0.012)) - 0.015,0.03));
  return vec4(inked(coat,d),fillw(d,0.32));
}`,
});
