import { defineShape } from '../core/define.ts';

/** A sticky impact starburst with a soft halo in smooth themes, hot at its centre. */
export const glueFlash = defineShape({
  name: 'glue-flash',
  about: 'An impact starburst with a soft halo in smooth themes, hot at the centre.',
  params: { spikes: 7, sharp: 1.7, inner: 0.22, jitter: 0.45, reach: 0.88, halo: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float turn = atan(uv.y, uv.x) / 6.2831853 + SEED;
  float cell = floor(turn * p_spikes);
  float s = abs(fract(turn * p_spikes) - 0.5) * 2.0;
  float len = p_reach * (1.0 - p_jitter * hash21(vec2(cell, floor(SEED * 91.0))));
  float edge = mix(p_inner, len, pow(1.0 - s, p_sharp));
  float d = r - edge;
  float star = fill(d);
  float glowA = EDGE * p_halo * halo(max(d, 0.0), 0.34) * (1.0 - smoothstep(0.72, 0.97, r));
  float a = max(star, glowA);
  vec3 starCol = mix(c1, c0, smoothstep(0.0, edge * 0.7, r));
  vec3 glowCol = mix(c2, c1, smoothstep(0.0, 0.8, r));
  vec3 col = mix(glowCol, starCol, star);
  return vec4(inked(col, d), a);
}`,
});

/** A thick, lobed pool of glue spread on the floor after a viscous drip lands. */
export const glueSplat = defineShape({
  name: 'glue-splat',
  about: 'A thick lobed pool of glue lying on the ground, with a raised glossy rim and one wet highlight.',
  params: { radius: 0.6, lobes: 5, lump: 0.14, spike: 0.26, gloss: 0.72 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float phase = SEED * 6.2831853;
  float lobe = 0.58 * cos(p_lobes * a + phase) + 0.28 * cos((p_lobes * 2.0 - 1.0) * a - phase * 1.7);
  float finger = pow(max(0.0, cos(0.5 * p_lobes * a + phase * 2.3)), 4.0);
  float edge = p_radius * (1.0 + p_lump * lobe + p_spike * finger);
  float d = r - edge;
  float cover = fill(d);
  vec3 col = mix(c1, c0, smoothstep(-0.22, -0.05, d));
  float rim = smoothstep(-0.15, -0.09, d) * (1.0 - smoothstep(-0.055, -0.02, d));
  col = mix(col, c2, p_gloss * 0.55 * rim);
  vec2 q = (uv - vec2(-0.22, 0.2)) * vec2(1.0, 1.4);
  float hl = 1.0 - length(q) / max(0.12, edge * 0.52);
  float sheen = smoothstep(0.15, 0.85, hl) * (1.0 - smoothstep(-0.1, -0.02, d));
  col = mix(col, c2, p_gloss * sheen);
  vec2 q2 = (uv - vec2(0.14, -0.16)) * vec2(1.0, 1.2);
  float hl2 = 1.0 - length(q2) / max(0.06, edge * 0.16);
  col = mix(col, c2, p_gloss * 0.75 * smoothstep(0.2, 0.9, hl2) * (1.0 - smoothstep(-0.12, -0.03, d)));
  return vec4(inked(col, d), cover);
}`,
});
