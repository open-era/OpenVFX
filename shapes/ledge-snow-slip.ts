import { defineShape } from '../core/define.ts';

/** A bull-nosed concrete ledge segment: a rounded bar with a weathered grain and a lit crown. */
export const ledgeSlab = defineShape({
  name: 'ledge-slab',
  about: 'A rounded concrete beam seen from the side with a sunlit crown, pitted grain and chips.',
  params: { gloss: 1, grain: 1, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = 0.46;
  vec2 q = abs(uv) - vec2(0.92 - r, 0.92 - r);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
  float n1 = vnoise(uv * vec2(22.0, 11.0) + vec2(p_seed * 17.0 + SEED * 9.0, PLAY * 5.0));
  float n2 = vnoise(uv * vec2(58.0, 37.0) + p_seed * 23.0 + SEED * 5.0);
  float speck = mix(n1, n2, 0.45) * p_grain;
  float crown = smoothstep(-0.35, 0.82, uv.y);
  float shade = 0.32 + 0.3 * speck + 0.38 * crown * p_gloss;
  vec3 paint = mix(c1, c0, clamp(shade, 0.0, 1.0));
  paint = mix(paint, c2, smoothstep(0.7, 0.98, crown) * 0.32 * p_gloss);
  paint = mix(paint, c1, smoothstep(0.78, 0.95, n2) * 0.36);
  return vec4(inked(paint, d), fill(d));
}`,
});

/** A lumpy splash of fallen snow lying on the floor: bright crown, scattered crumbs. */
export const snowSplat = defineShape({
  name: 'snow-splat',
  about: 'A lumpy landing patch of snow with a sunlit dome and crumbly rim.',
  params: { radius: 0.76, lump: 0.52 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float r = length(uv);
  float wob = 0.1 * sin(3.0 * ang + PLAY * 6.2832) + 0.07 * sin(5.0 * ang - SEED * 6.2832)
    + 0.22 * (vnoise(uv * 2.7 + vec2(SEED * 13.0, PLAY * 7.0)) - 0.5);
  float edge = p_radius + p_lump * wob;
  float d = r - edge;
  float grain = vnoise(uv * 9.0 + SEED * 5.0);
  float dome = clamp(1.0 - r / max(edge, 0.01), 0.0, 1.0);
  float shade = 0.22 + 0.4 * grain + 0.4 * dome;
  vec3 paint = mix(c1, c0, clamp(shade, 0.0, 1.0));
  paint = mix(paint, c2, smoothstep(0.56, 0.88, grain) * (0.28 + 0.5 * dome));
  float crumb = smoothstep(0.76, 0.94, hash21(floor(uv * 13.0) + 17.0)) * smoothstep(-0.2, 0.04, d);
 paint = mix(paint, c0, crumb * 0.4);
  return vec4(inked(paint, d), fill(d));
}`,
});
