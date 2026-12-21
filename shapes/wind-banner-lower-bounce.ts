import { defineShape } from '../core/define.ts';

// Work in cloth coordinates so the stitched rim and lozenge bend with the fabric.
export const loweringBanner = defineShape({
  name: 'lowering-banner',
  about: 'A forked standard with a woven diamond, a piped hem and a wave running out from the hoist.',
  params: { span: 1.6, length: 2.9, height: 1.4, notch: 0.22, phase: 0, swell: 0.15, lag: 0, folds: 1.3 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * p_span;
  float x = q.x / p_length + 0.5;
  float s = clamp(x, 0.0, 1.0);
  float wave = 6.283185 * p_folds * s - p_phase;
  float bend = s * (p_swell * sin(wave) + p_lag * s - 0.055);
  float y = (q.y - bend) / p_height;
  float end = 1.0 - p_notch * (1.0 - 2.0 * abs(y));
  float side = min(x, end - x) * p_length;
  float hem = (0.5 - abs(y)) * p_height;
  float d = -min(hem, side);
  float face = smoothstep(-0.85, 0.7, cos(wave + y * 0.35));
  vec3 fabric = mix(c1, c0, 0.22 + 0.78 * face);
  float crest = abs(x - 0.385) * 5.4 + abs(y) * 3.2;
  float badge = abs(crest - 0.78) - 0.17;
  float braid = min(abs(hem - 0.105 * p_height) - 0.032 * p_height,
                    abs(side - 0.095 * p_height) - 0.032 * p_height);
  float thread = min(max(braid, d + 0.06 * p_height), min(badge, crest - 0.31) * 0.28);
  vec3 paint = mix(fabric, mix(c2, c1, 0.22 * (1.0 - face)), fillw(thread / p_span, 0.03));
  return vec4(inked(paint, d / p_span), fillw(d / p_span, 0.1));
}`,
});
