import { defineShape } from '../core/define.ts';

export const fanLetter = defineShape({
  name: 'fan-letter',
  about: 'A sheet of correspondence with a dog-ear, a short heading and a round seal.',
  params: { fold: 0.34, lines: 4, rag: 0.5, curl: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.y += p_curl * (q.x*q.x - 0.22);
  float cut = 1.72 - q.x - q.y;
  float d = max(max(abs(q.x), abs(q.y)) - 0.86, (p_fold - cut)*0.707);
  vec3 paper = mix(c0, c1, 0.04 + 0.09*(0.86 - q.y) + 0.09*q.x*q.x);
  float rim = fillw(d + 0.029, 0.06);
  vec3 col = mix(c1, paper, rim);
  float tuck = 0.86 - p_fold - min(q.x, q.y);
  col = mix(col, c1, fillw(tuck - 0.033, 0.08));
  col = mix(col, c2, fillw(tuck, 0.1));
  float header = max(abs(q.x + 0.26) - 0.39, abs(q.y - 0.59) - 0.069);
  col = mix(col, c2, fillw(header, 0.1));
  float row = clamp(floor((0.34 - q.y)/0.153 + 0.5), 0.0, p_lines - 1.0);
  float endX = 0.62 - 0.29*fract(row*0.618 + p_rag);
  float rule = max(max(-0.65 - q.x, q.x - endX), abs(q.y - 0.34 + row*0.153) - max(0.029, PIXEL*0.5));
  col = mix(col, c1, fillw(rule, 0.055));
  float seal = length((q - vec2(0.44, -0.55)) * vec2(1.0, SIZE.y / max(SIZE.x, 0.001)));
  col = mix(col, c2, fillw(seal - 0.175, 0.14));
  if (PIXEL == 0.0) col = mix(col, c1, stroke(seal - 0.116, 0.032));
  return vec4(inked(col, d*1.85), fillw(d, 0.22));
}`,
});
