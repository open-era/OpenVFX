import { defineShape } from '../core/define.ts';

export const ticketSeal = defineShape({
  name: 'ticket-ink-seal',
  about: 'A round ink seal with twelve radial date ticks around a notched ticket stub, worn by paper grain.',
  params: { tooth: 0.05, grain: 1, weight: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(p_grain);
  float r = length(uv);
  float wear = vnoise(q * 11.0);
  float grit = vnoise(q * 47.0);
  float outer = abs(r - 0.78) - 0.062 * p_weight;
  float inner = abs(r - 0.6) - 0.027 * p_weight;
  float ang = atan(uv.y, uv.x + 0.00001);
  float sa = mod(ang + 0.261799, 0.523599) - 0.261799;
  float tick = max(abs(r - 0.695) - 0.05, abs(r * sin(sa)) - 0.028);
  vec2 a = abs(uv) - vec2(0.36, 0.19);
  float body = length(max(a, 0.0)) + min(max(a.x, a.y), 0.0) - 0.06;
  float notch = 0.09 - length(vec2(abs(uv.x) - 0.36, uv.y));
  body = max(body, notch);
  float perf = min(
    min(length(vec2(uv.x - 0.05, uv.y + 0.105)), length(vec2(uv.x - 0.05, uv.y))),
    length(vec2(uv.x - 0.05, uv.y - 0.105))) - 0.04;
  body = max(body, -perf);
  float d = min(min(outer, inner), min(tick, body));
  d = d + p_tooth * (grit + 0.5 * wear - 0.75);
  d = max(d, (grit + 0.18 * wear - 1.14) * 0.44);
  vec3 dye = mix(c0, c1, 0.22 * wear + 0.36 * smoothstep(0.5, 0.94, grit));
  dye = mix(dye, c2, 0.42 * smoothstep(0.74, 0.98, grit) * smoothstep(0.5, 0.8, wear));
  return vec4(inked(dye, d * 3.2), fillw(d, 0.13));
}`,
});
