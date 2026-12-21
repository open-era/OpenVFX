// Shape for ambient.cloth-lift-woven-chair: a dust cover draped over a chair whose hem lifts, billows and
// gathers upward and aside until the chair beneath is uncovered.
import { defineShape } from '../core/define.ts';

/**
 * The lifting chair cover. A draped sheet with a domed crown over the chair back, soft pleats, diagonal
 * spill folds, a woven trim band and a rolled hem; its lower hem rises and curls over as progress goes 0 to 1,
 * the sheet gathers inward and drifts sideways, and everything leaves the quad so it ends empty.
 *
 * Paint with color 'secondary', color2 'primary', color3 'accent': c0 fills the deep pleat valleys, c1 the
 * lit fold ridges, c2 the rolled hem and trim band. `solid` 1 selects stepped shading for flat themes;
 * `under` 1 darkens the trailing underside. Otherwise it is smooth.
 */
export const chairCloth = defineShape({
  name: 'chair-cloth',
  about: 'A draping dust cover over a chair that gathers upward, billows and drifts aside, its rolled hem curling away to reveal what lies beneath.',
  params: { progress: 0, folds: 5.5, billow: 0.6, curl: 0.65, lean: 0.26, solid: 0, under: 0, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float p = clamp(p_progress, 0.0, 1.0);
  float e = p * p * (3.0 - 2.0 * p);
  float sd = p_seed * 6.2831853;
  // The cover gathers inward and drifts sideways as it is whisked up off the chair.
  float x = uv.x - p_lean * e * 0.82;
  float y = uv.y;
  float span = (0.76 - 0.40 * e) + (0.022 - 0.008 * e) * sin(3.3 * y + sd + 1.4 * p)
    + 0.010 * sin(5.9 * y - sd * 0.6);
  // Domed crown over the chair back at rest; as it lifts the sheet narrows toward a gathered top in frame.
  float dome = 0.88 - 0.16 * x * x - 0.03 * x * x * e;
  float topY = mix(dome, 0.84, e) + 0.024 * sin(2.7 * x + sd * 0.8 + 0.9 * p) * (0.5 + 0.5 * p) * (1.0 - 0.6 * e);
  float topSpan = span * mix(1.0, 0.45, e);
  // Lifting hem: the middle bows higher, the corners trail and flutter as it rises.
  float base = mix(-0.80, 1.16, e);
  float g = 0.3 + 0.7 * p;
  float lead = (0.22 * (1.0 - x * x / max(span * span, 0.12)) + 0.06 * sin(sd + 1.1) * x) * p_billow * p;
  float fl = (0.055 * sin(4.5 * x + sd + 6.6 * p) + 0.028 * sin(7.8 * x - 1.7 * sd + 11.0 * p)) * p_billow;
  float hem = base + (lead + fl) * g;
  // The sheet gathers narrower toward the gripped top, opening out to its full hem below.
  float vy = clamp((y - topY) / max(0.08, hem - topY), 0.0, 1.0);
  float bound = mix(topSpan, span, smoothstep(0.0, 0.55, vy));
  float dEdge = max(max(abs(x) - bound, hem - y), y - topY);
  float body = fillw(dEdge, 0.1);
  if (body <= 0.0) return vec4(0.0);

  float dh = y - hem;
  // Rolled hem lip along the lifting edge, with a darker crease just above it.
  float rollW = (0.06 + 0.14 * p_curl) * (0.8 + 0.2 * sin(3.3 * x + sd + 4.0 * p));
  float inRoll = 1.0 - smoothstep(rollW * 0.72, rollW, dh);
  float crease = smoothstep(rollW, rollW * 1.3, dh) * (1.0 - smoothstep(rollW * 1.3, rollW * 1.9, dh));

  // Vertical pleats, swaying and bunching as the sheet is drawn up.
  float v = clamp(dh / max(0.08, topY - hem), 0.0, 1.0);
  float sn = x / max(span, 0.3);
  float phase = 3.14159265 * p_folds * sn + (0.45 + 1.2 * p) * sin(2.7 * y + sd + 2.2 * p * p_billow) + sd;
  float pinch = 1.0 - 0.22 * sn * sn * (0.4 + 0.6 * p);
  float wv = 0.5 + 0.5 * sin(phase * pinch) + 0.12 * sin(2.0 * phase + 0.8);
  float lit = smoothstep(0.08, 0.94, wv);
  float band = 0.5 + 0.5 * cos(4.2 * v + 2.3 * sn * p_billow - 1.7 * p);
  // Soft diagonal drapes spilling down from the crown of the cover.
  float drape = 0.5 + 0.5 * cos(5.0 * (y - 0.22 * x * x) + 1.3 * sd + 2.4 * p);
  float cel = max(step(0.5, p_solid), 1.0 - smoothstep(0.1, 0.4, EDGE));
  lit = mix(0.48, lit, 0.86);
  if (cel > 0.5) lit = floor(lit * 3.0 + 0.5) / 3.0;
  float weave = 0.5 + 0.5 * sin(42.0 * sn + 14.0 * y) * sin(25.0 * y - 10.0 * sn);
  float light = clamp(0.1 + 0.56 * lit + 0.12 * band + 0.16 * drape + 0.04 * weave * (1.0 - cel), 0.0, 1.0);
  if (cel > 0.5) light = floor(light * 3.0 + 0.5) / 3.0;

  vec3 dye = mix(c0, c1, light);
  float rollHi = 1.0 - smoothstep(0.0, rollW * 0.62, dh);
  dye = mix(dye, c2, clamp(inRoll * 0.8, 0.0, 1.0));
  dye = mix(dye, c1, rollHi * 0.34);
  // A narrow woven trim band set a little above the hem.
  float trim = 1.0 - smoothstep(0.012, 0.03, abs(v - 0.105));
  dye = mix(dye, c2, trim * 0.5 * (1.0 - inRoll));
  dye *= (1.0 - 0.26 * crease) * (0.74 + 0.26 * light);
  dye *= mix(1.0, 0.62, clamp(p_under, 0.0, 1.0));
  return vec4(inked(dye, dEdge), body);
}`,
});
