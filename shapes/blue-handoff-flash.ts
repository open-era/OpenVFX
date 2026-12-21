import { defineShape } from '../core/define.ts';

export const handoffBeam = defineShape({
  name: 'handoff-beam',
  about: 'A torch beam opening from a tight lens to a rounded far cap, with a hot axial lobe and dashed side rays.',
  thin: 'aperture',
  params: { charge: 1, phase: 0, aperture: 1, focus: 0.42 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_aperture < 0.03) return vec4(c0, 0.0);
  float t = clamp((uv.x + 0.98) / 1.9, 0.0, 1.0);
  float w = mix(0.07, 0.86, t) * p_aperture;
  float y = uv.y / max(w, 0.001);
  float r = abs(y);
  float tip = -0.98 - uv.x;
  float cap = length(vec2(max(0.0, uv.x - 0.86) / 0.12, y));
  float d = max(tip, (cap - 1.0) * w);
  float band = abs(r - 0.80);
  float rays = smoothstep(0.45, 0.95, vnoise(vec2(y * 12.0 + p_phase, 1.6 * t)));
  float lobe = 1.0 - smoothstep(p_focus * 0.4, p_focus + 0.28, r);
  float rim = halo(band, 0.08);
  float level = lobe * (1.0 - 0.5 * t) + 0.17 * rays + 0.13 * rim;
  vec3 rgb = mix(c1, c0, clamp(0.28 + level - 0.28 * t, 0.0, 1.0));
  rgb = mix(rgb, c2, (1.0 - smoothstep(0.0, 0.55, t)) * lobe);
  float a = fillw(d, 0.5);
  if (EDGE > 0.2) {
    a *= (0.26 + 0.7 * level) * (1.0 - 0.34 * t) * p_charge;
  } else {
    a *= fillw((r - 0.93) * w, 0.22);
    rgb = mix(rgb, c0, 0.36 * rim);
  }
  return vec4(rgb, a);
}`,
});

export const handoffStreak = defineShape({
  name: 'handoff-streak',
  about: 'A horizontal lens-flare streak: tapered wings across the gap, a short vertical spike and a white-hot core.',
  params: { wing: 1, core: 0.3 },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x);
  float ay = abs(uv.y);
  float wingTaper = clamp(1.0 - ax / 0.92, 0.0, 1.0);
  float wingW = p_core * p_wing * pow(wingTaper, 1.25) + 0.004;
  float dWing = max(ay - wingW, ax - 0.9);
  float spikeTaper = clamp(1.0 - ay / 0.84, 0.0, 1.0);
  float dSpike = max(ax - 0.075 * spikeTaper - 0.008, ay - 0.84);
  float dCore = max(ax - 0.2, ay - p_core * 1.05);
  float d = min(dCore, min(dWing, dSpike));
  float hot = clamp(1.0 - length(uv * vec2(1.75, 2.1)), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, clamp(0.3 + 0.7 * hot, 0.0, 1.0));
  rgb = mix(rgb, c2, hot * hot * 0.9);
  return vec4(rgb, fillw(d, 0.45));
}`,
});
