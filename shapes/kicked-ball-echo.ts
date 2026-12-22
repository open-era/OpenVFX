import { defineShape } from '../core/define.ts';

/** A fading ball impression: shaded round silhouette with a rolling seam band, bright rim and top-left highlight. */
export const ballEcho = defineShape({
  name: 'kicked-ball-echo',
  about: 'A ball afterimage silhouette: a shaded disc with a rolling seam band, bright rim and soft highlight.',
  params: { roll: 0, seam: 0.11, radius: 0.84, halo: 0.45, shine: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = max(p_radius, 0.001);
  float d = r - rad;
  float c = cos(p_roll), s = sin(p_roll);
  vec2 q = vec2(c * uv.x + s * uv.y, -s * uv.x + c * uv.y);
  float span = sqrt(max(0.0, rad * rad - q.y * q.y)) / rad;
  float band = abs(q.x) - p_seam * span;
  float curve = q.y + 0.26 * rad * (q.x * q.x) / (rad * rad) - 0.1 * rad;
  float crossSpan = sqrt(max(0.0, rad * rad - q.x * q.x)) / rad;
  float band2 = abs(curve) - p_seam * 0.72 * crossSpan;
  float seam = max(fill(band), fill(band2)) * fill(d);
  float lum = clamp(0.64 + 0.5 * dot(uv / max(r, 0.001), vec2(-0.5, 0.72)), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, lum);
  rgb = mix(rgb, mix(c2, c0, 0.18), seam * 0.9);
  float hl = 1.0 - smoothstep(0.04, 0.42, length(uv - vec2(-0.32 * rad, 0.34 * rad)));
  rgb = mix(rgb, c0, hl * 0.55 * p_shine);
  float rim = smoothstep(rad * 0.82, rad * 0.99, r);
  rgb = mix(rgb, mix(c2, c0, 0.4), rim * 0.65);
  float a = max(fill(d), EDGE * p_halo * halo(max(d, 0.0), 0.16));
  return vec4(inked(rgb, d), a);
}`,
});

/** The rolling seam bands, rim light and gloss laid over the solid ball. */
export const ballSeam = defineShape({
  name: 'kicked-ball-seam',
  about: 'Rolling seam bands, rim light and gloss highlight of a ball, painted over a solid ball.',
  params: { roll: 0, seam: 0.13, radius: 0.92, shine: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float rad = max(p_radius, 0.001);
  float d = r - rad;
  float c = cos(p_roll), s = sin(p_roll);
  vec2 q = vec2(c * uv.x + s * uv.y, -s * uv.x + c * uv.y);
  float span = sqrt(max(0.0, rad * rad - q.y * q.y)) / rad;
  float band = abs(q.x) - p_seam * span;
  float curve = q.y + 0.26 * rad * (q.x * q.x) / (rad * rad) - 0.1 * rad;
  float crossSpan = sqrt(max(0.0, rad * rad - q.x * q.x)) / rad;
  float band2 = abs(curve) - p_seam * 0.72 * crossSpan;
  float seam = max(fill(band), fill(band2)) * fill(d);
  float hl = (1.0 - smoothstep(0.03, 0.34, length(uv - vec2(-0.36 * rad, 0.38 * rad)))) * fill(d);
  float rim = smoothstep(rad * 0.76, rad * 0.94, r) * (1.0 - smoothstep(rad - 0.02, rad + 0.01, r));
  vec3 rgb = mix(c1, c0, 0.25);
  float a = max(seam, max(hl * 0.82 * p_shine, rim * 0.5));
  return vec4(rgb, a);
}`,
});
