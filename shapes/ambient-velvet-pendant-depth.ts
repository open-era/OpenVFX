import { defineShape } from '../core/define.ts';

// Floor marks for the standing velvet display: a contact shadow under its bowed base and a pulsing pool of the
// pendant's reflected light on the tabletop. Laid with space: 'ground' so they lie flat in three.js and stay clear
// contact marks in the 2D projection. Soft styles feather them; flat styles keep two opaque tones, never a ghost.

export const pendantFloorShadow = defineShape({
  name: 'pendant-floor-shadow',
  about: 'A soft contact shadow on the tabletop beneath a standing display, densest along its bowed base, feathered in soft styles and two opaque tones in flat ones.',
  params: { soft: 0.82, dense: 0.9, nap: 0.34 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float r = length(uv);
  // Fade to zero inside the quad's own border so nothing is cut off at the edge.
  float box = (1.0 - smoothstep(0.84, 0.985, q.x)) * (1.0 - smoothstep(0.84, 0.985, q.y));
  // The bowed base rests along uv.y = 0: a dense contact line there, spreading into a nap-grained penumbra.
  float bell = exp(-2.3 * r * r) * box;
  float crease = exp(-(uv.y * uv.y * 23.0 + uv.x * uv.x * 1.15)) * box;
  float grain = 1.0 + p_nap * 0.34 * (vnoise(vec2(uv.x * 22.0, uv.y * 6.0) + PLAY * 7.0) - 0.5);
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  // Soft styles: a feathered penumbra with a denser umbra along the contact line.
  float aSoft = clamp((bell * p_soft * 0.76 + crease * p_dense * 0.6) * grain, 0.0, 0.95);
  vec3 colSoft = mix(mix(c1, c0, 0.22) * 0.09, mix(c0, c1, 0.28) * 0.32, smoothstep(0.0, 0.62, crease));
  // Flat styles: two opaque tones inside a hard oval.
  float outer = fillw(r - 0.82, 0.5);
  float inner = fillw(r - 0.48, 0.42);
  float aFlat = max(outer, inner) * box;
  vec3 colFlat = mix(mix(c1, c0, 0.25) * mix(0.62, 0.5, p_dense),
    mix(c1, c0, 0.06) * mix(0.44, 0.36, p_dense), inner);
  return vec4(mix(colFlat, colSoft, softTheme), mix(aFlat, aSoft, softTheme));
}`,
});

export const pendantFloorGlow = defineShape({
  name: 'pendant-floor-glow',
  about: 'A pulsing pool of reflected gem light on the tabletop before a display, a lozenge fan with a hot heart, feathered in soft styles and two opaque tones in flat ones.',
  params: { shine: 0.5, spread: 0.78, core: 0.44 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float box = (1.0 - smoothstep(0.82, 0.985, q.x)) * (1.0 - smoothstep(0.82, 0.985, q.y));
  // A lozenge fan echoing the step-cut crown above it, spread wide on the tabletop.
  float loz = q.x * 0.76 + q.y * 1.02;
  float rad = length(q * vec2(0.84, 1.0));
  float reach = mix(rad, loz, p_spread);
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  float lift = clamp(p_shine, 0.0, 1.2);
  float pool = halo(reach, 0.96) * box;
  float heart = halo(reach, 0.46 + 0.14 * lift) * box;
  // Soft styles: a broad accent wash with a hotter core that brightens and widens with the pulse.
  float aSoft = clamp(pool * (0.22 + 0.4 * lift) + heart * (0.15 + 0.36 * lift), 0.0, 0.94);
  vec3 colSoft = mix(mix(c0, c1, 0.36), c2, clamp(heart * (0.5 + 0.6 * lift), 0.0, 1.0));
  colSoft = mix(colSoft, c1, smoothstep(0.62, 0.94, reach) * 0.5);
  // Flat styles: two opaque tones, a cooler rim and a bright lozenge heart that grows with the pulse.
  float edge = 0.68 + 0.12 * lift;
  float outer = fillw(reach - edge, 0.45) * box;
  float inner = fillw(reach - p_core * (0.8 + 0.16 * lift), 0.42) * box;
  float aFlat = max(outer, inner);
  vec3 colFlat = mix(mix(c1, c0, 0.28) * 0.95, mix(c2, c1, 0.25), inner);
  return vec4(mix(colFlat, colSoft, softTheme), mix(aFlat, aSoft, softTheme));
}`,
});
