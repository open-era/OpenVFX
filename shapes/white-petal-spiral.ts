import { defineShape } from '../core/define.ts';

export const whitePetal = defineShape({
  name: 'white-petal',
  about: 'A pale cupped blossom petal with a cleft lip, a folded flank and a bright curved rib.',
  params: { side: 1, cup: 0.18, cleft: 0.22 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * p_side;
  float t = clamp(0.5 + 0.55 * x, 0.0, 1.0);
  float y = (uv.y - p_cup * (x * x - 0.33)) / (0.50 + 0.30 * t);
  // A narrow notch at the broad end splits the tip into two soft lobes.
  float cut = p_cleft * max(0.0, 0.32 - abs(y - 0.05) * 0.95) * smoothstep(0.05, 0.56, x);
  float d = (length(vec2((x + cut) / 0.96, y / 0.88)) - 0.90) * 0.62;
  // Cupped face: the pale lit inner face with a narrow tinted flank along the lower curl.
  vec3 col = mix(c1, c0, smoothstep(-0.95, -0.10, x * 0.62 + y * 0.95));
  float fold = y - p_cup * (0.50 - x * x) - 0.02;
  col = mix(col, c1, 0.42 * fillw(fold + 0.08, 0.28));
  // Pale rib from the narrow foot, and a small gleam on the lip.
  float rib = abs(y + 0.035 * sin(x * 4.0)) - (0.022 + 0.038 * (1.0 - t));
  col = mix(col, c2, 0.76 * fillw(rib, 0.13) * (1.0 - smoothstep(0.15, 0.78, x)));
  float lip = length(vec2(x - 0.10, y)) - 0.135;
  col = mix(col, c2, 0.46 * (1.0 - smoothstep(0.0, 0.15, lip)));
  return vec4(inked(col, d), fill(d));
}`,
});

export const waterRipple = defineShape({
  name: 'water-ripple',
  about: 'Up to four expanding water rings on the floor, each a bright crest with a softer trailing band.',
  params: {
    x0: 0, y0: 0, r0: 0, w0: 0,
    x1: 0, y1: 0, r1: 0, w1: 0,
    x2: 0, y2: 0, r2: 0, w2: 0,
    x3: 0, y3: 0, r3: 0, w3: 0,
  },
  glsl: `vec4 ringAt(vec2 uv, float cx, float cy, float r, float w) {
  if (w <= 0.0) return vec4(0.0);
  float off = length(uv - vec2(cx, cy)) - r;
  float d = abs(off) - w;
  float cov = fillw(d, max(0.05, w));
  float outer = smoothstep(-w, w, off);
  vec3 col = mix(c1, c0, outer);
  float crest = 1.0 - smoothstep(0.0, max(0.001, w * 0.62), abs(off + w * 0.27));
  col = mix(col, c2, 0.72 * crest);
  return vec4(col, cov);
}
vec4 blendOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 rgb = a > 1e-4 ? (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / a : vec3(0.0);
  return vec4(rgb, a);
}
vec4 shape(vec2 uv) {
  vec4 acc = ringAt(uv, p_x0, p_y0, p_r0, p_w0);
  acc = blendOver(ringAt(uv, p_x1, p_y1, p_r1, p_w1), acc);
  acc = blendOver(ringAt(uv, p_x2, p_y2, p_r2, p_w2), acc);
  acc = blendOver(ringAt(uv, p_x3, p_y3, p_r3, p_w3), acc);
  return acc;
}`,
});
