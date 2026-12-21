import { defineShape } from '../core/define.ts';

/**
 * The wooden handcart in 2D. Drawn by Canvas 2D hosts in place of the cart meshes: two spoked wheels on the ground,
 * a plank bed with a low side rail that tips forward about the axle, and two shafts that lift as the bed goes over.
 * The quad is centred on the pivot (axle line under the bed); uv * CQ is the local point in effect units.
 */
export const cart2d = defineShape({
  name: 'tilting-cart-2d',
  about: 'A wooden handcart with two spoked wheels, a plank bed, a side rail and two shafts, its bed tipping forward.',
  params: { tip: 0.6, phase: 0 },
  glsl: `const float CQ = 1.6;
const float KINK = 2.6;
float sdSeg2(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}
vec4 shape(vec2 uv) {
  vec2 g = uv * CQ;
  float phi = p_tip;
  float c = cos(phi), s = sin(phi);
  // Frame of the tipping bed: b.x runs along it, b.y above it.
  vec2 b = vec2(g.x * c - g.y * s, g.x * s + g.y * c);

  // Wheels under the pivot: near wheel slightly larger and lower.
  vec2 wc1 = vec2(0.08, -0.415);
  vec2 wc2 = vec2(-0.07, -0.435);
  float r1 = length(g - wc1), r2 = length(g - wc2);
  float dW1 = abs(r1 - 0.395) - 0.06;
  float dW2 = abs(r2 - 0.425) - 0.065;
  vec2 q1 = rot2(0.6) * (g - wc1), q2 = rot2(-0.35) * (g - wc2);
  float sp1 = max(min(abs(q1.x), abs(q1.y)) - 0.046, r1 - 0.375);
  float sp2 = max(min(abs(q2.x), abs(q2.y)) - 0.05, r2 - 0.405);
  float hb1 = r1 - 0.1, hb2 = r2 - 0.105;

  // Bed slab, low side rail and the two shafts in the bed frame.
  float dBed = max(abs(b.x) - 0.66, abs(b.y) - 0.15);
  float dRail = max(abs(b.x) - 0.58, max(b.y - 0.37, 0.14 - b.y));
  float dH1 = sdSeg2(b, vec2(-0.60, 0.02), vec2(-1.30, 0.02)) - 0.055;
  float dH2 = sdSeg2(b, vec2(-0.60, 0.21), vec2(-1.30, 0.21)) - 0.05;

  // Grain, iron and wood.
  float grain = vnoise(vec2(b.x * 5.0, b.y * 19.0 + p_phase)) * 0.6 + vnoise(vec2(b.x * 13.0, b.y * 5.0)) * 0.4;
  vec3 wood = mix(c0, c1, 0.14 + 0.36 * grain);
  float seam = fillw(min(abs(b.y + 0.055), abs(b.y - 0.055)) - 0.016, 0.05);
  wood = mix(wood, c1 * 0.55, seam * 0.85);
  vec3 rail = mix(mix(c0, c2, 0.32), c1, smoothstep(0.2, 0.37, b.y) * 0.5 + 0.18 * grain);
  vec3 shaft = mix(mix(c0, c2, 0.16), c1, smoothstep(-0.04, 0.1, b.y) * 0.4 + 0.22 * grain);
  float ny1 = (g.y - wc1.y) / 0.43;
  float ny2 = (g.y - wc2.y) / 0.46;
  vec3 tire1 = mix(c1 * 0.8, mix(c1, c2, 0.55), clamp(0.45 + 0.45 * ny1, 0.0, 1.0));
  vec3 tire2 = mix(c1 * 0.8, mix(c1, c2, 0.55), clamp(0.45 + 0.45 * ny2, 0.0, 1.0));
  vec3 metal = mix(c1, c0, 0.3);

  vec3 col = tire2;
  col = mix(col, tire1, fillw(dW1, 0.1));
  col = mix(col, metal, fillw(min(sp2, hb2), 0.06));
  col = mix(col, mix(c1, c0, 0.4), fillw(min(sp1, hb1), 0.06));
  col = mix(col, shaft, fillw(min(dH1, dH2), 0.08));
  col = mix(col, wood, fillw(dBed, 0.1));
  col = mix(col, rail, fillw(dRail, 0.08));

  float d = min(min(min(dBed, dRail), min(dH1, dH2)), min(min(dW1, dW2), min(min(sp1, sp2), min(hb1, hb2))));
  return vec4(inked(col, d * KINK / CQ), fillw(d / CQ, 0.10));
}`,
});

/**
 * The heap of poured sand in 2D, the fallback of the pile dome for Canvas 2D hosts. Its foot sits on the quad's
 * bottom edge so the mound stands on the ground line.
 */
export const sandHeap = defineShape({
  name: 'sand-heap-side',
  about: 'A heaped mound of poured sand with a lit crest, a shaded foot and loose grains along the ground.',
  params: { phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float base = -1.0;
  float ax = abs(uv.x - 0.05);
  float h = base + 1.18 * pow(max(0.0, 1.0 - ax / 0.96), 1.45);
  float d = max(base - uv.y, uv.y - h);
  float lit = clamp(0.36 + (h - uv.y) * 0.92 - uv.x * 0.52, 0.0, 1.0);
  float grain = vnoise(uv * vec2(21.0, 16.0) + p_phase) * 0.55 + vnoise(uv * vec2(47.0, 37.0)) * 0.45;
  vec3 col = mix(c1, c0, lit * 0.9);
  col = mix(col, c2, smoothstep(0.68, 0.92, lit) * 0.45);
  col = mix(col, c1 * 0.7, smoothstep(0.6, 0.86, grain) * 0.4);
  // Loose grains thrown out along the foot.
  vec2 cell = floor(uv * vec2(9.0, 7.0));
  vec2 f = fract(uv * vec2(9.0, 7.0)) - 0.5;
  float hh = hash21(cell + p_phase * 2.1);
  float rad = max(0.17 * hh, PIXEL * 3.4);
  float gr = fillw((length(vec2(f.x * ASPECT, f.y)) - rad) * 0.28, 0.08);
  float loose = gr * step(0.6, hh) * step(base + 0.14, uv.y) * step(0.5, abs(uv.x - 0.05)) * step(abs(uv.x - 0.05), 0.98);
  vec3 outCol = mix(inked(col, d), mix(c0, c2, 0.35), loose);
  return vec4(outCol, max(fill(d), loose));
}`,
});

/**
 * The ragged apron of spilled sand spreading across the ground around the growing pile, with loose grains
 * scattered just outside its rim. Laid in ground space (space: 'ground').
 */
export const sandSpill = defineShape({
  name: 'sand-spill-apron',
  about: 'A ragged apron of spilled sand on the ground around a growing heap, with loose grains scattered at its rim.',
  params: { grow: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  vec2 dir = vec2(cos(ang), sin(ang));
  float n = vnoise(dir * 2.1 + p_phase) * 0.58 + vnoise(dir * 4.7 + p_phase * 1.7) * 0.42;
  float R = 0.46 + 0.24 * n + 0.22 * p_grow;
  float r = length(uv);
  float d = r - R;
  float gw = smoothstep(-0.26, 0.22, -d);
  vec3 col = mix(c1, c0, gw * 0.8 + 0.12);
  float grain = vnoise(uv * vec2(15.0, 13.0) + p_phase) * 0.6 + vnoise(uv * vec2(35.0, 31.0)) * 0.4;
  col = mix(col, c1 * 0.82, smoothstep(0.56, 0.82, grain) * 0.42);
  col = mix(col, c2, smoothstep(0.78, 0.94, grain) * 0.45);
  // Loose grains thrown beyond the rim.
  vec2 cell = floor(uv * 5.0);
  vec2 f = fract(uv * 5.0) - 0.5;
  float hh = hash21(cell + p_phase * 2.3);
  float rad = max(0.14 * hh, PIXEL * 2.6);
  float gr = fillw((length(vec2(f.x * ASPECT, f.y)) - rad) * 0.4, 0.08);
  float scatter = gr * step(0.64, hh) * step(R + 0.01, r) * step(r, R + 0.16);
  float body = fill(d);
  vec3 outCol = mix(inked(col, d), mix(c0, c2, 0.35), scatter);
  return vec4(outCol, max(body, scatter));
}`,
});
