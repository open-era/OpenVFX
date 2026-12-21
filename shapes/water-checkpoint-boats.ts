import { defineShape } from '../core/define.ts';

/** Plan view, bow to the right. A swept windshield separates the foredeck from the engine cover. */
export const raceBoat = defineShape({
  name: 'checkpoint-race-boat',
  about: 'A pointed racing hull with inset gunwales, a glazed cockpit and a stern drive.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x * 1.2;
  float y = abs(uv.y) * 1.2;
  float bow = max(0.0, x + 0.18);
  float beam = 0.85 - 0.16 * x * x - 0.59 * bow * bow;
  float hull = max(y - beam, -x - 0.77);
  float motor = max(abs(x + 0.81) - 0.15, y - 0.28);
  float d = min(hull, motor);
  vec3 paint = mix(c1, c0, fillw(hull + 0.13, 0.11));
  float rail = abs(y - beam + 0.21) - 0.045;
  paint = mix(paint, c2, fillw(max(rail, -x - 0.62), 0.06));
  float stripe = max(y - 0.105, 0.14 - x);
  paint = mix(paint, c2, fillw(stripe, 0.11));
  float glass = max(y - 0.48, max(x + 0.64 * y * y - 0.21, -x - 0.35 + 0.26 * y * y));
  paint = mix(paint, c2, fillw(glass - 0.055, 0.09));
  paint = mix(paint, c1, fillw(glass, 0.19));
  paint = mix(paint, c2, fillw(max(glass + 0.06, abs(x + 0.22 * uv.y - 0.055) - 0.036), 0.05));
  paint = mix(paint, c1, fillw(motor, 0.12));
  return vec4(inked(paint, d), fillw(d, 0.18));
}`,
});

export const timingStripe = defineShape({
  name: 'checkpoint-timing-stripe',
  about: 'A continuous luminous timing wire beside two rows of alternating race checks.',
  params: { cells: 24, pulse: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float col = step(0.0, uv.x);
  float row = floor((uv.y / 0.9 + 1.0) * 0.5 * p_cells);
  float check = mod(row + col, 2.0);
  float side = abs(uv.x);
  float d = side - 0.46;
  vec3 paint = mix(c0, c1, check);
  paint = mix(paint, c2, fillw(abs(side - 0.4) - 0.055 - 0.045 * p_pulse, 0.09));
  float ends = abs(uv.y) - 0.9;
  float shine = halo(max(d, 0.0), 0.38) * fillw(ends, 0.04);
  float power = EDGE * (0.42 + 0.5 * p_pulse);
  return vec4(mix(paint, c1, step(0.46, side)), max(fillw(max(d, ends), 0.07), shine * power));
}`,
});
