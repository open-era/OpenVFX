import { defineShape } from '../core/define.ts';

export const cactusSweep = defineShape({
  name: 'cactus-sweep',
  about: 'Forked saguaro profiles projected down a rippled dune from a moving light.',
  params: { layer: 0, phase: 0, swing: 0, reach: 1.14, girth: 1, spread: 0.26, ripples: 8, count: 2, only: -1 },
  glsl: `
// A straight shoulder, quarter-circle elbow and upturned finger share one centreline.
float desertArm(vec2 q, float h, float tip, float arm) {
  vec2 b = q - vec2(arm - 0.115, h + 0.115);
  float a = length(vec2(q.x - clamp(q.x, 0.0, arm - 0.115), q.y - h));
  float e = abs(length(b) - 0.115);
  float f = length(vec2(q.x - arm, q.y - clamp(q.y, h + 0.115, tip)));
  return min(min(a, f), (b.x > 0.0 && b.y < 0.0) ? e : 1.0) - 0.063 * p_girth;
}
float desertPlant(vec2 q) {
  float stem = length(q - vec2(0.0, clamp(q.y, 0.035, 0.91))) - (0.078 + 0.015 * q.y) * p_girth;
  float leftArm = desertArm(vec2(-q.x, q.y), 0.38, 0.76, p_spread);
  float rightArm = desertArm(q, 0.25, 0.625, p_spread * 1.1);
  return min(stem, min(leftArm, rightArm));
}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float seed = p_phase * 6.28;
  float ridge = uv.y + 0.065 * sin(4.3 * x + seed + 2.2 * uv.y) + 0.14 * x
              + 0.033 * sin(7.0 * uv.y - 3.3 * x + seed);
  float wave = 6.283 * ridge * p_ripples;
  float sand = length(vec2(x, (uv.y + 0.18) * 1.48)) - 0.926
             + 0.024 * sin(11.0 * x + 7.0 * uv.y + seed) + 0.02 * sin(18.0 * uv.y - 4.0 * x);
  float crest = smoothstep(0.52, 1.0, cos(wave));
  if (p_layer < 0.5) {
    float grain = hash21(floor(uv * 86.0 + seed));
    float drift = 0.5 + 0.5 * sin(7.3 * x - 6.0 * uv.y + seed);
    float lee = smoothstep(-0.05, 0.96, sin(wave)) * (0.09 + 0.23 * drift);
    vec3 clay = mix(c0, c1, 0.08 + lee + 0.09 * grain);
    vec3 lit = mix(clay, c2, 0.045 + (0.08 + 0.22 * drift) * crest + 0.08 * (uv.y + 0.5));
    lit *= 0.96 + 0.07 * grain - 0.09 * p_swing * x + 0.13 * crest;
    lit = mix(lit, c1 * 0.62, 0.7 * smoothstep(0.973, 0.995, grain));
    return vec4(inked(lit, sand * 2.5), fillw(sand, 0.32));
  }
  bool shadow = p_layer < 1.5;
  float d = 2.0;
  float rib = 0.0;
  float foot = 2.0;
  for (int i = 0; i < 3; i++) {
    float hidden = 3.0 * step(p_count, float(i)) + ((p_only > -0.5 && abs(float(i) - p_only) > 0.5) ? 3.0 : 0.0);
    vec2 base = vec2(p_count < 1.5 ? 0.0 : (p_count < 2.5 ? -0.125 : -0.06), 0.035);
    float h = 0.785;
    if (i == 1) { base = vec2(0.49, 0.155); h = 0.465; }
    if (i == 2) { base = vec2(-0.61, 0.075); h = 0.39; }
    vec2 q = (uv - base) / h;
    if (shadow) {
      // Inverse shear keeps the roots pinned while the tips travel over the ridges.
      foot = min(foot, hidden + h * (length(q * vec2(0.8, 2.6)) - 0.14 * p_girth));
      float slope = p_swing * (i == 0 ? 0.81 : 0.73);
      float depth = p_reach * (0.68 + 0.09 * abs(slope));
      float limit = i == 0 ? 0.86 : 0.9;
      float fit = min(1.0, limit / length(vec2(depth, slope)));
      q.y = -q.y / (depth * fit);
      q.x -= slope * fit * q.y + 0.012 * sin(wave) * q.y;
    }
    if (i == 1) q.x = -q.x;
    float dist = hidden + desertPlant(q) * h;
    if (dist < d) {
      d = dist;
      rib = 0.5 + 0.5 * cos(q.x * 96.0 + 0.45 * sin(7.0 * q.y));
    }
  }
  if (shadow) {
    d = max(min(d, foot), sand);
    vec3 shade = mix(c1, c0, 0.1 + 0.09 * crest) * (0.36 + 0.12 * crest);
    shade *= 0.56 + 0.44 * smoothstep(-0.02, 0.035, foot);
    return vec4(shade, fillw(d, 0.12));
  }
  float rim = 1.0 - smoothstep(0.0, 0.024, -d);
  vec3 skin = mix(c1, c0, 0.16 + 0.34 * rib) * (0.42 + 0.44 * rib + 0.18 * uv.y);
  return vec4(inked(mix(skin, c2, 0.55 * rim), 5.0 * d), fillw(d, 0.08));
}`,
});
