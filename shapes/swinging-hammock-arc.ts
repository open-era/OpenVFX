// Shapes for ambient.swinging-hammock-arc: the solid anchor post (2D fallback of the floor columns)
// and the cast shadow the sagging hammock throws on the ground.
import { defineShape } from '../core/define.ts';

/**
 * One wooden anchor post with a rounded crown and a rope wrap where the hammock ties on.
 * c0 lit wood, c1 shaded wood, c2 rope wrap.
 */
export const hammockPost = defineShape({
  name: 'hammock-post',
  about: 'A tapered wooden anchor post with a rounded crown and a rope wrap near its top. c0 lit wood, c1 shaded wood, c2 rope wrap.',
  params: { side: 1, band: 0.72 },
  glsl: `vec4 shape(vec2 uv) {
  float hw = 0.6 + 0.09 * (0.5 - 0.5 * uv.y);
  vec2 q = vec2(abs(uv.x) - hw, abs(uv.y + 0.03) - 0.84);
  float shaft = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.14;
  float dome = length(vec2(uv.x * 1.06, (uv.y - 0.76) * 1.35)) - 0.64;
  float d = min(shaft, dome);
  float inner = clamp(0.5 + 0.5 * uv.x * p_side, 0.0, 1.0);
  float grain = abs(fract(uv.x * 3.4 + 0.16 * sin(uv.y * 4.2 + p_side * 2.0)) - 0.5);
  vec3 wood = mix(c1 * 0.72, c0, 0.22 + 0.66 * inner);
  wood = mix(wood, c1 * 0.62, smoothstep(0.4, 0.5, grain) * 0.32);
  float bandY = p_band * 2.0 - 1.0;
  float onBand = 1.0 - smoothstep(0.09, 0.14, abs(uv.y - bandY));
  float twist = 0.5 + 0.5 * sin((uv.x * 5.5 + uv.y * 3.1 + p_side) * 6.2831853);
  wood = mix(wood, c2 * (0.72 + 0.28 * twist), onBand * 0.88);
  return vec4(inked(wood, d), fill(d));
}`,
});

/**
 * Cast shadow on the floor: a soft oval under the sagging hammock that slides with its belly, plus
 * the two anchor feet. c0 deeper shadow, c1 lighter penumbra.
 */
export const hammockShadow = defineShape({
  name: 'hammock-shadow',
  about: 'A floor shadow oval with two anchor foot marks, sliding as the hammock sways. c0 deeper shadow, c1 penumbra.',
  params: { shift: 0, foot: 0.8, flat: 0, amount: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float dh = length((q - vec2(p_shift, 0.0)) / vec2(ASPECT * 0.56, 0.86));
  vec2 fq = vec2(abs(q.x) - p_foot, q.y);
  float df = length(fq / vec2(ASPECT * 0.2, 0.46));
  if (p_flat > 0.5) {
    float d = min(dh - 1.0, df - 1.0);
    vec3 col = mix(c1, c0, 0.3 + 0.6 * clamp(1.0 - dh, 0.0, 1.0));
    return vec4(col, fill(d * 2.0));
  }
  float a = (1.0 - smoothstep(0.18, 1.0, dh)) * 0.36 + (1.0 - smoothstep(0.2, 1.0, df)) * 0.34;
  vec3 col = mix(c1, c0, 0.35 + 0.55 * clamp(1.0 - dh, 0.0, 1.0));
  return vec4(col, clamp(a * p_amount, 0.0, 0.68));
}`,
});
