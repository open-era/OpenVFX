// Shapes for the needle skip shockwave: a spinning vinyl record seen from above, and the tonearm with its
// cartridge and stylus that rides across it. Colours arrive as roles: c0 body, c1 grooves and shade, c2 label,
// sheen and cartridge.
import { defineShape } from '../core/define.ts';

/** A vinyl record lying flat: rim, concentric grooves, a printed label, a sheen wedge and a radial scratch that turns with it. */
export const vinylDisc = defineShape({
  name: 'vinyl-disc',
  about: 'A vinyl record seen face-on with a rim band, concentric grooves, a printed label, a rotating sheen and a radial scratch.',
  params: { grooves: 26, label: 0.33, scratch: 0.65, sheen: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float dDisc = r - 0.92;
  vec3 col = c0;
  // Rim band and a bright outer edge.
  float rim = smoothstep(0.825, 0.845, r) * (1.0 - smoothstep(0.915, 0.925, r));
  col = mix(col, c1, rim * 0.9);
  col = mix(col, c2, smoothstep(0.895, 0.912, r) * 0.65 * p_sheen);
  // Concentric grooves with a slow sheen across two opposite sectors. Art pixels are coarse: when the groove
  // spacing falls below about two art pixels the lines blend away instead of breaking into moire.
  float px = PIXEL;
  float inG = smoothstep(p_label - 0.005, p_label + 0.005, r) * (1.0 - smoothstep(0.818, 0.838, r));
  float span = max(0.83 - p_label, 0.001);
  float spacing = span / max(p_grooves, 1.0);
  float vis = smoothstep(max(px * 0.45, 1e-4), max(px * 2.2, 2e-4), spacing);
  float gs = (r - p_label) / span;
  float f = fract(gs * p_grooves);
  float gl = 1.0 - smoothstep(0.06, 0.26, min(f, 1.0 - f));
  gl *= vis;
  float sw = pow(max(cos(ang * 2.0 - 0.6), 0.0), 4.0);
  vec3 gcol = mix(c0, c1, gl * 0.8);
  gcol = mix(gcol, c2, sw * 0.5 * p_sheen * (0.35 + 0.65 * gl));
  col = mix(col, gcol, inG);
  // Printed label: accent face, inner ring, two offset print marks and the spindle hole.
  float inLab = 1.0 - smoothstep(p_label - 0.006, p_label + 0.006, r);
  vec3 lcol = mix(c2, c1, smoothstep(p_label * 0.72, p_label * 0.96, r) * 0.5);
  float labRing = 1.0 - smoothstep(0.012, 0.028, abs(r - p_label * 0.6));
  lcol = mix(lcol, c1, labRing * 0.75);
  vec2 m1 = vec2(cos(2.35), sin(2.35)) * p_label * 0.55;
  vec2 m2 = vec2(cos(-0.55), sin(-0.55)) * p_label * 0.68;
  float md = max(0.075, px * 1.4);
  lcol = mix(lcol, c1, 1.0 - smoothstep(md * 0.55, md, length(uv - m1)));
  lcol = mix(lcol, c0, (1.0 - smoothstep(md * 0.35, md * 0.75, length(uv - m2))) * 0.9);
  lcol = mix(lcol, c1, 1.0 - smoothstep(max(0.032, px * 0.8), max(0.055, px * 1.2), r));
  col = mix(col, lcol, inLab);
  // A radial scratch bright in the accent colour, fixed to the disc so the spin reads.
  vec2 sd = vec2(cos(p_scratch), sin(p_scratch));
  float along = dot(uv, sd);
  float perp = abs(uv.x * sd.y - uv.y * sd.x);
  float scOn = smoothstep(0.28, 0.36, along) * (1.0 - smoothstep(0.84, 0.9, along));
  float swid = max(0.018, px * 0.55);
  float sc = (1.0 - smoothstep(swid * 0.55, swid * 1.4, perp)) * scOn;
  col = mix(col, c2, sc * 0.9);
  return vec4(inked(col, dDisc), fill(dDisc));
}`,
});

/** A pivoted tonearm: pivot cap, tapered arm bar, cartridge head and slim stylus tip at the right end. */
export const tonearm = defineShape({
  name: 'tonearm',
  about: 'A pivoted tonearm across the record with an accent cartridge head and a slim stylus tip at the end.',
  params: { aspect: 5, head: 0.62, tip: 0.1 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_aspect, uv.y);
  float a = p_aspect;
  // Pivot centre and stylus tip both sit inside the quad with a margin for the ink outline.
  float x0 = -0.94 * a + 0.42;
  float x1 = 0.94 * a;
  // Arm bar from the pivot to the cartridge, gently tapering.
  float armEnd = 0.46 * a;
  float t = clamp((q.x - x0) / max(armEnd - x0, 0.001), 0.0, 1.0);
  float hh = mix(0.5, 0.3, t);
  float dArm = max(abs(q.y) - hh, max(x0 - q.x, q.x - armEnd));
  // Cartridge block at the end of the arm.
  float hx0 = 0.44 * a;
  float hx1 = x1 - p_tip * 2.0 * a;
  float dHead = max(abs(q.y) - p_head, max(hx0 - q.x, q.x - hx1));
  // Slim stylus tip from the cartridge to the contact point.
  float tx = (q.x - hx1) / max(x1 - hx1, 0.0001);
  float th = 0.22 * (1.0 - clamp(tx, 0.0, 1.0));
  float dTip = max(max(-tx, tx - 1.0) * (x1 - hx1), abs(q.y) - th);
  // Pivot cap.
  float dCap = length(q - vec2(x0, 0.0)) - 0.42;
  float d = min(min(dArm, dHead), min(dTip, dCap));
  // Arm bar: accent, with a counterweight band near the pivot and a soft roll across its width.
  vec3 col = c0;
  col *= 0.84 + 0.16 * (1.0 - smoothstep(-0.5, 0.5, q.y));
  // A bright glint stripe along one side keeps the arm legible over any record palette.
  float hl = 1.0 - smoothstep(0.05, 0.16, abs(q.y + hh * 0.55));
  col = mix(col, c2, hl * 0.55);
  float band = 1.0 - smoothstep(0.03, 0.06, abs(q.x - (x0 + 0.22 * a)));
  col = mix(col, c2, band * 0.85);
  // Cartridge: bright body with a darker slot and a shaded lower edge.
  vec3 hcol = c2;
  hcol *= 0.82 + 0.18 * (1.0 - smoothstep(-0.6, 0.6, q.y));
  float slot = 1.0 - smoothstep(0.012, 0.034, abs(q.x - mix(hx0, hx1, 0.45)));
  hcol = mix(hcol, c1, slot * 0.8);
  float wHead = 1.0 - smoothstep(-0.025, 0.025, dHead - dArm);
  col = mix(col, hcol, wHead);
  // Stylus tip: bright accent/core, the point that scratches the groove.
  vec3 tcol = mix(c0, c2, 0.45);
  float wTip = 1.0 - smoothstep(-0.025, 0.025, dTip - min(dArm, dHead));
  col = mix(col, tcol, wTip);
  // Pivot cap: concentric accent ring with a darker centre bolt.
  float cr = length(q - vec2(x0, 0.0));
  vec3 capCol = mix(c2, c0, smoothstep(0.0, 0.42, cr));
  capCol = mix(capCol, c1, 1.0 - smoothstep(0.09, 0.16, cr));
  float wCap = 1.0 - smoothstep(-0.025, 0.025, dCap - min(dArm, dTip));
  col = mix(col, capCol, wCap);
  return vec4(inked(col, d * 2.2), fillw(d, 0.4));
}`,
});
