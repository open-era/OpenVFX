import { defineShape } from '../core/define.ts';

// Intersect a strip with two pairs of diagonal end planes. The small gaps
// between adjacent mitres survive even when the whole line is refracted.
export const heatDigit = defineShape({
  name: 'heat-countdown-digit',
  about: 'Seven bevelled bars seen through two rising layers of hot air.',
  params: { mask: 79, width: 0.102, heat: 0.09, phase: 0, waves: 2, pulse: 0 },
  glsl: `float barDist(vec2 q, float bit) {
  float onBar = mod(floor(p_mask / bit), 2.0);
  float d = max(abs(q.y) - p_width, (abs(q.x) + abs(q.y) - 0.311) * 0.7071);
  return d + 2.0 * (1.0 - onBar);
}
vec4 shape(vec2 uv) {
  float a = uv.y * p_waves * 3.141593 - p_phase;
  float b = a * 2.38 + 0.64 * p_phase + 2.8 * uv.x;
  vec2 q = uv;
  // The broad ripple moves the joints together; finer eddies tug at the spans.
  float span = abs(sin(4.76 * uv.y));
  float bend = p_heat * (0.69 + 0.22 * span) / max(1.0, 0.38 * p_waves);
  q.x -= bend * (sin(a + 0.54 * uv.x) + 0.26 * span * sin(b));
  q.y -= p_heat * 0.18 * cos(4.3 * uv.x + a * 0.7);
  q.x -= 0.065 * q.y;
  float one = 1.0 - step(0.5, abs(p_mask - 6.0));
  q.x += 0.31 * one;
  float d = min(barDist(q - vec2(0.0, 0.66), 1.0), barDist(q, 64.0));
  d = min(d, barDist(q + vec2(0.0, 0.66), 8.0));
  d = min(d, barDist(q.yx - vec2(0.33, 0.33), 2.0));
  d = min(d, barDist(q.yx - vec2(-0.33, 0.33), 4.0));
  d = min(d, barDist(q.yx + vec2(0.33, 0.33), 16.0));
  d = min(d, barDist(q.yx - vec2(0.33, -0.33), 32.0));
  if (one > 0.5) {
    vec2 tip = q - vec2(0.16, 0.535);
    float flag = max(abs(dot(tip, vec2(-0.6, 0.8))) - 0.84*p_width,
                     abs(dot(tip, vec2(0.8, 0.6))) - 0.23);
    float stem = max(abs(q.x - 0.33) - p_width, abs(q.y) - 0.635);
    d = min(stem, min(flag, barDist(q - vec2(0.33, -0.66), 2.0)));
  }
  float depth = clamp(-d / p_width, 0.0, 1.0);
  float fire = clamp(0.45 - 0.62*q.y + 0.16*sin(b) + 0.21*p_pulse, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.0, 0.5, depth + fire * 0.25));
  col = mix(col, c2, smoothstep(0.38, 1.12, fire * 0.74 + depth * 0.47));
  float cover = max(fillw(d, 0.24), EDGE * 0.52 * halo(max(0.0, d), 1.2*p_width));
  return vec4(inked(col, d * 2.7), cover);
}`,
});
