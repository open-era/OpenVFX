import { defineShape } from '../core/define.ts';

export const dustSurvey = defineShape({
  name: 'dust-survey',
  about: 'A ground survey lattice with registration crosses and broken corner brackets.',
  params: { cells: 10 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 a = abs(uv);
    float rim = max(a.x, a.y);
    float box = min(a.x, a.y);
    vec2 g = abs(fract(uv * p_cells * 0.5 + 0.5) - 0.5) * (2.0 / p_cells);
    float line = min(g.x, g.y);
    float crosshair = max(line - 0.009, max(g.x, g.y) - 0.032);
    float bracket = max(abs(rim - 0.935) - 0.018, 0.75 - box);
    float crosses = fillw(max(crosshair, rim - 0.89), 0.008);
    float grid = fillw(max(line - 0.004, rim - 0.89), 0.006);
    float corners = fillw(bracket, 0.012);
    float marks = EDGE < 0.2 ? crosses : max(crosses, grid * 0.52);
    return vec4(mix(c0, c1, max(corners, 0.35 * crosses)), max(corners, marks));
  }`,
});

export const dustDensity = defineShape({
  name: 'dust-density',
  about: 'Overlapping airborne dust concentrations projected into a single banded contour map.',
  params: { phase: 0, spread: 0.3, drift: 0.2, bands: 5, eddy: 0.04, peaks: 4, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
    float t = 6.2831853 * U;
    vec2 q = uv + p_eddy * vec2(sin(8.0 * uv.y + p_phase + sin(t)), cos(7.0 * uv.x + cos(t) - p_phase));
    float dust = 0.0;
    // Sum before colouring so two banks acquire a common contour as they meet.
    for (int i = 0; i < 6; i++) {
      float n = float(i);
      float angle = n * 2.39996 + p_phase;
      float clock = t + 1.7 * angle;
      vec2 home = vec2(cos(angle), sin(angle)) * (0.27 + 0.055 * n);
      vec2 path = vec2(sin(clock), 0.68 * cos(clock + n));
      vec2 v = q - home - p_drift * path;
      v.y += p_motion * 0.24 * v.x * sin(angle + t);
      vec2 d = v * vec2(0.88, 1.22) / p_spread;
      float load = 0.86 + p_motion * 0.19 * cos(clock + 0.7);
      dust += step(n + 0.5, p_peaks) * load * exp(-1.8 * dot(d, d));
    }
    dust *= 1.0 - smoothstep(0.72, 0.92, max(abs(uv.x), abs(uv.y)));
    float level = clamp((dust - 0.085) / 0.98, 0.0, 1.0);
    float band = level * p_bands;
    float value = mix(level, floor(band) / p_bands, EDGE < 0.2 ? 1.0 : 0.43);
    vec3 paint = mix(c0, c1, smoothstep(0.0, 0.48, value));
    paint = mix(paint, c2, smoothstep(0.45, 0.8, value));
    float iso = abs(fract(band + 0.5) - 0.5);
    float ridge = (1.0 - smoothstep(0.025, 0.09, iso)) * step(0.5, band) * (1.0 - step(p_bands - 0.5, band));
    paint = mix(paint, c0, ridge * 0.5);
    // Small samples follow the same warped coordinates as the density field.
    vec2 samplePos = q * 22.0 + p_drift * vec2(2.0 * sin(t), cos(t));
    vec2 cell = floor(samplePos);
    float grain = hash21(cell + vec2(17.0, 41.0));
    vec2 offset = 0.54 * (vec2(grain, hash21(cell + 3.0)) - 0.5);
    float fleck = length(fract(samplePos) - 0.5 - offset) - 0.17;
    float fine = fillw(fleck / 22.0, 0.008) * step(0.68 - level * 0.24, grain);
    paint = mix(paint, mix(c2, c0, step(0.48, level)), fine * 0.64);
    float edge = (0.085 - dust) * 0.6;
    return vec4(inked(paint, edge), fillw(edge, 0.035));
  }`,
});
