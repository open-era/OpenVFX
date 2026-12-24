import { defineShape } from '../core/define.ts';

/** A rising column of incense smoke: a curling, billowing shaft that thins and tears away as it climbs; shade, body and light in that order. */
export const incenseColumn = defineShape({
  name: 'incense-column',
  about: 'A soft column of rising incense smoke that curls and breaks up as it climbs; shade, body and highlight.',
  params: { age: 0.3, sway: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float a = clamp(p_age, 0.0, 1.0);
  float y = uv.y;
  float climb = y * 0.5 + 0.5;
  float bend = p_sway * (0.13 * sin(y * 2.4 + 11.0 * SEED + 1.2) + 0.07 * sin(y * 4.6 - 7.0 * SEED + T * 0.6));
  float w = mix(0.62, 0.34, climb);
  float cx = uv.x - bend;
  float n1 = fbm(vec2(cx * 1.3 + 17.0 * SEED, y * 1.4 - T * 0.45));
  float n2 = fbm(vec2(cx * 2.6 - 9.0 * SEED, y * 2.2 - T * 0.7 + 4.2));
  // A curling shaft: its edge billows with the noise, and as it ages the top is eaten away.
  float body = abs(cx) - w * (0.62 + 0.3 * n1 + 0.14 * (n2 - 0.5));
  body = max(body, -y - 0.86);
  float top = 0.86 - 0.62 * a * (0.55 + 0.45 * n1);
  body = max(body, y - top);
  float d = body;
  float light = clamp(0.5 + (n2 - 0.5) * 1.05 + 0.3 * (1.0 - climb) - 0.22 * abs(cx), 0.0, 1.0);
  vec3 rgb = mix(c0, c1, smoothstep(0.12, 0.52, light));
  rgb = mix(rgb, c2, smoothstep(0.55, 0.95, light));
  float edge = (1.0 - smoothstep(0.8, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.99, abs(uv.y)));
  float cov = fillw(d, 0.94) * edge;
  if (EDGE > 0.2) cov = mix(cov, halo(max(d + 0.03, 0.0), 0.14), 0.4) * (0.82 + 0.18 * n2) * edge;
  return vec4(inked(rgb, d), cov);
}`,
});
