import { defineShape } from '../core/define.ts';

// Oblique projection: a unit of depth shifts a pane by (depth, 0.74 * depth).
// The two passes put the far seams behind the rain and the near bevels over it.
export const rainGlass = defineShape({
  name: 'rain-cube-glass',
  about: 'Open glass faces with polished seams, corner catches and a pair of reflected slashes.',
  params: { depth: 0.26, rim: 0.025, front: 1, shine: 1, bare: 0 },
  glsl: `float seam(vec2 q, vec2 v) {
  return length(q - v * clamp(dot(q, v) / dot(v, v), -1.0, 1.0));
}
vec4 shape(vec2 uv) {
  vec2 shift = vec2(p_depth, p_depth * 0.74);
  vec2 q = uv + (2.0 * p_front - 1.0) * shift;
  q.y += 0.14 * q.x;
  vec2 b = abs(q) - vec2(0.58, 0.60);
  float frame = abs(length(max(b, vec2(0.0))) + min(0.0, max(b.x, b.y)));
  vec2 a = vec2(0.58, -0.0812);
  vec2 h = vec2(0.0, 0.60);
  float joint = min(seam(uv + a - h, shift), seam(uv - a + h, shift));
  joint = min(joint, seam(uv - a - h, shift));
  // With bare set the pane draws only its face: the solid seam bars carry the joints in space.
  float d = p_bare > 0.5 ? frame : min(frame, mix(seam(uv + a + h, shift), joint, p_front));
  float w = max(p_rim * mix(0.62, 1.0, p_front), 1.05 * PIXEL);
  float line = fillw(d - w * 0.5, w);
  float glint = smoothstep(0.40, 0.57, min(abs(q.x), abs(q.y)));
  float polish = 1.0 - smoothstep(0.10, 0.46, d / w);
  vec3 glass = mix(c0, c1, clamp(0.52 * polish + 0.46 * glint, 0.0, 1.0));
  float mask = fillw(max(b.x, b.y) + 0.045, 0.05);
  float diag = q.x - 0.42 * q.y + 0.47;
  float stripe = min(abs(diag) - 0.026 * p_shine, abs(diag - 0.09) - 0.009 * p_shine);
  float slash = fillw(max(stripe, abs(q.y - 0.32) - 0.17), 0.04) * mask * p_front;
  float film = EDGE > 0.2 ? mask * (0.045 + 0.13 * pow(abs(q.x) * 1.7, 4.0)) : 0.0;
  float gloss = EDGE > 0.2 ? 0.5 : 1.0;
  float bloom = EDGE * 0.28 * halo(d, 2.3 * w);
  vec3 rgb = mix(c2, glass, max(line, slash));
  if (line > 0.0) rgb = inked(rgb, (d - 0.5 * w) * 0.24 / w);
  return vec4(rgb, max(max(line, bloom), max(film, slash * gloss)));
}`,
});

// Each lane is evaluated in its own sheared pane. A drop grows in from the
// left wall, flattens at the right one, then splits into two returning beads.
export const crossRain = defineShape({
  name: 'rain-cube-streaks',
  about: 'Tapered horizontal water streaks breaking against a vertical pane.',
  params: { depth: 0, rows: 14, phase: 0, cycles: 4, length: 0.26, width: 0.018, fall: 0.09, splash: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(p_depth, p_depth * 0.74);
  float x = q.x + 0.58;
  float halfH = 0.56 - 0.58 * abs(p_fall);
  float pitch = 2.0 * halfH / p_rows;
  float y = (q.y + (0.14 + p_fall) * q.x + halfH) / pitch;
  float lane = floor(y);
  float k = hash21(vec2(lane + 1.0, p_phase * 25.0));
  float r = hash21(vec2(lane + 7.0, p_phase * 18.0));
  float t = fract(U * p_cycles + k);
  float dy = (fract(y) - 0.5 - (r - 0.5) * 0.26) * pitch;
  float len = p_length * (0.56 + 0.60 * r);
  float head = t * (1.16 + len + 0.24);
  float tip = min(head, 1.14);
  float along = (x - head + len) / len;
  float w = max(min(p_width * (0.65 + 0.5 * k), pitch * 0.35), PIXEL * 0.58);
  float tail = clamp(along, 0.0, 1.0);
  float drop = length(vec2(x - min(tip, max(head - len, x)), dy)) - w * (0.14 + 0.86 * tail);
  float hit = clamp((head - 1.14) / (len + 0.24), 0.0, 1.0);
  float recoil = sqrt(hit);
  float bead = length(vec2(x - 1.14 + recoil * 0.13 * p_splash, abs(dy) - recoil * pitch * 0.32))
    - min(1.25 * w, pitch * 0.21) * (1.0 - hit);
  float dist = min(head - len < 1.14 ? drop : 1.0, hit > 0.0 ? bead : 1.0);
  float inside = max(max(0.012 - x, x - 1.148), abs(y - 0.5 * p_rows) * pitch - halfH);
  float coverage = fillw(max(inside, dist), w);
  vec3 rain = mix(c0, c1, smoothstep(0.24, 1.0, tail));
  vec3 headColor = mix(rain, c2, smoothstep(0.80, 1.0, tail));
  return vec4(inked(headColor, dist * 0.15 / w), coverage);
}`,
});
