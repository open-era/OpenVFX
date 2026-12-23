import { defineShape } from '../core/define.ts';

export const dustBloom = defineShape({
  name: 'dust-bloom',
  about:
    'A swirling rosette of cosmic dust petals opening outward from the centre: c0 is the main dust body, ' +
    'c1 the pale filament tips and c2 the deeper fringe.',
  params: {
    /** Outer radius of the bloom inside the quad. */
    radius: 0.88,
    /** How far the bloom has opened outward, 0 (tight bud) to 1 (full rosette). */
    open: 0.6,
    /** Number of petal arms, rounded to a whole number. */
    petals: 5,
    /** Spiral twist of the petal arms across the radius, radians. */
    twist: 1.5,
    /** Turn of the whole rosette inside its quad, radians. */
    turn: 0,
    /** Curl of the ragged billowing noise. */
    curl: 0.9,
    /** Coverage and thickness of the dust. */
    density: 1,
    /** How hollow the heart of the bloom is cleared as it opens, 0 (full) to 1 (hollow). */
    hollow: 0.5,
    /** Noise scale of the billows. */
    detail: 3.1,
    /** Pattern offset so layered copies and seeds draw different clouds. */
    seed: 0,
    /** Coverage threshold: lower draws fuller petals, higher focuses the glowing ridges. */
    cutoff: 0.4,
  },
  glsl: `vec4 shape(vec2 uv) {
  float soft = smoothstep(0.2, 0.45, EDGE);
  if (p_density <= 0.002) return vec4(c0, 0.0);
  float bound = (1.0 - smoothstep(0.84, 1.0, max(abs(uv.x), abs(uv.y)))) * (1.0 - smoothstep(0.9, 1.0, length(uv)));
  if (bound <= 0.001) return vec4(c0, 0.0);

  vec2 suv = rot2(p_turn) * uv;
  float r = length(suv) / max(p_radius, 0.08);
  float rim = mix(0.34, 1.0, clamp(p_open, 0.0, 1.0));
  float ang = atan(suv.y, suv.x);
  float arms = max(1.0, floor(p_petals + 0.5));

  // Spiral dust rays: wispy spokes twisting as they spread, uneven around the circle.
  float spin = p_twist * (0.25 + 0.75 * r) + p_twist * 0.45 * p_open;
  vec2 dir = vec2(cos(ang), sin(ang));
  float uneven = vnoise(dir * (1.7 + 0.55 * arms) + vec2(3.7, 8.2) + p_seed * 5.0);
  float wide = 0.5 + 0.5 * cos(ang * arms + spin);
  float rays = pow(0.5 + 0.5 * cos(ang * (arms * 2.0) + spin * 1.7 + 0.6 + uneven * 2.2), 2.2);
  float arm = pow(wide, 1.0 + 0.6 * clamp(p_curl, 0.0, 1.6)) * (0.4 + 0.9 * uneven) + 0.3 * rays * uneven;

  // Ragged billowing dust: planar domain-warped noise, so the angle wrap never shows.
  vec2 q = suv * p_detail + vec2(5.3, 2.9) * (p_seed * 7.0);
  vec2 w = vec2(fbm(q + vec2(1.7, 4.1)), fbm(q + vec2(6.3, 2.7))) - 0.5;
  float n = fbm(q + w * (1.35 * p_curl) + vec2(0.0, -0.5 * p_open));
  float fine = fbm(q * 2.2 - w * 1.9 + vec2(3.1, 7.7));

  // Irregular blooming rim and a gently thinned dusty heart (never a hard hole).
  float wobble = (n - 0.5) * 0.34 + (uneven - 0.5) * 0.16;
  float outer = smoothstep(rim * 1.04, rim * 0.52, r + wobble * p_open);
  float heart = smoothstep(0.0, 0.6 + 0.8 * rim, r + (fine - 0.5) * 0.3);
  float ring = outer * mix(1.0, 0.55 + 0.45 * heart, clamp(p_hollow, 0.0, 1.0));
  float petal = mix(0.3, 1.0, smoothstep(0.05, max(rim, 0.12), r));

  float field = (n * 0.66 + fine * 0.18 + arm * petal * 0.55 + 0.1) * ring * p_density;
  float d = p_cutoff - field;

  // Coverage: solid organic silhouette in flat themes, feathered light in soft ones.
  float hardCov = fill(d);
  float feather = (1.0 - smoothstep(-0.06, 0.22, d));
  float glowOut = halo(max(d, 0.0), 0.28) * 0.34;
  float cov = mix(hardCov, clamp(feather + glowOut, 0.0, 1.0), soft) * bound;

  // Shade: c2 deep dust in the fringe, c0 main dust in the body, c1 pale filament tips.
  float body = smoothstep(p_cutoff - 0.04, p_cutoff + 0.42, field);
  float tip = smoothstep(p_cutoff + 0.14, p_cutoff + 0.52, field + 0.16 * arm * petal);
  vec3 col = mix(c2, c0, body);
  col = mix(col, c1, clamp(tip * (0.5 + 0.4 * fine), 0.0, 1.0));
  return vec4(inked(col, d), cov);
}
`,
});
