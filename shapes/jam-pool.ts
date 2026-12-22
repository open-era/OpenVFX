import { defineShape } from '../core/index.ts';

/**
 * A thick pool of jam lying on the floor: an irregular rounded blob with a rolled meniscus,
 * slow spiral ridges turned by a stirring paddle, and glossy curved highlights.
 */
export const jamPool = defineShape({
  name: 'jam-pool',
  about: 'A glossy blob of thick jam on the ground with spiral ridges and a rolled rim.',
  params: { swirl: 0.6, wobble: 0.8, gloss: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float th = atan(uv.y, uv.x);
  float R = 0.86
    + 0.055 * p_wobble * sin(3.0 * th + PLAY * 6.2831853)
    + 0.028 * p_wobble * sin(5.0 * th - PLAY * 11.0 + 1.3);
  float d = r - R;
  float t = clamp(r / max(R, 0.001), 0.0, 1.0);
  float spin = p_phase;
  // Thick body: rich heart shading to a deeper rolled rim, with slow mottling.
  float mott = vnoise(uv * 4.2 + PLAY * 9.0);
  vec3 paint = mix(c1, c0, (1.0 - 0.72 * t) * (0.78 + 0.22 * mott));
  // Spiral ridges turned by the stirring paddle.
  float arms = sin(3.0 * th + 5.0 * t - spin + PLAY * 6.2831853);
  float ridge = smoothstep(0.2, 0.92, arms);
  float arms2 = sin(3.0 * th - 5.5 * t - 2.0 * spin + 2.1 + PLAY * 3.0);
  float ridge2 = smoothstep(0.55, 0.98, arms2);
  float sheen = clamp(ridge * (0.35 + 0.65 * (1.0 - t)) + ridge2 * 0.35, 0.0, 1.0) * p_swirl;
  paint = mix(paint, c2, sheen * 0.42);
  // Rolled meniscus and glossy lip just inside the edge.
  float lip = smoothstep(0.72, 0.86, t) * (1.0 - smoothstep(0.90, 0.98, t));
  float glint = pow(max(0.0, sin(2.0 * th + 1.1 + 3.0 * t - spin)), 5.0);
  paint = mix(paint, c2, clamp(p_gloss * (lip * (0.22 + 0.38 * glint) + 0.16 * smoothstep(0.86, 0.985, t)), 0.0, 1.0));
  paint = mix(paint, c1, smoothstep(0.92, 1.0, t) * 0.6);
  return vec4(inked(paint, d), fill(d));
}`,
});
