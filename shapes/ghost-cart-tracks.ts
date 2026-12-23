import { defineShape } from '../core/define.ts';

// Two parallel cart ruts that curve gently across the ground. Pass 0 draws the worn
// grooves with their pale spectral rims; pass 1 draws the bright pulses running along them.
export const ghostCartTracks = defineShape({
  name: 'ghost-cart-tracks',
  about: 'Two parallel cart ruts with ghostly glowing rims and bright pulses that travel along them.',
  params: {
    pass: 0, span: 0.23, width: 0.05, bend: 0.07, phase: 0,
    pulses: 3, passes: 0, pitch: 16, tail: 2.2, halo: 1,
  },
  glsl: `float pathY(float x) {
  return p_bend * (0.72 * sin(x * 2.9 + p_phase) + 0.28 * sin(x * 5.7 - p_phase * 1.7));
}
float trackEnds(float x) {
  return 1.0 - smoothstep(0.78, 0.97, abs(x));
}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float ends = trackEnds(x);
  float cy = pathY(x);
  float dy = uv.y - cy;
  float side = dy >= 0.0 ? 1.0 : -1.0;
  float off = abs(dy) - p_span;
  float w = p_width * ends * 1.18;
  if (w < 1e-4) return vec4(0.0);
  float inkK = max(1.0, 0.12 / max(w, 1e-4));
  if (p_pass < 0.5) {
    // The worn rut: a dark groove floor, pale spectral rims and repeating hoop marks.
    float wob = (vnoise(vec2(x * 5.3 + p_phase, side * 2.3 + p_phase * 0.7)) - 0.5) * 0.34;
    float d = abs(off) - w * (0.9 + 0.2 * wob);
    float v = clamp(off / max(w, 1e-4), -1.0, 1.0);
    float grit = vnoise(vec2(x * 13.0 - p_phase, side * 5.1 + off * 21.0));
    float breathe = 0.68 + 0.32 * sin(x * 5.0 - U * 6.2831853 * p_passes + p_phase + side * 1.3);
    float lug = 0.5 + 0.5 * cos((x * p_pitch + side * 0.35) * 3.1415927 + p_phase);
    float mark = smoothstep(0.66, 0.9, lug);
    vec3 col = mix(c1, c0, 0.14 + 0.18 * (1.0 - v * v) + 0.1 * (grit - 0.5));
    col = mix(col, c2, 0.36 * smoothstep(0.5, 0.92, abs(v)) * (0.45 + 0.55 * breathe));
    col = mix(col, c2, 0.28 * exp(-pow(abs(v / 0.2), 2.0)) * (0.45 + 0.55 * breathe));
    col = mix(col, c1 * 0.7, 0.42 * mark * (0.4 + 0.6 * (1.0 - abs(v))));
    col *= 0.84 + 0.16 * breathe;
    float glowR = p_width * (0.9 + 1.4 * p_halo);
    float glow = EDGE * 0.7 * halo(max(d, 0.0), glowR) * (0.6 + 0.4 * breathe);
    float a = max(fillw(d, 0.07), glow) * ends;
    return vec4(inked(col, d * inkK), a);
  }
  // Bright pulses sliding along both ruts, staggered left and right.
  float s = x * 0.5 + 0.5;
  float shift = side > 0.0 ? 0.0 : 0.5 / max(p_pulses, 1.0);
  float u1 = fract(s * p_pulses - U * p_passes + p_phase * 0.15915494 + shift);
  float env = pow(u1, p_tail);
  float pw = w * (0.55 + 0.55 * env);
  float d = abs(off) - pw;
  float core = smoothstep(0.55, 1.0, env) * clamp(1.0 - abs(off) / max(pw, 1e-4), 0.0, 1.0);
  vec3 col = mix(c2, c1, smoothstep(0.05, 0.5, env));
  col = mix(col, c0, clamp(core * 1.4, 0.0, 1.0));
  float glowR = pw * 1.8 + p_width * 0.5 * p_halo;
  float glow = EDGE * 0.9 * halo(max(d, 0.0), glowR) * smoothstep(0.0, 0.2, env);
  float a = max(fillw(d, 0.06) * smoothstep(0.0, 0.08, env), glow) * ends;
  return vec4(inked(col, d * max(1.0, 0.1 / max(pw, 1e-4))), a);
}`,
});
