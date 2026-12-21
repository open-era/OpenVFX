import { defineShape } from '../core/define.ts';

// The beam is cut by horizontal slices, so it can pivot without turning the cloud line.
export const skySearchlight = defineShape({
  name: 'sky-searchlight',
  about: 'A rising fan of light with a bright axis and a feathered far end.',
  params: { foot: -0.5, tip: 0.55, width: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  float height = (uv.y + 0.90) / 1.80;
  float t = clamp(height, 0.0, 1.0);
  float x = uv.x - mix(p_foot, p_tip, t);
  float w = p_width * (0.08 + 0.92 * t);
  float r = abs(x) / max(w, 0.001);
  float d = abs(x) - w;
  float cap = t + 0.08 * r * r;
  float edge = max(-height, max(d, (cap - 0.94) * 1.5));
  float hot = 1.0 - smoothstep(0.0, 0.65, r);
  vec3 col = mix(c2, c0, 1.0 - smoothstep(0.35, 1.0, r));
  col = mix(col, c1, (0.34 * hot + 0.66 * (1.0 - smoothstep(0.0, 0.48, t))));
  if (EDGE < 0.2) return vec4(col, fillw(edge, 0.15));
  float feather = halo(max(d, 0.0), w * 0.6 + 0.003);
  float a = mix(feather, fillw(d, 0.25), 0.4) * (0.36 + 0.46 * hot);
  return vec4(col, a * (1.0 - smoothstep(0.62, 1.0, cap)) * smoothstep(0.0, 0.04, t));
}`,
});

export const silverBank = defineShape({
  name: 'silver-cloud-bank',
  about: 'A scalloped cloud deck with a shaded belly and light spilling over its crest.',
  params: { drift: 0, lamp: 0.5, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(p_drift, 0.0);
  float d = length((q + vec2(0.0, 0.21)) * vec2(1.18, 2.35)) - 0.95;
  float fold = 1.0;
  for (int i = 0; i < 7; i++) {
    float j = float(i);
    float x = (j - 3.0) * 0.231;
    float k = sin(j * 2.49 + p_phase);
    float y = 0.09 + k * 0.14 - 0.38 * x * x;
    vec2 v = q - vec2(x, y);
    float lobe = length(v * vec2(2.55, 1.0)) - (0.46 + 0.09 * k);
    d = min(d, lobe);
    fold = min(fold, lobe + 0.12 * sin(1.87 * j));
  }
  float lit = 1.0 - smoothstep(0.0, 0.32, abs(abs(uv.x) - p_lamp));
  float rim = 1.0 - smoothstep(0.025, 0.18, abs(d));
  float shade = smoothstep(-0.52, 0.5, q.y + 0.45 * fold);
  vec3 col = mix(c0, c1, shade * (0.6 + 0.4 * lit));
  col = mix(col, c2, clamp((0.24 + 0.76 * lit) * (rim + shade * 0.56), 0.0, 1.0));
  return vec4(inked(col, d), fillw(d, 0.48));
}`,
});
