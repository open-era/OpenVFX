import { defineShape } from '../core/define.ts';

// Floor contact for ambient.coral-pores: the pool of pore-light spilling across the seafloor around the colony's
// foot, laid in ground space (space: 'ground') so it foreshortens and parallaxes with the scene. Its wave of
// brightness travels in step with the colony's pores. Soft styles feather it into a glow; flat styles keep hard
// opaque tones so it never turns into a grey smudge there.
export const coralSpill = defineShape({
  name: 'coral-pore-spill',
  about: 'A pool of spilled pore light on the floor around the colony foot, crossed by the travelling wave of brightness and fluted rays.',
  params: { seed: 0, count: 5, ridges: 12, spread: 0.95, bloom: 0.85, clock: 0, depth: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  // Outer reach grows with bloom and fades to nothing before the quad border, so the quad never clips it.
  float reach = clamp(0.40 + 0.44 * p_bloom, 0.44, 0.88);
  float fall = 1.0 - smoothstep(0.16, reach, r);
  // The wave of pore light sweeping the colony also crosses the seafloor, carried on fluted rays.
  float phase = p_clock - p_spread * (0.45 * uv.x + 0.26 * uv.y) + 0.13 * p_seed;
  float wave = 0.5 + 0.5 * cos(6.2831853 * phase);
  float heat = mix(0.55, wave * wave, p_depth);
  float flute = 0.5 + 0.5 * cos(p_ridges * ang * 0.5 + p_seed + 2.6 * r);
  // Patches of light where the cups' mouths leak between the ribs.
  vec2 off = vec2(fract(p_seed * 0.37), fract(p_seed * 0.73)) * 8.0;
  float leak = vnoise(vec2(uv.x * (1.5 + 0.55 * p_count), uv.y * (1.1 + 0.4 * p_count)) + off);
  float spill = fall * (0.42 + 0.36 * heat) * (0.7 + 0.3 * flute) * (0.68 + 0.32 * smoothstep(0.28, 0.82, leak));

  vec3 amber = mix(c1, c0, 0.26 + 0.34 * heat);
  float crest = smoothstep(0.6, 0.95, wave) * fall;
  vec3 fire = mix(amber, c2, crest * (0.32 + 0.36 * heat));

  // Soft styles: a feathered pool of light fading at the foot into the floor and at the rim into water.
  float aSoft = clamp(spill, 0.0, 0.86);
  // Flat styles: hard opaque tones, a deep warm outer pool with a lighter inner lobe that follows the wave.
  float band = fillw(r - reach, 0.34);
  float lobe = fillw(r - reach * 0.64, 0.34);
  float core2 = fillw(r - reach * 0.38, 0.28) * step(0.68, heat);
  vec3 colOuter = mix(c1, c0, 0.20) * 0.58;
  vec3 colLobe = mix(c1, c0, 0.46) * 0.84;
  vec3 colFlat = mix(colOuter, colLobe, lobe);
  colFlat = mix(colFlat, mix(c0, c2, 0.35), core2 * 0.6);
  colFlat = mix(colFlat, colOuter * 0.86, (1.0 - lobe) * step(0.68, flute) * 0.5);
  float aFlat = band;
  float softTheme = smoothstep(0.2, 0.21, EDGE);
  return vec4(mix(colFlat, fire, softTheme), mix(aFlat, aSoft, softTheme));
}`,
});
