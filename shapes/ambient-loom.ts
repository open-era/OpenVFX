// Shapes for a backstrap loom: the sheet of warp threads and the strip of cloth already woven at its near end.
//
// Both share one frame. The quad is centred half way along the sheet, so a point of the quad is read as a place on
// the sheet in effect units: x runs from 0 (the strap) to `length` (the post), y across the threads. Every
// animated term reads U (layer time 0..1, repeating a whole number of times per period) and never T or SEED, so a
// looping layer shows no jump at the seam. Colours come only from c0, c1 and c2.
import { defineShape } from '../core/define.ts';

export const warpSheet = defineShape({
  name: 'warp-sheet',
  about:
    'A flat sheet of parallel threads between a strap (x = 0) and a post (x = length), alternate threads in c0 and ' +
    'c1. Taut threads are straight; slack ones ripple. A shed lifts every second thread (thicker) round x = shedAt. ' +
    'The quad must be centred at length / 2 along the sheet with half-width length / 2 + margin.',
  params: {
    /** Distance from the strap to the post, in units. */
    length: 3,
    /** Half the width of the sheet, in units. */
    spread: 0.8,
    /** Threads across the sheet. Rounded to a whole number. */
    count: 10,
    /** Thread width in units (a flat theme thins it as the layer fades). */
    width: 0.07,
    /** Slack ripple amplitude in units; 0 is dead straight. */
    slack: 0,
    /** How open the shed is, 0..1: lifted threads are thick, lowered ones thin. */
    shed: 0,
    /** Where along the sheet the shed opens, in units. */
    shedAt: 1.4,
    /** 0 draws every thread in c0, 1 alternates c0 and c1. */
    stripe: 1,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * SIZE.x + p_length * 0.5, uv.y * SIZE.y);
  float n = max(floor(p_count + 0.5), 2.0);
  float sp = 2.0 * p_spread / (n - 1.0);
  float xn = clamp(q.x / max(p_length, 0.1), 0.0, 1.0);
  float lens = exp(-pow(abs((q.x - p_shedAt) / 0.7), 2.0)) * p_shed;
  float k0 = floor(q.y / max(sp, 1e-3) + (n - 1.0) * 0.5 + 0.5);
  float best = 1e3;
  float bestD = 1e3;
  float odd = 0.0;
  float halfW = 0.0;
  for (int j = -2; j <= 2; j++) {
    float i = k0 + float(j);
    float ok = step(0.0, i) * step(i, n - 1.0);
    float isOdd = mod(i, 2.0);
    float y = (i - (n - 1.0) * 0.5) * sp;
    y += p_slack * sin(3.14159 * xn) * sin(xn * 7.0 + i * 1.9 - U * 12.5663706);
    float w = 0.5 * p_width * (1.0 + lens * (0.9 - 1.5 * isOdd));
    float d = abs(q.y - y);
    float better = ok * step(d - w, best);
    best = mix(best, d - w, better);
    bestD = mix(bestD, d, better);
    odd = mix(odd, isOdd, better);
    halfW = mix(halfW, w, better);
  }
  float toUv = 1.0 / SIZE.y;
  float dEnd = max(-q.x, q.x - p_length);
  float end = fillw(dEnd * toUv, 0.2);
  float wuv = max(halfW * toUv, 1e-4);
  float line = stroke(bestD * toUv, wuv);
  float a = max(line, EDGE * 0.3 * halo(max(best * toUv, 0.0), wuv * 4.0 + 0.03)) * end;
  vec3 rgb = mix(c0, c1, odd * p_stripe);
  return vec4(rgb, a);
}`,
});

export const wovenCloth = defineShape({
  name: 'woven-cloth',
  about:
    'The cloth already woven at the strap end of the sheet: packed stripes of c0, c1 and c2 running along the ' +
    'threads, crossed by weft rows every `pitch` units that slide toward the weaver as `scroll` grows. Same frame ' +
    'as warp-sheet. Rows of the whole strip are the same colours at scroll and scroll + pitch, so a loop closes.',
  params: {
    /** Distance from the strap to the post, in units: only fixes the frame. */
    length: 3,
    /** Half the width of the cloth, in units. */
    spread: 0.8,
    /** Stripes across the cloth. Rounded to a whole number. */
    count: 10,
    /** Where the cloth begins, in units from the strap. */
    from: 0.12,
    /** Where the woven edge is, in units from the strap. */
    edge: 1,
    /** Distance between weft rows, in units. */
    pitch: 0.2,
    /** How far the rows have slid toward the strap, in units. */
    scroll: 0,
    /** Weft row thickness as a share of the pitch. */
    row: 0.3,
  },
  thin: 'row',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * SIZE.x + p_length * 0.5, uv.y * SIZE.y);
  float n = max(floor(p_count + 0.5), 2.0);
  float sp = 2.0 * p_spread / n;
  float s = floor(q.y / sp + n * 0.5);
  float inside = step(0.0, s) * step(s, n - 1.0);
  float m = mod(s, 3.0);
  vec3 base = m < 0.5 ? c0 : (m < 1.5 ? c1 : c2);
  float rowPos = (p_edge - q.x - p_scroll) / max(p_pitch, 0.02);
  float f = abs(fract(rowPos) - 0.5) * 2.0;
  float tick = step(1.0 - p_row, f);
  vec3 rgb = mix(base, base * 0.7, tick);
  float edgeD = max(max(p_from - q.x, q.x - p_edge), abs(q.y) - p_spread);
  float a = fillw(edgeD / SIZE.y, 0.3) * inside;
  return vec4(inked(rgb, edgeD / SIZE.y), a);
}`,
});
