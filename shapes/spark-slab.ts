import { defineShape } from '../core/define.ts';

export const sparkSlab = defineShape({
  name: 'spark-slab',
  about: 'Chamfered power slab with a recessed socket and milled contacts at both ends.',
  params: { cut: 0.13, charge: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(abs(uv.x - 0.035 * uv.y), uv.y);
  vec2 a = vec2(q.x, abs(q.y));
  float d = max(max(a.x - 0.92, (a.y - 0.84) * 0.34), a.x + a.y * 0.34 - 1.2056 + p_cut);
  float rim = fillw(abs(d + 0.048) - 0.013, 0.04);
  float top = smoothstep(0.48, 0.53, q.y);
  float side = 1.0 - smoothstep(-0.48, -0.42, q.y);
  vec3 body = mix(c0 * (0.77 + 0.18 * q.y), c1 * 0.46, side);
  body = mix(body, mix(c0, c2, 0.26), top);
  body = mix(body, c0 * 0.36, fillw(abs(q.y + 0.39) - 0.035, 0.06));
  body = mix(body, mix(c0, c2, 0.54), rim * smoothstep(-0.5, 0.5, q.y));
  float socket = a.x + 0.21 * abs(q.y - 0.06);
  body = mix(body, c1 * 0.25, fillw(socket - 0.146, 0.12));
  body = mix(body, mix(c0, c2, 0.6), fillw(abs(socket - 0.145) - 0.014, 0.03));
  float groove = max(abs(q.y - 0.06) * 0.3 - 0.035, a.x - 0.75);
  body = mix(body, c1 * 0.29, fillw(groove, 0.06));
  float pins = abs(a.x - 0.72 - 0.087 * abs(q.y - 0.06));
  float teeth = max(abs(pins - 0.049) - 0.019, (abs(q.y - 0.06) - 0.34) * 0.3);
  body = mix(body, mix(c0, c2, 0.7), fillw(teeth, 0.04));
  float heat = halo(abs(a.x - 0.71 * (1.0 - p_charge)), 0.14);
  body = mix(body, c2, heat * fillw(groove + 0.02, 0.03));
  return vec4(inked(body, d), fillw(d, 0.28));
}`,
});
