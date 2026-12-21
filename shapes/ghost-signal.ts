// A ghost signal band: horizontal scanline bars that extend from their source by `front`, flicker with dropped
// rows and jolting slices, and meander gently. The band sits inside the quad with a margin so its edges never cut
// a bar or a glow. c0 is the hot tip and centre, c1 the body, c2 the deeper shade.
import { defineShape } from '../core/define.ts';

export const ghostSignal = defineShape({
  name: 'ghost-signal',
  about: 'A horizontal band of scanline bars that extends from its source by front, flickers with dropped rows and jolting slices, and meanders, with a clear margin inside its quad.',
  params: { front: 1, flicker: 0.6, shear: 0.45, wobble: 0.14, rows: 6, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  // The band lives in c 0..1 along the beam and y0 -1..1 across it, inside the quad's -1..1 with a margin.
  float c = (uv.x + 0.9) / 1.8;
  float y0 = uv.y / 0.86;
  float env = smoothstep(0.0, 0.22, c);
  // The whole band meanders gently, leaving the source edge straight.
  float wob = p_wobble * env * (0.6 * sin(c * 7.0 + T * 4.3 + SEED * 5.0 + p_phase * 6.2831853)
    + 0.4 * sin(c * 13.0 - T * 6.1 + SEED * 2.0 + p_phase * 9.0));
  float yy = y0 - wob;
  // Flicker slots: rough slots drop rows, jolt slices and break the band into gaps.
  float slot = floor(T * 5.0 + SEED * 11.0 + p_phase * 3.0);
  float slot2 = floor(T * 2.5 + SEED * 7.0 + p_phase * 5.0 + 0.37);
  float burst = step(0.45, hash21(vec2(slot * 0.83 + 1.9, SEED * 9.1 + 0.5)));
  float rough = p_flicker * burst;
  float slice = floor(c * 7.0 + 0.001);
  float jolt = (hash21(vec2(slice * 0.73 + SEED * 4.3, slot2 * 0.61 + 2.3)) - 0.5) * 2.0 * p_shear * rough * env;
  yy += jolt;
  // Scanline bars across the band, at least one art pixel tall in pixel themes.
  float rows = max(p_rows, 2.0);
  float r = (yy * 0.5 + 0.5) * rows;
  float fr = abs(fract(r) - 0.5);
  float hw = max(0.30, 0.30 * PIXEL * rows);
  float dRow = (fr - hw) * (2.0 / rows);
  float rowI = floor(r);
  float drop = p_flicker * (0.16 + 0.5 * burst);
  float rowKeep = step(drop, hash21(vec2(rowI * 0.37 + SEED * 7.3, slot * 0.57 + 3.1)));
  // Whole slices drop out in a rough slot.
  float segI = floor(c * 5.0 + 0.001);
  float segKeep = step(0.30 * rough, hash21(vec2(segI * 0.51 + 1.7, slot * 0.43 + 4.9)));
  // The band ends at front toward the tip and at 0 toward the source, inside the quad.
  float d = max(max(dRow, c - p_front), max(-c, abs(y0) - 1.0));
  float cov = fillw(d, 0.22) * rowKeep * segKeep;
  // Soft glow in soft themes only; flat themes draw solid bars. Both fade before the quad's edge.
  float xSoft = 1.0 - smoothstep(0.0, 0.04, c - p_front);
  float xStart = smoothstep(0.0, 0.04, c);
  float yFade = 1.0 - smoothstep(0.90, 1.00, abs(y0));
  float aura = EDGE * 0.42 * halo(max(dRow, 0.0), 0.24) * xSoft * xStart * yFade * rowKeep * segKeep;
  float bodyGlow = EDGE * 0.26 * halo(abs(yy), 0.95) * xSoft * env * yFade;
  float a = max(cov, max(aura, bodyGlow));
  if (EDGE < 0.2) a = step(0.5, a);
  a *= smoothstep(0.0, 0.015, p_front);
  // Colour: hot at the tip and down the middle, deeper at the outer bars.
  float tipHot = 1.0 - smoothstep(0.0, 0.4, p_front - c);
  float mid = clamp(1.0 - abs(yy) * 0.85, 0.0, 1.0);
  vec3 col = mix(c2, c1, smoothstep(-0.95, 0.95, yy));
  col = mix(col, c0, clamp(0.6 * tipHot + 0.35 * mid, 0.0, 1.0));
  // Soft themes dim the rough slots; flat themes show flicker as dropped rows and jolts.
  col *= 1.0 - step(0.2, EDGE) * 0.4 * rough;
  return vec4(col, a);
}`,
});
