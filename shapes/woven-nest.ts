// Shapes for the woven nest lightning cast: the sharp twig shadow on the ground and the pool of storm light
// that reveals it.
import { defineShape } from '../core/define.ts';

/** A pool of lightning light on the ground: hot accent centre, secondary mid band, primary rim. */
export const stormPool = defineShape({
  name: 'storm-pool',
  about: 'A disk of storm light on the ground with a hot centre and a soft spill when the theme is soft.',
  params: { radius: 0.82, power: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float t = clamp(r / max(p_radius, 0.05), 0.0, 1.0);
  vec3 col = mix(c2, c1, smoothstep(0.18, 0.62, t));
  col = mix(col, c0, smoothstep(0.58, 1.0, t));
  float d = r - p_radius;
  float body = fillw(d, 0.25);
  float spill = EDGE * 0.55 * halo(max(d, 0.0), 0.16);
  float show = EDGE > 0.2 ? smoothstep(0.06, 0.18, p_power) : step(0.08, p_power);
  col *= 0.4 + 0.5 * clamp(p_power, 0.0, 1.0);
  return vec4(col, max(body, spill) * show);
}`,
});

/**
 * Sharp cast shadow of a woven twig nest: a hollow irregular ring of braided twig strands and jagged twig ends,
 * crossed by a few straight twigs over the cup. uv is the quad -1..1, so keep the rim inside it.
 */
export const nestShadow = defineShape({
  name: 'woven-nest-shadow',
  about: 'Jagged hollow shadow of a woven twig nest, with braided strands, radial twigs and twigs across the cup.',
  params: { rim: 0.62, jag: 0.22, hollow: 0.34, spikes: 9, cross: 7, twig: 0.06, twist: 1, shear: 0.12, power: 1 },
  glsl: `float twigSeg(vec2 v, vec2 a, vec2 b) {
  vec2 d = b - a;
  float s = clamp(dot(v - a, d) / max(dot(d, d), 0.0001), 0.0, 1.0);
  return length(v - a - d * s);
}
vec4 shape(vec2 uv) {
  // Raking light shears the cast shadow along the floor.
  vec2 q = vec2(uv.x - p_shear * uv.y, uv.y);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float turn = ang / 6.2831853 + 0.5;
  vec2 dir = q / max(r, 0.0001);
  float seed = SEED * 7.0 + PLAY * 4.0;
  float base = p_rim;
  float wob = fbm(dir * 2.3 + vec2(seed, 1.7));
  // Twig ends jut past the rim, one jagged tooth per angular cell.
  float cell = floor(turn * p_spikes + 0.5);
  float toothS = abs(fract(turn * p_spikes + 0.5) - 0.5) * 2.0;
  float tooth = pow(1.0 - toothS, 1.55) * (0.55 + 0.45 * hash21(vec2(cell, 5.0 + seed)));
  float rim = base * (1.0 + p_jag * (wob - 0.5) * 1.1) + base * p_jag * 0.75 * tooth;
  // Outer braided band of the bowl.
  float bandIn = rim - base * (0.15 + 0.06 * sin(ang * 3.0 + p_twist * 2.0 + seed));
  float dRim = max(r - rim, bandIn - r);
  // Two inner strands winding round the bowl.
  float rMid = base * (0.68 + 0.055 * sin(ang * 2.0 - p_twist * 1.3 + seed * 0.7));
  float tMid = base * p_twig * (0.75 + 0.35 * sin(ang * 3.0 + seed));
  float dMid = abs(r - rMid) - tMid;
  float rIn = base * (0.52 + 0.05 * sin(ang * 3.0 + p_twist * 0.9 - seed));
  float tIn = base * p_twig * (0.7 + 0.4 * sin(ang * 4.0 - seed));
  float dIn = abs(r - rIn) - tIn;
  // Radial twigs crossing the ring, swaying slightly per cell.
  float cc = floor(turn * p_cross + 0.5);
  float loc = fract(turn * p_cross + 0.5) - 0.5;
  float ch = hash21(vec2(cc, 7.0 + seed));
  float sway = 0.09 * sin(r * 9.0 + ch * 6.2831);
  float across = abs(loc + sway) * (6.2831853 / p_cross) * r;
  float r0 = base * (p_hollow + 0.02 + 0.10 * ch);
  float r1 = base * (0.86 + 0.10 * hash21(vec2(cc, 9.0 + seed)));
  float wRad = base * p_twig * (0.55 + 0.45 * hash21(vec2(cc, 11.0 + seed)));
  float dRad = max(across - wRad, max(r0 - r, r - r1));
  // A few straight twigs laid across the open cup.
  vec2 v = q / base;
  float chord = twigSeg(v, vec2(-0.62, -0.34), vec2(0.46, 0.30));
  chord = min(chord, twigSeg(v, vec2(-0.50, 0.44), vec2(0.54, -0.38)));
  chord = min(chord, twigSeg(v, vec2(-0.08, -0.66), vec2(0.16, 0.62)));
  chord = min(chord, twigSeg(v, vec2(-0.40, -0.02), vec2(0.38, 0.10)) * 1.4 + 0.012);
  float dChord = (chord - p_twig * 1.05) * base;
  float d = min(min(dRim, dMid), min(dIn, dRad));
  d = min(d, dChord);
  float show = EDGE > 0.2 ? smoothstep(0.06, 0.18, p_power) : step(0.08, p_power);
  return vec4(c0, fillw(d, 0.12) * show);
}`,
});
