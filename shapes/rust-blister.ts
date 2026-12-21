import { defineShape } from '../core/define.ts';

/** A painted steel offcut. Its brushed finish and edge bevel stay still as the paint lifts. */
export const enamelPanel = defineShape({
  name: 'enamel-panel',
  about: 'Brushed enamel on a bevelled panel with recessed fasteners.',
  params: { grain: 0, patina: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 b = abs(uv) - vec2(0.86, 0.62);
    float d = length(max(b, vec2(0.0))) + min(max(b.x, b.y), 0.0) - 0.075;
    float brush = vnoise(uv * vec2(6.0, 110.0) + p_grain);
    float streak = vnoise(uv * vec2(47.0, 3.0) + p_grain);
    float shine = 1.0 - smoothstep(0.01, 0.38, abs(uv.x - uv.y * 0.46 + 0.48));
    float tone = 0.26 + 0.14 * uv.y + 0.19 * shine + 0.08 * brush + 0.06 * streak;
    vec3 paint = mix(c0, c1, tone) * (0.62 + 0.14 * uv.y);
    float bevel = smoothstep(-0.064, -0.042, d);
    paint *= 1.0 + bevel * (0.75 * uv.y - 0.34 * uv.x - 0.12);
    // Oxide creeps out of the recessed seam first, trailing further down the grain.
    float pits = vnoise(uv * 28.0 + p_grain);
    float stain = 0.025 + 0.12 * pits * streak + 0.055 * max(0.0, -uv.y);
    float seep = 1.0 - smoothstep(0.0, stain, abs(d + 0.083));
    paint = mix(paint, c2 * (0.28 + 0.48 * brush), seep * p_patina);
    paint *= 1.0 - 0.36 * stroke(d + 0.083, 0.012);
    vec2 bolt = abs(uv) - vec2(0.79, 0.55);
    float r = length(bolt);
    paint *= 1.0 - 0.64 * fillw(r - 0.051, 0.07);
    float light = clamp(0.42 + 9.0 * dot(bolt * sign(uv), vec2(-0.6, 0.8)), 0.0, 1.0);
    paint = mix(paint, mix(c0 * 0.4, c2, light), fillw(r - 0.035, 0.06));
    return vec4(inked(paint, d * 2.0), fillw(d, 0.09));
  }`,
});

/** Both passes use the same torn boundary so the curled enamel lips follow the exposed oxide. */
export const liftedEnamel = defineShape({
  name: 'lifted-enamel',
  about: 'A swelling paint blister split by angular fissures, with raised lips over a granular pit.',
  params: { seed: 1, pressure: 1, tear: 0, opening: 0.58, roughness: 1, oxide: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 key = vec2(p_seed, p_seed * 0.63);
    float lumps = vnoise(uv * 3.6 + key) - 0.5;
    float grit = vnoise(uv * 13.0 + key) - 0.5;
    float dust = hash21(floor(uv * 49.0 + key));
    vec2 q = uv + p_roughness * vec2(lumps, grit) * vec2(0.17, 0.085);
    float radial = length(q);
    float radius = radial + p_roughness * (lumps * 0.18 + grit * 0.055);
    float rim = radius - 0.83;
    float angle = atan(q.y, q.x + 0.0001);
    float crease = abs(sin(angle * 3.0 + p_seed + 0.45 * sin(angle * 5.0 + p_seed) + lumps));
    float crack = smoothstep(0.0, 0.17, p_tear) * (1.0 - smoothstep(0.04, 0.31, crease));
    float torn = radius + p_roughness * (0.12 * lumps + 0.15 * grit + 0.04 * (dust - 0.5));
    float split = torn - p_opening * p_tear - (0.38 - 0.18 * p_tear) * crack + 0.08 * (1.0 - p_tear);
    split = max(split, rim + 0.065);
    if (p_oxide > 0.5) {
      float scale = vnoise(uv * 7.0 + key);
      float crumb = clamp(0.12 + 0.64 * scale + 0.42 * grit + 0.39 * (dust - 0.5), 0.0, 1.0);
      vec3 rust = mix(c0 * 0.33, c1, crumb * crumb);
      rust = mix(rust, c2, 0.46 * smoothstep(0.69, 0.92, crumb));
      rust *= 0.42 + 0.58 * smoothstep(0.0, 0.12, -split);
      return vec4(inked(rust, split * 2.6), fillw(split, 0.24) * smoothstep(0.0, 0.05, p_tear));
    }
    vec2 sun = vec2(-0.55, 0.83);
    float side = dot(q, sun);
    float slope = smoothstep(0.0, 0.63, radius) * (1.0 - smoothstep(0.63, 0.86, radius));
    float relief = clamp(0.51 + side * slope * 0.86 + lumps * 0.22 + grit * 0.09, 0.0, 1.0);
    vec3 cap = mix(c0, c1, relief) * (0.64 + 0.41 * side);
    cap *= 1.0 - 0.61 * smoothstep(0.64, 0.83, radius);
    float glint = 1.0 - smoothstep(0.04, 0.27, length(q - sun * 0.43));
    cap = mix(cap, c2, glint * 0.74 * p_pressure);
    float peeled = smoothstep(0.0, 0.19, p_tear);
    float curl = peeled * (1.0 - smoothstep(0.0, 0.105, abs(split)));
    float fold = peeled * (1.0 - smoothstep(0.0, 0.052, abs(split - 0.11)));
    cap *= 1.0 - 0.36 * fold;
    vec3 lip = mix(c1, c2, 0.28 * smoothstep(-0.26, 0.34, grit - side));
    cap = mix(cap, lip * (1.13 - 0.35 * side), curl);
    return vec4(inked(cap, rim * 1.9), fillw(rim, 0.5));
  }`,
});
