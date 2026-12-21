import { defineShape } from '../core/define.ts';

export const clockMist = defineShape({
  name: 'clock-mist',
  about: 'Long banks of vapour curl around a clear dial and catch passing waves of light.',
  params: { drift: 0, veil: 0.5, hole: 0.36, grain: 0, pulse: 0, front: 0, previous: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 q = uv * vec2(2.5, 4.5) + vec2(p_grain, -p_grain * 0.6);
  float eddy = vnoise(q * 1.3 + vec2(0.0, p_drift));
  q += vec2(eddy - p_drift, 0.76 * eddy + 0.32 * sin(uv.x * 7.0 + p_grain));
  float folds = mix(fbm(q), vnoise(q * 1.65 + p_drift), EDGE <= 0.2 ? 0.6 : 0.22);
  float scatter = halo(min(abs(r - p_front), abs(r - p_previous)), 0.12);
  float bank = length(uv * vec2(1.0, 1.22)) + (0.53 - folds) * 0.62;
  float d = max(max(bank - 0.81, p_hole - r), r - 0.96);
  float level = folds + 0.22 * p_veil - 0.59 - max(0.0, d + 0.09) * 1.9;
  float light = smoothstep(0.0, 0.34, level) + p_pulse * 0.25 + scatter * 0.7;
  vec3 fog = mix(c0, c1, clamp(light, 0.0, 1.0));
  fog = mix(fog, c2, smoothstep(0.25, 0.47, level));
  if (EDGE <= 0.2) {
    float edge = max(d, 0.008 - level);
    return vec4(inked(fog, edge * 2.8), fillw(edge, 0.12));
  }
  float a = smoothstep(-0.12, 0.36, level) * (1.0 - smoothstep(-0.13, 0.02, d));
  return vec4(fog, a * (0.49 + p_veil * 0.39));
}`,
});

export const clockWave = defineShape({
  name: 'clock-wave',
  about: 'A bright circular wavefront with a narrow hot edge and fog scattering behind it.',
  params: { radius: 0.6, width: 0.02, grain: 0, drift: 0, fade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv) - p_radius;
  float fog = vnoise(uv * vec2(5.0, 9.0) + vec2(p_grain - p_drift, 0.0));
  float w = p_width * (0.55 + fog) * p_fade;
  float crest = abs(d) - w * 0.5;
  float a = fillw(crest, 0.16);
  float shine = 1.0 - smoothstep(0.0, max(0.001, w), abs(d));
  vec3 rgb = mix(mix(c1, c0, fog), c2, shine * 0.87);
  if (EDGE <= 0.2) {
    float band = max(w * 1.85, PIXEL * 1.19);
    float cut = max(abs(d) - band * 0.5, (0.88 - p_fade - fog * 0.82) * 0.12);
    return vec4(mix(c0, c1, fog), fillw(cut, 0.22));
  }
  float scatter = halo(abs(d + w), w * 3.8 + 0.018) * (0.2 + 0.58 * fog);
  return vec4(rgb, max(a, scatter) * p_fade);
}`,
});

export const clockBezel = defineShape({
  name: 'clock-bezel',
  about: 'A double bezel with twelve long hour indices, inset quarter jewels and fine minute divisions.',
  params: { weight: 1, beat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float angle = atan(uv.y, uv.x + 0.00001);
  float radial = abs(sin(angle * 6.0)) * r / 6.0;
  float major = max(radial - max(0.049 * p_weight, PIXEL * 0.52), abs(r - 0.675) - 0.098);
  float minute = max(abs(sin(angle * 30.0)) * r / 30.0 - 0.010 * p_weight, abs(r - 0.759) - 0.023);
  float dots = min(abs(uv.x), abs(uv.y)) + abs(r - 0.545) - 0.048 * p_weight;
  float rim = abs(r - 0.873) - max(0.054 * p_weight, PIXEL * 0.55);
  float inner = abs(r - 0.808) - 0.009 * p_weight;
  float d = min(min(rim, inner), min(major, dots));
  if (PIXEL < 0.03) d = min(d, minute);
  vec3 rgb = mix(c0, c1, smoothstep(0.83, 0.905, r));
  if (r < 0.79) rgb = mix(c2, c0, smoothstep(0.72, 0.79, r));
  float a = max(fillw(d, 0.18), EDGE * (0.26 + 0.44 * p_beat) * halo(abs(r - 0.86), 0.094));
  return vec4(inked(rgb, d * 4.0), a);
}`,
});

export const clockNeedles = defineShape({
  name: 'clock-needles',
  about: 'Two tapered clock hands pinned to a jewelled axle, one with a counterweight.',
  params: { angle: 0, hour: -0.9, weight: 1, beat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = vec2(sin(p_angle), cos(p_angle));
  vec2 b = vec2(sin(p_hour), cos(p_hour));
  float h = dot(uv, a);
  float k = dot(uv, b);
  float longHand = max(abs(dot(uv, vec2(a.y, -a.x))) - max((0.066 - h * 0.055) * p_weight, PIXEL * 0.61), abs(h - 0.23) - 0.40);
  float shortHand = max(abs(dot(uv, vec2(b.y, -b.x))) - max((0.093 - k * 0.12) * p_weight, PIXEL * 0.65), abs(k - 0.235) - 0.235);
  float r = length(uv);
  float pin = r - (0.082 + 0.027 * p_beat) * p_weight;
  float tail = length(uv + a * 0.17) - 0.055 * p_weight;
  float d = min(min(pin, tail), min(longHand, shortHand));
  vec3 rgb = shortHand < longHand ? c1 : c0;
  if (min(pin, tail) < 0.0) rgb = mix(c2, c1, smoothstep(0.03, 0.084, r));
  return vec4(inked(rgb, d * 3.5), max(fillw(d, 0.22), EDGE * p_beat * halo(r, 0.2)));
}`,
});
