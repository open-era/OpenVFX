import { defineShape } from '../core/index.ts';

// One coordinate frame for the cheek base, the pigment restored behind the brush front and its wet
// gloss, so the rag of the front and the rim of the cheek line up across the three passes.
export const cheekRestore = defineShape({
  name: 'cheek-restore',
  about: 'A painted cheek: its dull base, vivid pigment restored behind a ragged brush front, and a wet gloss.',
  params: { pass: 0, front: 0, slant: 0, rough: 0.12, gloss: 0.7 },
  glsl: `float cheekD(vec2 cq) {
  vec2 r = vec2(0.86, 0.71);
  return (length(cq / r) - 1.0) * min(r.x, r.y);
}
float frontAt(vec2 q) {
  return q.x + p_slant * q.y;
}
float bristle(vec2 q) {
  return vnoise(vec2(q.y * 24.0 + 1.6 * sin(q.x * 2.6 + PLAY * 6.3), q.x * 2.4 + PLAY * 5.0)) - 0.5;
}
float tideAt(vec2 q) {
  float fine = vnoise(vec2(q.y * 52.0, q.x * 3.6 + PLAY * 8.0)) - 0.5;
  return frontAt(q) + p_rough * (bristle(q) * 1.6 + fine * 1.0) - p_front;
}
float segD(vec2 p, vec2 a, vec2 b) {
  vec2 v = b - a;
  float h = clamp(dot(p - a, v) / dot(v, v), 0.0, 1.0);
  return length(p - a - v * h);
}
float faceLines(vec2 cq) {
  float ex = (cq.x + 0.02) / 0.34;
  float eye = abs(cq.y - (0.33 + 0.12 * (1.0 - ex * ex))) - 0.016;
  float eyeC = stroke(eye, 0.012) * (1.0 - smoothstep(0.72, 0.98, abs(ex)));
  float fold = abs(length(cq - vec2(0.16, -0.16)) - 0.56) - 0.013;
  float foldC = stroke(fold, 0.01) * (1.0 - smoothstep(-0.3, -0.18, cq.x)) * (1.0 - smoothstep(-0.02, 0.08, cq.y));
  return clamp(max(eyeC, foldC), 0.0, 1.0);
}
vec4 shape(vec2 uv) {
  vec2 cq = rot2(-0.14) * uv;
  float cd = cheekD(cq);
  float rag = vnoise(cq * vec2(9.0, 11.0) + PLAY * 7.0) - 0.5;
  if (p_pass < 0.5) {
    float cd0 = cd + 0.02 * rag;
    vec3 skin = mix(c1, c0, smoothstep(-0.75, 0.62, cq.y - 0.28 * cq.x));
    float luma = (skin.r + skin.g + skin.b) * 0.3333;
    vec3 col = mix(vec3(luma), skin, 0.52);
    float mottle = vnoise(cq * vec2(8.0, 10.0) + PLAY * 8.0) - 0.5;
    col *= 0.96 + 0.08 * mottle;
    float shade = smoothstep(-0.36, 0.0, cd);
    col *= 1.0 - 0.24 * shade;
    float hi = 1.0 - smoothstep(0.0, 0.55, length((cq - vec2(0.04, 0.24)) / vec2(0.55, 0.4)));
    col = mix(col, c0, 0.24 * hi);
    col = mix(col, c0, 0.14 * smoothstep(-0.1, 0.3, cq.y) * smoothstep(-0.55, 0.1, cq.y));
    col = mix(col, INK, 0.82 * faceLines(cq) * fill(cd - 0.05));
    return vec4(inked(col, cd0), fill(cd0));
  } else if (p_pass < 1.5) {
    float rim = cd + 0.038 + p_rough * 0.75 * rag;
    float tide = tideAt(uv);
    float d = max(rim, tide);
    float light = smoothstep(-0.62, 0.58, cq.y - 0.26 * cq.x);
    vec3 col = mix(c2, c0, light);
    float flush = 1.0 - smoothstep(0.0, 0.62, length((cq - vec2(0.04, 0.1)) / vec2(0.62, 0.5)));
    col = mix(col, c1, 0.72 * flush);
    float streak = bristle(cq);
    col = mix(col, c1, clamp(streak * 2.4, 0.0, 1.0) * 0.4);
    col = mix(col, c2, clamp(-streak * 2.4, 0.0, 1.0) * 0.35);
    float wet = 1.0 - smoothstep(0.0, 0.2, -tide);
    col = mix(col, c1, 0.55 * wet);
    float shade = smoothstep(-0.3, 0.0, cd);
    col = mix(col, c2, 0.5 * shade);
    col = mix(col, INK, 0.85 * faceLines(cq) * fill(cd - 0.05));
    return vec4(col, fill(d));
  }
  float rim = cd + 0.052 + p_rough * 0.5 * rag;
  float tide = tideAt(uv);
  float swept = fill(tide);
  float inside = fill(rim);
  float w1 = 0.01 + 0.026 * clamp(p_gloss, 0.0, 1.5);
  float g1 = stroke(segD(cq, vec2(-0.36, 0.02), vec2(-0.1, 0.26)), w1);
  float g2 = stroke(segD(cq, vec2(-0.28, -0.05), vec2(-0.1, 0.12)), w1 * 0.55);
  float g3 = fill((length((cq - vec2(0.2, 0.26)) / vec2(0.075, 0.05)) - 1.0) * 0.05);
  float cover = clamp(g1 + g2 + g3, 0.0, 1.0) * swept * inside;
  vec3 col = mix(c1, c0, clamp(g1 * 0.6 + g3, 0.0, 1.0));
  return vec4(col, cover);
}`,
});
