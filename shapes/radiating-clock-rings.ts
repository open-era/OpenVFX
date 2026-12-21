import { defineShape } from '../core/define.ts';

export const clockBezel = defineShape({
  name: 'radiating-clock-bezel',
  about: 'A round clock bezel with a raised outer lip, a bevelled highlight and an inner rim that brightens on the tick.',
  params: { weight: 1, beat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float band = max(abs(r - 0.856) - 0.050 * p_weight, r - 0.942);
  float lip = abs(r - 0.918) - max(0.012 * p_weight, PIXEL * 0.5);
  float inner = abs(r - 0.796) - max(0.012 * p_weight, PIXEL * 0.5);
  float d = min(min(band, lip), inner);
  float hi = (1.0 - smoothstep(0.806, 0.846, r)) * smoothstep(0.790, 0.806, r);
  float glint = pow(abs(cos(a * 0.5 - 0.8 + PLAY * 6.2831853)), 3.0) * 0.3;
  vec3 rgb = mix(c0, c1, smoothstep(0.79, 0.93, r));
  rgb = mix(rgb, c2, clamp(hi * (0.60 + 0.40 * p_beat) + glint * (0.35 + 0.4 * p_beat) + p_beat * 0.18, 0.0, 1.0));
  float shapeA = fillw(d, 0.16);
  if (EDGE > 0.2) shapeA = max(shapeA, EDGE * (0.12 + 0.30 * p_beat) * halo(abs(r - 0.858), 0.072));
  return vec4(inked(rgb, d * 2.4), shapeA);
}`,
});

export const clockFace = defineShape({
  name: 'radiating-clock-face',
  about: 'A round clock face with twelve hour batons and a soft centre that brightens on every tick.',
  params: { beat: 0, weight: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float cell = a / 6.2831853 * 12.0;
  float idx = floor(cell + 0.5);
  float off = abs(cell - idx) / 12.0 * 6.2831853;
  float major = 1.0 - step(0.11, abs(fract(idx / 3.0 + 0.5) - 0.5) * 3.0);
  float rMin = mix(0.600, 0.540, major);
  float wT = max(mix(0.019, 0.034, major) * p_weight, PIXEL * 0.65);
  float baton = max(max(rMin - r, r - 0.722), r * off - wT);
  float ring = abs(r - 0.530) - max(0.008 * p_weight, PIXEL * 0.55);
  float face = r - 0.775;
  float d = min(face, min(baton, ring));
  float depth = smoothstep(0.0, 0.775, r);
  vec3 base = mix(c0, c1, depth);
  if (EDGE > 0.2) base *= 0.52;
  float centre = 1.0 - smoothstep(0.0, 0.64, r);
  float lift = clamp((0.10 + 0.88 * p_beat) * (0.86 * centre + 0.14), 0.0, 1.0);
  vec3 rgb = mix(base, c2, lift);
  rgb = mix(rgb, c0, 0.14 * smoothstep(0.58, 0.775, r));
  vec3 mark = mix(mix(c0, c2, 0.35), c2, 0.25 + 0.55 * p_beat);
  float onMark = max(step(baton, 0.0), step(ring, 0.0)) * step(face, 0.0);
  rgb = mix(rgb, mark, onMark);
  float shapeA = fillw(d, 0.14);
  return vec4(inked(rgb, d * 2.2), shapeA);
}`,
});

export const clockHands = defineShape({
  name: 'radiating-clock-hands',
  about: 'Tapered hour and minute hands pinned to a jewelled hub.',
  params: { hour: -0.9, minute: 1.0, length: 0.86, weight: 1, beat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 am = vec2(sin(p_minute), cos(p_minute));
  vec2 ah = vec2(sin(p_hour), cos(p_hour));
  float lm = 0.62 * p_length;
  float lh = 0.42 * p_length;
  float hm = dot(uv, am);
  float km = dot(uv, vec2(am.y, -am.x));
  float wm = max(0.052 * p_weight * (1.0 - 0.62 * clamp(hm / lm, 0.0, 1.0)), PIXEL * 0.55);
  float tail = 0.088 * p_weight;
  float minuteD = max(abs(km) - wm, max(-tail - hm, hm - lm));
  float hh = dot(uv, ah);
  float kh = dot(uv, vec2(ah.y, -ah.x));
  float wh = max(0.072 * p_weight * (1.0 - 0.54 * clamp(hh / lh, 0.0, 1.0)), PIXEL * 0.55);
  float hourD = max(abs(kh) - wh, max(-tail - hh, hh - lh));
  float r = length(uv);
  float hub = r - 0.105 * p_weight;
  float jewel = r - 0.052 * p_weight;
  float d = min(min(minuteD, hourD), hub);
  vec3 rgb = minuteD < hourD ? c0 : c1;
  float tipM = smoothstep(0.80, 1.0, clamp(hm / lm, 0.0, 1.0));
  float tipH = smoothstep(0.80, 1.0, clamp(hh / lh, 0.0, 1.0));
  rgb = mix(rgb, c2, max(tipM, tipH) * (0.35 + 0.5 * p_beat));
  if (hub < min(minuteD, hourD)) rgb = mix(c1, c2, (1.0 - smoothstep(0.052 * p_weight, 0.105 * p_weight, r)) * 0.75 + 0.2);
  if (jewel < 0.0) rgb = mix(c0, c2, 0.35 + 0.65 * p_beat);
  float shapeA = fillw(d, 0.16);
  if (EDGE > 0.2) shapeA = max(shapeA, EDGE * 0.45 * p_beat * halo(r, 0.13));
  return vec4(inked(rgb, d * 2.6), shapeA);
}`,
});

export const clockHalo = defineShape({
  name: 'radiating-clock-halo',
  about: 'A soft pool of light spilling from behind the dial, swelling bright on each tick.',
  params: { radius: 0.98, strength: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float q = clamp((p_radius - r) / 0.30, 0.0, 1.0);
  if (EDGE <= 0.2) {
    float band = abs(r - p_radius * 0.885) - max(0.048 * p_strength, PIXEL * 0.8);
    return vec4(inked(c2, band * 1.5), fillw(band, 0.2));
  }
  float glow = smoothstep(0.0, 0.62, q);
  vec3 rgb = mix(c0, c1, smoothstep(0.10, 0.60, q));
  rgb = mix(rgb, c2, smoothstep(0.55, 0.95, q));
  return vec4(rgb, min(1.0, glow * glow * p_strength));
}`,
});

export const clockWave = defineShape({
  name: 'radiating-clock-wave',
  about: 'A soft concentric wave with a bright crest and a wide fading tail.',
  params: { radius: 0.4, width: 0.03, tail: 0.08, fade: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - p_radius;
  float w = max(p_width, 1e-4);
  if (EDGE <= 0.2) {
    float tailK = clamp(p_tail / w, 0.0, 6.0);
    float width = max(w * (0.55 + 0.45 * p_fade) * (1.05 + 0.10 * tailK), PIXEL * 1.35);
    float band = abs(d) - width;
    float cut = max(band, (0.14 - p_fade) * 0.2);
    vec3 rgb = mix(c0, c1, smoothstep(-width, 0.0, d) * 0.45);
    rgb = mix(rgb, c2, smoothstep(0.0, width, d) * 0.5);
    return vec4(rgb, fillw(cut, 0.22));
  }
  float x = abs(d) / w;
  float bell = max(0.0, 1.0 - x);
  bell = bell * bell * (3.0 - 2.0 * bell);
  float back = d < 0.0 ? halo(-d, max(p_tail, 1e-4)) : 0.0;
  float a = max(bell, back * 0.55) * p_fade;
  vec3 rgb = mix(c0, c1, bell);
  rgb = mix(rgb, c2, smoothstep(0.0, 1.0, clamp(d / w, 0.0, 1.0)) * bell);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}`,
});
