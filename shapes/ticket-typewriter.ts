// The printed face of a paper ticket: chamfered paper stock, a thick border frame, a footer band,
// a five-point seam stamp, a tear-off perforation line, serial bars, a small round seal and a baseline rule.
// c0 paper (primary), c1 printed ink and footer band (secondary), c2 stamp, trim and perforation (accent).
// `pad` keeps the drawn body inside the quad so its soft edge and ink outline never clip.
import { defineShape } from '../core/define.ts';

export const ticketFace = defineShape({
  name: 'ticket-face',
  about: 'Printed paper ticket face: chamfered paper, border frame, footer band, star stamp, perforation slots, serial bars, seal and a rule.',
  params: { span: 1, height: 0.6, chamfer: 0.14, reveal: 1, rule: -0.25, grain: 0.3, pad: 0.78 },
  glsl: `vec4 shape(vec2 uv) {
  float span = max(p_span, 0.08);
  float hh = max(p_height, 0.05);
  float pad = clamp(p_pad, 0.4, 1.0);
  float x = uv.x * span / pad;
  float y = uv.y * hh / pad;
  float ch = clamp(p_chamfer, 0.0, min(span, hh) * 0.85);

  // Chamfered left corners, square right edge where the curling stub joins.
  float dBox = max(abs(x) - span, abs(y) - hh);
  float dCut = max(-span - hh + ch - x + y, -span - hh + ch - x - y);
  float dBody = max(dBox, dCut);
  // Reveal wipe running left to right as the stock pops out.
  float edge = -span - 0.08 + clamp(p_reveal, 0.0, 1.0) * (2.0 * span + 0.22);
  float dAll = max(dBody, x - edge);

  // Paper: soft vertical light, fibre grain and a diagonal sheen, all in the paper role.
  float g = p_grain;
  float fibre = 0.55 * vnoise(vec2(x * 8.0 + g * 23.0, y * 24.0 + g * 11.0))
              + 0.45 * vnoise(vec2(x * 21.0 - g * 9.0, y * 6.0 + 3.0));
  float lift = 0.5 * smoothstep(-hh, hh, y) + 0.28 * (fibre - 0.5);
  vec3 paper = c0 * (0.84 + 0.28 * lift);
  float sheen = 1.0 - smoothstep(0.0, 0.55, abs(x * 0.42 + y * 0.9 - (g * 0.7 - 0.35)));
  paper = paper * (1.0 + 0.16 * sheen);

  // Printed footer band across the bottom in pure ink colour.
  float dBand = max(abs(x) - (span - 0.115), abs(y + 0.3725) - 0.0675);
  float band = fillw(max(dBand, dBody), 0.2);

  // Thick printed border frame, clipped to the body.
  float ix = span - 0.085;
  float iy = hh - 0.085;
  float dRim = max(abs(x) - ix, abs(y) - iy);
  float frame = fillw(max(abs(dRim) - 0.024, dBody), 0.2);
  // Thin inner trim line around the face.
  float ix2 = span - 0.15;
  float iy2 = hh - 0.15;
  float dRim2 = max(abs(x) - ix2, abs(y) - iy2);
  float trim = fillw(max(abs(dRim2) - 0.013, dBody), 0.14);

  // Perforation slots beside the tear-off stub.
  float slotY = abs(mod(y + 0.07, 0.14) - 0.07) - 0.04;
  float slot = fillw(max(abs(x - (span - 0.072)) - 0.03, max(slotY, dBody + 0.02)), 0.14);

  // Printed title bar along the top right, opposite the stamp.
  vec2 bq = vec2(x - 0.19, y - (hh - 0.27));
  float dBar = length(vec2(max(abs(bq.x) - max(span - 0.42, 0.02), 0.0), bq.y)) - 0.045;
  float titleBar = fillw(max(dBar, dBody), 0.16);

  // Five-point star stamp in the top left corner, inside a ring.
  vec2 sp = vec2(x + span - 0.29, y - (hh - 0.285));
  float sr = length(sp);
  float seg = 1.2566371;
  float a0 = abs(atan(sp.y, sp.x) - 1.5707963);
  a0 = abs(a0 - seg * floor(a0 / seg + 0.5));
  float R = 0.085;
  float r0 = 0.43 * R;
  float hs = 0.5 * seg;
  float starR = R * r0 * sin(hs) / max(r0 * sin(hs - a0) + R * sin(a0), 0.0001);
  float star = fillw((sr - starR) * 0.92, 0.16);
  float ring = fillw(abs(sr - (R + 0.038)) - 0.014, 0.14);

  // Serial bars printed across the footer band on the left.
  float bx = x + span - 0.2;
  float by = y + 0.3725;
  float cellW = 0.042;
  float ci = floor(bx / cellW);
  float lx = (bx - ci * cellW) / cellW - 0.5;
  float bw = 0.22 + 0.54 * hash21(vec2(ci, 7.3 + g * 19.0));
  float dBars = max(abs(by) - 0.05, (abs(lx) - bw * 0.5) * cellW);
  float dBarsX = max(-0.02 - bx, bx - 0.5);
  float bars = fillw(max(max(dBars, dBarsX), dBody), 0.14);

  // Small round seal stamped on the footer band at the right.
  vec2 cp = vec2(x - (span - 0.29), y + 0.3725);
  float cr = length(cp);
  float seal = fillw(abs(cr - 0.056) - 0.013, 0.14);
  float sealDot = fillw(cr - 0.024, 0.14);

  // Printed rule sitting under the typed line.
  float dRule = max(abs(y - p_rule) - 0.011, abs(x) - (span - 0.23));
  float rule = fillw(max(dRule, dBody), 0.14);

  float ink = max(max(frame, ring), max(seal, rule));
  float accent = max(max(trim, slot), max(max(max(star, bars), sealDot), titleBar));

  vec3 paint = mix(paper, c1, band * 0.95);
  paint = mix(paint, c1 * 0.72, ink * 0.95);
  paint = mix(paint, c2, accent * 0.95);
  return vec4(inked(paint, dAll), fillw(dAll, 0.3));
}`,
});
