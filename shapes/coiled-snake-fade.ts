import { defineShape } from '../core/index.ts';

// The back of the skull overlaps the last bend of the neck. The muzzle faces right.
export const coilViper = defineShape({
  name: 'coil-viper',
  about: 'A broad viper cheek, sloping brow, pointed snout and a slit pupil.',
  params: { shine: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.y += 0.13 * q.x;
  float cheek = length((q - vec2(-0.27, 0.03)) * vec2(1.0, 0.88)) - 0.61;
  float nose = length((q - vec2(0.44, -0.05)) * vec2(0.86, 1.0)) - 0.40;
  float h = clamp(0.5 + 1.65 * (nose - cheek), 0.0, 1.0);
  float d = mix(nose, cheek, h) - 0.30 * h * (1.0-h);
  float jaw = q.y + 0.22 + 0.13*q.x - 0.12*q.x*q.x;
  float stripe = abs(q.y - 0.43*q.x + 0.03) - 0.105;
  vec3 skin = mix(c1, c0, (0.22 + 0.78*p_shine) * smoothstep(-0.55, 0.45, q.y));
  skin = mix(skin, c2, fillw(jaw, 0.14) * (0.36 + 0.55*p_shine));
  skin = mix(skin, c1*0.32, fillw(max(stripe, q.x-0.18), 0.16));
  skin = mix(skin, c1*0.18, fillw(max(abs(jaw)-0.031, -0.28-q.x), 0.1));
  vec2 e = q - vec2(0.13, 0.145);
  float eye = length(e*vec2(0.92,1.07));
  skin = mix(skin, c1*0.16, fillw(eye-0.224, 0.22));
  skin = mix(skin, c2*(0.63+0.37*p_shine), fillw(eye-0.174, 0.18));
  skin = mix(skin, c1*0.10, fillw(abs(e.x+0.12*e.y)+0.36*abs(e.y)-max(0.059,PIXEL*0.55), 0.07));
  skin = mix(skin, c1*0.14, fillw(length(q-vec2(0.695,0.06))-0.056, 0.06));
  return vec4(inked(skin,d),fill(d));
}`,
});
