import { defineShape } from '../core/define.ts';

/** Round gauge face: shaded dish with a recessed groove and a darker rim under the bezel. */
export const dialFace = defineShape({
  name: 'amber-dial-face',
  about: 'The round face of a gauge: a shaded dish with a fine groove and a dark rim.',
  params: { rim: 0.86, inner: 0.82 },
  glsl: `vec4 shape(vec2 uv) {
  float R = p_rim;
  float r = length(uv) / R;
  float d = (r - p_inner) * R;
  float t = clamp(r / p_inner, 0.0, 1.0);
  vec3 col = mix(c0, c1, 0.24 * (1.0 - t) + 0.16 * clamp(0.5 - 0.5 * uv.y / R, 0.0, 1.0));
  col *= 1.0 - 0.24 * smoothstep(0.7, 1.0, t);
  col = mix(col, c2, fillw(abs(r - 0.46) - 0.012, 0.06) * 0.22);
  col = mix(col, c2, fillw(abs(r - 0.71) - 0.007, 0.05) * 0.12);
  float soft = EDGE * 0.4 * halo(max(d, 0.0), 0.1 * R);
  return vec4(inked(col, d * 1.5), max(fillw(d, 0.4), soft));
}`,
});

/** A band of colour following one section of the dial rim, with a bright outer line. */
export const dialArc = defineShape({
  name: 'amber-dial-arc',
  about: 'A coloured band following a section of a gauge rim, bright along its outer edge.',
  params: { a0: -1.9, a1: 0.42, inner: 0.58, outer: 0.78, rim: 0.86, glow: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float R = p_rim;
  float r = length(uv) / R;
  float phi = atan(uv.x, uv.y + 0.00001);
  float da = max(p_a0 - phi, phi - p_a1);
  float d = max(max(da * r, p_inner - r), r - p_outer) * R;
  float t = clamp((r - p_inner) / max(p_outer - p_inner, 1e-4), 0.0, 1.0);
  vec3 col = mix(c0 * 0.8, c0, pow(t, 0.8));
  col = mix(col, c1, fillw(abs(t - 0.8) - 0.08, 0.1) * 0.55);
  col = mix(col, c2, fillw(abs(t - 0.18) - 0.06, 0.08) * 0.22);
  float soft = EDGE * 0.3 * p_glow * halo(max(d, 0.0), 0.1 * R);
  return vec4(inked(col, d * 1.7), max(fillw(d, 0.25), soft));
}`,
});

/** Graduation ticks spaced along the gauge arc, major ticks reaching further inward. */
export const dialTicks = defineShape({
  name: 'amber-dial-ticks',
  about: 'Graduation ticks spaced along an arc of the dial, major ticks longer and brighter.',
  params: { count: 12, a0: -1.9, a1: 1.9, inner: 0.68, outer: 0.775, rim: 0.86, major: 3, width: 0.022 },
  glsl: `vec4 shape(vec2 uv) {
  float R = p_rim;
  float r = length(uv) / R;
  float phi = atan(uv.x, uv.y + 0.00001);
  float steps = max(p_count - 1.0, 1.0);
  float stepA = (p_a1 - p_a0) / steps;
  float k = clamp(floor((phi - p_a0) / stepA + 0.5), 0.0, steps);
  float ta = p_a0 + k * stepA;
  float mj = step(mod(k + 0.5, p_major), 0.5);
  float r0 = mix(p_inner, p_inner + 0.055, mj);
  float d = max(max(abs(phi - ta) * r - p_width * mix(0.72, 1.0, mj), r0 - r), r - p_outer) * R;
  vec3 col = mix(c1, c0, mj);
  return vec4(col, fillw(d, 0.2));
}`,
});

/** Polished bezel ring with a bevel ridge and a bright specular arc. */
export const dialBezel = defineShape({
  name: 'amber-dial-bezel',
  about: 'A thick polished bezel ring with a bevel ridge and a bright specular arc.',
  params: { rim: 0.86, inner: 0.795 },
  glsl: `vec4 shape(vec2 uv) {
  float R = p_rim;
  float r = length(uv) / R;
  float phi = atan(uv.x, uv.y + 0.00001);
  float d = max(p_inner - r, r - 1.0) * R;
  float t = clamp((r - p_inner) / max(1.0 - p_inner, 1e-4), 0.0, 1.0);
  float ridge = 1.0 - abs(t - 0.54) / 0.54;
  vec3 col = mix(c1 * 0.7, c0, clamp(ridge, 0.0, 1.0));
  col = mix(col, c1 * 0.5, fillw(abs(t - 0.14) - 0.05, 0.12) * 0.7);
  col = mix(col, c1 * 0.5, fillw(abs(t - 0.89) - 0.04, 0.12) * 0.6);
  float hl = pow(max(0.0, cos(phi + 0.75)), 3.0) * smoothstep(0.12, 0.5, t) * (1.0 - smoothstep(0.55, 0.92, t));
  float hl2 = pow(max(0.0, cos(phi - 2.1)), 5.0) * 0.45;
  col = mix(col, c2, clamp(hl * 0.85 + hl2 * 0.55, 0.0, 1.0));
  float soft = EDGE * 0.35 * halo(max(d, 0.0), 0.07 * R);
  return vec4(inked(col, d * 2.0), max(fillw(d, 0.35), soft));
}`,
});

/** Long tapered pointer with a bright tip and a rounded counterweight. */
export const dialNeedle = defineShape({
  name: 'amber-dial-needle',
  about: 'A long tapered gauge pointer with a bright tip and a rounded counterweight.',
  params: { len: 0.76, width: 0.07 },
  glsl: `vec4 shape(vec2 uv) {
  float y0 = -0.10;
  float t = clamp((uv.y - y0) / max(p_len - y0, 1e-3), 0.0, 1.0);
  float w = mix(p_width, 0.007, pow(t, 1.5));
  float d = max(abs(uv.x) - w, max(y0 - uv.y, uv.y - p_len));
  float tail = length(uv - vec2(0.0, -0.165)) - 0.085;
  d = min(d, tail);
  vec3 col = mix(c0, c2, step(0.0, uv.x) * 0.35);
  col = mix(col, c1, smoothstep(0.52, 1.0, t) * 0.85);
  col = mix(col, c1, fillw(abs(uv.x) - w * 0.28, 0.08) * 0.3 * (1.0 - smoothstep(0.75, 1.0, t)));
  return vec4(inked(col, d * 2.8), fillw(d, 0.18));
}`,
});

/** Round metal hub cap with a raised ring and bright centre pin. */
export const dialHub = defineShape({
  name: 'amber-dial-hub',
  about: 'A round metal hub cap with a raised ring and a bright centre pin.',
  params: { size: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv) / p_size;
  float d = (r - 1.0) * p_size;
  vec3 col = mix(c2 * 0.85, c0, 0.3 + 0.7 * smoothstep(0.0, 0.85, r));
  col = mix(col, c1, fillw(abs(r - 0.72) - 0.11, 0.22) * 0.68);
  col = mix(col, c1, (1.0 - smoothstep(0.0, 0.34, r)) * 0.8);
  return vec4(inked(col, d * 2.6), fillw(d, 0.22));
}`,
});

/** Soft two-tone halo that warms from green to amber around the dial. */
export const dialHalo = defineShape({
  name: 'amber-dial-halo',
  about: 'A soft halo around a dial that shifts from green to amber and pulses.',
  params: { rim: 0.769, warm: 0, pulse: 0.5, amount: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv) / p_rim;
  vec3 col = mix(c0, c1, clamp(p_warm, 0.0, 1.0));
  float amt = clamp(p_amount, 0.0, 1.0);
  if (EDGE < 0.2) {
    float ringR = 1.04 + 0.05 * amt;
    float d = abs(r - ringR) - 0.032;
    vec3 flatCol = mix(col, c2, 0.32);
    flatCol *= 0.72 + 0.28 * p_pulse;
    return vec4(flatCol, fillw(d, 0.1));
  }
  float ringR = 1.05 + 0.1 * amt;
  float x = clamp((1.3 - r) / 0.62, 0.0, 1.0);
  float soft = pow(x, 2.4);
  float ring = exp(-pow((r - ringR) / 0.1, 2.0)) * 0.5;
  float amp = 0.55 + 0.45 * amt;
  float a = clamp((soft * 0.6 + ring) * amp * (0.5 + 0.5 * p_pulse), 0.0, 1.0);
  return vec4(mix(col, c2, 0.32 * soft + 0.22 * ring), a);
}`,
});

/** Pool of light on the floor beneath the floating dial. */
export const dialPool = defineShape({
  name: 'amber-dial-pool',
  about: 'A soft pool of light on the floor beneath a floating dial.',
  params: { rim: 0.95, warm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv) / p_rim;
  vec3 col = mix(c0, c1, clamp(p_warm, 0.0, 1.0));
  if (EDGE < 0.2) return vec4(col, 0.0);
  float x = clamp(1.0 - r, 0.0, 1.0);
  return vec4(mix(col, c2, x * 0.3), pow(x, 1.9) * 0.55);
}`,
});
