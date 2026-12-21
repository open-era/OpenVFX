import { defineShape } from '../core/define.ts';

// Each row stores two nine-bit masks: the outline, and the enclosed face.
export const wordBeads = defineShape({
  name: 'word-beads',
  about: 'A sweep of raised dots along the edge of a hollow letter, followed by smaller dots inside.',
  params: {
    r0: 0, r1: 0, r2: 0, r3: 0, r4: 0, r5: 0, r6: 0,
    r7: 0, r8: 0, r9: 0, r10: 0, r11: 0, r12: 0,
    dot: 0.39, front: 0, inlay: 0,
  },
  glsl: `float beadRow(float y) {
  if (y < 0.0 || y > 12.0) return 0.0;
  if (y < 4.0) {
    if (y < 2.0) return y < 1.0 ? p_r0 : p_r1;
    return y < 3.0 ? p_r2 : p_r3;
  }
  if (y < 8.0) {
    if (y < 6.0) return y < 5.0 ? p_r4 : p_r5;
    return y < 7.0 ? p_r6 : p_r7;
  }
  if (y < 10.0) return y < 9.0 ? p_r8 : p_r9;
  if (y < 12.0) return y < 11.0 ? p_r10 : p_r11;
  return p_r12;
}
vec4 shape(vec2 uv) {
  vec2 grid = uv * vec2(7.5, -7.5) + vec2(4.0, 6.0);
  vec2 cell = floor(grid + 0.5);
  float row = beadRow(cell.y);
  float bits = floor(row / exp2(clamp(cell.x, 0.0, 8.0)));
  float edge = mod(bits, 2.0);
  float face = mod(floor(bits / 512.0), 2.0);
  float lag = p_front - (cell.x + cell.y * 0.36);
  float wave = 1.0 - smoothstep(0.0, 3.5, abs(lag - 1.6));
  float shown = smoothstep(0.0, 1.7, lag);
  float weight = edge + face * p_inlay;
  float radius = min(0.49, p_dot * (1.0 + 0.18 * wave));
  radius = max(radius, min(0.49, PIXEL * 4.4)) * weight * shown;
  vec2 q = grid - cell;
  float d = (length(q) - radius) / 7.5;
  float cover = max(fillw(d, 0.045), EDGE * 0.64 * halo(max(0.0, d), 0.049));
  if (cell.x < 0.0 || cell.x > 8.0 || radius < 0.01) cover = 0.0;
  vec3 enamel = mix(c0, c1, smoothstep(6.0, 11.0, cell.y));
  enamel = mix(enamel, c2, max(wave, 1.0 - smoothstep(1.0, 5.0, cell.y)));
  enamel = mix(enamel, c1, face * 0.68);
  float glint = 1.0 - smoothstep(0.0, 0.29, length(q + vec2(0.12, 0.14)));
  return vec4(inked(mix(enamel, c2, glint * 0.48), d * 2.75), cover);
}`,
});
