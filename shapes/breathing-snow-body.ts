import { defineShape } from '../core/define.ts';

// The buried body's profile under settled snow: head at the right end, chest and hips in the middle, legs and feet
// toward the left. Heights are shares of the mound height. The lobes blend softly so the snow lies as one continuous
// blanket over the figure. The breath lifts the chest most and reaches the ends with a lag.
const BODY = `
float bodyLobe(float x, float c, float w) {
  float t = (x - c) / w;
  return exp(-t * t);
}
float bodyBlend(float a, float b) {
  return log(exp(6.0 * a) + exp(6.0 * b)) / 6.0;
}
float bodyRise(float x, float swell, float inhale, float lag, float phase) {
  float time = 6.2831853 * U;
  float cyc = time + inhale * (1.0 - cos(time));
  float chestW = exp(-((x - 0.12) * (x - 0.12)) / 0.16);
  float delay = lag * (0.55 * (x - 0.12) * (x - 0.12) + 0.10);
  float breath = -cos(cyc - delay);
  float lift = swell * breath * (0.24 + 0.76 * chestW);
  float h = bodyBlend(0.54 * bodyLobe(x, 0.62, 0.20), 1.0 * bodyLobe(x, 0.12, 0.40));
  h = bodyBlend(h, 0.86 * bodyLobe(x, -0.32, 0.36));
  h = bodyBlend(h, 0.56 * bodyLobe(x, -0.78, 0.34));
  h = bodyBlend(h, 0.36 * bodyLobe(x, -0.95, 0.13));
  h = bodyBlend(h, 0.30 * bodyLobe(x, 0.0, 0.85));
  float lumps = vnoise(vec2(x * 3.4 + phase, 0.6)) - 0.5;
  h += 0.036 * lumps * smoothstep(0.02, 0.25, h);
  h = max(h + lift, 0.0);
  return h * (1.0 - smoothstep(0.86, 1.0, abs(x)));
}
`;

/** A body-shaped snow mound whose chest lifts and settles with a slow breath, lit snow over shaded flanks. */
export const snowBody = defineShape({
  name: 'snow-body',
  about: 'A body-shaped mound of settled snow with a head bump, chest and legs, lifting and settling with a slow breath.',
  params: { swell: 0.16, inhale: 0.22, lag: 1, wrinkle: 2.6, phase: 0, shrink: 1 },
  glsl: `${BODY}
vec4 shape(vec2 uv) {
  float k = max(p_shrink, 0.001);
  float x = uv.x;
  float ground = -0.81818;
  float perH = 1.21212;
  float hf = bodyRise(x, p_swell, p_inhale, p_lag, p_phase);
  float top = ground + k * perH * hf;
  float slope = k * perH * (bodyRise(x + 0.03, p_swell, p_inhale, p_lag, p_phase)
    - bodyRise(x - 0.03, p_swell, p_inhale, p_lag, p_phase)) / 0.06;
  float d = max((uv.y - top) / sqrt(1.0 + slope * slope), ground - uv.y);
  float bh = max(top - uv.y, 0.0) * 0.825;
  float facing = slope / sqrt(1.0 + slope * slope);
  float lit = clamp(0.52 + 0.42 * facing, 0.0, 1.0);
  float deep = smoothstep(0.04, 0.50, bh);
  float s = mix(0.97, 0.30, deep) * (0.72 + 0.34 * lit);
  // Soft ripples in the settled snow, and gentle folds where the chest presses on the blanket.
  float fold = sin(x * p_wrinkle * 6.2831853 + p_phase + bh * 4.0 + 0.6 * sin(p_phase));
  s -= 0.11 * smoothstep(0.35, 0.95, fold) * smoothstep(0.015, 0.11, bh) * (1.0 - 0.45 * deep);
  float grain = vnoise(vec2(x * 9.0 + p_phase * 2.0, bh * 5.0 + 1.7)) - 0.5;
  s += 0.09 * grain * EDGE;
  vec3 col;
  if (EDGE <= 0.2) {
    col = c0;
    if (s < 0.50) col = c1;
    if (s > 0.68) col = c2;
  } else {
    col = mix(c1, c0, smoothstep(0.32, 0.62, s));
    col = mix(col, c2, smoothstep(0.58, 0.84, s));
  }
  return vec4(inked(col, d), fill(d));
}`,
});

// A low uneven snow bank spread around the foot of the mound; it heaves a little with the breath.
const DRIFT = `
float driftBank(float x, float phase, float heave, float inhale, float lag) {
  float time = 6.2831853 * U;
  float cyc = time + inhale * (1.0 - cos(time));
  float breath = -cos(cyc - lag * 0.35 * x * x);
  float lumps = vnoise(vec2(x * 4.2 + phase * 1.7, 2.3)) - 0.5;
  float bank = 0.50 + 0.26 * exp(-(x * x) / 0.72)
    + 0.20 * exp(-((x + 0.74) * (x + 0.74)) / 0.0196)
    + 0.20 * exp(-((x - 0.74) * (x - 0.74)) / 0.0196)
    + 0.16 * lumps;
  bank += heave * breath;
  bank *= 1.0 - smoothstep(0.84, 1.0, abs(x));
  return max(bank, 0.0);
}
`;

/** The low, uneven bank of snow thrown up around a buried body, heaving slightly as it breathes. */
export const snowDrift = defineShape({
  name: 'snow-drift',
  about: 'A low uneven snow bank around the foot of a buried body, heaving a little with each breath.',
  params: { heave: 0.24, inhale: 0.22, lag: 1, phase: 0, shrink: 1 },
  glsl: `${DRIFT}
vec4 shape(vec2 uv) {
  float k = max(p_shrink, 0.001);
  float x = uv.x;
  float ground = -0.75;
  float b = driftBank(x, p_phase, p_heave, p_inhale, p_lag);
  float top = ground + b * k;
  float dxb = (driftBank(x + 0.03, p_phase, p_heave, p_inhale, p_lag)
    - driftBank(x - 0.03, p_phase, p_heave, p_inhale, p_lag)) / 0.06;
  float d = max((uv.y - top) / sqrt(1.0 + dxb * dxb), ground - uv.y);
  float bh = max(top - uv.y, 0.0);
  float facing = dxb / sqrt(1.0 + dxb * dxb);
  float lit = clamp(0.52 + 0.42 * facing, 0.0, 1.0);
  float deep = smoothstep(0.03, 0.42, bh);
  float s = mix(0.97, 0.34, deep) * (0.72 + 0.34 * lit);
  float fold = sin(x * 8.0 + p_phase * 1.3 + bh * 6.0);
  s -= 0.10 * smoothstep(0.30, 0.95, fold) * smoothstep(0.01, 0.09, bh) * (1.0 - 0.40 * deep);
  float grain = vnoise(vec2(x * 7.0 + p_phase * 2.0, bh * 5.0 + 3.1)) - 0.5;
  s += 0.08 * grain * EDGE;
  vec3 col;
  if (EDGE <= 0.2) {
    col = c0;
    if (s < 0.52) col = c1;
    if (s > 0.70) col = c2;
  } else {
    col = mix(c1, c0, smoothstep(0.36, 0.66, s));
    col = mix(col, c2, smoothstep(0.60, 0.90, s));
  }
  return vec4(inked(col, d), fill(d));
}`,
});
