import { defineShape } from '../core/define.ts';

// Map each moving cell back into the original strip. The charge boundary and
// its pointer stay attached to the same piece of the gauge throughout the cut.
export const gaugeCells = defineShape({
  name: 'gauge-cells',
  about: 'A continuous charge rail opening into individually bevelled rectangular cells.',
  params: { layer: 0, span: 2, height: 0.3, reach: 3, count: 6, gap: 0.3, split: 0,
    kick: 0, level: 0.75, gleam: 0.3, score: 0, trim: 0.18 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * p_reach;
  float halfCell = p_span / p_count;
  float pitch = 2.0 * halfCell * (1.0 + p_gap * p_split);
  float mid = (p_count - 1.0) * 0.5;
  float index = clamp(floor(x / pitch + mid + 0.5), 0.0, p_count - 1.0);
  float dx = x - (index - mid) * pitch;
  float y = uv.y * 2.65 - (1.0 - 2.0 * mod(index, 2.0)) * p_kick;
  float edge = (abs(x) - mid * pitch - halfCell) / p_height;
  float seam = (abs(dx) - halfCell) / p_height;
  float side = max(edge, seam - (1.0 - smoothstep(0.0, 0.27, p_split)) * 0.65);
  float d = max(side, abs(y) - 1.0);
  float strip = (dx + (index - mid) * 2.0 * halfCell) / p_span;
  float chargeEnd = (strip - (p_level * 2.0 - 1.0)) * p_span / p_height;
  float rim = p_trim * min(1.0, halfCell / p_height);
  if (p_layer < 0.5) {
    vec3 rail = mix(c0, c1, 0.12 + 0.24 * (y + 1.0));
    rail = mix(rail, c2, 0.70 * step(1.0 - rim * 0.52, y));
    return vec4(inked(rail, d * 0.5), fillw(d * 0.5, 0.4));
  }
  if (p_layer < 1.5) {
    float face = max(d + rim, chargeEnd);
    float sheen = 1.0 - smoothstep(0.03, 0.17, abs(strip - p_gleam - y * 0.066));
    vec3 charge = mix(c1, c0, 0.45 + 0.55 * smoothstep(-0.72, -0.24, y));
    charge = mix(charge, c2, 0.42 * step(0.29, y) + 0.46 * sheen);
    return vec4(charge, fillw(face * 0.5, 0.24));
  }
  float cut = max(abs(seam) - 0.085, abs(y) - 1.38 * p_score);
  cut = max(cut, max(edge + 0.17, 0.15 - p_score));
  // Evaluate the cursor in its own cell, not the fragment's nearest cell.
  float owner = ceil(p_level * p_count) - 1.0;
  float offset = (p_level * p_count - owner - 0.5) * 2.0 * halfCell;
  float inset = halfCell - min(halfCell * 0.55, rim * p_height);
  float center = (owner - mid) * pitch + mix(offset, clamp(offset, -inset, inset), p_split);
  float cursor = (x - center) / p_height;
  y = uv.y * 2.65 - (1.0 - 2.0 * mod(owner, 2.0)) * p_kick;
  float needle = max(abs(cursor) - 0.094, abs(y) - 0.93);
  float pointer = max(abs(cursor) - (y - 1.01) * 0.8, max(1.01 - y, y - 1.74));
  float marker = min(needle, pointer);
  float detail = min(marker, cut);
  vec3 arrow = mix(c2, c1, smoothstep(0.0, 0.12, -pointer));
  return vec4(mix(c0, y > 1.0 ? arrow : c1, step(marker, cut)), fillw(detail * 0.5, 0.12));
}`,
});
