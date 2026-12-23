import { defineShape } from '../core/define.ts';

/** A serene sleeping face: closed eyelids, faint brows, a small nose, a calm smile and soft cheeks. */
export const sleepingFace = defineShape({
  name: 'sleeping-face',
  about: 'A round sleeping face with closed eyes, a little nose, a calm smile and soft blushing cheeks.',
  params: { blush: 0.45, smile: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  vec2 q = p / vec2(0.84, 0.80);
  float d = (length(q) - 1.0) * 0.80;
  float shade = (1.0 - smoothstep(-0.86, 0.3, p.y));
  vec3 skin = mix(c0, c1, 0.46 * shade);
  float sheen = 1.0 - smoothstep(0.0, 0.52, length(p - vec2(-0.3, 0.36)));
  skin = mix(skin, c2, 0.22 * sheen);
  float cheekL = 1.0 - smoothstep(0.0, 0.22, length((p - vec2(-0.44, -0.1)) * vec2(1.0, 1.45)));
  float cheekR = 1.0 - smoothstep(0.0, 0.22, length((p - vec2(0.44, -0.1)) * vec2(1.0, 1.45)));
  skin = mix(skin, c2, min(1.0, p_blush * 1.15) * max(cheekL, cheekR));
  // closed eyes: gentle downward arcs
  float ex = abs(p.x) - 0.3;
  float eu = clamp(ex / 0.18, 0.0, 1.0);
  float lidY = 0.075 - 0.115 * (1.0 - eu * eu);
  float lid = abs(p.y - lidY) - 0.04;
  lid = max(lid, abs(ex) - 0.18);
  skin = mix(skin, c1, fillw(lid, 0.14));
  // brows above the eyes
  float bx = abs(p.x) - 0.3;
  float bu = clamp(bx / 0.17, 0.0, 1.0);
  float browY = 0.26 + 0.055 * (1.0 - bu * bu);
  float brow = abs(p.y - browY) - 0.026;
  brow = max(brow, abs(bx) - 0.17);
  skin = mix(skin, c1, 0.78 * fillw(brow, 0.12));
  // tiny nose
  float nose = length((p - vec2(0.015, -0.1)) * vec2(1.2, 1.5)) - 0.075;
  skin = mix(skin, c1, 0.62 * fillw(nose, 0.16));
  // calm smile
  float mu = clamp(p.x / 0.15, 0.0, 1.0);
  float mouthY = -0.2 - 0.065 * (1.0 - mu * mu) * p_smile;
  float mouth = abs(p.y - mouthY) - 0.036;
  mouth = max(mouth, abs(p.x) - 0.15);
  skin = mix(skin, c1, fillw(mouth, 0.14));
  return vec4(inked(skin, d), fill(d));
}`,
});

/** The back hair mass: a rounded cap with two side locks and a soft curl tuft on top. */
export const sleepingHair = defineShape({
  name: 'sleeping-hair',
  about: 'A rounded mass of hair with side locks and a curl tuft on top, framing the sleeping face from behind.',
  params: { curl: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float cap = (length((p - vec2(0.0, 0.13)) / vec2(0.92, 0.78)) - 1.0) * 0.78;
  float lockL = (length((p - vec2(-0.63, -0.06)) / vec2(0.3, 0.48)) - 1.0) * 0.4;
  float lockR = (length((p - vec2(0.63, -0.06)) / vec2(0.3, 0.48)) - 1.0) * 0.4;
  float tuft = (length((p - vec2(-0.12, 0.02 + 0.62 * p_curl)) / vec2(0.28, 0.24)) - 1.0) * 0.28;
  float tip = (length((p - vec2(0.14, 0.02 + 0.7 * p_curl)) / vec2(0.15, 0.14)) - 1.0) * 0.16;
  float d = min(min(cap, min(lockL, lockR)), min(tuft, tip));
  float light = smoothstep(-0.1, 0.98, p.y + 0.32 * p.x);
  vec3 hair = mix(c0, c1, 0.32 * light);
  float strand = 0.5 + 0.5 * sin(p.x * 11.0 + p.y * 7.0 + 1.4);
  hair = mix(hair, c1, 0.22 * strand * light);
  float shine = 1.0 - smoothstep(0.0, 0.42, length((p - vec2(-0.34, 0.42)) * vec2(0.8, 1.5)));
  hair = mix(hair, c2, 0.42 * shine);
  return vec4(inked(hair, d), fill(d));
}`,
});
