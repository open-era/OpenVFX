import { defineShape } from '../core/define.ts';

export const goalpostTurf = defineShape({
  name: 'goalpost-turf',
  about: 'A mown grass patch with alternating stripes, blade grain and a worn goalmouth.',
  params: { stripes: 7, seed: 0, worn: 1, ox: 0, oy: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // Ground-local coordinates in effect units, with the goal base at the origin.
  vec2 q = uv * SIZE + vec2(p_ox, p_oy);
  vec2 a = abs(uv);
  float rough = vnoise(q * 2.1 + p_seed * 7.0);
  float rim = pow(pow(abs(a.x), 6.0) + pow(abs(a.y), 6.0), 0.1667) - (0.955 + 0.03 * (rough - 0.5));
  float mask = fillw(rim * 1.6, 0.35);
  // Mowing stripes run from the goal line out across the turf: alternating sunlit and mown bands.
  float band = (uv.x + 1.0) * 0.5 * p_stripes + p_seed * 0.37;
  float stripe = smoothstep(-0.2, 0.2, sin(band * 3.14159265));
  float tuft = vnoise(q * 12.0 + p_seed * 3.1);
  float blade = vnoise(vec2(q.x * 24.0, q.y * 8.0) + p_seed * 1.7);
  float fine = vnoise(vec2(q.x * 46.0, q.y * 26.0) - p_seed * 2.3);
  float grain = 0.86 + 0.10 * tuft + 0.09 * blade + 0.04 * fine;
  vec3 lit = mix(c0, c2, 0.14 + 0.22 * blade + 0.10 * smoothstep(0.5, 0.9, tuft)) * grain;
  vec3 dim = mix(c0, c1, 0.46 + 0.12 * tuft) * grain * 0.88;
  vec3 grass = mix(dim, lit, stripe);
  grass = mix(grass, c2, 0.10 * stripe * smoothstep(0.55, 0.95, blade));
  // A scuffed, lighter goalmouth sits just in front of the posts.
  vec2 mouth = (q - vec2(0.0, -0.14)) * vec2(1.0 / 0.78, 1.0 / 0.42);
  float wear = exp(-dot(mouth, mouth)) * p_worn;
  grass = mix(grass, mix(c2, c0, 0.42) * (0.93 + 0.10 * fine), 0.24 * wear);
  grass *= 0.94 + 0.08 * smoothstep(0.2, 0.9, uv.x);
  return vec4(inked(grass, rim * 2.4), mask);
}`,
});

export const goalpostShadow = defineShape({
  name: 'goalpost-shadow',
  about: 'A soft-edged goal-frame shadow lying on the ground: two post legs and a crossbar band whose far end stretches with the reach.',
  params: { halfSpan: 0.82, reach: 2, slant: 0.42, width: 0.15, cx: 0, cy: 0, depth: 0.82, soft: 0.05, seed: 0 },
  glsl: `float postSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE + vec2(p_cx, p_cy);
  vec2 dir = vec2(cos(p_slant), -sin(p_slant));
  vec2 l0 = vec2(-p_halfSpan, 0.0);
  vec2 r0 = vec2(p_halfSpan, 0.0);
  vec2 l1 = l0 + dir * p_reach;
  vec2 r1 = r0 + dir * p_reach;
  float hw = p_width * 0.5 * 1.80;
  float bw = p_width * 0.5 * 2.15;
  float dLeg = min(postSeg(q, l0, l1), postSeg(q, r0, r1)) - hw;
  float dBar = postSeg(q, l1, r1) - bw;
  float d = min(dLeg, dBar);
  float far = clamp(length(q - 0.5 * (l1 + l0)) / max(p_reach, 0.3), 0.0, 1.0);
  float soft = p_soft * (0.75 + 0.5 * far);
  float crisp = fillw(d, 0.35);
  float pen = 1.0 - smoothstep(-soft, soft, d);
  float cover = mix(crisp, pen, clamp((EDGE - 0.2) / 0.55, 0.0, 1.0));
  float grain = vnoise(q * 24.0 + p_seed * 5.0);
  vec3 shade = mix(c0, c1, clamp(0.35 * (1.0 - cover) + 0.22 * (1.0 - grain), 0.0, 1.0));
  shade *= 0.90 + 0.14 * grain;
  float alpha = cover * (EDGE > 0.2 ? p_depth * (0.88 + 0.12 * grain) : 1.0);
  return vec4(shade, alpha);
}`,
});
