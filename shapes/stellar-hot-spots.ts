import { defineShape } from '../core/define.ts';

/** Ray intersection with the visible hemisphere; the granules crowd together at the limb. */
export const stellarDisc = defineShape({
  name: 'stellar-disc',
  about: 'Granulated photosphere with an uneven fringe of short luminous streamers.',
  params: { grain: 8, fringe: 0.18, phase: 0, drift: 0.15 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.4;
  float r = length(q);
  float z = sqrt(max(0.0, 1.0 - dot(q, q)));
  vec2 n = q / max(r, 0.001);
  vec2 t = p_drift * vec2(cos(6.2831853 * U), sin(6.2831853 * U));
  vec2 surface = q / (0.65 + 0.35 * z) * p_grain + p_phase;
  float convection = fbm(surface + t + 0.55 * vnoise(surface * 1.6 - t));
  float cells = vnoise(surface * 3.6 + 2.0 * convection - t);
  float heat = 0.42 * z + 0.78 * convection + 0.31 * cells;
  float plume = vnoise(n * 13.0 + p_phase + t) * 0.68 + vnoise(n * 41.0 - t) * 0.32;
  float d = r - 1.0 - 0.026 * (plume - 0.5);
  float rim = smoothstep(0.90, 1.01, r);
  float granules = smoothstep(0.50, 1.13, heat);
  if (EDGE < 0.2) granules = floor(3.99 * granules) / 3.0;
  vec3 body = mix(c1, c0, granules) * (0.56 + 0.33 * z);
  body = mix(body, c2, 0.64 * rim + 0.28 * smoothstep(1.06, 1.22, heat));
  float edge = d - p_fringe * plume * plume;
  float skirt = fillw(edge, 0.10);
  if (EDGE > 0.2) skirt = max(skirt * 0.58, halo(max(d, 0.0), p_fringe * (0.35 + plume)));
  vec3 rgb = mix(c1, c2, 0.22 + 0.65 * plume);
  return vec4(inked(mix(rgb, body, fillw(d, 0.12)), edge), max(skirt, fillw(d, 0.12)));
}`,
});

export const stellarPlage = defineShape({
  name: 'stellar-plage',
  about: 'A foreshortened cluster of bright cells that flares from its centre outward.',
  params: { depth: 1, heat: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x / p_depth, uv.y);
  float grain = vnoise(q * 6.0 + p_phase) - 0.5;
  float d = length(q) + grain * 0.28;
  float radius = 0.19 + 0.30 * p_heat;
  float pool = d - radius;
  float heart = 1.0 - smoothstep(radius * 0.22, radius, d);
  vec3 rgb = mix(c1, c0, heart);
  rgb = mix(rgb, c2, p_heat * (0.30 + 0.43 * heart));
  rgb *= 1.0 + p_heat * (0.72 + 0.64 * heart);
  float a = fillw(pool, 0.22);
  if (EDGE > 0.2) a = max(a, halo(max(pool, 0.0), 0.16 + 0.24 * p_heat));
  return vec4(rgb, a);
}`,
});

export const stellarGlint = defineShape({
  name: 'stellar-glint',
  about: 'Crossed diffraction rays around the erupting patch.',
  params: { breadth: 0.12 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) * vec2(1.05, 1.52);
  float d = min(q.x, q.y) - p_breadth * pow(max(0.0, 1.0 - max(q.x, q.y)), 1.65);
  float ray = max(d, max(q.x, q.y) - 0.94);
  vec3 spark = max(c0, max(c1, c2));
  return vec4(mix(spark * 1.5, c1, smoothstep(0.25, 0.84, length(q))), fillw(ray, 0.09));
}`,
});
