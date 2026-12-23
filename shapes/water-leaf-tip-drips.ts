import { defineShape } from '../core/define.ts';

/** Both ends of the midrib sit on the local axis, at y = ±0.9. */
export const dripLeaf = defineShape({
  name: 'drip-leaf',
  about: 'A curled leaf with a folded blade, branching veins and a pointed drip tip.',
  params: { bend: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float t = clamp(0.5 - uv.y / 1.8, 0.0, 1.0);
  float bow = 4.0 * t * (1.0 - t);
  float x = uv.x * 1.26 - p_bend * bow;
  float w = 0.76 * pow(bow, 0.84) * (1.27 - 0.63 * t);
  float d = max(abs(x) - w, (abs(uv.y) - 0.90) * 2.0);
  float r = abs(x) / max(0.01, w);
  vec3 blade = mix(c1, c0, (x < 0.0 ? 0.92 : 0.52) - 0.28 * r);
  float ribs = abs(fract(4.5*t - abs(x)*(0.85 + 0.32*t) + 0.25) - 0.5);
  float branches = fillw(ribs - 0.066, 0.08) * (1.0 - smoothstep(0.58, 0.94, r));
  float mid = fillw(abs(x) - 0.071 * (1.0 - t), 0.05);
  vec3 col = mix(blade, c2, max(mid, 0.88 * branches));
  return vec4(inked(col, d), fillw(d, 0.42));
}`,
});

export const dripUmbrella = defineShape({
  name: 'drip-umbrella',
  about: 'Three scalloped panels with piped seams over a hooked handle.',
  params: { rise: 0.56 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float q = x / 0.9;
  float arch = p_rise * sqrt(max(0.0, 1.0 - q*q));
  float hem = 0.09 * (1.0 - pow(abs(fract(x / 0.6 + 0.5) * 2.0 - 1.0), 2.0));
  float d = max(x - 0.9, max(hem - uv.y, uv.y - arch));
  float seam = 0.3 * sqrt(max(0.0, 1.0 - pow(abs(max(uv.y, 0.0) / p_rise), 2.0)));
  vec3 panel = mix(c1, c0, x < seam ? 1.0 : 0.28 + 0.42 * uv.y / p_rise);
  panel = mix(panel, c2, 0.8 * max(fillw(abs(x-seam)-0.011, 0.03), fillw(uv.y-hem-0.023, 0.03)));
  float shaft = max(x-0.029, max(-0.61-uv.y, uv.y-p_rise-0.075));
  vec2 h = uv - vec2(-0.116, -0.61);
  float hook = max(abs(length(h)-0.116)-0.036, h.y-0.012);
  float rod = min(shaft, hook);
  vec3 col = d < 0.0 ? panel : mix(c1,c2,0.54);
  float edge = min(rod, d);
  return vec4(inked(col, 2.6 * edge), fillw(edge, 0.13));
}`,
});

export const leafDrop = defineShape({
  name: 'leaf-drop',
  about: 'A hanging drop with a tapered neck, reflected crescent and a glint.',
  params: { pinch: 0.5 },
  glsl: `vec4 shape(vec2 coord) {
  vec2 uv = coord * vec2(1.12, 1.32);
  float y = uv.y + 0.14 * p_pinch;
  float taper = 1.0 - p_pinch * smoothstep(-0.24, 0.94, y) * 0.89;
  float d = length(vec2(uv.x / taper, y * (1.0 - 0.17*p_pinch))) - 0.81;
  float rim = smoothstep(0.40, 0.78, length(uv + vec2(0.12, 0.24)));
  vec3 col = mix(c0, c1, 0.18 + 0.7 * rim);
  float crescent = smoothstep(0.52, 0.70, length(uv - vec2(-0.12, 0.18))) * smoothstep(0.1, 0.64, -y);
  float glint = fillw(length((uv - vec2(-0.23,0.11)) * vec2(1.25,0.88)) - 0.19, 0.24);
  col = mix(col, c2, max(glint, 0.85*crescent));
  return vec4(inked(col, d), fillw(d, 0.38));
}`,
});
