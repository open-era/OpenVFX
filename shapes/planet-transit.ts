import { defineShape } from '../core/define.ts';

export const transitCorona = defineShape({
  name: 'transit-corona',
  about: 'Tapered streamers curling away from the stellar limb.',
  params: { rays: 18, reach: 0.32, flux: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float h = max(0.0, r - 0.5);
  float a = atan(uv.y, uv.x + 0.00001) + p_phase + h * 0.52;
  float folds = sin(5.0 * a + p_phase) + 0.6 * sin(8.0 * a);
  float tip = pow(0.5 + 0.5 * cos(p_rays * a + folds), 4.0);
  float span = p_reach * p_flux * (0.23 + 0.055 * folds + tip * (0.48 + 0.18 * sin(3.0*a)));
  float d = h - span;
  float fog = halo(h, 0.48 * p_reach * p_flux);
  float coverage = fillw(d, 0.18);
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.16, h));
  if (EDGE > 0.2) {
    coverage = max(coverage * (0.88 - 0.6 * smoothstep(0.0, span, h)), 0.82 * fog);
  }
  return vec4(col * p_flux, coverage * fill( r - 0.97 ));
}`,
});

export const transitSun = defineShape({
  name: 'transit-sun',
  about: 'A bright photosphere with granular convection and a narrow luminous edge.',
  params: { flux: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.92;
  vec2 q = uv * (1.0 + 0.32 * r*r) + vec2(p_phase, PLAY * 7.0);
  float grain = 0.7 * vnoise(q * 5.0) + 0.3 * vnoise(q * 16.0);
  float heat = r + 0.38 * (grain - 0.5);
  vec3 col = mix(c0, c1, smoothstep(0.16, 0.68, heat));
  col = mix(col, c2, smoothstep(0.58, 0.95, heat));
  col = mix(col, c0, 0.82 * smoothstep(0.86, 0.91, r));
  return vec4(inked(col * p_flux, d), fill(d));
}`,
});

export const transitWorld = defineShape({
  name: 'transit-world',
  about: 'Planet in silhouette with a thin atmospheric crescent facing the star.',
  params: { sunX: 0, sunY: 0, rim: 0.09, shade: 0.08 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.92;
  vec2 sun = vec2(p_sunX, p_sunY);
  float lit = clamp(dot(uv, sun) / sqrt(dot(sun, sun) + 0.1), 0.0, 1.0);
  float band = max(1.45 * PIXEL, p_rim * (0.78 + 1.32 * lit));
  float edge = smoothstep(0.92 - band, 0.92 - 0.45 * band, r);
  vec3 night = c0 * p_shade * (0.54 + 0.46 * r*r);
  vec3 limb = mix(c1 * 0.5, c2, lit * lit);
  return vec4(inked(mix(night, limb, edge), 2.5 * d), fillw(d, 0.32));
}`,
});
