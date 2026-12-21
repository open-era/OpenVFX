import { defineShape } from '../core/define.ts';

export const toggleRail = defineShape({
  name: 'toggle-slide-rail',
  about: 'A recessed capsule with an active fill that follows the thumb and a hollow off indicator.',
  params: { span: 1, slide: -1, rim: 0.12, cap: 0.7, lit: 0, shadow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(1.18 + p_span, 1.18);
  float d = length(vec2(max(abs(q.x) - p_span, 0.0), q.y)) - 0.96;
  float well = d + p_rim;
  float sweep = 1.0 - smoothstep(p_slide - 0.055, p_slide + 0.055, q.x);
  float uncover = smoothstep(-p_span, -p_span + 0.52, p_slide);
  float onSide = mix(sweep * uncover, 1.0, p_lit);
  vec3 bed = mix(c1 * 0.57, c0, onSide) * (0.84 + 0.14 * q.y);
  float offRing = abs(length(q - vec2(p_span, 0.0)) - 0.25) - 0.078;
  vec3 indicator = mix(c0, c2, smoothstep(0.22, 0.55, length(c2) - length(c0)));
  float visibleRing = smoothstep(p_cap + 0.18, p_cap + 0.54, p_span - p_slide);
  bed = mix(bed, indicator, fillw(offRing, 0.18) * visibleRing);
  float shade = length(q - vec2(p_slide + 0.025, -0.081)) - p_cap;
  bed *= 1.0 - p_shadow * 0.56 * (1.0 - smoothstep(-0.04, 0.095, shade));
  vec3 lip = mix(c1 * 0.65, c0, smoothstep(-0.95, 0.9, q.y));
  lip = mix(lip, c2, 0.45 * smoothstep(0.63, 0.96, q.y));
  vec3 paint = mix(lip, bed, fillw(well, 0.35));
  return vec4(inked(paint, d), fillw(d, 0.52));
}`,
});

export const toggleCap = defineShape({
  name: 'toggle-slide-cap',
  about: 'A round enamel thumb with a rolled edge, a moving reflection and a coloured skirt.',
  params: { shine: 0, press: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float d = length(uv) - 0.945;
  vec2 face = uv - vec2(0.0, 0.058 * (1.0 - p_press));
  float r = length(face);
  vec3 skirt = mix(c1 * 0.58, c0, smoothstep(-0.85, 0.6, uv.y));
  vec3 enamel = mix(c0, c2, 0.23 + 0.59 * smoothstep(-0.7, 0.72, face.y - 0.23 * face.x));
  enamel = mix(enamel, c0, 0.52 * smoothstep(0.64, 0.86, r));
  float arc = abs(r - 0.66) - 0.05;
  float glint = smoothstep(0.49, 0.62, dot(face, vec2(sin(p_shine), cos(p_shine))));
  enamel = mix(enamel, c2, glint * fillw(arc, 0.16));
  vec3 paint = mix(skirt, enamel, fillw(r - 0.832, 0.4));
  return vec4(inked(paint, d), fillw(d, 0.52));
}`,
});

export const toggleCheck = defineShape({
  name: 'toggle-slide-check',
  about: 'Two joined round strokes write a check from its short arm to its raised tip.',
  params: { draw: 1, weight: 0.15 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 a = vec2(-0.64, 0.025);
  vec2 b = vec2(-0.19, -0.415);
  vec2 c = vec2(0.67, 0.47);
  vec2 ab = b - a;
  vec2 bc = c - b;
  float s = clamp(dot(uv - a, ab) / dot(ab, ab), 0.0, min(1.0, p_draw * 3.0));
  float t = clamp(dot(uv - b, bc) / dot(bc, bc), 0.0, max(0.0, (p_draw * 3.0 - 1.0) * 0.5));
  float d = length(uv - a - ab * s);
  if (p_draw > 0.33333) d = min(d, length(uv - b - bc * t));
  d -= max(p_weight, min(0.24, PIXEL * 0.83));
  float contrast = abs(length(c0) - 0.85 * length(c2));
  vec3 mark = mix(c1 * 0.54, c0, smoothstep(0.24, 0.48, contrast));
  vec3 paint = mix(c1 * 0.6, mark, fillw(d + 0.032, 0.16));
  return vec4(inked(paint, d * 1.6), fillw(d, 0.35));
}`,
});
