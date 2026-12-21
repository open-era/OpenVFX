import { defineShape } from '../core/index.ts';

// Pass 0 draws the granular sand bed and its drying rings; pass 1 draws the glossy wet
// film and the sliding corridor of reflected sunlight. Both share the same patch outline.
export const wetSand = defineShape({
  name: 'wet-sand-sparkles',
  about: 'A rounded wet sand patch with drying ring crests and a moving film of reflected sunlight.',
  params: { pass: 0, depth: 0.68, rings: 4, grain: 46, gloss: 1, drift: 1 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv / vec2(1.0, p_depth);
    vec2 seed = vec2(PLAY * 11.0, PLAY * 7.0);
    float wide = vnoise(q * 2.7 + seed);
    float fine = vnoise(q * 11.5 + seed);
    vec2 a = abs(q);
    float r = pow(pow(a.x, 2.3) + pow(a.y, 2.3), 1.0 / 2.3);
    float edge = r - (0.86 + (wide - 0.5) * 0.10 + (fine - 0.5) * 0.02);
    vec2 grains = q * p_grain;
    float grit = hash21(floor(grains) + seed);
    float speck = hash21(floor(grains * 0.47 + seed));
    float phase = r * p_rings / 0.84 + 0.03 * (fine - 0.5);
    float ridge = fract(phase);
    if (p_pass < 0.5) {
      vec3 bed = mix(c0, c1, 0.20 + 0.36 * grit + 0.26 * step(0.88, grit));
      // A damp trough sits just behind each drying crest, darker than the raised sand.
      float trough = smoothstep(0.82, 0.98, ridge) + (1.0 - smoothstep(0.03, 0.18, ridge));
      bed = mix(bed, c1, 0.42 * trough);
      // The crests catch light as pale raised lines; a wet line traces the film front.
      float crest = 1.0 - smoothstep(0.04, 0.12, abs(ridge - 0.70));
      float wetLine = (1.0 - smoothstep(0.0, 0.07, ridge)) * (1.0 - smoothstep(0.0, 0.07, 1.0 - ridge));
      bed = mix(bed, c2, 0.66 * crest + 0.36 * wetLine);
      // Mineral flecks in the sand pick up the sun.
      float fleck = step(0.90, speck) * (0.5 + 0.5 * crest);
      bed = mix(bed, c2, 0.60 * fleck);
      bed *= 0.92 + 0.14 * grit;
      bed = mix(bed, c1, 0.28 * smoothstep(-0.09, 0.0, edge));
      return vec4(inked(bed, edge), fillw(edge, 0.085));
    }
    // Pass 1: glossy film and sunlight reflected across it. Every motion is periodic in U.
    float beat = sin(6.28318 * U * 2.0 + PLAY * 6.28318);
    vec2 flow = q * vec2(3.0, 11.0) + seed;
    float ripple = vnoise(flow + vec2(0.9 * beat, 0.45 * sin(6.28318 * U + PLAY * 5.0)) * p_drift);
    float path = q.x * 0.78 + q.y * 0.62 - 0.20 * sin(6.28318 * U + PLAY * 4.0) * p_drift;
    float band = exp(-4.2 * path * path);
    float spec = ripple * 0.62 + band * (0.42 + 0.09 * p_gloss);
    float t = clamp((p_gloss - 0.4) / 1.3, 0.0, 1.0);
    float thr = mix(0.93, 0.69, t);
    float inside = smoothstep(-0.10, 0.0, -edge);
    float specD = (thr - spec - (1.0 - inside) * 0.4) * 0.15;
    // A narrow glossy lip marks the front of the film where the ring is drying.
    float lip = abs(r - 0.68) - 0.015 * (0.55 + 0.45 * p_gloss);
    float d = max(min(specD, lip), edge + 0.004);
    vec3 sky = mix(c0, c1, clamp(spec * 0.95, 0.0, 1.0));
    sky = mix(sky, c2, smoothstep(thr + 0.09, thr + 0.24, spec));
    return vec4(sky, fillw(d, 0.032));
  }`,
});
