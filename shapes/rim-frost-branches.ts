import { defineShape } from '../core/define.ts';

// A branching frost crystal fern: a curving spine with paired barbed forks, grown from the rim outward.
export const rimFern = defineShape({
  name: 'rim-branch-fern',
  about: 'A branching ice crystal fern: a curving spine with forked barbs and bright faceted crystal tips.',
  params: { lean: 0.24, spread: 1, weight: 1, growth: 1, shine: 0.7, seed: 0.5 },
  glsl: `float frostBarb(vec2 q, vec2 a, vec2 b, float w) {
  vec2 ab = b - a;
  float t = clamp(dot(q - a, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
  return length(q - a - ab * t) - w * (1.0 - 0.88 * t);
}
vec4 shape(vec2 uv) {
  float w = 0.152 * p_weight;
  vec2 p0 = vec2(0.0, -0.72);
  vec2 p1 = vec2(p_lean * 0.22, 0.06);
  vec2 p2 = vec2(p_lean * 0.80, 0.94);
  float d = min(frostBarb(uv, p0, p1, w), frostBarb(uv, p1, p2, w * 0.84));
  for (int i = 0; i < 4; i++) {
    float j = float(i);
    float t = 0.26 + 0.16 * j;
    vec2 root = vec2(p_lean * t * t, -0.72 + 1.66 * t);
    float grow = clamp((p_growth - (0.10 + 0.17 * j)) / 0.42, 0.0, 1.0);
    grow = grow * grow * (3.0 - 2.0 * grow);
    float len = (0.56 - 0.078 * j) * p_spread * grow;
    float ang = 0.66 - 0.05 * j;
    for (int s = 0; s < 2; s++) {
      float side = s == 0 ? -1.0 : 1.0;
      float wob = 1.0 + 0.18 * (side * (p_seed - 0.5) * 2.0) * (0.4 + 0.6 * j / 3.0);
      vec2 dir = vec2(side * cos(ang), sin(ang));
      vec2 tip = root + dir * len * wob;
      if (grow > 0.02) {
        float bw = w * (0.70 - 0.07 * j) * (0.44 + 0.56 * grow);
        d = min(d, frostBarb(uv, root, tip, bw));
        vec2 joint = mix(root, tip, 0.56);
        vec2 forkTip = joint + vec2(side * cos(ang - 0.55), sin(ang - 0.55)) * len * 0.46 * wob;
        d = min(d, frostBarb(uv, joint, forkTip, bw * 0.62));
      }
    }
  }
  float q = clamp((uv.y + 0.72) / 1.66, 0.0, 1.0);
  float spine = p_lean * q * q;
  float glint = 1.0 - smoothstep(0.0, 0.060 * p_weight, abs(uv.x - spine));
  vec3 ice = mix(c1, c0, smoothstep(-0.11, 0.03, d));
  ice = mix(ice, c2, p_shine * glint * 0.62);
  ice = mix(ice, c2, 0.55 * smoothstep(0.58, 0.96, q) + 0.30 * smoothstep(-0.06, 0.0, d));
  return vec4(inked(ice, d * 2.6), fillw(d, 0.16));
}`,
});

// Rime creeping across the floor from the foot of the rim, with branching frost veins radiating out.
export const rimFrostPatch = defineShape({
  name: 'rim-frost-patch',
  about: 'A patch of rime creeping over the floor from the foot of the rim, with branching frost veins.',
  params: { spread: 1, melt: 0, weight: 1, seed: 0.5 },
  glsl: `float frostSeg(vec2 q, vec2 a, vec2 b, float w) {
  vec2 ab = b - a;
  float t = clamp(dot(q - a, ab) / max(dot(ab, ab), 0.0001), 0.0, 1.0);
  return length(q - a - ab * t) - w * (1.0 - 0.8 * t);
}
vec4 shape(vec2 uv) {
  float rad = 0.86 * p_spread * (1.0 - p_melt);
  if (rad < 0.012) return vec4(0.0);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float lobes = 0.62 + 0.38 * vnoise(vec2(ang * 2.8 + p_seed * 7.0, p_seed * 3.0));
  float edge = rad * lobes;
  float grain = vnoise(uv * 13.0 + p_seed * 9.0);
  float d = r - edge - 0.06 * (grain - 0.5);
  float vein = 1.0;
  for (int i = 0; i < 5; i++) {
    float a = (float(i) + p_seed * 1.7) * 1.2566;
    float len = rad * (0.58 + 0.34 * hash21(vec2(float(i) + 1.0, p_seed * 5.0)));
    vec2 root = vec2(cos(a), sin(a)) * 0.10;
    vec2 mid = vec2(cos(a + 0.20), sin(a + 0.20)) * len * 0.56;
    vec2 tip = vec2(cos(a - 0.10), sin(a - 0.10)) * len;
    vein = min(vein, frostSeg(uv, root, mid, 0.026 * p_weight));
    vein = min(vein, frostSeg(uv, mid, tip, 0.021 * p_weight));
    vec2 fork = vec2(cos(a + 0.82), sin(a + 0.82)) * len * 0.70;
    vein = min(vein, frostSeg(uv, mid, fork, 0.017 * p_weight));
  }
  float body = fillw(d, 0.85);
  float veg = fillw(vein, 0.12);
  vec3 rgb = mix(c1, c0, 0.30 + 0.44 * grain + 0.26 * (1.0 - r / max(rad, 0.01)));
  rgb = mix(rgb, c2, 0.22 * (1.0 - smoothstep(-0.14, -0.02, d)));
  rgb = mix(rgb, c2, 0.82 * veg);
  return vec4(inked(rgb, d * 1.8), body);
}`,
});

// Flat-view fallback of the round rim (and of its frost crust): a solid shaded hoop in screen space.
export const rimRing = defineShape({
  name: 'rim-ring-solid',
  about: 'Flat view of the round steel rim, and of the frost crust that hides it.',
  params: { inner: 0.84, outer: 0.95, frost: 0, cover: 1, seed: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float mid = (p_inner + p_outer) * 0.5;
  float halfw = (p_outer - p_inner) * 0.5;
  float t = (r - mid) / max(halfw, 0.001);
  float crust = vnoise(vec2(ang * 9.0 + p_seed * 11.0, r * 7.0 + p_seed));
  float edge = halfw * (1.0 + (0.20 + 0.35 * crust) * p_frost);
  float d = abs(r - mid) - edge;
  float gate = p_frost > 0.01 ? smoothstep(0.0, 0.35, p_cover * 1.35 - crust * 0.55) : 1.0;
  float shade = clamp(0.5 - 0.5 * t, 0.0, 1.0);
  float spec = 1.0 - smoothstep(0.0, 0.36, abs(t + 0.35));
  vec3 steel = mix(c1, c0, shade);
  steel = mix(steel, c2, spec * 0.75);
  vec3 ice = mix(c1, c0, 0.35 + 0.4 * crust);
  ice = mix(ice, c2, 0.55 * smoothstep(0.55, 0.95, crust) + 0.45 * (1.0 - smoothstep(0.0, 0.22, abs(t + 0.2))));
  vec3 rgb = mix(steel, ice, clamp(p_frost, 0.0, 1.0));
  return vec4(inked(rgb, d * 2.2), fillw(d, 0.30) * gate);
}`,
});
