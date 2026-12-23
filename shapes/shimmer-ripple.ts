import { defineShape } from '../core/define.ts';

/** An expanding shimmering ripple crest with twinkling angular interference and optional crest glints. */
export const shimmerRipple = defineShape({
  name: 'shimmer-ripple',
  about: 'A delicate expanding shimmering wave crest with twinkling interference facets and bright glints.',
  params: { phase: 0, shimmer: 0.62, width: 0.052, radius: 0.5, erosion: 0, glints: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  vec2 dir = uv / max(r, 0.001);
  float ph = mod(p_phase, 19.0);
  float tm = mod(T, 31.0);
  float w1 = vnoise(dir * 4.0 + vec2(ph, tm * 0.85)) - 0.5;
  float w2 = vnoise(uv * vec2(15.0, 9.0) + vec2(ph * 1.3, -tm * 1.3)) - 0.5;
  float wob = p_shimmer * (0.044 * w1 + 0.022 * w2);
  float d = r - p_radius + wob;
  float twinkle = vnoise(dir * 9.5 + vec2(tm * 2.2 + ph, r * 6.5));
  float micro = vnoise(uv * vec2(26.0, 12.0) + vec2(-tm * 1.9, ph));
  float spark = mix(0.55, 0.52 * twinkle + 0.48 * micro, p_shimmer);
  float arcMod = mix(0.72, smoothstep(0.18, 0.86, spark), 0.35 + 0.55 * p_shimmer);
  float keep = smoothstep(p_erosion, p_erosion + 0.26, 0.22 + spark * 0.88);
  float w = p_width * keep;
  if (p_glints > 0.5) {
    float g = smoothstep(0.50 - 0.10 * p_shimmer, 0.84, spark);
    float gd = abs(d - w * 0.18) - w * (0.24 + 0.56 * g) * g;
    float a = fillw(gd, 0.024) * smoothstep(0.0, 0.007, w * g);
    if (EDGE > 0.2) a = max(a, 0.48 * g * halo(max(gd, 0.0), w * 1.6 + 0.02) * smoothstep(0.0, 0.007, w));
    return vec4(mix(c1, c0, g), a);
  }
  float band = abs(d) - w * (0.30 + 0.70 * arcMod);
  // Subtle trailing interference filament inside the main shimmer crest.
  float dSub = abs(d + p_width * 1.9) - w * (0.16 + 0.30 * arcMod);
  float across = clamp(d / max(w, 0.002), -1.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(-0.65, 0.05, across));
  col = mix(col, c2, smoothstep(0.05, 0.65, across));
  float aMain = fillw(band, 0.036);
  float aSub = fillw(dSub, 0.028) * (EDGE > 0.2 ? 0.52 : 0.72);
  float a = max(aMain, aSub);
  if (EDGE > 0.2) {
    a = max(a, 0.38 * halo(max(band, 0.0), w * 1.9 + 0.028) * (0.45 + 0.55 * arcMod));
  }
  return vec4(col, a * smoothstep(0.0, 0.007, w));
}`,
});

/** A dappled shimmering light sheen sweeping outward just inside the leading ripple. */
export const shimmerVeil = defineShape({
  name: 'shimmer-veil',
  about: 'A faint dappled shimmer wash trailing inside an expanding ripple crest.',
  params: { phase: 0, shimmer: 0.62, radius: 0.5, trail: 0.24, erosion: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ph = mod(p_phase, 19.0);
  float tm = mod(T, 31.0);
  float bandPos = (p_radius - r) / max(p_trail, 0.01);
  float env = smoothstep(0.0, 0.22, bandPos) * (1.0 - smoothstep(0.24, 1.0, bandPos));
  float p1 = vnoise(uv * vec2(13.0, 13.0) + vec2(ph, tm * 1.25));
  float p2 = vnoise(uv * vec2(30.0, 10.0) + vec2(-tm * 1.75, ph * 1.7));
  float pat = mix(p1, p1 * 0.38 + p2 * 0.72, p_shimmer);
  float thresh = 0.50 + p_erosion * 0.52 - 0.16 * env;
  float d = thresh - pat;
  float a = 0.0;
  if (EDGE > 0.2) {
    a = smoothstep(0.0, 0.24, -d) * env * (0.42 + 0.34 * p_shimmer);
  } else {
    float sd = max(d + 0.04, 0.28 - env);
    a = fillw(sd, 0.032);
  }
  vec3 col = mix(c1, mix(c0, c2, smoothstep(0.38, 0.84, pat)), smoothstep(0.0, 0.85, env));
  return vec4(col, a * (1.0 - smoothstep(0.72, 0.98, p_erosion)));
}`,
});
