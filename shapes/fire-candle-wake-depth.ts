import { defineShape } from '../core/define.ts';

/**
 * The candle-wake tongue, drawn to fill its quad more tightly than the original artwork so a ray-marched fire volume
 * around it hugs the flame. `span` is the horizontal extent of flame space the quad covers: the flame leans and
 * sways inside it and its soft halo still ends 0.25 inside the quad edge. At span 1.2 the drawing is identical.
 */
export const wakeFlame = defineShape({
  name: 'wake-flame-volume',
  about: 'A plump foot narrowing to a curved flame tip with a shorter tongue of white heat inside, sized to match a fire volume.',
  params: { bend: 0, sway: 0, width: 0.34, span: 1.2 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 flame = vec2(uv.x * p_span, uv.y * 1.76 / 1.3);
  float t = clamp(0.5 + flame.y / 1.76, 0., 1.);
  float x = flame.x - t*t*p_bend - p_sway * sin(5.8*t) * t;
  float r = p_width * sqrt(t) * (1. - t) * (3.8 - 2.42*t);
  float d = max(abs(x) - r, abs(flame.y) - 0.88);
  float inner = length(vec2((x + r*0.09) / p_width, (t - 0.26) * 2.24)) - (0.77 - t * 0.72);
  vec3 col = mix(c0, c1, fillw(inner, 0.47));
  col = mix(col, c2, fillw(inner + 0.29, 0.32));
  float a = max(fillw(d, 0.4), EDGE * 0.42 * halo(max(d, 0.), 0.23));
  return vec4(inked(col, d * 1.6), a);
}`,
});
