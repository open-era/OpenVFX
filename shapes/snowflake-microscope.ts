import { defineShape } from '../core/define.ts';

// Fold the six sectors onto one half-arm. The major and minor veins share
// a coordinate system so a change in magnification never moves a junction.
export const dendriteSlide = defineShape({
  name: 'dendrite-slide',
  about: 'Six bevelled ice spines with nested, sixty-degree side branches and a pierced hexagonal seed.',
  params: { thickness: 0.045, spread: 1, detail: 1, levels: 4, focus: 1, shutter: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  vec2 axis = vec2(0.5, 0.8660254);
  if (q.y > 0.5773503 * q.x) q = vec2(dot(q, axis), abs(dot(q, vec2(-axis.y, axis.x))));
  float x = q.x;
  float y = q.y;
  float w = max(p_thickness, PIXEL * 0.64);
  float shaft = max(y - w * (1.18 - x * 0.62), x + y * 0.58 - 0.94);
  float seed = max(x, dot(q, axis));
  float d = min(shaft, abs(seed - 0.154) - w * 0.72);
  d = max(d, 0.091 - seed);
  float small = 1.0;
  for (int i = 0; i < 5; ++i) {
    float f = float(i) / (p_levels - 1.0);
    float root = 0.303 + f * 0.467;
    float len = p_spread * (0.237 + 0.079 * sin(f * 3.141593) - 0.113 * f);
    vec2 v = q - vec2(root, 0.0);
    vec2 b = vec2(dot(v, axis), dot(v, vec2(axis.y, -axis.x)));
    float width = w * (0.79 - 0.24 * f) * (1.0 - 0.22 * smoothstep(3.0, 5.0, p_levels));
    float bar = max(abs(b.y) - width, max(-b.x, b.x - len + abs(b.y) * 0.58));
    vec2 twig = vec2(b.x - len * 0.54, abs(b.y));
    float tip = dot(twig, axis);
    float fork = max(abs(dot(twig, vec2(axis.y, -axis.x))) - max(w * 0.34, PIXEL * 0.5),
                     max(-tip, tip - len * 0.39 * p_detail));
    if (float(i) < p_levels) {
      d = min(d, bar);
      small = min(small, fork);
    }
  }
  d = min(d, small);
  float ridge = smoothstep(-0.68 * w, -0.1 * w, d);
  float glint = 1.0 - smoothstep(0.0, 0.115, abs(length(uv) - p_focus));
  vec3 ice = mix(c0, c1, ridge * 0.91);
  ice = mix(ice, c2, max(glint, 1.0 - smoothstep(0.0, 0.3 * w, abs(y - w * 0.25))));
  float cut = max(d, length(uv + vec2(0.0, 1.25)) - (1.25 + p_shutter));
  float cover = fillw(cut, 0.052);
  return vec4(inked(ice, cut * 6.0), max(cover, EDGE * 0.24 * halo(max(cut, 0.0), 0.045)));
}`,
});

export const slideOcular = defineShape({
  name: 'slide-ocular',
  about: 'A fixed eyepiece rim with paired glass reflections and four graduated scales.',
  params: { ticks: 8, weight: 0.019, opening: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 q = abs(uv);
  float a = atan(min(q.x, q.y), max(max(q.x, q.y), 0.0001));
  float w = max(p_weight, PIXEL * 0.54);
  float rim = abs(r - 0.922) - w;
  float notch = abs(a - 0.39) - 0.048;
  float lip = max(abs(r - 0.96) - 0.57 * w, abs(a - 0.58) - 0.14);
  float d = min(max(rim, -notch), lip);
  float stepAngle = 1.5707963 / p_ticks;
  float tick = floor(a / stepAngle + 0.5);
  float depth = tick < 0.5 ? 0.121 : mix(0.074, 0.042, mod(tick, 2.0));
  float etched = max(abs(a - tick * stepAngle) * r - w * 0.83, abs(r - 0.897 + 0.5 * depth) - 0.5 * depth);
  d = min(d, etched);
  d = max(d, a - p_opening);
  vec3 glass = mix(c0, c1, smoothstep(-0.7, 0.75, uv.y - uv.x * 0.51));
  return vec4(mix(glass, c2, 1.0 - smoothstep(0.0, 0.008, min(etched, lip))), fillw(d, 0.025));
}`,
});

export const slideFacet = defineShape({
  name: 'slide-facet',
  about: 'A cut diamond at each arm tip with a travelling reflection.',
  params: { shine: 0.5, shutter: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float x = max(q.x, dot(q, vec2(0.5, 0.8660254)));
  float y = abs(0.8660254 * q.x - 0.5 * q.y);
  if (q.x == x) y = q.y;
  float d = max(abs(x - 0.872) * 0.65 + y - max(0.057, 0.68 * PIXEL), length(uv + vec2(0.0, 1.25)) - (1.25 + p_shutter));
  vec3 ice = mix(c0, c1, smoothstep(0.866, 0.879, x));
  return vec4(mix(ice, c2, p_shine), fillw(d, 0.048));
}`,
});
