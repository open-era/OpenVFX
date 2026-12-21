import { defineShape } from '../core/define.ts';

// The three layers share the same coordinate system so they also close together.
export const doorFrame = defineShape({
  name: 'draft-door-frame', about: 'A mitred surround with a recessed stop and a narrow sill.',
  params: { trim: 0.09 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.435, 0.7);
  float edge = max(q.x, q.y);
  float t = p_trim;
  float d = max(max(-edge, edge - t), -uv.y - 0.7 - 0.28 * t);
  float mould = edge / t;
  vec3 col = mix(c1, c0, smoothstep(0.08, 0.42, mould));
  col = mix(col, c2, 0.82 * fillw(abs(mould - 0.68) - 0.1, 0.15));
  col = mix(col, c1, 0.58 * step(q.y, q.x) * step(uv.x, 0.0));
  if (uv.y < -0.7) col = mix(c1, c0, 0.36);
  return vec4(inked(col, d * 3.2), fillw(d, 0.095));
}`,
});

export const doorLight = defineShape({
  name: 'draft-door-light', about: 'Light from the gap spills across the threshold in a shifting wedge.',
  params: { reach: 0.22, latch: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float v = max(0.0, -uv.y - 0.7);
  float depth = v / p_reach;
  float right = 0.435 + v * 1.6;
  float left = p_latch - v * 0.45;
  float d = max(max(left - uv.x, uv.x - right), max(uv.y - 0.7, v - p_reach));
  float across = clamp((uv.x - left) / max(0.01, right - left), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.0, 1.0, across) * 0.72);
  col = mix(col, c2, smoothstep(0.02, 1.0, depth) * 0.85);
  return vec4(inked(col, d * 6.0), fillw(d, 0.12));
}`,
});

export const swingingDoor = defineShape({
  name: 'draft-door-leaf', about: 'A panelled door projected from a stationary hinge, with a bevelled stile and round knob.',
  params: { latch: 0.2, depth: 0.12, panels: 2, inset: 0.14, knob: 0.057 },
  glsl: `vec4 shape(vec2 uv) {
  // Undo the perspective divide to place the joinery in door coordinates.
  float w = p_latch + 0.435;
  float s = (uv.x + 0.435) / w;
  float inv = 1.0 - p_depth + s * p_depth;
  float x = s / max(0.1, inv);
  float y = uv.y * (1.0 - p_depth * x) + 0.26 * p_depth * x;
  float d = max(max(-0.435 - uv.x, uv.x - p_latch), abs(y) - 0.7);
  float cell = 1.22 / p_panels;
  float row = mod(y + 0.61, cell) - cell * 0.5;
  vec2 bevel = vec2((abs(x - 0.43) - 0.43 + p_inset) * w, abs(row) - cell * 0.5 + 0.045);
  float cut = max(bevel.x, bevel.y);
  float lit = bevel.y > bevel.x ? step(row, 0.0) : step(0.43, x);
  vec3 col = mix(c1, c0, 0.45 + 0.42 * x + 0.09 * y);
  vec3 relief = mix(c1, c2, lit * 0.84);
  relief = mix(relief, mix(c1, c0, 0.32 + 0.23 * y), fillw(cut + 0.035, 0.042));
  col = mix(col, relief, fillw(cut, 0.042) * fillw(abs(y) - 0.61, 0.04));
  col = mix(col, c1, 0.9 * fillw(p_latch - uv.x - p_depth * 0.24, 0.03));
  // A round finial projects in front of the spindle, rather than flattening with the door.
  vec2 knob = uv - vec2(-0.435 + w * 0.86 - p_depth * 0.14, -0.04 - 0.26 * p_depth);
  float r = length(knob);
  col = mix(col, c1, fillw(r - p_knob * 1.28, 0.05));
  col = mix(col, mix(c0, c2, clamp(0.66 + knob.y / p_knob, 0.0, 1.0)), fillw(r - p_knob, 0.045));
  float pin = max(abs(uv.x + 0.435) - 0.023, abs(abs(uv.y) - 0.465) - 0.074);
  col = mix(col, c2, fillw(pin, 0.035));
  d = min(min(d, pin), r - p_knob * 1.28);
  return vec4(inked(col, d * 2.7), fillw(d, 0.095));
}`,
});
