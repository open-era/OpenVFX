import { defineShape } from '../core/index.ts';

// Soap-film ripple: a main crest with a fainter echo ring, painted with drifting iridescent bands.
export const soapRipple = defineShape({
  name: 'soap-ripple',
  about: 'An expanding soap-film ring with an echo crest and shifting iridescent bands.',
  params: { radius: 0.6, width: 0.18, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float d = abs(r - p_radius) - p_width * 0.5;
  float e = abs(r - p_radius * 0.68) - p_width * 0.28;
  float bandA = 0.5 + 0.5 * sin(ang * 3.0 + p_phase * 6.2831853 + r * 7.0);
  float bandB = 0.5 + 0.5 * sin(ang * 2.0 - p_phase * 4.4 + r * 13.0);
  vec3 col = mix(c0, c1, bandA);
  col = mix(col, c2, bandB * smoothstep(-p_width, p_width * 0.6, p_radius - r));
  float a = max(fill(d), 0.55 * fill(e));
  float softOnly = smoothstep(0.2, 0.5, EDGE);
  a = max(a, softOnly * EDGE * 0.5 * halo(max(d, 0.0), p_width * 0.9 + 0.02));
  float inkD = d * max(1.0, 0.10 / max(p_width, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

// Ground suds patch: a jittered field of lather bubbles inside a soft organic oval.
export const soapSuds = defineShape({
  name: 'soap-suds',
  about: 'A floor patch of soapy lather bubbles with an uneven organic outline.',
  params: { cells: 5, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float wob = 0.10 * (fbm(uv * 2.4 + vec2(p_phase * 3.7, p_phase * 2.1)) - 0.5)
    + 0.055 * sin(ang * 5.0 + p_phase * 6.2831853);
  float dB = r + wob - 0.86;
  float g = p_cells;
  vec2 cell = floor((uv + 0.5) * g);
  vec2 f = fract((uv + 0.5) * g) - 0.5;
  float h1 = hash21(cell + 3.7);
  float h2 = hash21(cell + 11.3);
  float h3 = hash21(cell + 7.9);
  vec2 off = (vec2(h1, h2) - 0.5) * 0.34;
  float rad = 0.2 + 0.18 * h3;
  vec2 q = f - off;
  float rr = length(q) / max(rad, 1e-3);
  float d = max((length(q) - rad) / g, dB);
  vec3 col = mix(c1, c0, smoothstep(0.08, 0.95, rr));
  col = mix(col, c2, smoothstep(0.58, 0.92, rr) * 0.8);
  float gl = 1.0 - smoothstep(0.0, 1.0, length(q + vec2(0.32, 0.32) * rad) / max(rad * 0.44, 1e-3));
  col = mix(col, c2, gl * 0.9);
  return vec4(col, fill(d));
}`,
});
