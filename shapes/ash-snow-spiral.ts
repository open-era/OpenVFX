import { defineShape } from '../core/define.ts';

/** A wind-packed snow drift with a warm hollow where glowing ash settles. */
export const ashSnowDrift = defineShape({
  name: 'ash-snow-drift',
  about: 'A low organic snow drift: c0 lit crest, c1 shaded snow, c2 warm melt pool under the ash.',
  params: { heat: 0, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ph = p_phase * 6.2831853;
  float seed = p_phase * 17.3;
  vec2 q = vec2(uv.x / 0.64, (uv.y - 0.10) / 0.38);
  float edge = (fbm(vec2(uv.x * 2.6 + seed, uv.y * 1.9 + seed * 0.7)) - 0.5) * 0.08;
  edge += 0.02 * sin(uv.x * 7.4 + ph) + 0.012 * sin(uv.x * 13.0 - ph);
  float d = (length(q) - 1.0) * 0.34 + edge;
  float inSnow = fill(d);

  float driftWave = 0.05 * sin(uv.x * 6.2 + ph) + 0.025 * sin(uv.x * 11.3 - ph * 1.7);
  float crest = smoothstep(-0.42, 0.20, uv.y + driftWave);
  float lit = smoothstep(-0.52, 0.34, uv.y + driftWave * 0.65);
  vec3 col = mix(c1, c0, lit);
  col = mix(col, c0, crest * 0.28);

  if (PIXEL < 0.07) {
    float ridge = 0.5 + 0.5 * sin((uv.y - uv.x * 0.12) * 34.0 + ph * 2.0);
    col = mix(col, mix(c1, c0, 0.72), ridge * crest * 0.18);
  }
  float grains = pow(max(0.0, sin(uv.x * 41.0 + seed * 3.0) * sin(uv.y * 31.0 + seed)), 12.0);
  col = mix(col, c0, grains * crest * 0.55);

  vec2 meltQ = vec2(uv.x / 0.48, (uv.y - 0.10) / 0.17);
  float meltR = length(meltQ);
  float pool = exp(-meltR * meltR * 2.4);
  float rim = exp(-pow(abs((meltR - 0.82) * 2.6), 2.0));
  float warm = clamp(p_heat, 0.0, 1.0);
  col = mix(col, c2, clamp((pool * 0.92 + rim * 0.35) * warm, 0.0, 1.0));

  float haloA = EDGE * 0.24 * halo(max(d, 0.0), 0.18);
  return vec4(inked(col, d), max(inSnow, haloA));
}`,
});
