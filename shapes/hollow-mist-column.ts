import { defineShape } from '../core/define.ts';

/**
 * One wall of a hollow vapour column, drawn in the upright quad of a volume fallback.
 * uv.x runs from the core-facing edge (side * -1) to the outer face (side * +1); uv.y runs
 * from the foot on the ground (-1) to the crown (+1). Working in effect units keeps the
 * feathering and the ink outline even on the tall narrow quad. The core-facing face stays
 * fairly tidy so the middle of the column reads clear, while the outer face billows into
 * soft curls and the crown frays into rising wisps. Colour follows the steam material's
 * dense-to-bright order: c0 is the dense edge, c1 the body and c2 the bright crown. All
 * motion is periodic in U so a loop closes seamlessly.
 */
export const mistWall = defineShape({
  name: 'hollow-mist-wall',
  about: 'A tall rising wall of vapour whose core-facing face stays clean while the outer side billows and frays at the crown.',
  params: { seed: 1, phase: 0, curl: 0.6, billow: 0.6, side: 1, veil: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 P = uv * SIZE;
  float halfW = max(SIZE.x, 0.04);
  float halfH = max(SIZE.y, 0.06);
  float t = 6.2831853 * (U + p_phase);
  float sp = sin(t + p_seed * 1.7);
  float cp = cos(t + p_seed * 0.7);
  float x = P.x * p_side / halfW;
  float y = P.y;
  float hy = y / halfH;
  float crown = smoothstep(0.05, 0.95, hy);
  float outer = smoothstep(-0.5, 0.7, x);
  float body = fbm(vec2(x * 1.6 + p_seed * 1.9, y * 1.5 + 0.22 * sp)) - 0.47;
  float fine = vnoise(vec2(x * 4.2 + p_seed * 2.3, y * 5.0 + 0.16 * cp)) - 0.47;
  float curl = fbm(vec2(x * 2.4 - p_seed * 0.8, y * 2.1 - 0.24 * sp)) - 0.47;
  float sway = 0.05 * sin(2.1 * y + t + p_seed) + 0.025 * sin(3.7 * y - 2.0 * t);
  float xs = x - 0.10 * crown - sway;
  xs -= 0.16 * p_curl * (0.30 + 0.70 * outer) * (body * 1.5 + curl * 0.8);
  float wx = 0.83 - 0.07 * crown;
  float mx = (wx - abs(xs)) * halfW;
  float topEdge = halfH * (0.60 + 0.30 * body + 0.18 * curl + 0.12 * sin(x * 3.6 + p_seed * 2.3 + 0.7 * sp));
  float mt = topEdge - y;
  float mb = (y + halfH * 0.94) * 0.85;
  float field = min(mx * 1.25, min(mb, mt));
  field += p_billow * outer * (0.03 + 0.11 * body + 0.07 * curl) * (0.4 + 0.6 * crown);
  field += (body * 1.8 + fine * 0.7 + curl * 0.8) * 0.05 * (0.5 + 0.5 * p_curl);
  float quadM = min(halfW - abs(P.x), halfH - abs(P.y));
  field = min(field, quadM * 2.6 - 0.012);
  float dn = clamp(field * 1.6 + 0.15 + 0.50 * body + 0.25 * curl + 0.25 * hy - 0.10 * x, 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.10, 0.50, dn));
  col = mix(col, c2, smoothstep(0.62, 0.95, dn + 0.18 * curl));
  float d = -field;
  if (EDGE < 0.2) return vec4(inked(col, d * 1.7), fillw(d, 0.42));
  float soft = fillw(d, 0.55);
  float dense = 0.08 + 0.48 * smoothstep(0.0, 0.18, field + 0.08 * body + 0.05 * curl);
  float haloA = EDGE * 0.09 * halo(max(d, 0.0), 0.11) * smoothstep(-0.05, 0.10, field);
  return vec4(col, clamp((soft * dense + haloA) * p_veil, 0.0, 1.0));
}`,
});

/**
 * Torn wisps of mist pooled on the ground around the foot of the column, with a clear hole in the
 * middle matching the hollow core. The ring reaches almost to the edge of its quad so the ground
 * layer's declared size matches what it draws. Colour follows the steam material order: c2 is the
 * dense shade, c1 the body and c0 the bright crest.
 */
export const groundMist = defineShape({
  name: 'hollow-ground-mist',
  about: 'Torn wisps of vapour pooling on the ground around a clear centre.',
  params: { seed: 1, phase: 0, curl: 0.6, hole: 0.3, veil: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float span = max(SIZE.x, 0.08);
  float t = 6.2831853 * (U + p_phase);
  float r = length(uv);
  float jag = fbm(uv * 2.6 + vec2(p_seed * 1.4 + 0.16 * sin(t), 0.15 * cos(t))) - 0.47;
  float fine = fbm(uv * 5.4 + vec2(0.18 * sin(t + 1.0), p_seed * 0.9)) - 0.47;
  float tear = fbm(uv * 3.4 + vec2(p_seed * 1.9, 0.22 * sin(t + 2.1))) - 0.47;
  float outer = 0.80 + jag * (0.10 + 0.06 * p_curl) + tear * 0.08 + fine * 0.03;
  float inner = max(0.05, p_hole + jag * (0.05 + 0.04 * p_curl) + fine * 0.025);
  float field = min(outer - r, r - inner);
  field += tear * (0.04 + 0.06 * p_curl) - 0.01;
  // The pool gathers in two ragged arcs under the walls, leaving the front and back of the core thin.
  field = min(field, (abs(uv.x) - 0.16) * 1.7 + tear * 0.36 * (0.4 + 0.6 * p_curl));
  field = min(field, (0.955 - max(abs(uv.x), abs(uv.y))) * 1.6);
  float swirl = fbm(uv * 3.3 + vec2(p_seed * 0.9, 0.3 * p_phase)) - 0.47;
  float dn = clamp(field * 2.4 + 0.10 + 0.42 * swirl + 0.30 * tear + 0.14 * (0.85 - r), 0.0, 1.0);
  vec3 col = mix(c2, c1, smoothstep(0.06, 0.50, dn));
  col = mix(col, c0, smoothstep(0.68, 0.96, dn + 0.18 * swirl));
  float d = -field * span;
  if (EDGE < 0.2) return vec4(inked(col, d * 1.7), fillw(d, 0.25));
  float soft = fillw(d, 0.8);
  float dense = 0.06 + 0.34 * smoothstep(0.0, 0.16, field + 0.08 * tear + 0.05 * swirl);
  float haloA = EDGE * 0.05 * halo(max(d, 0.0), 0.11) * smoothstep(-0.03, 0.10, field);
  return vec4(col, clamp((soft * dense + haloA) * p_veil, 0.0, 1.0));
}`,
});
