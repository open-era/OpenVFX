import { defineShape } from '../core/define.ts';

export const tailoredJacket = defineShape({
  name: 'tailored-jacket',
  about: 'Cutaway coat with rolled shoulders, a shirt front, tie, welt pocket and fastening.',
  params: { shoulders: 1, button: 0.045 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float w = x / p_shoulders;
  float slope = y - 0.86 + 0.43 * w;
  float sleeve = w - 0.79 + 0.25 * y;
  float shoulder = max(slope, sleeve) + 0.045 * pow(max(0.0, 1.0 - abs(slope - sleeve) / 0.18), 2.0);
  float neck = min(0.212 - x, y - 0.60 - 1.75 * x * x);
  float hem = -0.78 - y + 0.21 * max(0.0, 1.0 - 4.8 * x);
  float arm = min(0.010 - 0.094 * y - abs(w - 0.60 + 0.04 * y), -y - 0.048);
  float d = max(max(shoulder, neck), max(hem, max(arm, w - 0.89)));
  float seam = w - 0.63 - y * 0.08;
  float twill = 0.025 * sin(125.0 * (uv.x + 0.46 * y));
  vec3 coat = c0 * (0.64 + 0.20 * y + twill + 0.17 * smoothstep(0.0, 0.08, seam));
  coat = mix(coat, c0 * 0.36, fillw(abs(seam) - 0.011, 0.06) * (1.0 - smoothstep(0.22, 0.50, y)));
  float shirt = x - 0.233 * (y + 0.45) - 0.012;
  float knot = max(abs(y - 0.46) - 0.084, x - 0.076 - 0.23 * (y - 0.46));
  float tie = min(knot, max(y - 0.39, x - 0.052 + 0.061 * (y - 0.39)));
  vec3 linen = mix(c1, c2 * (0.75 + 0.24 * step(uv.x, 0.0)), fillw(tie, 0.11));
  float collar = max(0.58 - 2.0 * x - y, 0.045 + 0.32 * (0.68 - y) - x);
  linen = mix(linen, c1 * 0.77, fillw(max(collar, 0.30 - y), 0.12));
  coat = mix(coat, linen, fillw(shirt, 0.32));
  float welt = max(abs(uv.x / p_shoulders - 0.451) - 0.110, abs(y + 0.139 - 0.12 * uv.x) - 0.031);
  coat = mix(coat, c0 * 0.30, fillw(welt, 0.09));
  coat = mix(coat, c2, fillw(abs(welt + 0.019) - 0.007, 0.04));
  vec2 stud = uv - vec2(0.0, -0.45);
  float rim = length(stud) - p_button;
  coat = mix(coat, c2 * 0.45, fillw(rim - 0.012, 0.09));
  coat = mix(coat, mix(c1, c2, smoothstep(-p_button, p_button, -stud.y)), fillw(rim, 0.08));
  return vec4(inked(coat, 1.8 * d), fillw(d, 0.34));
}`,
});

export const notchedLapel = defineShape({
  name: 'notched-lapel',
  about: 'A notched facing turns about its roll line, revealing the underside and casting a widening shadow.',
  params: { left: 0, right: 0, breadth: 1, curl: 0.5, trim: 0.014 },
  glsl: `float lapelCut(vec2 q) {
  float lower = max(0.87 * q.x - 0.52 * (q.y + 0.435), q.y - 0.29 - 0.18 * q.x);
  float collar = max(0.19 + 0.93 * q.x - q.y, q.y - 0.723 + 1.04 * q.x);
  return max(-q.x, min(lower, collar));
}
vec4 shape(vec2 uv) {
  float h = mix(p_left, p_right, step(0.0, uv.x));
  float x = abs(uv.x) - 0.233 * (uv.y + 0.45) - 0.012;
  vec2 seam = vec2(x / p_breadth, uv.y);
  float tip = smoothstep(0.0, 0.43, seam.x) * (1.0 - smoothstep(0.32, 0.66, uv.y));
  vec2 q = seam;
  float freeEdge = 1.0 - smoothstep(0.34, 0.69, uv.y);
  q.x *= 1.0 + h * (0.48 + p_curl * 0.46) * freeEdge;
  q.y -= h * (0.78 * q.x + 0.085 * sin(8.0 * q.x) * p_curl) * freeEdge;
  float cloth = lapelCut(q);
  float shadow = lapelCut(seam + vec2(-0.019 - 0.060 * h, 0.029 + 0.066 * h));
  float roll = smoothstep(0.21, 0.45, q.x + 0.14 * h * p_curl);
  float line = abs(cloth + 0.031) - p_trim;
  vec3 face = mix(c0 * (0.74 + 0.25 * smoothstep(0.0, 0.16, q.x)), c1, roll * (0.19 + 0.75 * h));
  float facing = smoothstep(0.185, 0.205, q.y - 0.93 * q.x);
  face = mix(face, c1 * (0.65 + 0.30 * smoothstep(0.0, 0.24, q.x)), facing);
  face = mix(face, c1, fillw(line, 0.042));
  face = mix(face, c1, fillw(0.40 - q.x - h * 0.14 * p_curl, 0.12) * (0.42 + 0.58 * tip));
  vec3 rgb = mix(c2 * (0.30 + 0.17 * tip), inked(face, 3.4 * cloth), fillw(cloth, 0.14));
  return vec4(rgb, fillw(min(shadow, cloth), 0.12));
}`,
});
