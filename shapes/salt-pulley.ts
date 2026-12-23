import { defineShape } from '../core/define.ts';

export const saltCable = defineShape({
  name: 'salt-cable',
  about: 'A taut support cable with rounded capped ends and lumps of salt crust along its top.',
  params: { crust: 0.85, cap: 0.055 },
  glsl: `vec4 shape(vec2 uv) {
  // Work in world units: the quad is 3.9 wide and 0.32 high.
  vec2 p = vec2(uv.x * 1.95, uv.y * 0.16);
  float seed = SEED * 13.0;
  float lumps = vnoise(vec2(p.x * 6.5 + seed, 2.7));
  float top = 0.030 + 0.032 * p_crust * max(0.0, lumps - 0.34);
  float body = max(abs(p.y) - top, abs(p.x) - 1.80);
  float caps = length(max(abs(p) - vec2(1.80, 0.0), 0.0)) - p_cap;
  float d = min(body, caps);
  float hi = clamp(p.y / max(top, 0.001), -1.0, 1.0);
  vec3 col = mix(c1, c0, 0.36 + 0.44 * (1.0 - abs(hi)));
  float crust = smoothstep(0.42, 0.72, vnoise(vec2(p.x * 10.5 + seed * 1.3, 6.1))) * p_crust;
  col = mix(col, c2, crust * smoothstep(-0.15, 0.85, hi) * 0.9);
  col = mix(col, c2, 0.42 * (1.0 - smoothstep(0.0, 0.010, abs(p.y - top * 0.45))));
  return vec4(inked(col, d * 5.0), fillw(d, 0.18));
}`,
});

export const saltDrift = defineShape({
  name: 'salt-drift',
  about: 'A low scattered drift of spilled salt dust and grains lying on the floor.',
  params: { grain: 0.6, spread: 1.45 },
  glsl: `vec4 shape(vec2 uv) {
  float seed = SEED * 5.7 + PLAY * 4.0;
  vec2 q = vec2(uv.x, uv.y * p_spread);
  float r = length(q);
  float wobble = 0.23 * (vnoise(q * 2.4 + seed) - 0.5) + 0.13 * (vnoise(q * 6.2 + seed * 1.7) - 0.5);
  float edge = 0.70 + wobble;
  float d = r - edge;
  // Scattered grains, denser toward the middle of the drift.
  vec2 cell = floor(uv * vec2(10.0, 7.0) + seed * 3.0);
  float h = hash21(cell);
  vec2 fp = fract(uv * vec2(10.0, 7.0) + seed * 3.0) - 0.5;
  float dot = (1.0 - smoothstep(0.12, 0.27, length(fp))) * step(1.0 - 0.62 * p_grain, h);
  float cloud = vnoise(q * 3.6 + seed * 0.7);
  vec3 col = mix(c0, c2, 0.18 + 0.40 * cloud);
  col = mix(col, c1, clamp(0.55 * dot + 0.2 * (1.0 - smoothstep(0.0, 0.42, r)), 0.0, 0.85));
  float a = max(fillw(d, 0.8), EDGE * 0.45 * halo(max(d, 0.0), 0.2));
  return vec4(inked(col, d * 2.2), a);
}`,
});
