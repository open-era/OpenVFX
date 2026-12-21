import { defineShape } from '../core/define.ts';

// The waterline is the pivot. The same folds, seen through moving slits,
// form the reflection without a second, independently animated silhouette.
export const paperSkiff = defineShape({
  name: 'paper-skiff',
  about: 'A folded paper hull with a raised central peak and a pleated bow.',
  params: { peak: 0.76, turn: 0, mirror: 0, wave: 0, heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv;
  float bars = 1.0;
  if (p_mirror > 0.0) {
    float depth = -uv.y;
    q.y = (depth - 0.025) / p_mirror;
    float swash = p_wave + 35.0 * depth;
    q.x += (0.016 + 0.13 * depth) * (sin(swash) + 0.55 * sin(67.55 * depth - p_wave));
    float stripe = abs(fract(depth * 10.5 + 0.11 * sin(8.0 * uv.x + p_wave)) - 0.5);
    bars = fillw((stripe - max(0.08, 0.34 - 0.36 * depth)) * 0.095, 0.035) * step(0.012, depth);
  }
  float cs = cos(p_turn), sn = sin(p_turn);
  vec2 a = vec2(cs * q.x + sn * q.y, cs * q.y - sn * q.x);
  float x = a.x, y = a.y, ax = abs(x);
  float base = 0.016 + 0.06 * ax;
  float endFold = (ax - 0.48) * 1.15 + 0.045;
  float lip = 0.164 + 0.328 * ax;
  float back = 0.325 + 0.139 * ax;
  float hull = max(max(base - y, (endFold - y) * 0.67), y - back);
  float ridge = x + 0.095 * (y - 0.16) / (p_peak - 0.16);
  float peak = (abs(ridge) - 0.444 * (p_peak - y) / (p_peak - 0.16)) * 0.74;
  float d = min(hull, max(peak, 0.157 - y));
  // The two sides of the steep fold catch different amounts of light.
  vec3 inside = mix(c1, c0, 0.42 * (1.0 - ax));
  vec3 sail = mix(mix(c0, c2, 0.24), mix(c2, c0, 0.14), smoothstep(-0.006, 0.006, ridge));
  sail = mix(sail, c2, p_heat * 0.4 * halo(abs(ridge), 0.095));
  vec3 paper = mix(inside, sail, fillw(peak, 0.08));
  float seam = y - lip;
  float pleat = (y - 0.164 + 0.248 * ax) * 0.96;
  vec3 flank = mix(c1, c0, x < 0.0 ? 0.19 : 0.86);
  vec3 prow = mix(c1, c0, x < 0.0 ? 0.76 : 0.36);
  vec3 face = mix(prow, flank, smoothstep(-0.006, 0.006, pleat));
  face = mix(face, c2, 0.30 * p_heat * halo(length(vec2(x * 0.44, seam)), 0.22));
  paper = mix(paper, face, fillw(seam, 0.065));
  paper = mix(paper, c2, 0.92 * stroke(seam, 0.019));
  if (p_mirror > 0.0) {
    paper = mix(c1, paper, 0.65);
    return vec4(paper, fillw(d, 0.15) * bars);
  }
  return vec4(inked(paper, d * 1.75), fillw(d, 0.17));
}`,
});

export const skiffWake = defineShape({
  name: 'skiff-wake',
  about: 'Broken rings spreading along the surface, brightening where they face the viewer.',
  params: { phase: 0, rings: 3, width: 0.014, depth: 0.25 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y / p_depth);
  float r = length(q);
  float ang = atan(q.y, q.x + 0.0001);
  float crest = 0.0;
  for (int i = 0; i < 5; i++) {
    float activeRing = 1.0 - step(p_rings, float(i));
    float t = fract(p_phase + float(i) / p_rings);
    float rad = 0.285 + 0.65 * t;
    float swell = sin(3.141593 * t);
    float reach = 0.61 + 0.39 * cos(4.0 * ang + 6.283185 * t) + 0.21 * sin(7.0 * ang - 12.56637 * t);
    float line = abs(r - rad - 0.009 * cos(5.0 * ang + 6.283185 * t));
    float w = p_width * max(0.0, reach) * swell * (1.0 + EDGE * 0.55);
    float band = fillw((line - w) * p_depth, 0.025) * smoothstep(0.07, 0.34, swell * reach);
    crest = max(crest, band * activeRing);
  }
  vec3 tone = mix(c1, c0, smoothstep(-0.9, 0.14, -q.y));
  return vec4(mix(tone, c2, 0.56 * max(0.0, 1.0 - abs(q.x) * 2.2)), crest);
}`,
});

export const lanternGleam = defineShape({
  name: 'lantern-gleam',
  about: 'A soft pool of lantern light with four sharp rays in flat styles.',
  params: { power: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 a = abs(uv);
  float star = sqrt(a.x) + sqrt(a.y * 0.72) - 0.66;
  float rays = fillw(star, 0.14);
  float light = EDGE > 0.2 ? pow(1.0 - smoothstep(0.0, 0.98, r), 2.4) : rays;
  return vec4(mix(c0, c1, smoothstep(0.0, 0.60, r)), light * p_power);
}`,
});
