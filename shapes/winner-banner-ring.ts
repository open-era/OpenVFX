import { defineShape } from '../core/index.ts';

// A wide swallowtail cloth banner that rolls open from its middle, with pleated folds, stitched trim and a hem.
export const winnerBanner = defineShape({
  name: 'winner-banner',
  about: 'A swallowtail cloth banner with pleated folds, stitched trim and a bright rolled hem as it opens.',
  params: { open: 1, wave: 0, amp: 0.1, folds: 5, notch: 0.2, trim: 0.052 },
  glsl: `vec4 shape(vec2 uv) {
  float h = 0.5;
  float reach = 0.965 * p_open;
  float y = uv.y - p_amp * uv.x * uv.x * sin(p_wave + 2.4 * uv.x);
  float notch = p_notch * smoothstep(0.3, 0.86, p_open);
  float edge = reach - notch * max(0.0, 1.0 - abs(y) / h);
  float ins = min(h - abs(y), edge - abs(uv.x));
  float d = -ins;
  float ridge = 3.14159 * p_folds * (uv.x + 0.06 * sin(7.0 * y + p_wave));
  float turn = 0.5 + 0.5 * cos(ridge);
  float shade = clamp(0.12 + 0.8 * turn + 0.12 * cos(2.0 * ridge - 1.1), 0.0, 1.0);
  vec3 silk = mix(c1, c0, shade) * (0.72 + 0.28 * turn);
  float trim = min(abs(ins - p_trim) - 0.02, abs(ins - p_trim * 2.2) - 0.008);
  silk = mix(silk, c2, fillw(trim, 0.06));
  // The unfurling ends show a bright rolled hem while the cloth is still opening.
  float hem = smoothstep(0.88, 0.99, abs(uv.x) / max(reach, 0.004)) * (1.0 - smoothstep(0.955, 0.99, p_open));
  silk = mix(silk, c2, 0.62 * hem);
  return vec4(inked(silk, d * 0.85), fillw(d, 0.24));
}`,
});

// A pleated rosette medallion seated on the banner's middle, with a recessed disc and a raised five-point star.
export const bannerMedal = defineShape({
  name: 'banner-medal',
  about: 'A pleated rosette medallion with a recessed disc, rim ring and raised five-point star.',
  params: { star: 0.52, pleats: 16, spin: 0, rim: 0.36, core: 0.66 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float pleat = 0.5 + 0.5 * cos(a * p_pleats + p_spin);
  float outer = p_core + 0.075 * pleat;
  float dOuter = r - outer;
  float dDisc = r - p_rim;
  float ringD = abs(r - (p_rim + 0.05)) - 0.02;
  float sa = a + 1.5707963;
  float lobe = pow(abs(cos(2.5 * sa)), 1.35);
  float starR = p_star * (0.4 + 0.6 * lobe);
  float dStar = r - starR;
  vec3 col = mix(c0 * (0.62 + 0.38 * pleat), c2, 0.42 * pleat * pleat);
  col = mix(col, c1, fillw(dDisc, 0.14));
  col = mix(col, c2, fillw(ringD, 0.06));
  col = mix(col, c2, fillw(dStar, 0.1));
  // A thin shadow beside the star's edge lifts it off the disc.
  col *= 1.0 - 0.22 * fillw(abs(dStar - 0.026) - 0.012, 0.05) * step(0.0, dStar);
  return vec4(inked(col, dOuter * 1.1), fillw(dOuter, 0.2));
}`,
});

// A twisted ribbon hoop seen in perspective: the near arc is wider and brighter than the far arc.
export const wreathHoop = defineShape({
  name: 'wreath-hoop',
  about: 'A twisted tinsel hoop seen in perspective, its near arc wider and brighter than its far arc.',
  params: { squash: 0.85, spin: 0, thick: 0.085, bands: 9, radius: 0.72 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 e = vec2(uv.x, uv.y / max(p_squash, 0.25));
  float r = length(e);
  float a = atan(e.y, e.x);
  float front = (1.0 - smoothstep(-0.4, 0.3, e.y));
  float tw = a * p_bands + p_spin;
  float face = 0.45 + 0.55 * abs(cos(tw));
  float hw = p_thick * (0.7 + 0.36 * front) * (0.45 + 0.75 * face);
  float d = abs(r - p_radius) - hw;
  vec3 band = mix(c1, c0, 0.3 + 0.7 * face);
  band = mix(band, c2, 0.62 * fillw(abs(r - p_radius) - hw * 0.25, 0.06));
  band *= 0.7 + 0.3 * front;
  float glow = EDGE * 0.3 * halo(max(abs(r - p_radius) - hw, 0.0), hw * 1.5);
  return vec4(inked(band, d * 1.3), max(fillw(d, 0.13), glow));
}`,
});
