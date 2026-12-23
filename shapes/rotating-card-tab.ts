import { defineShape } from '../core/define.ts';

// A thick paper index card standing upright on its vertical axis, drawn in the
// shape's own card frame: x across the card, y up. The shader intersects the view
// ray with the card's two faces and its paper edge, so turning the card shows its
// reverse print, foreshortens its face and reveals the thickness of its tab.
const cardFrame = `
float cardBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float cardSdf(vec2 p) {
  float body = cardBox(p, vec2(p_halfW, p_halfH), 0.055);
  vec2 tc = vec2(p_tabX, p_halfH + p_tabH * 0.5 - 0.06);
  float tab = cardBox(p - tc, vec2(p_tabW * 0.5, p_tabH * 0.5 + 0.06), 0.05);
  return min(body, tab);
}
float cardRuleH(vec2 p, float y, float ht, float xmax) {
  return fillw(max(abs(p.y - y) - ht, abs(p.x) - xmax), 0.07);
}
float cardRuleV(vec2 p, float x, float ht, float ymin, float ymax) {
  return fillw(max(abs(p.x - x) - ht, max(ymin - p.y, p.y - ymax)), 0.07);
}
`;

export const cardSheet = defineShape({
  name: 'rotating-card-sheet',
  about: 'A thick paper index card with a top tab, ruled front, postmarked back, shaded paper edge and a moving sheen.',
  params: {
    yaw: 0, halfW: 0.56, halfH: 0.64, tabW: 0.34, tabH: 0.19, tabX: 0.26,
    thick: 0.045, sheen: 1.4, sheenAmt: 0.7, persp: 0.10,
  },
  glsl: `${cardFrame}
vec4 shape(vec2 uv) {
  float cs = cos(p_yaw);
  float sn = sin(p_yaw);
  float csc = abs(cs) < 0.003 ? (cs < 0.0 ? -0.003 : 0.003) : cs;

  // Screen ray meets the card's mid plane (x across, y up); a small perspective
  // term narrows the far side without ever crossing zero inside the quad.
  float den = csc - uv.x * sn * p_persp;
  float sdn = den < 0.0 ? -1.0 : 1.0;
  den = sdn * max(abs(den), 0.006);
  float x = uv.x / den;
  vec2 q = vec2(x, uv.y * (1.0 + x * sn * p_persp));

  // Near face at +thick/2 and far face at -thick/2 along the view direction.
  float delta = 0.5 * p_thick * sn / csc;
  float dFace = cardSdf(q - vec2(delta, 0.0));
  float dFar = cardSdf(q + vec2(delta, 0.0));
  float fMask = fillw(dFace, 0.16);
  float eMask = fillw(dFar, 0.16) * (1.0 - fMask);
  float dAll = min(dFace, dFar);

  // Edge-on strip: the sheet's thickness when the faces collapse to a line.
  float halfT = max(0.004, 0.5 * p_thick * abs(sn));
  float dStrip = cardBox(vec2(uv.x, uv.y - p_tabH * 0.5), vec2(halfT, p_halfH + p_tabH * 0.5), 0.012);
  float eo = (1.0 - smoothstep(0.0, 0.02, abs(cs)));
  float sMask = fillw(dStrip, 0.08) * eo;

  float grain = vnoise(q * vec2(38.0, 46.0));
  float side = cs < 0.0 ? -1.0 : 1.0;
  vec3 face = mix(c0, c1, 0.05 + 0.06 * grain);

  if (side > 0.0) {
    // Front: printed header rules, margin line, ruled lines and an index box.
    float head = max(cardRuleH(q, 0.435, 0.025, 0.44), cardRuleH(q, 0.385, 0.013, 0.44));
    float margin = cardRuleV(q, -0.405, 0.012, -0.55, 0.34);
    float rules = max(max(cardRuleH(q, 0.13, 0.016, 0.44), cardRuleH(q, -0.08, 0.016, 0.44)),
                      max(cardRuleH(q, -0.29, 0.016, 0.44), cardRuleH(q, -0.50, 0.016, 0.44)));
    face = mix(face, c1, 0.95 * head);
    face = mix(face, c1, 0.85 * margin);
    face = mix(face, c2, 0.90 * rules);
    float indexBox = cardBox(q - vec2(-0.47, 0.53), vec2(0.062, 0.045), 0.014);
    face = mix(face, c1, 0.92 * fillw(indexBox, 0.06));
  } else {
    // Reverse: heavy secondary paper stock, light ruling and a round accent postmark.
    face = mix(c0, c1, 0.74 + 0.06 * grain);
    float rules = max(max(cardRuleH(q, 0.22, 0.014, 0.44), cardRuleH(q, -0.02, 0.014, 0.44)),
                      cardRuleH(q, -0.26, 0.014, 0.44));
    face = mix(face, c0, 0.55 * rules);
    vec2 mark = q - vec2(0.19, -0.34);
    face = mix(face, c2, 0.90 * fillw(abs(length(mark) - 0.15) - 0.017, 0.07));
    face = mix(face, c0, 0.72 * fillw(abs(length(mark) - 0.075) - 0.013, 0.06));
  }

  // Index tab: coloured paper tab with a lighter label patch and one written mark.
  float dTabRegion = max(abs(q.x - p_tabX) - p_tabW * 0.5, p_halfH - q.y);
  float tabMask = fillw(dTabRegion, 0.07);
  vec3 tab = mix(c2, c1, 0.10 + 0.12 * grain);
  float ph = max(0.006, p_tabH * 0.5 - 0.032);
  vec2 pc = vec2(p_tabX, p_halfH + p_tabH * 0.52);
  float labelBox = cardBox(q - pc, vec2(max(0.02, p_tabW * 0.5 - 0.045), ph), 0.022);
  tab = mix(tab, mix(c0, c1, 0.42), 0.92 * fillw(labelBox, 0.07));
  tab = mix(tab, c1, 0.80 * cardRuleH(q - pc, 0.0, max(0.005, ph * 0.34), p_tabW * 0.26));
  face = mix(face, tab, tabMask);

  // Light sheen sweeping diagonally over the face as the card turns.
  float sd = q.x * 0.68 - q.y * 0.73;
  float band = (1.0 - smoothstep(0.0, 0.30, abs(sd - p_sheen)));
  band *= band;
  face = mix(face, mix(c0, c2, 0.32), 0.62 * band * p_sheenAmt);

  vec3 edgeCol = mix(c2, c1, 0.25);
  vec3 col = mix(edgeCol, face, fMask);
  float cov = max(max(fMask, eMask), sMask);
  float dInk = min(dAll, dStrip + (1.0 - eo) * 5.0);
  return vec4(inked(col, dInk), cov);
}`,
});

export const turntableRing = defineShape({
  name: 'rotating-card-ring',
  about: 'A glowing floor ring with a dashed inner ring turning under it and one bright bead.',
  params: { radius: 0.78, width: 0.075, ticks: 12, spin: 0, bead: 0.4 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x + 0.00001);
  float mainRing = fillw(abs(r - p_radius) - p_width * 0.5, 0.10);

  float rt = p_radius - p_width * 1.45;
  float wt = p_width * 0.62;
  float cell = 6.28318531 / max(1.0, p_ticks);
  float seg = a / cell + p_spin;
  float arcD = (abs(fract(seg) - 0.5) - 0.27) * cell * rt;
  float tick = fillw(max(abs(r - rt) - wt * 0.5, arcD), 0.08);

  vec2 bp = vec2(cos(p_bead), sin(p_bead)) * p_radius;
  float bead = fillw(length(uv - bp) - p_width * 0.92, 0.08);

  vec3 col = mix(c1, c0, tick);
  col = mix(col, c2, bead);
  return vec4(col, max(max(mainRing, tick), bead));
}`,
});
