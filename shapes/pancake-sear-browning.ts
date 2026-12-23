import { defineShape } from '../core/index.ts';

export const pancakeFace = defineShape({
  name: 'pancake-face',
  about: 'The round top of a pancake: pale batter browns evenly into a mottled golden crust with pores and a toasted rim.',
  params: { bake: 0, toast: 0.8, pores: 4.5 },
  glsl: `vec4 shape(vec2 uv) {
  float r0 = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float wob = 1.0 + 0.03 * sin(a * 3.0 + PLAY * 6.2831853) + 0.018 * sin(a * 5.0 - PLAY * 4.7)
    + 0.04 * (vnoise(uv * 2.4 + PLAY * 11.3) - 0.5);
  float r = r0 / wob;
  float d = (r0 - 0.9 * wob) * 0.72;
  vec2 q = uv * 2.6 + PLAY * 7.3;
  float n = vnoise(q) * 0.62 + vnoise(q * 2.7 + 5.1) * 0.38;
  float fine = vnoise(q * 6.1 + 2.2);
  // browning spreads from the middle out, the rim toasting a little sooner
  float front = p_bake * 1.42;
  float cook = smoothstep(0.0, 0.55, front - r * 0.66 + (n - 0.5) * 0.44 + (fine - 0.5) * 0.12);
  cook = max(cook, smoothstep(0.74, 0.9, r) * clamp(p_bake * 1.1, 0.0, 1.0) * 0.85);
  float deep = clamp(cook * p_toast, 0.0, 1.0);
  vec3 raw = mix(c2, c0, 0.14);
  vec3 golden = mix(c0, mix(c0, c1, 0.45), 0.5 + 0.34 * n);
  vec3 toasted = mix(c1, c0 * 0.6, 0.2 * (1.0 - n));
  vec3 surface = mix(raw, golden, smoothstep(0.0, 0.5, deep));
  surface = mix(surface, toasted, smoothstep(0.4, 1.0, deep) * (0.42 + 0.58 * n));
  // pores left where bubbles popped as the batter set
  vec2 grid = uv * (p_pores * 1.15) + PLAY * 13.0;
  vec2 cell = floor(grid);
  vec2 f = fract(grid) - 0.5;
  float h = hash21(cell + 2.7);
  vec2 off = vec2(hash21(cell + 5.1), hash21(cell + 8.3)) - 0.5;
  float pr = length(f - off * 0.42);
  float rr = 0.06 + 0.095 * h;
  float act = step(0.4, h) * smoothstep(0.06, 0.4, deep) * (1.0 - smoothstep(0.84, 0.9, r));
  float hole = (1.0 - smoothstep(rr * 0.6, rr, pr)) * act;
  float ring = smoothstep(rr * 0.82, rr, pr) * (1.0 - smoothstep(rr, rr * 1.35, pr)) * act;
  surface = mix(surface, mix(c1 * 0.46, c2, 0.24), hole * 0.62);
  surface = mix(surface, mix(c0, c2, 0.42), ring * 0.34);
  // rim: a paler lip over a toasted edge
  float rim = smoothstep(0.78, 0.9, r);
  surface = mix(surface, mix(surface, c0, 0.45), rim * 0.55);
  surface = mix(surface, c1 * 0.78, rim * rim * 0.32 * deep);
  // soft warm sheen on the upper side
  surface += c0 * 0.06 * (1.0 - smoothstep(0.0, 0.55, length(uv - vec2(-0.32, 0.3))));
  return vec4(inked(clamp(surface, 0.0, 1.0), d), fill(d));
}`,
});

export const pancakeEdge = defineShape({
  name: 'pancake-edge',
  about: 'The golden side wall of a pancake showing as a rounded band under its top face.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float r0 = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float wob = 1.0 + 0.03 * sin(a * 3.0 + PLAY * 6.2831853) + 0.018 * sin(a * 5.0 - PLAY * 4.7)
    + 0.04 * (vnoise(uv * 2.4 + PLAY * 11.3) - 0.5);
  // the under-face sits slightly below the top face so the wall shows in the flat view
  vec2 q = uv - vec2(0.0, -0.075);
  float d = (length(q) - 0.955 * wob) * 0.72;
  float band = smoothstep(-1.04, -0.84, uv.y);
  vec3 side = mix(mix(c1, c0, 0.25), c0, smoothstep(0.0, 0.55, band));
  side = mix(side, c2, 0.42 * smoothstep(0.62, 0.95, band));
  side = mix(side, c1, 0.3 * (1.0 - smoothstep(0.0, 0.35, band)));
  side *= 0.9 + 0.18 * vnoise(uv * 7.0 + PLAY * 5.0);
  return vec4(inked(clamp(side, 0.0, 1.0), d), fill(d));
}`,
});

export const searBars = defineShape({
  name: 'sear-bars',
  about: 'Parallel grill sear bars printed across a pancake one after another from one side to the other.',
  params: { bars: 5, mark: 0, width: 0.17 },
  glsl: `vec4 shape(vec2 uv) {
  float r0 = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float wob = 1.0 + 0.03 * sin(a * 3.0 + PLAY * 6.2831853) + 0.018 * sin(a * 5.0 - PLAY * 4.7)
    + 0.04 * (vnoise(uv * 2.4 + PLAY * 11.3) - 0.5);
  float pitch = 1.72 / max(p_bars, 1.0);
  float pos = (uv.y + 0.86) / pitch;
  float row = floor(pos);
  float off = (fract(pos) - 0.5) * pitch;
  float h = hash21(vec2(row + 3.0, floor(PLAY * 97.0)));
  float halfW = pitch * p_width * (0.82 + 0.34 * h);
  float wobble = (vnoise(vec2(uv.x * 3.4 + row * 5.7, row * 2.3 + PLAY * 9.0)) - 0.5) * 0.02;
  // each bar prints after the one before it, spreading out from the middle of the cake
  float order = clamp(row / max(p_bars - 1.0, 1.0), 0.0, 1.0);
  float t = clamp((p_mark * 1.58 - order * 0.92) / 0.66, 0.0, 1.0);
  float along = abs(uv.x) / max(0.86 * wob, 0.01);
  float reveal = smoothstep(along, along + 0.42, t * 1.45);
  float wNow = halfW * (0.55 + 0.45 * t);
  float dbar = abs(off + wobble) - wNow;
  float dDisc = (r0 - 0.84 * wob) * 0.72;
  float d = max(dbar + (1.0 - reveal) * (wNow * 1.3 + 0.012), dDisc);
  float mask = fillw(d, 0.035);
  float cross = clamp(abs(off + wobble) / max(wNow, 0.001), 0.0, 1.0);
  float grain = vnoise(vec2(uv.x * 11.0 + row * 4.3, uv.y * 17.0 - PLAY * 6.0));
  vec3 charred = mix(c0 * 0.56, c1 * 0.34, 0.24 + 0.24 * h);
  vec3 lip = mix(mix(c1, c0, 0.34), c2, 0.64);
  vec3 sear = mix(charred, lip, smoothstep(0.34, 0.95, cross) * 0.85);
  sear *= 0.8 + 0.36 * grain;
  // the bar darkens and strengthens as it prints
  sear = mix(mix(c1, c2, 0.5), sear, smoothstep(0.0, 0.55, t));
  return vec4(clamp(sear, 0.0, 1.0), mask);
}`,
});
