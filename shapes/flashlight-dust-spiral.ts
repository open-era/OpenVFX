// Shapes for the torchlight beam, its dusty haze and the spilled pool on the floor.
// Soft themes get feathered light with dust mottling; flat themes get crisp wedges without ink outlines.
import { defineShape } from '../core/define.ts';

export const flashCone = defineShape({
  name: 'flashlight-cone',
  about: 'A cone of torchlight opening from a lens, hot along its axis, with a dusty body and a soft outer glow.',
  params: { tip: 0.04, spread: 0.86, core: 0.42, charge: 1, dust: 0.7, flicker: 0.28, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.x + 1.0) * 0.5, 0.0, 1.0);
  float R = p_tip + p_spread * t;
  float ay = abs(uv.y);
  float q = ay / max(R, 0.0001);
  float wave = 0.5 + 0.5 * sin(6.2831853 * (U * 2.0 + t * 1.5) + p_phase);
  float flick = 1.0 - p_flicker * (0.18 + 0.14 * wave);
  float mott = 0.5 + 0.5 * fbm(vec2(t * 4.4 - U * 1.8 + PLAY * 3.0, uv.y * 1.5 + PLAY * 5.0 + T * 0.25));
  if (EDGE > 0.2) {
    float open = smoothstep(0.0, 0.05, t);
    float far = 1.0 - smoothstep(0.74, 1.0, t);
    float lit = 1.0 - smoothstep(0.30, 1.04, q);
    float hot = exp(-4.6 * q * q);
    float glowOut = halo(max(q - 0.62, 0.0) * R, 0.36 * R);
    float dust = 1.0 + p_dust * (0.95 * (mott - 0.5));
    float a = (0.56 * lit * (0.52 + 0.48 * hot) + 0.15 * glowOut) * dust * flick * open * far * p_charge;
    vec3 col = mix(c1, c0, clamp(0.22 + 0.68 * lit + 0.16 * (mott - 0.5), 0.0, 1.0));
    col = mix(col, c2, clamp(hot * (0.86 - 0.34 * t), 0.0, 1.0));
    return vec4(col, clamp(a, 0.0, 0.95));
  }
  if (p_charge < 0.05) return vec4(c0, 0.0);
  float Rf = R * (0.32 + 0.68 * p_charge);
  float qf = ay / max(Rf, 0.0001);
  float vD = max((0.012 - t) * 2.0, (t - (0.02 + 0.93 * p_charge)) * 2.0);
  float d = max((qf - 1.0) * Rf, vD);
  float a = fillw(d, 0.2);
  float cf = max(0.10, p_core * 0.62);
  vec3 col = qf < cf ? c2 : (qf < 0.74 ? c0 : c1);
  return vec4(col, a);
}`,
});

export const coneHaze = defineShape({
  name: 'flashlight-cone-haze',
  about: 'A billowing column of lit dust inside a torch cone, used for the haze volume and its flat fallback.',
  params: { tip: 0.04, spread: 0.86, billow: 0.72, charge: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp((uv.x + 1.0) * 0.5, 0.0, 1.0);
  float R = p_tip + p_spread * t;
  float ay = abs(uv.y);
  float q = ay / max(R, 0.0001);
  float mott = 0.5 + 0.5 * fbm(vec2(t * 3.6 - U * 1.4 + PLAY * 2.0, uv.y * 2.4 + PLAY * 6.0 + 0.4 * sin(6.2831853 * U + p_phase)));
  float swirl = 0.72 + 0.28 * sin(6.2831853 * (U * 2.0 + t * 2.0 - uv.y * 1.3) + p_phase);
  if (EDGE > 0.2) {
    float open = smoothstep(0.0, 0.07, t);
    float far = 1.0 - smoothstep(0.72, 1.0, t);
    float lat = (1.0 - smoothstep(0.42, 1.0, q)) * (0.5 + 0.5 * exp(-2.2 * q * q));
    float a = lat * (0.26 + 0.9 * mott * p_billow) * swirl * open * far * p_charge;
    vec3 col = mix(c0, c1, clamp(0.2 + 0.62 * mott, 0.0, 1.0));
    col = mix(col, c2, clamp(0.18 + 0.52 * (1.0 - smoothstep(0.0, 0.85, q)) + 0.18 * mott, 0.0, 0.85));
    return vec4(col, clamp(a, 0.0, 0.64));
  }
  if (p_charge < 0.05) return vec4(c0, 0.0);
  float vD = max((0.01 - t) * 2.0, (t - (0.02 + 0.93 * p_charge)) * 2.0);
  float shiftA = 0.4 + 0.14 * sin(t * 9.0 + PLAY * 6.0);
  float shiftB = 0.76 + 0.1 * sin(t * 7.0 + 2.2 + PLAY * 5.0);
  float bandA = abs(q - shiftA) * R;
  float bandB = abs(q - shiftB) * R;
  float aA = fillw(max(bandA - 0.1 * R, vD), 0.14) * step(0.4, mott * (0.55 + 0.55 * p_billow));
  float aB = fillw(max(bandB - 0.07 * R, vD), 0.12) * step(0.52, mott);
  vec3 col = aA > 0.5 ? c2 : c1;
  return vec4(col, max(aA, aB));
}`,
});

export const lightPool = defineShape({
  name: 'flashlight-light-pool',
  about: 'An elongated pool of spilled torchlight on the floor, hottest in the middle and feathered at the rim.',
  params: { shift: 0.05, widen: 0.26, core: 0.5, mottle: 0.55, breath: 0.24, phase: 0, charge: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp(uv.x * 0.5 + 0.5, 0.0, 1.0);
  float w = mix(1.0 - p_widen, 1.0 + p_widen, t);
  vec2 q = vec2(uv.x + p_shift, uv.y / max(w, 0.15));
  float r = length(q);
  float breath = 1.0 - p_breath * (0.5 + 0.5 * sin(6.2831853 * (U * 2.0 - t * 0.7) + p_phase));
  float mott = 0.5 + 0.5 * fbm(vec2(uv.x * 3.0 + PLAY * 4.0, uv.y * 2.2 - PLAY * 2.0 + T * 0.15));
  float hotR = 0.14 + 0.36 * p_core;
  if (EDGE > 0.2) {
    float pool = 1.0 - smoothstep(0.04, 1.0, r);
    float hot = exp(-r * r / max(0.0025, hotR * hotR * 0.52));
    float glowOut = halo(max(r - 0.72, 0.0), 0.3);
    float a = (pool * (0.46 + 0.54 * hot) + 0.16 * glowOut) * (0.74 + 0.4 * mott * p_mottle) * breath * p_charge;
    a *= 1.0 - smoothstep(0.88, 1.0, max(abs(uv.x), abs(uv.y)));
    vec3 col = mix(c1, c0, clamp(0.2 + 0.8 * pool + 0.16 * (mott - 0.5), 0.0, 1.0));
    col = mix(col, c2, clamp(hot, 0.0, 1.0));
    return vec4(col, clamp(a, 0.0, 0.88));
  }
  if (p_charge < 0.05) return vec4(c0, 0.0);
  float rr = r / (0.35 + 0.65 * p_charge);
  float a = fillw((rr - 0.86), 0.2);
  vec3 col = r < hotR ? c2 : (r < 0.74 ? c0 : c1);
  return vec4(col, a);
}`,
});
