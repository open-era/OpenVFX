import { defineShape } from '../core/define.ts';

// A circular drumhead on its hoop: taut skin shaded from c1 to c0, concentric standing
// ripples in c2 that travel outward from the struck centre, a bright pressure ring that
// races to the rim on each thump, and a hooped rim with a lit bearing edge.
export const vibratingDrumhead = defineShape({
  name: 'vibrating-drumhead',
  about: 'A taut circular drumhead ringing in concentric ripples inside its hoop.',
  params: { rings: 2, phase: 0, pulse: 1, front: 0.2, ridge: 0.05 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float w = max(p_ridge, PIXEL * 0.9);
  float outer = r - 0.97;
  // Taut skin: soft sheen from c1 in the shade to c0 on the lit dome.
  float sheen = 0.5 + 0.5 * cos((uv.x * 0.52 - uv.y * 0.6) * 2.5 - 0.45);
  float dome = 1.0 - 0.5 * r * r;
  vec3 paint = mix(c1, c0, 0.02 + 0.24 * sheen * dome);
  // Two-lobed tension shading that rocks with the ringing.
  float lobe = cos(2.0 * a + 0.5 * p_phase);
  paint = mix(paint, c2, 0.1 * (0.5 + 0.5 * lobe) * smoothstep(0.16, 0.8, r) * p_pulse);
  // Concentric ripple crests travelling outward from the struck centre.
  float wave = r * p_rings * 1.7 - p_phase + 0.2 * cos(3.0 * a + 0.45 * p_phase) * r;
  paint *= 1.0 - 0.24 * (0.5 - 0.5 * cos(wave)) * p_pulse;
  float crest = abs(fract(wave + 0.5) - 0.5) / max(p_rings * 1.7, 0.5);
  float ridge = (1.0 - smoothstep(w * 0.5, w * 1.45, crest)) * p_pulse;
  ridge *= smoothstep(0.08, 0.24, r) * (1.0 - smoothstep(0.68, 0.84, r));
  paint = mix(paint, c2, 0.78 * ridge);
  // The struck centre and the pressure ring racing out to the hoop.
  paint = mix(paint, c0, 0.6 * (1.0 - smoothstep(0.03, 0.12, r)) * p_pulse);
  float q = (r - p_front) / max(w * 1.6, 0.055);
  float ring = exp(-q * q) * p_pulse * (1.0 - smoothstep(0.76, 0.86, r));
  paint = mix(paint, c0, 0.62 * ring);
  // Shadow tucked under the hoop, then the hoop band and its lit bearing edge.
  paint *= 1.0 - 0.4 * smoothstep(0.62, 0.84, r) * (1.0 - fillw(r - 0.84, 0.1));
  float band = fillw(max(r - 0.97, 0.84 - r), 0.12);
  float rimLight = 0.5 + 0.5 * cos(a * 2.0 + 0.9);
  vec3 hoop = mix(c1 * 0.62, c0, 0.14 + 0.34 * rimLight);
  hoop = mix(hoop, c0, stroke(r - 0.9, max(w * 0.55, 0.015)));
  vec3 outPaint = mix(paint, hoop, band);
  return vec4(inked(outPaint, outer), fillw(outer, 0.15));
}`,
});
