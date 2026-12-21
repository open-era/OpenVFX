import { defineShape } from '../core/define.ts';

/** The arm and leg sweeps share the same snow surface, including its small hollows. */
export const snowAngelThaw = defineShape({
  name: 'snow-angel-thaw',
  about: 'Rounded sweeps in packed snow, with a raised powder lip and a trailing wet margin.',
  params: { span: 0.72, skirt: 0.56, sweep: 0.82, rim: 0.052, phase: 0, melt: 0, water: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float m = p_melt;
  float grain = vnoise(uv * 42.0 + p_phase);
  float bank = vnoise(uv * 8.0 + p_phase) - 0.5;
  float cut = (0.018 + 0.105 * m) * bank + (grain - 0.5) * 0.022;
  vec2 q = vec2(abs(uv.x), uv.y);

  // Round off the ends of the tracks left by hands and heels.
  vec2 arm = q - vec2(0.083, 0.215 - 0.13 * m);
  float ar = length(arm);
  float side = abs(arm.y) * cos(p_sweep) - arm.x * sin(p_sweep);
  vec2 ad = vec2(ar - p_span * (1.0 - 0.67 * m - 0.29 * m * m * m), side - 0.058 + 0.105 * m * m) + 0.105;
  float wing = length(max(ad, 0.0)) + min(max(ad.x, ad.y), 0.0) - 0.105;
  vec2 leg = vec2(q.x, 0.055 - q.y);
  float lr = length(leg);
  vec2 ld = vec2(lr - 0.89 + 0.65 * m, leg.x * cos(p_skirt) - leg.y * sin(p_skirt) + 0.093 * m) + 0.075;
  float hem = length(max(ld, 0.0)) + min(max(ld.x, ld.y), 0.0) - 0.075;
  float head = length(q - vec2(0.0, 0.56 - 0.445 * m)) - 0.173 + 0.17 * m;
  float coat = length(vec2(q.x, q.y - clamp(q.y, -0.18 + 0.14 * m, 0.326 - 0.26 * m))) - 0.161 + 0.115 * m;
  float track = min(wing, hem);
  float d = min(min(track, head), coat) - 0.021 * pow(max(0.0, 1.0 - abs(track - coat) / 0.084), 2.0) + cut;
  if (p_water > 0.5) {
    float wet = d - p_rim * (0.4 + 1.16 * sin(3.14159 * m) + 0.7 * bank);
    float reflection = smoothstep(0.58, 0.84, vnoise(vec2(uv.x * 9.0, uv.y * 39.0 + 3.0 * m) + p_phase));
    vec3 pool = mix(c0, c1, 0.56 + 0.4 * grain);
    pool = mix(pool, c2, reflection * 0.86);
    return vec4(inked(pool, wet * 2.7), fillw(wet, 0.34));
  }
  // Concentric grooves follow the real arm and leg pivots, not the centre of the print.
  float furrow = sin(46.0 * mix(lr, ar, smoothstep(-0.05, 0.05, hem - wing)) + 2.7 * bank);
  float grooves = smoothstep(0.38, 0.97, furrow) * smoothstep(0.13, 0.31, length(q)) * smoothstep(-0.02, 0.08, coat);
  float shade = smoothstep(-0.74, 0.58, uv.y - 0.43 * uv.x);
  vec3 snow = mix(c0, c1, 0.09 + grain * 0.25 + 0.36 * grooves + 0.26 * shade);
  snow = mix(snow, c2, (0.52 + 0.44 * shade) * smoothstep(-p_rim * 2.3, -p_rim * 0.7, d));
  snow = mix(snow, c1, smoothstep(-p_rim * 0.8, -p_rim * 0.28, d) * (0.78 + 0.22 * grain));
  return vec4(inked(snow, d * 3.4), fillw(d, 0.38));
}`,
});
