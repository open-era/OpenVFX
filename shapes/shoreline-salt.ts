import { defineShape } from '../core/define.ts';

/** The shallow water sheet and its ragged foam line on the far side of the waterline. */
export const shoreWater = defineShape({
  name: 'shore-water',
  about: 'A curved band of shallow water with a ragged foam line and a wet sheen below it.',
  params: { curve: 0.1, kx: 3, water: 0.6, foamW: 0.05, wet: 0.3, front: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float yc = p_curve * sin(uv.x * p_kx);
  float q = uv.y - yc;
  // Wash front sweeping along the band: only what lies left of p_front is drawn.
  float frontX = p_front * 2.3 - 1.15 + (vnoise(vec2(uv.y * 7.0, 3.0)) - 0.5) * 0.16;
  float inFront = fillw((uv.x - frontX) * 0.7, 0.6);
  float border = fill(max(abs(uv.x), abs(uv.y)) - 0.97);
  // Shallow water sheet from the waterline to a wavy outer edge.
  float qTop = p_water * (0.7 + 0.3 * vnoise(vec2(uv.x * 4.2 + T * 0.22, 2.0))
    + 0.12 * (vnoise(vec2(uv.x * 11.0 - T * 0.35, 12.0)) - 0.5));
  float waterD = max(q - qTop, -q + 0.012);
  float waterA = fill(waterD);
  float rill = vnoise(vec2(uv.x * 6.0 + T * 0.32, q * 8.0 - T * 0.45));
  float band = 0.5 + 0.5 * sin(uv.x * 13.0 - T * 2.1 + q * 26.0);
  vec3 wcol = mix(c1, c0, clamp(0.35 + 0.45 * rill + 0.25 * band, 0.0, 1.0));
  // Ragged foam line riding the waterline.
  float rag = (vnoise(vec2(uv.x * 20.0 + SEED * 7.0, 3.0)) - 0.5) * 0.05
            + (vnoise(vec2(uv.x * 36.0 - T * 0.7, 6.0)) - 0.5) * 0.022;
  float fw = p_foamW * (0.55 + 0.7 * vnoise(vec2(uv.x * 14.0 - T * 0.5, 9.0)));
  float dFoam = abs(q - rag) - fw;
  float foamA = fillw(dFoam, 0.3);
  // Wet sheen the swash leaves just below the waterline.
  float wetEdge = -p_wet * (0.6 + 0.5 * vnoise(vec2(uv.x * 5.0, 14.0)))
                + (vnoise(vec2(uv.x * 23.0, 17.0)) - 0.5) * 0.035;
  float wetD = max(q - wetEdge, -q - 0.004);
  float sheen = pow(0.5 + 0.5 * sin(uv.x * 14.0 + q * 32.0 - T * 1.6), 2.0);
  float wetA = fillw(wetD, 0.5) * (0.6 + 0.4 * sheen);
  vec3 col = mix(wcol, mix(c1, c0, 0.35 + 0.3 * sheen), 1.0 - waterA);
  col = mix(col, c2, clamp(foamA * 1.25 + wetA * 0.3, 0.0, 1.0));
  float a = max(waterA * 0.88, max(foamA, wetA * 0.7));
  float d = min(waterD, min(dFoam, wetD));
  return vec4(inked(col, d * 0.8), a * inFront * border);
}`,
});

/** The granular salt crust that dries along the waterline, with bright grains among its facets. */
export const saltCrust = defineShape({
  name: 'salt-crust',
  about: 'A ragged band of granular salt crust hugging the waterline, with bright flecks.',
  params: { curve: 0.1, kx: 3, width: 0.3, front: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float yc = p_curve * sin(uv.x * p_kx);
  float q = uv.y - yc;
  float frontX = p_front * 2.3 - 1.15 + (vnoise(vec2(uv.y * 7.0, 5.0)) - 0.5) * 0.16;
  float inFront = fillw((uv.x - frontX) * 0.7, 0.6);
  float border = fill(max(abs(uv.x), abs(uv.y)) - 0.96);
  float n1 = vnoise(vec2(uv.x * 11.0 + SEED * 5.0, 4.0));
  float n2 = vnoise(vec2(uv.x * 29.0, 9.0));
  float low = -p_width * (0.5 + 0.75 * n1) - (n2 - 0.5) * 0.03;
  float top = 0.04 + (n1 - 0.5) * 0.034 + (n2 - 0.5) * 0.018;
  float d = max(q - top, low - q);
  // Granular facets: each little cell is a shade, and a few are bright salt flecks.
  vec2 cell = floor(vec2(uv.x * 28.0, uv.y * 32.0));
  float h = hash21(cell + 3.7);
  float facet = 0.5 + 0.5 * sin(cell.x * 1.7 + cell.y * 2.3 + h * 6.2831);
  float grain = 0.5 + 0.5 * h;
  float speck = step(0.8, h);
  vec3 col = mix(c1, c2, clamp(grain * 0.7, 0.0, 1.0));
  col = mix(col, c0, clamp(speck * 0.9 + facet * 0.45 + 0.15, 0.0, 1.0));
  return vec4(inked(col, d), fillw(d, 0.28) * inFront * border);
}`,
});
