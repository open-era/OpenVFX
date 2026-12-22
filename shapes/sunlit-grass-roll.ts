import { defineShape } from '../core/index.ts';

export const dewBead = defineShape({
  name: 'sunlit-dew-bead',
  about: 'A domed water bead with a turning sky reflection, a focused caustic and a hot sun highlight.',
  params: { gleam: 0.8, roll: 0, stretch: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x / p_stretch, uv.y);
  float r = length(q * vec2(1.0, 1.06));
  float d = r - 0.84;
  float sh = length((q - vec2(0.075, -0.105)) * vec2(1.02, 1.07)) - 0.84;
  float ca = cos(p_roll), sa = sin(p_roll);
  vec2 rq = vec2(q.x * ca - q.y * sa, q.x * sa + q.y * ca);
  float sky = smoothstep(0.02, 0.32, rq.y) * (1.0 - smoothstep(0.48, 0.86, r));
  float rim = smoothstep(0.60, 0.84, r);
  vec3 body = mix(c1 * 0.58, c0, 0.16 + 0.58 * sky);
  body = mix(body, c0, 0.30 * rim * smoothstep(-0.12, 0.55, rq.y));
  float band = (1.0 - smoothstep(0.26, 0.84, r)) * smoothstep(0.02, 0.62, rq.y);
  body *= 1.0 - 0.24 * band;
  float pool = length((q - vec2(0.10, -0.44)) * vec2(0.88, 1.5)) - 0.27;
  float crescent = max(pool, 0.58 - length(q));
  body = mix(body, c2, 0.82 * fillw(crescent, 0.16) * p_gleam);
  body = mix(body, c1 * 0.42, 0.62 * smoothstep(0.58, 0.85, r) * (1.0 - smoothstep(-0.62, 0.12, rq.y)));
  vec2 g = q - vec2(-0.30, 0.31);
  float hi = length(g * vec2(0.76, 1.0)) - (0.10 + 0.075 * p_gleam);
  float hi2 = length(q - vec2(0.19, 0.50)) - (0.04 + 0.03 * p_gleam);
  body = mix(body, c2, fillw(min(hi, hi2), 0.14));
  float speck = length(q - vec2(0.225, -0.10)) - 0.032 * p_gleam;
  body = mix(body, c0, fillw(speck, 0.1) * 0.8);
  vec3 col = mix(c1 * 0.40, inked(body, d), fillw(d, 0.22));
  return vec4(col, fillw(min(d, sh), 0.26));
}`,
});

export const sunGlint = defineShape({
  name: 'sunlit-glint',
  about: 'A warm four-ray sun glint with shorter diagonal rays and a soft crown.',
  params: { width: 0.22, tilt: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ca = cos(p_tilt), sa = sin(p_tilt);
  vec2 q = vec2(uv.x * ca - uv.y * sa, uv.x * sa + uv.y * ca);
  vec2 a = abs(q);
  float l1 = max(a.x, a.y);
  float d1 = max(l1 - 0.94, min(a.x, a.y) - p_width * pow(max(0.0, 1.0 - l1), 3.0));
  vec2 q2 = vec2((q.x + q.y) * 0.70711, (q.y - q.x) * 0.70711);
  vec2 a2 = abs(q2);
  float l2 = max(a2.x, a2.y);
  float d2 = max(l2 - 0.55, min(a2.x, a2.y) - p_width * 0.7 * pow(max(0.0, 1.0 - l2 / 0.55), 2.5));
  float rays = min(d1, d2);
  float core = length(uv) - 0.17;
  float d = min(rays, core);
  float cover = fillw(d, 0.16);
  float aura = halo(length(uv), 0.72);
  if (EDGE > 0.2) cover = max(cover, 0.42 * aura);
  vec3 col = mix(c0, c1, smoothstep(0.08, 0.66, length(uv)) * 0.62);
  col = mix(col, c2, 0.7 * fillw(core, 0.2));
  return vec4(col, cover);
}`,
});

export const landRipple = defineShape({
  name: 'sunlit-land-ripple',
  about: 'A spreading splash ring with broken inner arcs and a short bright crown at the splash.',
  params: { spread: 0, width: 0.12, crown: 1 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 0.00001);
  float sp = p_spread;
  float rad1 = mix(0.20, 0.82, sp);
  float rad2 = mix(0.08, 0.54, sp);
  float w = p_width * (0.35 + 0.65 * (1.0 - sp));
  float gap = mix(0.32, 0.04, sp);
  float m1 = smoothstep(gap, gap + 0.26, abs(sin(ang * 2.0 + 0.7)));
  float m2 = smoothstep(gap + 0.10, gap + 0.36, abs(sin(ang * 3.0 + 2.1)));
  float ringOuter = stroke(r - rad1, w) * m1;
  float ringInner = stroke(r - rad2, w * 0.72) * m2;
  float crownR = mix(0.26, 0.06, smoothstep(0.0, 0.55, sp));
  float crown = fillw(r - crownR, 0.25) * p_crown * (1.0 - smoothstep(0.12, 0.6, sp));
  float cover = max(max(ringOuter, ringInner), crown);
  if (EDGE > 0.2) {
    float near = min(abs(r - rad1), abs(r - rad2));
    cover = max(cover, 0.34 * halo(near, 0.2) * max(m1, m2));
  }
  vec3 col = mix(c0, c2, ringOuter * (1.0 - smoothstep(0.3, 0.95, r)) * 0.55);
  col = mix(col, c1, ringInner * 0.45);
  col = mix(col, c2, crown * 0.8);
  return vec4(col, cover);
}`,
});
