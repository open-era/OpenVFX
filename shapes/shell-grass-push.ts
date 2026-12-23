import { defineShape } from '../core/define.ts';

/** A ribbed white shell dome resting on the ground, the flat stand-in for the three-dimensional shell. */
export const shellDome = defineShape({
  name: 'shell-dome',
  about: 'A white ribbed shell dome sitting on the ground, with fan grooves, a bright crown and a shaded lip.',
  params: { ribs: 9, shine: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x / 0.9, (uv.y + 0.62) / 1.42);
  float r = length(q);
  float d = max(r - 1.0, -q.y * 1.42);
  float dome = max(q.y, 0.0);
  float apex = clamp(1.0 - smoothstep(0.0, 1.0, length(vec2(q.x, q.y - 1.02))), 0.0, 1.0);
  float nx = q.x * 0.78;
  float ny = dome * 0.9 - 0.18;
  float nz = sqrt(max(0.0, 1.0 - nx * nx - ny * ny));
  float lit = dot(vec3(nx, ny, nz), normalize(vec3(-0.42, 0.58, 0.7)));
  float key = clamp(0.46 + 0.62 * lit + 0.2 * apex, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.08, 0.92, key));
  float ang = atan(q.x, max(0.02, 0.98 - q.y));
  float phase = ang * p_ribs * 1.9;
  float fold = 0.5 + 0.5 * cos(phase);
  float groove = smoothstep(0.2, 0.82, fold) * smoothstep(0.06, 0.34, r) * (1.0 - smoothstep(0.72, 0.98, r));
  col = mix(col, c1, 0.34 * (1.0 - groove));
  float band = 1.0 - smoothstep(0.012, 0.04, abs(r - 0.66));
  col = mix(col, c1, 0.18 * band);
  vec2 sp = vec2(q.x + 0.34, q.y - 0.6);
  float gleam = exp(-dot(sp, sp) * 5.5) * p_shine;
  col = mix(col, c2, clamp(0.55 * gleam + 0.28 * smoothstep(0.72, 1.0, dome) * smoothstep(-0.2, 0.5, -q.x), 0.0, 1.0));
  col = mix(col, c1, 0.5 * smoothstep(0.84, 1.0, r));
  col = mix(col, c1, 0.42 * (1.0 - smoothstep(0.0, 0.16, q.y)));
  return vec4(inked(col, d), fillw(d, 0.42));
}`,
});
