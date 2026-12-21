import { defineShape } from '../core/define.ts';

export const shornBody = defineShape({
  name: 'shorn-body',
  about: 'A close-clipped flank with a short tail and two staggered pairs of hooves.',
  params: {},
  glsl: `float leg(vec2 p, float x, float foot) {
  vec2 q = p - vec2(x, clamp(p.y, foot, -0.09));
  return length(q) - 0.051;
}
vec4 shape(vec2 uv) {
  vec2 p = uv * 1.28;
  float back = min(leg(p, -0.37, -0.65), leg(p, 0.49, -0.65));
  float front = min(leg(p, -0.53, -0.72), leg(p, 0.34, -0.72));
  float feet = min(front, back);
  float body = length((p - vec2(clamp(p.x, -0.29, 0.29), 0.0)) * vec2(0.86, 1.0)) - 0.397;
  float tail = length((p - vec2(-0.766, 0.067)) * vec2(0.94, 1.15)) - 0.124;
  float d = min(min(body, tail), feet);
  vec3 color = mix(c1, c0, 0.64 * fillw(front, 0.15));
  color *= 1.0 - 0.64 * fillw(p.y + mix(0.56, 0.63, fillw(front, 0.15)), 0.1);
  vec3 flank = mix(c0, c2, 0.22 * smoothstep(-0.22, 0.32, p.y));
  flank = mix(flank, c1, 0.46 * smoothstep(0.13, 0.27, -p.y + 0.11 * p.x * p.x));
  color = mix(color, flank, fillw(min(body, tail), 0.5));
  return vec4(inked(color, d * 1.7), fillw(d, 0.35));
}`,
});

export const sheepFace = defineShape({
  name: 'sheep-face',
  about: 'A long muzzle, floppy ears, small woolly forelock and blinking eyes.',
  params: { blink: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  vec2 ear = vec2(abs(p.x) - 0.62, p.y - 0.27);
  ear.y += ear.x * 0.46;
  float ears = length(ear * vec2(0.51, 1.0)) - 0.166;
  vec2 q = vec2(p.x - 0.07, p.y + 0.02);
  float face = length(q * vec2(1.0 - 0.24 * q.y, 0.74)) - 0.467;
  float nose = length((q - vec2(0.04, -0.399)) * vec2(0.82, 1.0)) - 0.255;
  float cap = min(length(p - vec2(-0.24, 0.52)) - 0.222, length(p - vec2(0.27, 0.51)) - 0.217);
  cap = min(cap, length(p - vec2(0.02, 0.58)) - 0.27);
  float d = min(min(ears, cap), min(face, nose));
  vec3 col = mix(c0, c1, 0.75 * fillw(ears + 0.08, 0.16));
  col = mix(col, c0 * 0.53, fillw(face, 0.4));
  col = mix(col, mix(c0, c1, 0.38), fillw(nose, 0.3));
  vec2 eye = vec2(abs(q.x) - 0.206, q.y - 0.066);
  eye.y /= max(0.18, 1.0 - p_blink);
  col = mix(col, c2, fillw(length(eye * vec2(1.0, 0.8)) - 0.106, 0.13));
  col = mix(col, c0 * 0.14, fillw(length(eye - vec2(0.012, -0.01)) - 0.066, 0.08));
  col = mix(col, c2, fillw(length(eye - vec2(0.035, 0.021)) - 0.026, 0.05));
  vec2 nostril = vec2(abs(q.x - 0.04) - 0.1, q.y + 0.37);
  col = mix(col, c0 * 0.27, fillw(length(nostril) - 0.042, 0.06));
  col = mix(col, mix(c2, c1, 0.28 * smoothstep(0.0, 0.2, -cap)), fillw(cap, 0.24));
  return vec4(inked(col, d * 1.22), fillw(d, 0.44));
}`,
});

export const woolLock = defineShape({
  name: 'wool-lock',
  about: 'One rounded lock of wool with a continuous spiral groove and a scalloped rim.',
  params: { curl: 1.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float angle = atan(uv.y, uv.x + 0.00001);
  float d = r - 0.84 - 0.043 * cos(5.0 * angle + 1.1) - 0.025 * sin(3.0 * angle);
  float turn = r * p_curl - angle / 6.2831853;
  float groove = abs(fract(turn + 0.5) - 0.5) / p_curl;
  float ridge = fillw(groove - 0.077, 0.12) * smoothstep(0.035, 0.13, r) * (1.0 - smoothstep(0.61, 0.79, r));
  vec3 tuft = mix(c0, c1, 0.7 * smoothstep(0.12, 0.85, r * 0.74 - uv.y * 0.45));
  tuft = mix(tuft, c2 * 0.7, 0.94 * ridge);
  return vec4(inked(tuft, d), fillw(d, 0.6));
}`,
});
