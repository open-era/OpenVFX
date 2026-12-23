// Shapes for radio and signal effects.
import { defineShape } from '../core/define.ts';

/**
 * A tuning dial drawn on a wide quad, in three switchable layers so a game can recolour or remove each: the plate with
 * its scale of tick marks (`body`), the station lamps that light as the needle comes near (`lamps`) and the needle
 * (`nd`). Every length is a fraction of the quad's half-HEIGHT, and x runs along the width, so the quad's aspect is
 * kept and the whole dial scales with the quad. c0 is the plate rim and the unlit lamps, c1 the ticks and lit lamps, c2
 * the needle and the hot centre of a lit lamp. `needle` is the needle's x in the same measure.
 */
export const radioDial = defineShape({
  name: 'radio-dial',
  about: 'A radio tuning dial: a plate with a scale, station lamps that light near the needle, and the needle itself.',
  params: {
    hw: 1.5, hh: 0.4, round: 0.12, ticks: 24, stations: 5, needle: 0, nw: 0.03, reach: 0.3, lamp: 0.09, jit: 0.4,
    body: 1, lamps: 0, nd: 0, line: 0.02,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(SIZE.x / max(SIZE.y, 0.001), 1.0);
  float px = PIXEL;
  vec3 rgb = c0;
  float a = 0.0;

  if (p_body > 0.5) {
    vec2 b = abs(q) - vec2(p_hw, p_hh) + p_round;
    float dPlate = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - p_round;
    float lw = max(p_line, px);
    float dRim = abs(dPlate + lw) - lw;
    float pitch = 2.0 * p_hw * 0.94 / max(p_ticks, 1.0);
    float ix = floor((q.x + p_hw * 0.94) / pitch + 0.5);
    float tx = abs(q.x + p_hw * 0.94 - ix * pitch);
    float major = step(mod(ix, 5.0), 0.5);
    float yBase = -p_hh * 0.72;
    float yTop = yBase + p_hh * mix(0.26, 0.5, major);
    float inScale = step(0.0, ix) * step(ix, p_ticks);
    float dTick = max(tx - max(p_line * 0.7, px), max(yBase - q.y, q.y - yTop));
    dTick = mix(1.0, dTick, inScale);
    rgb = inked(c0 * 0.5, dPlate);
    a = fill(dPlate);
    rgb = mix(rgb, c1, fillw(dRim, p_line * 2.0));
    rgb = mix(rgb, c1, fillw(dTick, p_line * 2.0) * step(dPlate, -lw));
    return vec4(rgb, a);
  }

  if (p_lamps > 0.5) {
    vec3 grey = c0 * 0.2;
    float hot = 0.0;
    float bloom = 0.0;
    for (int i = 0; i < 8; i++) {
      float on = step(float(i) + 0.5, p_stations);
      float f = (float(i) + 0.5) / max(p_stations, 1.0);
      float jit = (hash21(vec2(float(i), floor(PLAY * 97.0))) - 0.5) * p_jit / max(p_stations, 1.0);
      float x = (f * 2.0 - 1.0 + jit) * p_hw * 0.84;
      float lit = exp(-pow(abs((p_needle - x) / max(p_reach, 0.02)), 2.0));
      vec2 c = q - vec2(x, p_hh * 0.34);
      vec2 s = vec2(p_lamp, p_hh * 0.3);
      vec2 b = abs(c) - s + p_lamp;
      float d = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - p_lamp;
      vec3 cl = mix(grey, mix(c1, c2, lit * lit), clamp(lit * 1.3, 0.0, 1.0));
      float cov = fillw(d, p_lamp * 1.5) * on;
      rgb = mix(rgb, inked(cl, d), cov);
      a = max(a, cov);
      bloom = max(bloom, on * EDGE * lit * 0.7 * halo(max(d, 0.0), 0.1 + 0.35 * p_reach));
    }
    bloom *= 1.0 - smoothstep(0.8, 1.0, max(abs(uv.x), abs(uv.y)));
    rgb = mix(c1, rgb, step(0.001, a));
    return vec4(rgb, max(a, bloom));
  }

  float nw = max(p_nw, px);
  vec2 b = abs(vec2(q.x - p_needle, q.y)) - vec2(nw, p_hh * 1.22) + nw;
  float d = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - nw;
  return vec4(inked(mix(c1, c2, 0.6), d), fillw(d, nw * 2.0));
}`,
});
