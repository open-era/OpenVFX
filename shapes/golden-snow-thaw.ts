import { defineShape } from '../core/define.ts';

/** The same warped ice boundaries drive the light, the undercut snow and the wet bed. */
export const snowThaw = defineShape({
  name: 'golden-snow-thaw',
  about: 'Scalloped banks of powder dwindling on either side of a spreading network of hot cracks.',
  params: { pass: 0, seed: 0, depth: 0.76, cells: 2.6, seam: 0.02, thaw: 0.44, rough: 1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv / vec2(1.0, p_depth);
  vec2 j = vec2(p_seed, 7.1 - p_seed);
  float r = length(q);
  float drift = vnoise(q * 4.5 + j) - 0.5;
  float grain = vnoise(q * 21.0 - j) - 0.5;
  float bank = r - 0.82 + p_rough * (0.19 * drift + 0.047 * grain);
  float heat = smoothstep(0.025, p_thaw, U);
  float reach = 1.16 * heat - 0.08 - r - drift * 0.17;
  float wet = smoothstep(p_thaw * 0.51, 0.86, U);
  float drain = smoothstep(0.66, 0.965, U);
  vec2 p = (q + p_rough * vec2(drift * 0.10 + grain * 0.024,
             0.08 * (vnoise(q * 6.0 - j) - 0.5) - 0.028 * grain)) * p_cells + j;
  vec2 cell = floor(p);
  vec2 f = fract(p);
  float first = 9.0;
  float second = 9.0;
  float face = 0.0;
  vec2 flake = vec2(0.0);
  for (int y = -1; y <= 1; ++y) {
    for (int x = -1; x <= 1; ++x) {
      vec2 g = vec2(float(x), float(y));
      float a = hash21(cell + g);
      vec2 center = g + 0.14 + 0.72 * vec2(a, hash21(cell + g + 3.73));
      float d = dot(center - f, center - f);
      second = min(second, max(first, d));
      if (d < first) { first = d; face = a; flake = center - f; }
    }
  }
  float crack = (sqrt(second) - sqrt(first)) * 0.5 / p_cells;
  float wake = smoothstep(-0.03, 0.16, reach);
  float opening = wake * (p_seam * 1.65 + wet * wet * (0.37 + 0.12 * grain));
  float crust = max(bank + 0.19 * wet, opening - crack - 0.085 * (1.0 - wake));
  float channel = max(bank + 0.025, max(-reach, crack - p_seam * (1.0 - drain)));
  if (p_pass < 0.5) {
    float pool = bank - 0.023 + 0.95 * drain + 0.04 * grain * wet;
    float ripple = sin(34.0 * q.y + drift * 7.0 - 15.0 * U + sin(5.0 * q.x + U * 6.0));
    float sheen = smoothstep(0.22, 0.96, ripple) * smoothstep(-0.2, 0.21, drift + 0.21 * grain);
    vec3 water = mix(c0, c1, 0.24 + 0.4 * sheen + 0.31 * drift);
    water = mix(water, c2, 0.88 * smoothstep(0.84, 1.0, ripple) * smoothstep(-0.08, 0.29, grain));
    return vec4(inked(water, pool * 2.8), fillw(pool, 0.16));
  }
  if (p_pass < 1.5) {
    float edge = smoothstep(-0.06, -0.006, crust);
    float shadow = smoothstep(-0.08, 0.15, drift - q.y * 0.16 + grain * 0.12);
    vec3 powder = mix(c1, c0, 0.045 + 0.32 * shadow + 0.07 * face);
    powder = mix(powder, c2, edge * (0.55 + 0.3 * shadow));
    // Fold into sixths to etch a tiny branched crystal on the unbroken crust.
    float angle = abs(mod(atan(flake.y, flake.x + 0.00001) + 3.7 * face, 1.0472) - 0.5236);
    vec2 arm = length(flake) * vec2(cos(angle), sin(angle));
    float twig = max(abs(arm.y - arm.x + 0.08) * 0.707, arm.x - 0.147);
    float crystal = min(max(arm.y, arm.x - 0.19), twig) - 0.015;
    float frost = fillw(crystal / p_cells, 0.018) * smoothstep(0.28, 0.56, face);
    powder = mix(powder, c2, 0.46 * frost * (1.0 - wet));
    return vec4(inked(powder, crust * 3.5), fillw(crust, 0.075));
  }
  float fade = 1.0 - smoothstep(0.58, 0.88, U);
  float hot = max(channel + p_seam * (1.0 - fade) * 1.25, bank + drain + 0.024);
  float filament = fillw(hot, 0.05);
  float haze = halo(max(hot, 0.0), p_seam * 3.3) * EDGE * 0.62 * fillw(bank + 0.02, 0.08);
  vec3 metal = mix(c0, c1, 0.46 * smoothstep(0.0, 0.7, 1.0 - crack / p_seam) * (0.5 + 0.5 * sin(15.0 * r - U * 21.0)));
  return vec4(metal, max(filament, haze) * fade);
}`,
});
