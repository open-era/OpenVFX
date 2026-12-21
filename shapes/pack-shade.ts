import { defineShape } from '../core/define.ts';

export const packShade = defineShape({
  name: 'pack-shade',
  about: 'A pointed wolf shadow with a ragged trailing ruff and light running from its eyes to its outline.',
  params: { beat: 0.5, ear: 0.74, gaze: 1, fringe: 0.05, sway: 0, snarl: 0.5, painted: 0 },
  glsl: `float sideOf(vec2 q, vec2 a, vec2 b) {
  vec2 v = normalize(b - a);
  return dot(q - a, vec2(-v.y, v.x));
}
// Clockwise tufts overlap the cheek so their roots never split at a pulse crest.
float tuft(vec2 q, vec2 a, vec2 b, vec2 c) {
  return max(sideOf(q, a, b), max(sideOf(q, b, c), sideOf(q, c, a)));
}
vec4 shape(vec2 uv) {
  vec2 q = uv;
  q.x -= p_sway * smoothstep(0.03, 0.82, -q.y) * (1.0 + 0.38 * sin(10.0 * q.y));
  q.x = abs(q.x);
  float b = p_beat;
  float earX = 0.51 + 0.07 * b;
  float head = max(length((q - vec2(0.0, 0.06)) * vec2(1.04, 1.12)) - 0.46,
                   q.x - 0.43 - 0.51 * q.y);
  float ear = tuft(q, vec2(0.10, 0.29), vec2(earX, p_ear), vec2(0.41, 0.02));
  float cheek = tuft(q, vec2(0.21, 0.30), vec2(0.64, -0.08), vec2(0.12, -0.17));
  float ruff = tuft(q, vec2(0.29, 0.09), vec2(0.56 + 0.07*b, -0.44), vec2(0.05, -0.21));
  float mane = tuft(q, vec2(0.36, -0.09), vec2(0.34, -0.63 - 0.08*b), vec2(-0.16, -0.22));
  float neck = tuft(q, vec2(-0.36, -0.15), vec2(0.36, -0.15), vec2(0.0, -0.82));
  float d = min(min(head, ear), min(min(cheek, ruff), min(mane, neck)));
  float edge = p_fringe * (0.78 + 0.64 * b) * (1.0 - 0.76 * smoothstep(0.65, 0.91, abs(q.y)));
  float rim = 1.0 - smoothstep(0.012, edge + 0.035, abs(d));
  float echo = stroke(d - edge * 0.82, edge * 0.32) * smoothstep(0.35, 0.88, b);
  float innerEar = tuft(q, vec2(0.24, 0.33), vec2(earX - 0.043, p_ear - 0.13), vec2(0.38, 0.20));
  vec2 e = q - vec2(0.214, 0.07);
  e.y -= e.x * 0.46;
  float eye = abs(e.x) * 0.49 + abs(e.y) - max(0.61 * PIXEL, (0.057 + 0.018 * b) * p_gaze);
  float nose = max(abs(q.y + 0.216) - 0.045, q.x - 0.105 - 0.7 * (q.y + 0.216));
  float jaw = abs(q.y + 0.313 - q.x * 0.32) - 0.014;
  float fang = tuft(q, vec2(0.11, -0.265), vec2(0.186, -0.24), vec2(0.146, -0.32 - 0.095 * p_snarl));
  float line = min(max(jaw, q.x - 0.21), fang);
  float wave = 1.0 - smoothstep(0.0, 0.15, abs(d + 0.33 * (1.0 - b)));
  // A supplied palette dyes the whole coat, not just the tips of its fur.
  vec3 shade = mix(c1, c0, 0.16 + 0.33 * wave) * (0.105 + 0.21 * b);
  vec3 shadow = mix(shade, c0 * (0.47 + 0.22 * wave + 0.14 * b), p_painted);
  vec3 fur = mix(shadow, c0, (0.25 + 0.67 * b) * max(rim, 0.62 * fillw(innerEar, 0.18)));
  fur = mix(fur, c1 * 0.055, fillw(nose, 0.1));
  fur = mix(fur, mix(c0, c2, 0.48), fillw(line, 0.08) * (0.3 + 0.7 * p_snarl));
  fur += c0 * (0.27 + 0.5 * b) * halo(max(eye, 0.0), 0.069);
  fur = mix(fur, mix(c0, c2, 0.24) * (1.26 + b * 0.44), fillw(eye, 0.1));
  float body = fillw(d, 0.38);
  float aura = EDGE * (0.23 + 0.55 * b) * halo(max(d, 0.0), 0.07 + edge);
  vec3 rgb = mix(c0, inked(fur, d * 2.8), body);
  return vec4(rgb, max(body, max(aura, echo)));
}`,
});
