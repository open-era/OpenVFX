import { defineShape } from '../core/define.ts';

// A hanging paper pennant split by a jagged rip down its length. The two pieces share the
// same cut line while tearing: the left sliver appears as the rip front advances, the right
// piece keeps the rest of the pennant. `side` -1 draws the sliver and +1 the remaining flag.
export const paperPennantRip = defineShape({
  name: 'paper-pennant-rip',
  about: 'A triangular paper pennant with a printed band and chevron, split off-centre by a jagged rip.',
  params: { side: 1, front: 0.95, offset: 0.3, jag: 0.1, gap: 0.055, phase: 0, sway: 0, fold: 0 },
  glsl: `float zig(float v) {
  return 2.0 * abs(fract(v) - 0.5) - 1.0;
}

vec4 shape(vec2 uv) {
  float yTop = 0.86;
  float yTip = -0.90;
  float hw = 0.68;

  // Gentle bend of the hanging sheet, fixed along the top edge.
  float hang = clamp((yTop - uv.y) / (yTop - yTip), 0.0, 1.2);
  float bend = p_sway * 0.115 * hang * sin(2.7 * uv.y + p_phase * 2.0);
  float x = uv.x - bend;
  float y = uv.y;

  float t = (y - yTip) / (yTop - yTip);
  float w = hw * t;
  float dY = max(y - yTop, yTip - y);
  float dFlag = max(abs(x) - w, dY);

  // Jagged rip line running down the sheet, always left of the centre line.
  float wander = 0.02 + 0.3 * p_jag;
  float cut = -p_offset + wander * sin(2.4 * y + p_phase)
    + p_jag * (0.78 * zig((y + 1.0) * 2.6 + p_phase) + 0.22 * zig((y + 1.0) * 5.3 + p_phase * 1.73 + 0.3));
  float gap = p_gap * smoothstep(0.0, 0.3, p_front - y);

  float dCut;
  if (p_side < 0.0) {
    dCut = max(p_front - y, x - cut + gap);
  } else {
    dCut = min(y - p_front, cut + gap - x);
  }
  float d = max(dFlag, dCut);

  // Paper body: warm grain, a dipped lower third and crisp printed bands in the accent colour.
  float grain = vnoise(vec2(x * 21.0 + p_phase * 3.0, y * 47.0));
  vec3 paper = mix(c0, c1, 0.09 * grain);
  float lower = fillw(y + 0.22, 0.05);
  paper = mix(paper, c1, 0.94 * lower);
  float band = fillw(abs(y - 0.48) - 0.07, 0.05);
  paper = mix(paper, c2, 0.95 * band);
  float chev = fillw(abs(abs(x) - 0.78 * (y + 0.10)) - 0.05, 0.05);
  paper = mix(paper, c2, 0.92 * chev);

  // Crease shading as the loose paper curls and tumbles.
  float crease = 0.5 + 0.5 * sin((x * 1.4 + y * 0.9) * 4.6 + p_phase * 1.7 + p_fold * 2.4);
  paper = mix(paper, c1, 0.45 * p_fold * smoothstep(0.38, 0.96, crease));

  // Ragged torn fibre along the rip.
  float torn = smoothstep(p_front - 0.015, p_front + 0.015, y);
  float nearCut = 1.0 - smoothstep(0.0, 0.05, abs(x - cut));
  float rag = 0.5 + 0.5 * hash21(vec2(floor(y * 50.0), 4.0 + p_phase));
  vec3 col = mix(paper, c2, 0.85 * torn * nearCut * rag);
  col = mix(col, c1, 0.35 * torn * nearCut);
  return vec4(inked(col, d), fill(d));
}`,
});
