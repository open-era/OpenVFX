// Shapes for earth.thrown-clay-splatter: a lobed splat of sticky clay that lies on the floor or stands in for
// the splat solid in flat hosts, and a lumpy clod blob used where a solid chunk mesh needs a plain shape.
import { defineShape } from '../core/define.ts';

/**
 * A lobed splat of thick sticky clay: c0 lit clay, c1 its shaded rim, c2 the wet sheen. `lobes` sets the number of
 * sticky fingers, `goo` lengthens them and drips them down, `shine` the wet highlight, `turn` turns the whole splat.
 */
export const claySplat = defineShape({
  name: 'clay-splat',
  about: 'A lobed splat of thick sticky clay with sticky fingers and a wet sheen; flat themes give it a bold two-tone body and ink rim.',
  params: { lobes: 7, goo: 1, shine: 0.8, turn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float lob = max(p_lobes, 3.0);
  float wave = 0.5 + 0.5 * cos(ang * lob + p_turn);
  float finger = pow(wave, 1.5 + 0.3 * p_goo);
  float amp = 0.24 * pow(7.0 / lob, 1.9) * (0.75 + 0.25 * p_goo);
  float wobble = 0.03 * cos(ang * 3.0 + p_turn * 1.7) + 0.02 * cos(ang * 2.0 - p_turn * 0.6);
  float down = max(0.0, -uv.y / max(r, 1e-4));
  float rad = (0.55 + amp * finger + wobble) * (1.0 + 0.11 * p_goo * down);
  rad = min(rad, 0.94);
  float d = r - rad;
  float lit = clamp(0.5 + 0.45 * (uv.y * 0.9 - uv.x * 0.45) / max(rad, 0.05), 0.0, 1.0);
  vec3 body = mix(c1, c0, smoothstep(0.10, 0.95, lit));
  body = mix(body, c1, smoothstep(-0.16, 0.0, d) * 0.45);
  vec2 hp = uv - vec2(-0.22, 0.24) * rad;
  body = mix(body, c2, (1.0 - smoothstep(0.0, 0.22, length(hp))) * p_shine * 0.85);
  vec2 gp = uv - vec2(-0.36, 0.36) * rad;
  body = mix(body, c2, (1.0 - smoothstep(0.0, 0.09, length(gp))) * p_shine * 0.8);
  float cov = fill(d);
  return vec4(clamp(inked(clamp(body, 0.0, 1.0), d), 0.0, 1.0), cov);
}`,
});

/**
 * A lumpy clod of clay: c0 lit clay, c1 shaded side, c2 the wet glint. `lumpy` roughens the outline, `turn` turns
 * it, `shine` is the wet highlight. Used as the flat-host shape for tumbling and stuck clay clods.
 */
export const clayClod = defineShape({
  name: 'clay-clod',
  about: 'A lumpy rounded clod of clay with a lit top, shaded bottom and a wet glint; flat themes give it an ink rim.',
  params: { lumpy: 0.55, turn: 0, shine: 0.65 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float lump = 1.0 + p_lumpy * (0.20 * cos(ang * 3.0 + p_turn) + 0.13 * cos(ang * 5.0 - 1.6 * p_turn) + 0.07 * cos(ang * 2.0 + 2.7 * p_turn));
  float rad = min(0.78 * lump, 0.94);
  float d = r - rad;
  float lit = clamp(0.5 + 0.45 * (uv.y * 0.8 - uv.x * 0.6) / max(rad, 0.05), 0.0, 1.0);
  vec3 body = mix(c1, c0, smoothstep(0.10, 0.92, lit));
  body = mix(body, c1, smoothstep(-0.16, 0.0, d) * 0.40);
  vec2 hp = uv - vec2(-0.18, 0.20) * rad;
  body = mix(body, c2, (1.0 - smoothstep(0.0, 0.24, length(hp))) * p_shine * 0.80);
  float cov = fill(d);
  return vec4(clamp(inked(clamp(body, 0.0, 1.0), d), 0.0, 1.0), cov);
}`,
});
