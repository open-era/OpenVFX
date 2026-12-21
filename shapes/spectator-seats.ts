import { defineShape } from '../core/define.ts';

// Contact shadows for a row of spectator seats on the floor: one soft oval per seat, centred on the row and
// sliding with the row's lean. The quad spans the whole row, so the same layer covers any seat count up to five.
export const seatShadows = defineShape({
  name: 'seat-shadows',
  about: 'A row of soft contact shadows under spectator seats, shifting with their sway.',
  params: { count: 3, spacing: 0.6, rx: 0.26, ry: 0.16, shift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float cover = 0.0;
  for (int i = 0; i < 5; i++) {
    float f = float(i);
    float on = step(f, p_count - 0.5);
    float cx = (f - (p_count - 1.0) * 0.5) * p_spacing;
    vec2 q = vec2((uv.x - cx) / max(p_rx, 0.001), (uv.y - p_shift) / max(p_ry, 0.001));
    // Distance in quad units so the theme's edge softness stays a thin fringe around the oval.
    float d = (length(q) - 1.0) * min(max(p_rx, 0.001), max(p_ry, 0.001)) * 0.75;
    cover = max(cover, fill(d) * on);
  }
  return vec4(mix(c1, c0, 0.35), cover);
}`,
});
