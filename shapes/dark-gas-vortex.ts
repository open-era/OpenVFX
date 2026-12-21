import { defineShape } from '../core/index.ts';

// One spiral whirl of dark gas: polar noise folded by the arm count, wound inward by a logarithmic twist and
// turned a whole number of cycles per loop so the seam closes. The eddies drift around a small circle that
// returns to its start at the end of every period.
export const darkGasVortex = defineShape({
  name: 'dark-gas-vortex',
  about: 'A spiralling whirl of dark gas: torn soot arms winding into a hollow eye.',
  params: { arms: 4, twist: 4.6, spin: 2, density: 0.62, turbulence: 0.55, hole: 0.24, dye: 0, layer: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-6);
  float rr = max(r, 1e-4);
  float arms = max(p_arms, 1.0);
  float turb = clamp(p_turbulence, 0.0, 1.0);
  float dens = clamp(p_density, 0.0, 1.0);
  float hole = clamp(p_hole, 0.0, 0.9);
  // Folded swirl coordinate: arms wound by twist and turned p_spin whole turns per loop.
  float swirl = arms * (ang - p_spin * TAU * U) + p_twist * log(rr + 0.16) + p_layer * 1.9;
  float fold = swirl - p_layer * 2.7;
  // Eddies drift around a small circle, closing exactly at the loop seam.
  vec2 drift = vec2(cos(TAU * U), sin(TAU * U)) * (0.5 + 0.55 * turb);
  vec2 drift2 = vec2(cos(TAU * U + 2.1), sin(TAU * U + 2.1)) * (0.3 + 0.4 * turb);
  vec2 q = vec2(cos(fold), sin(fold)) * (0.7 + 0.9 * rr);
  float n1 = fbm(q * 2.2 + drift + vec2(3.7, 1.9));
  float n2 = vnoise(q * 4.6 - drift2 + vec2(9.1, 4.3));
  float streak = vnoise(vec2(fold * 0.55 + drift.x * 0.6, rr * 5.5 - drift.y * 0.5) + vec2(1.3, 7.7));
  float billow = 0.58 * n1 + 0.27 * n2 + 0.15 * streak;
  float armWave = 0.5 + 0.5 * cos(swirl + 2.4 * (billow - 0.5) * turb);
  // Radial envelope: a hollow eye and a torn, ragged outer rim.
  float outerR = 0.86 + 0.10 * (billow - 0.5) * (0.4 + turb) + 0.03 * turb;
  float innerR = hole * (0.78 + 0.35 * n2);
  float rim = (1.0 - smoothstep(outerR - 0.19, outerR, r)) * smoothstep(innerR - 0.04, innerR + 0.11, r);
  float field = armWave * (0.52 + 0.78 * billow) * rim;
  float cut = mix(0.78, 0.28, dens);
  float d = (cut - field) * 0.36;
  float cover = fillw(d, 0.34);
  if (EDGE > 0.2) {
    float edgeMask = (1.0 - smoothstep(outerR - 0.08, outerR + 0.14, r)) * smoothstep(innerR + 0.02, innerR + 0.14, r);
    float wisp = halo(max(d, 0.0), 0.17) * (0.35 + 0.65 * n2) * 0.5 * edgeMask;
    cover = max(cover, wisp);
  }
  // Shade: deep secondary in the hollows, primary through the body, accent along the lit ridges.
  float shade = clamp(0.16 + 0.56 * billow + 0.20 * armWave + 0.10 * (1.0 - r), 0.0, 1.0);
  float crest = smoothstep(0.70, 0.97, 0.62 * armWave + 0.52 * billow);
  vec3 dye = mix(c1, c0, smoothstep(0.26, 0.76, shade));
  dye = mix(dye, c2, crest);
  float ash = (dye.r + dye.g + dye.b) / 3.0;
  vec3 soot = mix(vec3(ash), dye, 0.12) * (0.1 + 0.56 * shade);
  vec3 paint = mix(soot, dye, clamp(p_dye, 0.0, 1.0));
  return vec4(inked(paint, d), cover);
}`,
});
