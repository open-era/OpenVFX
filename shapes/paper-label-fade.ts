import { defineShape } from '../core/define.ts';

export const tagStock = defineShape({
  name: 'label-stock',
  about: 'Fibre paper with clipped shoulders, a reinforced end and a torn ticket edge.',
  params: { height: 0.39, hole: 0.063, stub: 0.36, teeth: 13, grain: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float y = abs(uv.y);
  float tooth = abs(fract(uv.y * p_teeth / (2.0 * p_height) + 0.5) - 0.5);
  float d = max(y - p_height, max(-uv.x - 0.8, uv.x - 0.946 + 0.055 * tooth));
  d = max(d, (y - uv.x - 0.8 - p_height * 0.45) * 0.707);
  float eye = length(uv + vec2(0.57, 0.0));
  d = max(d, p_hole - eye);
  float fiber = vnoise(uv * vec2(30.0, 106.0) + p_grain * 17.0);
  float crease = abs(uv.x + uv.y * 0.18 - 0.65);
  float tint = 0.13 + 0.17 * fiber + 0.055 * uv.y / p_height + 0.12 * halo(crease, 0.018);
  vec3 face = mix(c1, c0, tint);
  float trim = max(y - p_height * 0.85, uv.x - 0.881);
  face = mix(face, c0, 0.86 * fillw(-trim, 0.065));
  face = mix(face, c2, fillw(uv.x + p_stub, 0.12));
  face = mix(face, c0, fillw(eye - p_hole - 0.051, 0.08));
  face = mix(face, c1, 0.55 * fillw(uv.y + p_height - 0.016, 0.035));
  return vec4(inked(face, d * 1.8), fillw(d, 0.18));
}`,
});

export const tagRuling = defineShape({
  name: 'label-ruling',
  about: 'Two printed rules, a perforated seam and a short run of registration bars.',
  params: { height: 0.39, stub: 0.36, bars: 16, weight: 0.013, offset: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float span = max(-p_stub + 0.065 - uv.x, uv.x - 0.845);
  float line = max(span, abs(abs(uv.y) - 0.74 * p_height) - p_weight);
  float h = uv.y / p_height;
  float seam = max(abs(uv.x + p_stub) - p_weight, abs(fract(h * 4.0 + 0.5) - 0.5) - 0.265);
  seam = max(seam, abs(h) - 0.87);
  float band = (uv.x - 0.48) * p_bars / 0.36;
  float bar = abs(fract(band) - 0.5) - (0.16 + 0.22 * hash21(vec2(floor(band), p_offset)));
  bar = max(bar * 0.36 / p_bars, max(abs(uv.x - 0.66) - 0.18, abs(h + 0.74) * p_height - 0.053));
  float notch = max(abs(uv.x - 0.66) - 0.21, h);
  line = max(line, -notch);
  float d = min(seam, min(line, bar));
  return vec4(mix(c0, c1, step(0.0, h)), fillw(d, 0.038));
}`,
});

export const tagCord = defineShape({
  name: 'label-cord',
  about: 'A twisted loop of twine pulled through the hole in the paper.',
  params: { hole: 0.063, bend: 0.15, weight: 0.017 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.753, -0.5 * p_bend);
  q.y += q.x * p_bend / 0.38;
  float loopD = (length(q * vec2(0.46, 1.0)) - 0.087);
  float d = abs(loopD) - p_weight;
  d = max(d, uv.x + 0.57 - p_hole * 0.36);
  float plies = 0.5 + 0.5 * sin(157.0 * uv.x + 39.0 * uv.y);
  return vec4(inked(mix(c0, c1, plies * 0.64), d * 4.0), fillw(d, 0.065));
}`,
});
