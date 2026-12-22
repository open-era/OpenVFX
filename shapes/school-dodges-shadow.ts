import { defineShape } from '../core/define.ts';

export const huntingShadow = defineShape({
  name: 'hunting-shadow',
  about: 'A broad, soft-edged predator shade with swept side lobes and a thin trailing tail.',
  params: { softness: 0.16, shade: 0.42 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * 1.18;
  float x = q.x;
  float y = q.y;
  float ay = abs(y);
  float front = smoothstep(-0.72, -0.05, x);
  float tapering = 1.0 - 0.62 * smoothstep(0.1, 0.86, x);
  float span = max(0.06, (0.18 + 0.68 * front) * tapering);
  float bend = 0.22 * ay * ay;
  float body = (length(vec2((x + 0.06 + bend) / 0.8, y / span)) - 1.0) * 0.6;
  float tail = (length(vec2((x + 0.56) / 0.4, y / 0.085)) - 1.0) * 0.36;
  float d = min(body, tail);
  vec3 umbra = mix(c1, c0, smoothstep(-0.45, 0.05, d)) * p_shade;
  vec3 paint = mix(umbra, c2, 0.36 * smoothstep(-0.12, 0.18, d));
  float pen = halo(max(d, 0.0), p_softness);
  float soft = max(fillw(d, 0.5), pen * (0.45 + 0.35 * EDGE));
  float a = EDGE < 0.2 ? fill(d + 0.05 * (1.0 - p_softness)) : soft;
  return vec4(inked(paint, d * 0.75), a);
}`,
});
