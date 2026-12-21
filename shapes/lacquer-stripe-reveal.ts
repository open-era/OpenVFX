import { defineShape } from '../core/define.ts';

export const lacquer = defineShape({
  name: 'lacquer-finish',
  about: 'A continuous polished film with a turned lip and a moving window reflection.',
  params: { gloss: 1, drift: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 box = abs(uv) - vec2(0.81, 0.77);
  float d = length(max(box, 0.0)) + min(max(box.x, box.y), 0.0) - 0.115;
  float lightPos = uv.x - 0.44 * uv.y + 0.44 - p_drift;
  float gleam = 0.22 * fillw(abs(lightPos) - 0.095, 0.28)
              + 0.30 * fillw(abs(lightPos + 0.15) - 0.018, 0.1);
  float lip = fillw(abs(d + 0.043) - 0.018, 0.09);
  float shine = gleam + lip * (0.46 + 0.25 * uv.y) + 0.16 * halo(abs(lightPos), 0.55);
  vec3 paint = mix(c0, c1, 0.22 + 0.13 * uv.y) * (0.35 + 0.12 * uv.y);
  vec3 reflection = mix(c2, c1, 0.32) + 0.45 * c1;
  paint = mix(paint, reflection, clamp(shine * p_gloss, 0.0, 0.92));
  return vec4(inked(paint, d * 1.8), fillw(d, 0.28));
}`,
});

export const scrapedBands = defineShape({
  name: 'lacquer-scraped-bands',
  about: 'Three tooth-edged passes expose a single stationary inlay, leaving a ridge where the coating broke.',
  params: { stage: 0, bands: 7, lean: 0.24, bite: 0.26, grain: 1, salt: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float d = 2.0;
  float ridge = 0.0;
  for (int i = 0; i < 3; i++) {
    float row = float(i);
    float dir = i == 1 ? -1.0 : 1.0;
    float progress = clamp(p_stage - row, 0.0, 1.0);
    float x = dir * uv.x;
    float y = uv.y - (1.0 - row) * 0.435 - 0.09 * uv.x;
    float noiseY = vnoise(vec2(uv.x * 12.0, row + p_salt)) - 0.5;
    float tooth = hash21(vec2(floor(y * 38.0), p_salt + row));
    float head = mix(-0.99, 0.79, smoothstep(0.0, 0.93, progress));
    float front = x - head + p_grain * (0.11 * tooth + 0.09 * y);
    float back = -x - 0.8 + p_grain * 0.13 * (1.0 - tooth);
    float side = abs(y + p_grain * noiseY * 0.085) - p_bite + 0.048 * x * x;
    float cut = max(max(front, back), side);
    d = min(d, cut);
    ridge = max(ridge, fillw(max(max(abs(front) - 0.026, side), back), 0.09) * (1.0 - smoothstep(0.89, 1.0, progress)));
  }
  float across = (uv.x + p_lean * uv.y + 0.76) * p_bands / 1.52;
  float band = mod(floor(across), 3.0);
  vec3 paint = band < 1.0 ? c0 : (band < 2.0 ? c1 : c2);
  float groove = fillw(abs(fract(across) - 0.5) - 0.465, 0.15);
  paint *= (0.67 + 0.33 * groove) * (0.94 + 0.06 * uv.y);
  paint *= 1.0 - 0.34 * fillw(d + 0.027, 0.09) * (1.0 - fillw(d + 0.055, 0.09));
  paint = mix(inked(paint, d * 2.4), c2 * 1.25, ridge);
  return vec4(paint, max(fillw(d, 0.12), ridge));
}`,
});
