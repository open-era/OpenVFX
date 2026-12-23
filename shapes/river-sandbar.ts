import { defineShape } from '../core/define.ts';

/**
 * A river sandbar deposit: an organic lens of piled sand, narrower at its crest (north) and lobed at its foot,
 * with terraced slip bands, scattered coarse grains and a wet lower edge sitting at the waterline.
 * c0 is the lit sand, c1 the shaded and wet sand, c2 the crest and grain highlights.
 */
export const sandbar = defineShape({
  name: 'sandbar',
  about: 'A lens-shaped sandbar deposit with a wet south foot, terraced slip bands and a lit crest.',
  params: { grain: 0.055, facet: 0, strata: 0.7, wet: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  // Lens footprint: narrower toward the crest (north), with a low spit sliding out at the upstream foot.
  float narrow = 0.16 * smoothstep(-0.45, 0.92, uv.y);
  float lobe = 0.035 * sin(uv.x * 4.4 + p_facet) + 0.025 * (vnoise(vec2(uv.x * 2.6 + p_facet, uv.y * 2.2)) - 0.5);
  float rx = 0.84 - narrow + lobe;
  float ry = 0.88 + 0.03 * sin(uv.x * 2.3 + p_facet * 1.7);
  vec2 c = vec2((uv.x - 0.08 * uv.y) / rx, (uv.y + 0.02) / ry);
  float r = length(c);
  float spit = exp(-pow(abs((uv.x + 0.42) / 0.26), 2.0) - pow(abs((uv.y + 0.22) / 0.34), 2.0));
  vec2 world = uv * SIZE;
  vec2 cells = world / p_grain + vec2(floor(PLAY * 17.0), p_facet);
  float grit = hash21(floor(cells));
  float d = (r - 1.0 - 0.08 * spit) * 0.86 + (grit - 0.5) * p_grain * 0.42;

  // Lit north face, crest ridge and a wet foot along the south waterline.
  float north = smoothstep(-0.85, 0.72, uv.y + 0.15 * uv.x);
  float wet = (1.0 - smoothstep(-0.88, -0.16, uv.y)) * p_wet;
  float ridge = exp(-pow(abs((uv.y - 0.50 - 0.08 * cos(uv.x * 2.4 + p_facet)) / 0.22), 2.0));
  // Slip terraces wrap the foot, broken under the crest.
  float bands = sin((r * 6.2 + 0.35 * sin(uv.x * 3.2 + p_facet)) * 3.4 + p_facet);
  float terrace = smoothstep(0.30, 0.92, bands) * (0.32 + 0.68 * (1.0 - ridge)) * (1.0 - 0.45 * wet) * p_strata;
  float shade = clamp(0.05 + 0.50 * (1.0 - north) + 0.74 * wet + 0.34 * terrace, 0.0, 1.0);
  vec3 sand = mix(c0, c1, shade);
  sand = mix(sand, c0, 0.5 * ridge);
  // Waterline lap: a crisp wet rim c2 where the river meets the foot.
  sand = mix(sand, c2, 0.42 * (1.0 - smoothstep(-0.88, -0.70, uv.y)));
  // Coarse grains scattered over the body, a few of them glinting in c2.
  vec2 seed = fract(cells) - vec2(0.30 + 0.40 * grit, 0.5);
  float speck = (1.0 - smoothstep(0.10, 0.30, length(seed))) * smoothstep(0.55, 0.90, abs(grit - 0.5) * 2.0);
  sand = mix(sand, grit > 0.78 ? c2 : c1, 0.55 * speck);
  return vec4(inked(sand, d * 1.5), fillw(d, 0.22));
}`,
});
