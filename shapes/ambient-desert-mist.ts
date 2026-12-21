import { defineShape } from '../core/define.ts';

/** A rolling bank of warm desert mist: rounded cumulus lobes with a sunlit crest and dusty shade beneath. */
export const mistBank = defineShape({
  name: 'desert-mist-bank',
  about: 'A rolling bank of warm desert mist with rounded billowing lobes, a sunlit crest and dusty shade beneath.',
  params: { level: 0.72, billow: 1, curl: 1, density: 1, drift: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ar = clamp(SIZE.x / max(SIZE.y, 0.001), 0.25, 6.0);
  vec2 c = vec2(uv.x * ar, uv.y);
  float ph = p_phase;
  float r0 = min(0.21 * ar, 0.85) * (0.82 + 0.28 * p_billow);
  float d = 10.0;
  float crest = -1.4;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float topRow = step(3.5, fi);
    float j = fi - 4.0 * topRow;
    float fx = mix(-0.55 + 1.1 * (j / 3.0), -0.34 + 0.34 * j, topRow);
    float cx = fx * ar + 0.012 * ar * sin(ph * 1.3 + fi * 1.7 + p_drift * 0.8);
    float rr = r0 * mix(0.86 + 0.22 * sin(fi * 1.9 + ph * 1.1 + 0.4),
      0.76 + 0.22 * sin(j * 1.8 + ph * 0.8 + 1.5), topRow);
    float cy = mix(-0.2, -0.02, topRow) + (p_level - 0.72) * 1.1
      + 0.06 * sin(fi * 1.3 + ph * 0.9 + p_drift * 0.6)
      + topRow * 0.08 * (p_billow - 1.0)
      + 0.05 * p_curl * topRow * sin(fi * 2.6 + p_drift * 1.2 + ph);
    d = min(d, length(c - vec2(cx, cy)) - rr);
    float dx = (c.x - cx) / max(rr, 0.05);
    crest = max(crest, cy + rr * sqrt(max(0.0, 1.0 - dx * dx)));
  }
  crest = min(crest, 0.96);
  float n2 = fbm(vec2(c.x * 1.1 + p_drift * 1.2 + ph * 0.6, uv.y * 1.55 - ph * 0.4));
  float n3 = vnoise(vec2(c.x * 2.6 - p_drift * 1.0 + ph * 1.2, uv.y * 2.4 + ph * 0.8));
  d += 0.04 * (n2 - 0.5) + 0.022 * (n3 - 0.5);
  float below = crest - uv.y;
  float span = max(crest + 1.0, 0.25);
  float tdep = clamp((crest - uv.y) / span, 0.0, 1.0);
  float light = clamp(1.08 - 1.18 * tdep + 0.6 * (n2 - 0.5) + 0.24 * (n3 - 0.5), 0.0, 1.0);
  if (EDGE <= 0.2) {
    float hi = 0.7 - 0.06 * (p_density - 1.0);
    float lo = 0.3 - 0.04 * (p_density - 1.0);
    vec3 col = light > hi ? c2 : (light > lo ? c1 : c0);
    return vec4(inked(col, d * 2.4), fillw(d, 1.0));
  }
  vec3 col = mix(c0, c1, smoothstep(0.12, 0.54, light));
  col = mix(col, c2, smoothstep(0.68, 0.94, light));
  float a = fillw(d, 1.0);
  float feather = smoothstep(0.0, 0.24, below + 0.22 * (n2 - 0.5) + 0.1 * (n3 - 0.5));
  float skirt = smoothstep(-1.02, -0.62, uv.y);
  a *= feather * skirt;
  a *= clamp(0.66 + 0.34 * p_density, 0.0, 1.0);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** A warm pool of low haze floating over the desert floor, with drifting folds and a bright heart. */
export const desertPool = defineShape({
  name: 'desert-mist-pool',
  about: 'A warm pool of low haze on the desert floor, with drifting folds and a bright heart.',
  params: { density: 1, drift: 0, phase: 0, spread: 1, swirl: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_phase;
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  vec2 q = vec2(uv.x * 2.0 + p_drift + ph, uv.y * 1.7 - ph * 0.5);
  float n0 = fbm(q);
  float n1 = vnoise(vec2(uv.x * 3.4 - p_drift * 0.7 + ph * 1.1, uv.y * 3.0 + ph + p_swirl * 0.6));
  float fold = 0.62 * n0 + 0.38 * n1;
  float reach = p_spread * (0.74 + 0.12 * sin(ang * 2.0 + ph) + 0.08 * sin(ang * 3.0 - p_drift + ph * 1.7)
    + 0.06 * sin(ang * 5.0 + ph * 2.3) + 0.16 * (n0 - 0.5));
  float d = r - reach;
  float core = clamp(1.0 - r / max(reach, 0.001), 0.0, 1.0);
  float light = clamp(core * 0.92 + 0.62 * (fold - 0.46) + 0.14 * (n1 - 0.5), 0.0, 1.0);
  if (EDGE <= 0.2) {
    vec3 col = light > 0.78 ? c2 : (light > 0.42 ? c1 : c0);
    return vec4(inked(col, d * 2.0), fillw(d, 1.0));
  }
  vec3 col = mix(c0, c1, smoothstep(0.1, 0.52, light));
  col = mix(col, c2, smoothstep(0.66, 0.94, light));
  float a = fillw(d, 1.0) * mix(0.1, 1.0, smoothstep(0.0, 0.72, core));
  a *= mix(0.6, 1.0, smoothstep(0.2, 0.7, fold));
  a *= clamp(0.28 + 0.22 * p_density, 0.0, 0.6);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
