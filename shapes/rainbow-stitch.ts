// Shapes for arcane.rainbow-stitch: the pool of colour that pools on the floor under a stitched rainbow arch,
// and the bright needle glint that leads the glowing thread across its bands.
// Every colour comes from c0, c1 and c2; nothing is hard-coded.
import { defineShape } from '../core/define.ts';

/**
 * Contact pool on the floor beneath the arch: light gathers in two pools at its feet, ripples spread outward
 * over the ground from each foot, and a thin thread of light links them.
 * The quad is wider than deep (world width / depth = ASPECT); distances use world-normalised coordinates,
 * so ripples stay round on the floor in 3D, and everything fades to nothing inside the quad.
 */
export const rainbowStitchPool = defineShape({
  name: 'rainbow-stitch-pool',
  about: 'A pool of stitched rainbow light on the ground with ripples spreading from each arch foot.',
  params: { feet: 1.613, radius: 0.9, power: 1.6, rings: 1.6, speed: 1.2 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2001, EDGE);
  float r = length(uv);
  float edge = r - p_radius;
  float inside = clamp(1.0 - r / p_radius, 0.0, 1.0);
  float fall = pow(inside, p_power);
  // World-normalised floor coordinates: round ripples on the ground, stretched along the arch's width.
  vec2 w = vec2(uv.x * ASPECT, uv.y);
  vec2 q = vec2(abs(w.x) - p_feet, w.y);
  float fr = length(q);
  float foot = exp(-fr * fr / 0.11);
  // Ripples of colour travel outward over the floor from each foot.
  float wave = 0.5 + 0.5 * cos((fr * p_rings - T * p_speed * 2.4) * 6.2831853);
  float ripple = smoothstep(0.68, 0.94, wave) * exp(-fr * 2.6) * smoothstep(0.04, 0.3, fr);
  // A taut line of light runs along the floor between the two feet.
  float link = exp(-w.y * w.y / 0.03) * smoothstep(p_feet + 0.1, p_feet - 0.6, abs(w.x));
  float body = clamp(0.16 * fall + foot * 0.92 + ripple * 0.6 + link * 0.45, 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(foot * 0.75 + fall * 0.5, 0.0, 1.0));
  col = mix(col, c2, clamp(ripple * 0.7 + link * 0.55, 0.0, 1.0));
  col = mix(col, c0, clamp(foot * 0.55, 0.0, 1.0));
  float a = mix(1.0, body, soft) * fill(edge);
  float outside = 1.0 - fill(edge);
  a = max(a, EDGE * 0.42 * outside * halo(max(edge, 0.0), 0.12) * (0.3 + foot));
  return vec4(inked(col, edge), clamp(a, 0.0, 1.0));
}`,
});

/**
 * The luminous needle glint: a bright four-point star with a hot centre and a soft halo in soft themes,
 * an inked cross star in flat ones.
 */
export const stitchNeedle = defineShape({
  name: 'stitch-needle',
  about: 'A bright four-point needle glint with a hot centre and a soft halo.',
  params: { thin: 0.2, halo: 0.8 },
  glsl: `vec4 shape(vec2 uv) {
  float ax = abs(uv.x);
  float ay = abs(uv.y);
  float t = p_thin;
  // Two thin tapered diamond arms crossing at the centre, as a distance in uv units.
  float dH = (ay + ax * t - t) * 0.98;
  float dV = (ax + ay * t - t) * 0.98;
  float d = min(dH, dV);
  float r = length(uv);
  float core = fillw(r - 0.2, 0.25);
  vec3 col = mix(c1, c0, clamp(core + 0.25, 0.0, 1.0));
  if (EDGE <= 0.2001) return vec4(inked(col, d), fill(d));
  float body = fillw(d, 0.25);
  float light = halo(max(d, 0.0), p_halo) * (1.0 - smoothstep(0.5, 0.95, r));
  return vec4(mix(c1, col, body), clamp(max(body, light * 0.85), 0.0, 1.0));
}`,
});
