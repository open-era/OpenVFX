// Shapes for tech.doorway-laser-rearm: the two columns of emitter sockets on the doorway posts that ignite from
// the bottom up in sequence, and the pool of laser light that spreads onto the floor in front of the threshold.
import { defineShape } from '../core/define.ts';

/**
 * Two columns of round emitter sockets on the inner faces of the doorway posts. Each row holds a left socket and a
 * right socket; a beam leaves the left socket and arrives at the right one. Rows light from the bottom up as
 * `progress` (in row units) passes each row's threshold, flashing bright on ignition and breathing on the hold.
 * c0: bezel metal, c1: lens glass, c2: hot core and ignition flash.
 */
export const socketRows = defineShape({
  name: 'doorway-sockets',
  about: 'Two columns of round emitter sockets that ignite row by row in sequence: c0 bezel, c1 lens, c2 hot core and flash.',
  params: { count: 5, fit: 0.75, row: 0.3, lens: 0.064, sweep: 1.2, progress: 12, pulse: 0, glow: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float last = max(p_count - 1.0, 1.0);
  // Nearest socket row, so adjacent rows never need a loop.
  float rowI = clamp(floor(uv.y / max(p_row, 0.001) + last * 0.5 + 0.5), 0.0, p_count - 1.0);
  float dy = uv.y - (rowI - last * 0.5) * p_row;
  // Fold across the centre so both columns share one round socket distance field.
  vec2 q = vec2(abs(uv.x) - p_fit, dy);
  float dist = length(q);
  float rr = dist / max(p_lens, 0.001);
  float disc = dist - p_lens * 1.42;
  float body = fillw(disc, p_lens * 1.7);
  // Left socket lights when the bar fires; right socket lights when the bar lands on it, sweep rows later.
  float thr = rowI + step(0.0, uv.x) * p_sweep;
  float qthr = p_progress - thr;
  float lf = clamp((qthr + 0.22) / 0.22, 0.0, 1.0);
  // Flat styles are solid: switch on crisp there; soft styles ramp in smoothly.
  float on = EDGE > 0.2 ? lf : step(0.5, lf);
  float fl = qthr > -0.06 ? exp(-2.8 * max(qthr, 0.0)) : 0.0;
  vec3 offLens = c0 * 0.42;
  vec3 onLens = mix(c1, c2, clamp(1.08 - rr, 0.0, 1.0));
  onLens = mix(onLens, c2, clamp(fl * 0.8 + p_pulse * 0.45, 0.0, 1.0) * clamp(1.15 - rr * 0.7, 0.0, 1.0));
  vec3 lens = mix(offLens, onLens, on);
  vec3 bezel = mix(c0, c1, clamp(0.18 + 0.36 * on + 0.3 * p_pulse, 0.0, 1.0));
  vec3 gap = c0 * 0.24;
  float gapM = clamp((rr - 1.0) / 0.1, 0.0, 1.0) * (1.0 - clamp((rr - 1.1) / 0.06, 0.0, 1.0));
  vec3 col = mix(bezel, gap, gapM);
  col = mix(col, lens, 1.0 - clamp((rr - 0.95) / 0.08, 0.0, 1.0));
  // Soft themes get a halo round a lit socket; flat themes keep solid discs.
  float haloA = EDGE * 0.62 * p_glow * halo(max(disc, 0.0), p_lens * 2.6) * on * (0.32 + 0.68 * fl + 0.35 * p_pulse);
  vec3 haloCol = mix(c1, c2, clamp(0.45 + 0.55 * fl + 0.3 * p_pulse, 0.0, 1.0));
  float outA = max(body, haloA);
  vec3 outC = mix(haloCol, col, body);
  return vec4(outC, outA);
}`,
});

/**
 * A pool of laser light on the floor in front of the doorway threshold. Flat styles draw it as a solid ellipse with
 * the theme's ink rim and a hot centre (c1 at the middle, c0 at the rim); soft styles draw it as a soft additive glow.
 */
export const floorPool = defineShape({
  name: 'floor-pool',
  about: 'A pool of light on the floor: a solid ellipse with a hot centre in flat styles, a soft additive glow in soft ones. c0 rim, c1 centre.',
  params: { power: 2.2, bloom: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float d = r - 0.78;
  float body = fillw(d, 0.78);
  float ramp = clamp(1.0 - r / 0.78, 0.0, 1.0);
  float g = pow(ramp, p_power);
  vec3 col = mix(c0, c1, g);
  // 0 in flat styles (EDGE 0.2 or less), 1 in soft styles.
  float softK = clamp((EDGE - 0.2) / 0.4, 0.0, 1.0);
  // The halo ends 0.2 quad units out, before the quad edge (r = 1): nothing is clipped at the border.
  float glowA = EDGE * p_bloom * (0.25 * halo(max(d, 0.0), 0.2) + 0.75 * g) * 0.8;
  float a = mix(body, glowA, softK);
  vec3 flatCol = inked(col, d);
  vec3 softCol = mix(c0, c1, clamp(g * 0.9 + 0.1, 0.0, 1.0));
  return vec4(mix(flatCol, softCol, softK), a);
}`,
});
