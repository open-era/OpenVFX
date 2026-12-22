import { defineShape } from '../core/define.ts';

// Sunlit wooden deck: boards run along x with seams, grain, nails and a border frame.
export const sunDeck = defineShape({
  name: 'sun-deck',
  about: 'Sunlit wooden deck boards with seams, grain, nail heads and a border frame.',
  params: { planks: 7, grain: 1, sun: 0.5, seed: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 b = abs(uv) - vec2(0.900, 0.865);
  float dEdge = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - 0.055;
  float N = max(floor(p_planks + 0.5), 2.0);
  float v = (uv.y * 0.5 + 0.5) * N;
  float row = clamp(floor(v), 0.0, N - 1.0);
  float fy = fract(v);
  float gap = min(fy, 1.0 - fy) * (2.0 / N);
  float seam = 1.0 - smoothstep(0.004, 0.013, gap);
  float h = hash21(vec2(row + floor(p_seed * 61.0), 7.0));
  vec3 tone = mix(c0, c2, 0.16 + 0.46 * h);
  float wash = (0.35 + 0.65 * p_sun) * (0.55 + 0.45 * clamp(uv.x * 0.5 + 0.5, 0.0, 1.0));
  tone = mix(tone, c2, 0.34 * wash * (1.0 - 0.35 * h));
  float gy = uv.y * 34.0 * (0.55 + 0.65 * p_grain) + row * 3.17 + p_seed * 9.0;
  float streak = 0.5 + 0.5 * sin(uv.x * 4.2 + sin(gy * 0.7) * 1.6 + hash21(vec2(row, 2.0)) * 6.2831853);
  float fine = 0.5 + 0.5 * sin(gy * 2.3 + uv.x * 11.0 + row);
  float grain = smoothstep(0.62, 0.94, streak) * 0.55 + smoothstep(0.75, 0.98, fine) * 0.25;
  tone = mix(tone, c1, clamp(grain * p_grain * 0.45, 0.0, 0.7));
  tone = mix(tone, c1, seam * 0.88);
  float nailD = length(vec2(abs(uv.x) - 0.78, (fy - 0.5) * (2.0 / N)));
  float nail = (1.0 - smoothstep(0.012, 0.026, nailD)) * clamp(p_grain, 0.0, 1.0);
  tone = mix(tone, c1, nail * 0.8);
  float frame = smoothstep(-0.13, -0.09, dEdge);
  tone = mix(tone, c1, 0.32 * frame);
  float rim = smoothstep(-0.095, -0.07, dEdge) * (1.0 - smoothstep(-0.055, -0.03, dEdge));
  tone = mix(tone, c2, 0.30 * rim);
  return vec4(inked(tone, dEdge), fillw(dEdge, 0.35));
}`,
});

// The parasol's cast shadow on the deck: a scalloped canopy with ribs and the pole's long spine.
export const parasolShadow = defineShape({
  name: 'parasol-shadow',
  about: 'Scalloped octagonal parasol shadow with ribs and a pole spine running back to its base.',
  params: { rx: 0.86, ry: 0.86, baseUv: 0.5, lobes: 8, shade: 0.62, spine: 0.075, soft: 0.3, seed: 0.5 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / vec2(max(p_rx, 0.001), max(p_ry, 0.001));
  float r = length(q);
  float ang = atan(q.y, q.x + 0.0001);
  float lobes = max(floor(p_lobes + 0.5), 3.0);
  float rot = p_seed * 6.2831853;
  float edge = 0.875 + 0.07 * cos(lobes * ang + rot);
  float dCan = (r - edge) * min(p_rx, p_ry);
  float onPole = step(p_rx * 0.86, p_baseUv);
  float px0 = -p_baseUv;
  float px1 = -p_rx * 0.80;
  float px = clamp(uv.x, px0, px1);
  float dPole = length(vec2(uv.x - px, uv.y)) - 0.5 * p_spine;
  dPole = mix(8.0, dPole, onPole);
  float outer = smoothstep(edge - p_soft, edge, r);
  float core = 1.0 - smoothstep(0.0, edge * 0.62, r);
  vec3 paint = mix(c0, c1, 0.52 * outer);
  paint = mix(paint, c2, 0.32 * core);
  float spoke = abs(sin((ang * lobes + rot) * 0.5));
  float dRib = length(uv) * spoke * (2.0 / lobes);
  float rib = (1.0 - smoothstep(0.0, 0.03, dRib)) * smoothstep(0.12, 0.30, r);
  paint *= 1.0 - 0.26 * rib;
  paint *= 1.0 - 0.58 * p_shade;
  float poleMask = step(dPole, dCan) * step(dPole, 0.0);
  vec3 polePaint = mix(c0, c1, 0.35) * (1.0 - 0.58 * p_shade) * 0.94;
  paint = mix(paint, polePaint, poleMask);
  float baseD = length(uv - vec2(-p_baseUv, 0.0));
  paint *= 1.0 - 0.22 * (1.0 - smoothstep(0.02, 0.18, baseD));
  return vec4(paint, fillw(min(dCan, dPole), 0.22));
}`,
});
