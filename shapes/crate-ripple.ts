import { defineShape } from '../core/index.ts';

export const timberCrate = defineShape({
  name: 'timber-crate',
  about: 'A stack of rocking wooden packing crates with rebated boards, crossed battens and nail heads.',
  params: {
    brace: 0.1, grain: 0.5, stain: 0, count: 5, tiers: 1, gap: 0.19, crateSize: 0.55,
    halfW: 3, halfH: 1.5, amp: 0.32, freq: 28, travel: 0.66, slice: 1, dur: 1.65, env: 1,
  },
  glsl: `float crateSmooth(float t) {
  float s = clamp(t, 0.0, 1.0);
  return s * s * (3.0 - 2.0 * s);
}
vec4 crateOne(vec2 f, float grainSeed) {
  float edge = max(abs(f.x) - 0.72, abs(f.y) - 0.69);
  if (edge > 0.14) return vec4(0.0);
  float rx = f.x + grainSeed * 7.0 + SEED * 4.0;
  float ripple = sin(rx * 5.0 + f.y * 2.0) + 0.42 * sin(rx * 13.0);
  float fibre = sin(48.0 * f.y + 1.4 * ripple);
  float seam = abs(abs(f.y) - 0.17);
  vec3 wood = mix(c0, c1, 0.12 + p_stain * 0.32);
  vec3 shade = mix(c0, c1, 0.36 + p_stain * 0.46) * 0.44;
  vec3 rim = mix(c0, c2, 0.18 + p_stain * 0.60);
  bool bodySlice = p_slice > 0.05 && p_slice < 0.95;
  vec3 col = bodySlice
    ? mix(shade, wood * (0.72 + 0.08 * fibre), 0.72)
    : wood * (0.72 + 0.11 * sign(f.y) + 0.07 * fibre);
  col = mix(col, shade * 0.54, fillw(seam - 0.022, 0.05));
  if (bodySlice) {
    float cornerBand = -edge - 0.145;
    col = mix(col, rim * (0.86 + 0.05 * fibre), fillw(cornerBand, 0.1));
    col *= 0.8 + 0.2 * p_slice;
  } else {
    float crossbar = abs(abs(f.x) - abs(f.y)) * 0.707 - p_brace;
    float frame = -edge - 0.145;
    float trim = min(frame, crossbar);
    col = mix(col, shade * 0.48, fillw(trim - 0.036, 0.09));
    col = mix(col, rim * (0.89 + 0.08 * sign(f.x * f.y) + 0.035 * fibre), fillw(trim, 0.1));
    col = mix(col, wood * 1.12, fillw(frame, 0.12));
    float nail = length(abs(f) - vec2(0.633, 0.606));
    col = mix(col, shade * 0.38, fillw(nail - 0.042, 0.05));
    col *= p_slice < 0.05 ? 0.65 : 1.0;
  }
  col = mix(col, shade * 0.62, fillw(abs(edge) - 0.018, 0.05));
  return vec4(inked(col, edge), fillw(edge, 0.18));
}
vec4 shape(vec2 uv) {
  if (p_env < 0.005) return vec4(0.0);
  vec2 wp = vec2(uv.x * p_halfW, uv.y * p_halfH);
  float pitch = p_crateSize * (1.63 + p_gap);
  float invScale = 1.0 / max(p_crateSize * p_env, 1e-4);
  vec4 outCol = vec4(0.0);
  for (int row = 0; row < 3; row++) {
    if (float(row) < p_tiers - 0.5) {
      for (int i = 0; i < 5; i++) {
        if (float(i) < p_count - float(row) - 0.5) {
          float colIdx = float(i) + float(row) * 0.5;
          float bx = (colIdx - (p_count - 1.0) * 0.5) * pitch;
          float by = (float(row) - (p_tiers - 1.0) * 0.5) * 1.46 * p_crateSize;
          float start = 0.12 + p_travel * (colIdx + float(row) * 0.36) / max(p_count - 1.0, 1.0);
          float age = max(0.0, U * p_dur - start);
          float hit = crateSmooth(age / 0.07) * crateSmooth(1.0 - age / 0.56);
          float rock = p_amp * hit * sin(age * p_freq + 0.4);
          float lift = p_crateSize * (p_amp * hit * 0.23 + abs(rock) * 0.49);
          float cx = bx - p_crateSize * rock * 0.44;
          float cy = by + lift;
          vec2 d = wp - vec2(cx, cy);
          float c = cos(rock), s = sin(rock);
          vec2 local = vec2(d.x * c + d.y * s, -d.x * s + d.y * c) * invScale;
          vec4 box = crateOne(local, (float(i) + float(row) * 3.0) * 0.71);
          float a = box.a + outCol.a * (1.0 - box.a);
          if (a > 1e-4) outCol = vec4((box.rgb * box.a + outCol.rgb * outCol.a * (1.0 - box.a)) / a, a);
        }
      }
    }
  }
  return outCol;
}`,
});

export const crateRattle = defineShape({
  name: 'crate-rattle',
  about: 'Two pairs of tapered vibration ticks over the corners of a rocking box.',
  params: { bend: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x), uv.y);
  float h = q.y + 0.25 * (q.x - 0.6);
  float x = q.x - h * (0.32 + p_bend);
  float a = max(abs(x - 0.33) - 0.104 + h * 0.035, abs(h) - 0.54);
  float b = max(abs(x - 0.69) - 0.087 + h * 0.026, abs(h + 0.12) - 0.36);
  return vec4(mix(c0, c1, smoothstep(-0.5, 0.5, h)), fillw(min(a, b), 0.12));
}`,
});
