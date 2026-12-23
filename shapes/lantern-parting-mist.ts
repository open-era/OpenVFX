import { defineShape } from '../core/index.ts';

// Two tall rolling mist banks fill the quad; their inner sides slide apart as p_gap grows, so what
// waits behind them is uncovered from the middle outward. Soft styles paint billowing noise; flat
// styles paint stepped cloud tones with an ink outline.
export const partingMist = defineShape({
  name: 'lantern-parting-mist',
  about: 'Two rounded rolling mist banks whose inner sides part and drift outward, revealing what is behind.',
  params: { gap: 0, billow: 0.9, drift: 0, phase: 0, depth: 1.0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float ax = abs(x);
  float side = x < 0.0 ? -1.0 : 1.0;
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float cx = p_gap + 0.5;
  vec2 q = vec2((ax - cx) / 0.525, y / max(p_depth, 0.1));
  vec2 flow = vec2(x * 2.1 + side * p_drift * 0.45 + p_phase * 0.3, y * 1.75 - p_phase * 0.35 + p_drift * 0.15);
  float big = fbm(flow + 0.33 * vec2(sin(flow.y * 1.7 + p_phase), cos(flow.x * 1.3 + 0.6)));
  float fine = vnoise(vec2(x * 5.1 + side * p_drift * 0.8, y * 4.3 + p_phase * 1.25));
  float roll = mix(fine, big, soft);
  float rq = length(q);
  float ang = atan(q.y, q.x);
  float lobes = 0.5 + 0.5 * sin(ang * 7.0 + p_phase * 1.3 + side * p_drift * 0.35 + 2.0 * roll);
  float grow = smoothstep(0.02, 0.24, p_gap + 0.24);
  float reach = 0.94 + (lobes - 0.5) * 0.15 * p_billow + (roll - 0.48) * 0.44 * p_billow * grow;
  float d = (rq - reach) * 0.525;
  float bound = (length(vec2(ax / 0.93, y / 0.92)) - 1.0) * 0.85;
  d = max(d, bound);
  float depthIn = clamp((reach - rq) / max(reach, 0.1), 0.0, 1.0);
  float face = (1.0 - smoothstep(-0.9, -0.5, q.x));
  float curl = 0.5 + 0.5 * sin(rq * 9.0 - ang * 2.0 + roll * 3.0 + p_drift * 0.45 + p_phase);
  vec3 rgb;
  if (soft > 0.5) {
    float tone = clamp(0.14 + 0.26 * depthIn + 0.44 * face + 0.12 * q.y + 0.42 * (roll - 0.48) + 0.16 * (curl - 0.5), 0.0, 1.0);
    rgb = mix(c0, c1, smoothstep(0.1, 0.68, tone));
    rgb = mix(rgb, c2, clamp(smoothstep(0.5, 0.9, tone) * 0.68 + face * (0.3 + 0.5 * roll), 0.0, 0.95));
  } else {
    float band = clamp(0.46 + 0.3 * q.y + 0.26 * sin(q.y * 3.8 + q.x * 1.9 + p_phase + roll * 1.9) + 0.32 * face + 0.14 * (roll - 0.5), 0.0, 1.1);
    rgb = mix(c0, c1, step(0.42, band));
    rgb = mix(rgb, c2, step(0.71, band + 0.12 * (roll - 0.5)));
  }
  float cover = soft > 0.5
    ? (1.0 - smoothstep(-0.3, 0.1, d)) * (0.44 + 0.44 * smoothstep(0.1, 0.72, roll + 0.22 * depthIn))
    : fill(d);
  return vec4(inked(rgb, d * 1.6), cover);
}`,
});

// A ribbed paper lantern: barrel-shaped paper globe, wooden caps, hanging cord and a knotted tassel.
// p_heat lifts the wick light in the belly; p_ribs sets the number of curved hoop seams.
export const lanternBody = defineShape({
  name: 'lantern-paper-body',
  about: 'A ribbed paper lantern with wooden caps, a hanging cord and a knotted tassel.',
  params: { heat: 1, ribs: 4, tall: 1, tassel: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float y = uv.y;
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float tall = clamp(p_tall, 0.55, 1.25);
  float hh = 0.48 * tall;
  vec2 b = vec2(x / 0.62, y / hh);
  float barrel = pow(pow(abs(b.x), 2.35) + pow(abs(b.y), 2.35), 1.0 / 2.35);
  float bodyD = (barrel - 1.0) * hh;
  float qn = clamp(barrel, 0.0, 1.25);
  float core = (1.0 - smoothstep(0.12, 0.94, qn));
  float heat = clamp(p_heat, 0.0, 1.3);
  float ribPos = (y / hh + 0.07 * cos(x * 2.8)) * p_ribs * 0.5 + 0.5;
  float hoop = 1.0 - smoothstep(0.07, 0.12, abs(fract(ribPos) - 0.5));
  vec3 paper = soft > 0.5
    ? mix(c1, c0, clamp(0.24 + 0.68 * core + 0.12 * (1.0 - qn), 0.0, 1.0))
    : mix(c1, c0, 0.2 + 0.8 * step(0.4, core));
  paper = mix(paper, c2, clamp(core * core * (0.34 + 0.52 * heat), 0.0, 0.92));
  paper = mix(paper, c1, hoop * 0.72);
  paper = mix(paper, c1, smoothstep(0.74, 1.0, qn) * 0.42);
  float capTop = max(abs(x) - 0.28, abs(y - (hh + 0.055)) - 0.055);
  float capBot = max(abs(x) - 0.26, abs(y + hh + 0.055) - 0.052);
  float knob = max(abs(x) - 0.085, abs(y - (hh + 0.165)) - 0.045);
  float cordW = max(0.028, 0.42 * PIXEL);
  float cord = max(abs(x) - cordW, (hh + 0.145) - y);
  float knot = length(vec2(x, y + hh + 0.14)) - 0.08;
  float ty = (-hh - 0.19) - y;
  float tLen = 0.28 * clamp(p_tassel, 0.05, 1.0);
  float sway = 0.032 * sin(y * 9.0 + PLAY * 6.28);
  float fw = 0.06 + 0.085 * clamp(ty / max(tLen, 0.02), 0.0, 1.0);
  float fringeD = max(abs(x - sway) - fw, max(-ty, ty - tLen));
  float edgeD = min(min(bodyD, min(capTop, capBot)), min(min(knob, cord), min(knot, fringeD)));
  vec3 trim = mix(c1, c0, 0.3);
  vec3 rgb = paper;
  rgb = mix(rgb, trim, fillw(min(capTop, capBot), 0.16));
  rgb = mix(rgb, mix(c1, c2, 0.2 + 0.25 * heat), fillw(knob, 0.16));
  rgb = mix(rgb, mix(c1, c0, 0.55), max(fillw(cord, 0.3), fillw(knot, 0.22)));
  vec3 tasselCol = mix(c1, c0, 0.25 + 0.6 * step(0.34, fract(x * 26.0 + 0.5)));
  rgb = mix(rgb, tasselCol, fillw(fringeD, 0.3));
  return vec4(inked(rgb, edgeD * 1.15), fill(edgeD));
}`,
});

// A warm halo behind each lantern. Soft styles get a smooth radiant falloff; flat styles get a
// solid pointed star backplate with an ink outline, so it still reads without transparency.
export const lanternHalo = defineShape({
  name: 'lantern-warm-halo',
  about: 'A warm radial halo with soft rays in soft styles and a solid star backplate in flat ones.',
  params: { heat: 1, rays: 10, reach: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float ray = 0.5 + 0.5 * cos(ang * p_rays);
  float heat = clamp(p_heat, 0.0, 1.25);
  if (soft > 0.5) {
    float fall = pow(clamp(1.0 - r, 0.0, 1.0), 1.85);
    float spikes = 1.0 + 0.26 * pow(ray, 5.0) * (1.0 - smoothstep(0.2, 1.0, r));
    float a = clamp(fall * spikes * heat * (0.55 + 0.45 * p_reach) * 0.78, 0.0, 1.0);
    vec3 rgb = mix(c1, c0, (1.0 - smoothstep(0.25, 0.95, r)));
    rgb = mix(rgb, c2, pow(clamp(1.0 - r / 0.5, 0.0, 1.0), 2.0) * 0.86 * clamp(p_heat, 0.0, 1.0));
    return vec4(rgb, a);
  }
  float outer = 0.34 + 0.34 * pow(ray, 4.0) * p_reach;
  float d = r - outer;
  float disc = r - 0.2;
  vec3 rgb = mix(c1, c0, smoothstep(outer, 0.2, r));
  rgb = mix(rgb, c2, fillw(disc, 0.5) * 0.68 * clamp(p_heat, 0.0, 1.0));
  return vec4(inked(rgb, d * 1.8), fill(d));
}`,
});
