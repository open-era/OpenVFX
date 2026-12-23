import { defineShape } from '../core/define.ts';

// A stubby post's soft cast shadow on the floor: a rounded shaft that flares at the peg's foot and widens
// into a round knob head. The silhouette is laid out in base units (p_sx, p_sy) in uv space, so the whole shape
// scales with its quad; `layer` picks the wide feathered penumbra (0) or the tighter umbra (1). One role colour
// (c0) paints each layer, with c1/c2 only lighting the fringe, so a recolour reaches the whole shadow.
export const pegShadow = defineShape({
  name: 'soft-peg-shadow',
  about: 'A soft stubby peg shadow lying on the floor, shaded from its role colour and feathered toward the head.',
  params: { layer: 0, len: 1.55, thick: 0.2, head: 1.55, soft: 0.46, flat: 0, shade: 0.45, grow: 0, grain: 1, rough: 0.02, sx: 0.9, sy: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(max(p_sx, 1e-3), max(p_sy, 1e-3));
  float x = q.x + p_len * 0.5;
  float y = q.y;
  float t = max(p_thick, 1e-3);
  float rH = p_head * t;
  float xHead = max(p_len - rH, 1e-3);
  float xs = clamp(x, 0.0, xHead);
  float w = t * (0.86 + 0.24 * exp(-xs / max(p_len * 0.18, 1e-3)));
  float hx = xHead * 0.5;
  float dx = max(abs(x - hx) - hx, 0.0);
  float dShaft = length(vec2(dx, y)) - w;
  float dHead = length(vec2(x - xHead, y)) - rH;
  float d = min(dShaft, dHead);
  float f = clamp(x / max(p_len, 1e-3), 0.0, 1.0);
  float n1 = vnoise(vec2(x * 2.3 + p_grain, y * 3.1 - p_grain * 0.7)) - 0.5;
  float n2 = vnoise(vec2(x * 5.1 - p_grain * 1.3, y * 4.2 + p_grain)) - 0.5;
  d += (n1 * 0.7 + n2 * 0.3) * p_rough;
  float wide = p_layer < 0.5 ? 1.7 : 1.0;
  float blur = t * (0.08 + p_soft) * (0.22 + 0.95 * f) * wide;
  blur *= 0.82 + 0.36 * vnoise(vec2(x * 1.6 + p_grain * 0.4, y * 2.2 - p_grain * 0.6));
  float dg = d - p_grow;
  float inside = 1.0 - smoothstep(-blur, blur, dg);
  float sc = max(max(p_sx, p_sy), 1e-3);
  float cov = mix(inside, fill(dg / sc), p_flat);
  float shade = p_layer < 0.5 ? (0.94 + 0.16 * f) : (1.06 - 0.18 * f);
  vec3 rgb = c0 * (p_shade * shade);
  return vec4(rgb, cov);
}`,
});

// The soft contact pool gathered at the peg's foot, slightly stretched along the cast direction. The silhouette
// sits within p_rx, p_ry of the quad so its feather never reaches the quad border.
export const pegContact = defineShape({
  name: 'soft-peg-contact',
  about: 'A soft dark pool at the foot of the peg, gathering the shadow where it meets the ground.',
  params: { soft: 0.46, flat: 0, shade: 0.4, grain: 1, rx: 0.55, ry: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float rr = max(min(SIZE.x * p_rx, SIZE.y * p_ry), 1e-3);
  vec2 e = q / vec2(max(SIZE.x * p_rx, 1e-3), max(SIZE.y * p_ry, 1e-3));
  float ang = atan(e.y, e.x);
  float n = vnoise(vec2(cos(ang) * 2.0 + p_grain, sin(ang) * 2.0 - p_grain)) - 0.5;
  float d = (length(e) - 1.0 + n * 0.12 * (0.25 + p_soft)) * rr;
  float blur = rr * (0.06 + 0.4 * p_soft);
  float inside = 1.0 - smoothstep(-blur, blur, d);
  float cov = mix(inside, fill(d / rr), p_flat);
  float core = clamp(1.0 - length(e), 0.0, 1.0);
  vec3 rgb = c0 * (p_shade * (0.82 + 0.36 * core));
  return vec4(rgb, cov);
}`,
});

// The peg itself, used as the Canvas 2D fallback for the column mesh: a stubby rounded post with a collar band.
export const pegPost = defineShape({
  name: 'soft-peg-post',
  about: 'A short rounded wooden peg with a collar band and a lit flank, drawn side-on.',
  params: { grain: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  float tall = clamp((p.y + 1.0) * 0.5, 0.0, 1.0);
  float wAt = 0.56 * (1.06 - 0.16 * tall);
  float d = length(vec2(max(abs(p.y) - 0.36, 0.0), p.x)) - wAt;
  float grain = vnoise(vec2(p.x * 6.0 + p.y * 9.0 + p_grain, p.y * 3.0 - p_grain));
  float lit = clamp(0.5 - p.x * 0.85 + 0.22 * p.y, 0.0, 1.0);
  vec3 wood = mix(c1, c0, lit) * (0.82 + 0.26 * lit + 0.14 * grain);
  wood = mix(wood, c2, pow(lit, 4.0) * 0.42);
  float band = stroke(p.y + 0.42, 0.045);
  wood = mix(wood, c2 * 0.75, band * 0.65);
  float rim = (1.0 - smoothstep(-0.06, 0.0, d + 0.02));
  wood = mix(wood, c2, rim * 0.28);
  return vec4(inked(wood, d), fill(d));
}`,
});
