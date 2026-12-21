import { defineShape } from '../core/define.ts';

/** The pitch stays fixed as the lenses switch on, so the lights register with their sockets. */
export const ledBank = defineShape({
  name: 'twin-led-bank',
  about: 'A vertical bank of bevelled LED lenses with a moving switch-on front.',
  params: { rows: 10, front: 0, socket: 0, fillRatio: 0.72, heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float y = clamp(uv.y * 0.5 + 0.5, 0.0, 0.99999) * p_rows;
  float row = floor(y);
  float local = fract(y) * 2.0 - 1.0;
  float lit = smoothstep(0.0, 0.8, p_front - row);
  float hot = lit * (1.0 - smoothstep(0.8, 2.5, p_front - row)) * p_heat;
  float aperture = EDGE < 0.2 ? lit : 1.0;
  float width = mix(0.78 * aperture, 0.89, p_socket);
  float h = p_fillRatio + p_socket * 0.09;
  vec2 q = abs(vec2(uv.x, local)) - vec2(width, h);
  float d = max(max(q.x, q.y), (q.x + q.y + 0.12) * 0.707);
  float mask = fillw(d, 0.21);
  if (p_socket > 0.5) {
    vec3 seat = mix(c0, c1, smoothstep(-0.22, 0.0, d) * 0.55);
    return vec4(inked(seat * 0.36, d), mask);
  }
  float band = row / max(1.0, p_rows - 1.0);
  vec3 lower = mix(c1, c0, smoothstep(0.18, 0.44, band));
  vec3 body = mix(lower, c2, smoothstep(0.58, 0.82, band));
  float lens = 1.0 - smoothstep(0.4, 0.8, abs(uv.x));
  float shine = 1.0 - smoothstep(0.05, 0.22, abs(local / h - 0.42));
  vec3 paint = body * (0.74 + 0.26 * lens + 0.38 * shine * lens + 0.52 * hot);
  paint = mix(paint, c0 + c2, 0.24 * hot);
  float glow = EDGE * (0.25 + 0.48 * hot) * halo(max(0.0, d), 0.22);
  float coverage = EDGE < 0.2 ? step(0.05, lit) : lit;
  return vec4(inked(paint, d), max(mask, glow) * coverage);
}`,
});
