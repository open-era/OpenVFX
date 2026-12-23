import { defineShape } from '../core/define.ts';

/** The copper glint on the cap: a hot core, long and short star rays, and a bright band sweeping across. */
export const capFlash = defineShape({
  name: 'tube-cap-flash',
  about: 'A copper glint: a pointed star of long and short rays with a bright band sweeping across it.',
  params: { turn: 0, reach: 0.84, deep: 0.48, core: 0.18, spikes: 4, sweep: 0, shine: 0.6, halo: 0.55 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = rot2(p_turn) * uv;
  float r = length(q);
  float a = atan(q.y, q.x + 0.00001);
  float lobe = pow(max(abs(cos(a * p_spikes * 0.5)), 0.0001), 5.5);
  float span = p_core + p_reach * lobe * (0.55 + 0.45 * abs(cos(a)));
  float lobe2 = pow(max(abs(cos((a + 0.785398163) * p_spikes * 0.5)), 0.0001), 7.0);
  span = max(span, p_core * 0.92 + p_deep * lobe2);
  span = min(span, 0.88);
  float d = r - span;
  float t = clamp(r / max(span, 0.0001), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.24, t));
  col = mix(col, c2, smoothstep(0.38, 0.9, t));
  float band = (1.0 - smoothstep(0.02, 0.17, abs(q.x * 0.70710678 + q.y * 0.70710678 - p_sweep)));
  col = mix(col, c0, band * p_shine);
  float body = fillw(d, 0.14);
  float glow = 0.0;
  if (EDGE > 0.2) glow = p_halo * halo(max(d, 0.0), max(0.05, 0.96 - span));
  return vec4(inked(col, d * 2.4), max(body, glow));
}`,
});

/** The copper pool on the floor under the tube: a round sheen with a bright ripple ring spreading out. */
export const capPool = defineShape({
  name: 'tube-cap-pool',
  about: 'A round pool of copper light on the floor with a bright ripple ring and radial sheen.',
  params: { radius: 0.93, ripple: 0.45, ringW: 0.055, spokes: 10 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float body = fillw(d, 0.35);
  float ringD = abs(r - p_ripple) - p_ringW;
  float ring = fillw(ringD, 0.1);
  float a = atan(uv.y, uv.x + 0.00001);
  float rays = 0.5 + 0.5 * cos(a * p_spokes);
  float grad = clamp(r / max(p_radius, 0.001), 0.0, 1.0);
  vec3 col = mix(c0, c1, clamp(pow(grad, 0.8) * (0.85 + 0.15 * rays), 0.0, 1.0));
  col = mix(col, c2, ring);
  float alpha = max(body, ring);
  if (EDGE > 0.2) alpha *= 0.92;
  return vec4(col, alpha);
}`,
});

/** Flat-host stand-in for the upright tube: a shaded metal cylinder with a rolled foot and a top seam. */
export const tubeWall = defineShape({
  name: 'tube-wall',
  about: 'An upright metal tube: a shaded cylinder with a rolled lip at its foot and a seam at its top.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(0.70, 0.82);
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.10;
  float across = clamp(1.0 - abs(uv.x) * 1.02, 0.0, 1.0);
  float gloss = exp(-26.0 * (uv.x + 0.34) * (uv.x + 0.34)) + 0.42 * exp(-44.0 * (uv.x - 0.42) * (uv.x - 0.42));
  vec3 col = mix(c1, c0, clamp(0.18 + 0.52 * across + 0.34 * gloss, 0.0, 1.0));
  col = mix(col, c2, clamp(gloss * 0.62, 0.0, 1.0));
  float foot = fillw(abs(uv.y + 0.86) - 0.045, 0.1);
  float seam = fillw(abs(uv.y - 0.74) - 0.03, 0.1);
  col = mix(col, c2, max(foot, seam * 0.7));
  return vec4(inked(col, d), fillw(d, 0.45));
}`,
});

/** Flat-host stand-in for the crimped dome cap: rounded metal with a seam and a rolled skirt. */
export const capDome = defineShape({
  name: 'tube-cap-dome',
  about: 'The crimped dome cap over the tube: rounded metal with a seam and a rolled skirt.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  vec2 e = vec2(uv.x / 0.96, (uv.y + 0.92) / 1.84);
  float d = (length(e) - 1.0) * 0.96;
  d = max(d, -(uv.y + 0.92));
  float lit = clamp(0.5 + 0.62 * (uv.x * -0.48 + (uv.y + 0.25) * 0.72), 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(0.16 + 0.72 * lit, 0.0, 1.0));
  vec2 hp = uv - vec2(-0.34, 0.42);
  float gl = exp(-20.0 * dot(hp, hp));
  col = mix(col, c2, clamp(gl * 0.85, 0.0, 1.0));
  float seam = fillw(abs(uv.y + 0.46) - 0.055, 0.12);
  col = mix(col, c2, seam * 0.8);
  float skirt = fillw(abs(uv.y + 0.76) - 0.05, 0.12);
  col = mix(col, mix(c1, c0, 0.25), skirt);
  return vec4(inked(col, d), fillw(d, 0.45));
}`,
});

/** Flat-host stand-in for the crimped rim ring: a raised band seen as a shallow ellipse. */
export const capRim = defineShape({
  name: 'tube-cap-rim',
  about: 'A raised crimped band around the tube cap, seen as a shallow ellipse.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float e = length(uv) - 0.86;
  float d = abs(e) - 0.09;
  float hi = clamp(0.55 - 0.9 * uv.y, 0.0, 1.0);
  vec3 col = mix(c1, c0, clamp(0.35 + 0.6 * hi, 0.0, 1.0));
  col = mix(col, c2, smoothstep(0.42, 0.95, abs(uv.x)) * 0.45);
  return vec4(inked(col, d * 2.2), fillw(d, 0.16));
}`,
});
