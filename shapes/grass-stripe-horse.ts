import { defineShape } from '../core/define.ts';

/**
 * The meadow floor under the horse: wide scrolling grass bands (stripes across the run direction), a ragged
 * gutter between them, the horse's contact shadow bobbing with the stride, and a hoof-dust smudge trailing behind.
 * Draw with `space: 'ground'`. `width` is the thickness input a flat theme thins while the layer fades.
 */
export const grassMeadow = defineShape({
  name: 'grass-stripe-meadow',
  about: 'A striped meadow patch lying on the ground: parallel grass bands scrolling under a galloping shadow.',
  params: { width: 1, stripes: 9, scroll: 0, shadow: 0.9, surge: 0, dust: 0.3 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float w = clamp(p_width, 0.0, 1.2);
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float e = length(q / vec2(max(ASPECT, 0.05), 1.0));
  float d = e - 0.96 * w;
  float live = fill(d);

  // Grass bands running across the field, scrolled backwards as the horse runs on.
  float sx = (uv.x * 0.5 + 0.5) * p_stripes + p_scroll;
  float bi = floor(sx + 0.5);
  float band = fract(sx + 0.5);
  float parity = mod(bi, 2.0);
  float n1 = vnoise(vec2(uv.x * 6.5 + p_scroll * 0.45 + 2.3, uv.y * 5.2 + 3.7));
  float n2 = fbm(vec2(uv.x * 4.2 + p_scroll * 0.3 + 1.3, uv.y * 3.4 + 9.1));
  float halfBand = 0.31 + 0.09 * (n1 - 0.5);
  float lane = fillw((abs(band - 0.5) - halfBand) * 0.62, 0.14);
  vec3 lit = mix(c0, c2, 0.10 + 0.26 * n2);
  vec3 shade = mix(c1, c0, 0.52 + 0.22 * n1);
  vec3 col = mix(shade, lit, parity);
  col = mix(col, c1 * 0.5, (1.0 - lane) * 0.42);
  // Fine blade streaks along the lanes.
  float streak = 0.5 + 0.5 * vnoise(vec2(uv.x * 26.0 + p_scroll * 2.0, uv.y * 3.2 + 4.0));
  col *= 0.92 + 0.12 * streak;

  // Contact shadow under the body, sliding with the stride.
  vec2 sp = (q - vec2(0.08 + p_surge, 0.02)) / vec2(1.02, 0.52);
  float sh = fillw(length(sp) - 1.0, 0.55) * clamp(p_shadow, 0.0, 1.0);
  col = mix(col, c1 * 0.30, sh * 0.56);

  // Hoof dust smudge streaming behind the shadow.
  vec2 dp = (q - vec2(-0.86 + p_surge * 0.35, 0.05)) / vec2(0.66, 0.28);
  float dust = fillw(length(dp) - 1.0, 0.75) * clamp(p_dust, 0.0, 1.0);
  col = mix(col, c2, dust * 0.30);

  return vec4(inked(col, d), live);
}`,
});

/** One tapered grass blade, the plain shape a host without 3D solids draws for a grass-stripe band. */
export const grassBlade = defineShape({
  name: 'grass-stripe-blade',
  about: 'A single tapered grass blade with a lit tip and a dark midrib, for hosts that draw a fallback shape.',
  params: { width: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp(uv.y * 0.5 + 0.5, 0.0, 1.0);
  float w = 0.46 * pow(1.0 - t, 0.58) * (0.76 + 0.24 * sin(t * 3.14159)) * clamp(p_width, 0.0, 1.2);
  float d = abs(uv.x) - w;
  vec3 col = mix(c1, c0, smoothstep(0.05, 0.8, t));
  col = mix(col, c2, fillw(abs(uv.x) - w * 0.26, 0.06) * 0.5);
  return vec4(inked(col, d), fillw(d, 0.16));
}`,
});
