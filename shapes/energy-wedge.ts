// A headline of bold invented block letters and the slanted wedge that wipes it into view.
//
// Both shapes share one frame so they line up: the quad is as wide as the headline and 2 units of `p` high, and
// `p = uv * (ASPECT, 1)` gives round coordinates (p.y runs -1..1, p.x runs -ASPECT..ASPECT). The wedge's leading edge
// is the line dot(p, dir) = front, where dir is the wipe direction turned by `slant` from the horizontal. A pixel of
// lettering shows once the wedge has passed it and sharpens over `focus`. The letters are invented shapes, not a
// real alphabet, so no language or brand is spelled. Nothing reads T or SEED: a play is a pure function of its age.
import { defineShape } from '../core/define.ts';

const FRAME = `
// Wipe direction: along +x, turned by slant.
vec2 wedgeDir(float slant) { return vec2(cos(slant), sin(slant)); }
// How far a point is revealed: 0 until the wedge has passed it, 1 once it has focused.
float wedgeReveal(vec2 p, float front, float width, float focus, float slant) {
  return clamp((front - width - dot(p, wedgeDir(slant))) / max(focus, 1e-3), 0.0, 1.0);
}
`;

/** The wedge: a bright slanted strip, hot at its leading edge, cooling to its tail. */
export const wedgeStrip = defineShape({
  name: 'wedge-strip',
  about:
    'The wipe: a slanted strip whose leading edge is the line dot(p, dir) = front. c0 its body, c1 the hot leading ' +
    'edge, c2 its cooled tail. width is its length along the wipe, slant the wipe angle in radians, taper turns its ' +
    'tail edge to make it a wedge, edge the breadth of the hot edge, soft how soft a soft style draws its edges.',
  params: { front: -4, width: 0.6, slant: 0.4, taper: 0.2, edge: 0.1, soft: 1 },
  thin: '',
  glsl: `${FRAME}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  vec2 dir = wedgeDir(p_slant);
  vec2 dir2 = wedgeDir(p_slant + p_taper);
  float s1 = dot(p, dir) - p_front;                              // negative behind the leading edge
  float s2 = (p_front - p_width) - dot(p, dir2);                 // negative ahead of the tail edge
  float d = max(max(s1, s2), abs(p.y) - 0.9);
  float a = fillw(d, 0.1 + 0.4 * p_soft);
  float along = clamp(-s1 / max(p_width, 1e-3), 0.0, 1.0);       // 0 at the leading edge, 1 at the tail
  vec3 col = mix(c0, c2, smoothstep(0.35, 1.0, along));
  col = mix(c1, col, smoothstep(0.0, max(p_edge, 0.02) / max(p_width, 0.2), along));
  return vec4(inked(col, d), a);
}`,
});

/** The lettering: a row of bold invented block letters, or their drop shadow. */
export const wedgeLetters = defineShape({
  name: 'wedge-letters',
  about:
    'A row of bold invented capital shapes revealed by the wedge: c0 the face, c1 the hot rim and the flash of a letter ' +
    'as it arrives, c2 the foot of the face and, in mode 0, the whole drop shadow. mode 1 draws the face, 0 only the shadow. cols is the number of letters, ' +
    'weight the stroke weight, drop how far each letter rises as it focuses, soft the blur of an unfocused letter, ' +
    'flat 1 for styles with no see-through paint (a letter then grows from a half-weight stroke instead of blurring).',
  params: { front: -4, width: 0.6, slant: 0.4, focus: 0.7, cols: 6, weight: 1, drop: 0.25, soft: 1, flat: 0, mode: 1, sx: 0.07, sy: -0.09 },
  thin: '',
  glsl: `${FRAME}
float wedgeSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float t = clamp(dot(pa, ba) / dot(ba, ba), 0.0, 1.0);
  return length(pa - ba * t);
}
// One invented capital in a box about 1.1 wide and 2 high (y up): the distance to its centre-lines.
float wedgeGlyph(vec2 g, int k) {
  if (k == 0) return min(min(wedgeSeg(g, vec2(-0.55, -1.0), vec2(0.0, 1.0)), wedgeSeg(g, vec2(0.0, 1.0), vec2(0.55, -1.0))), wedgeSeg(g, vec2(-0.3, -0.35), vec2(0.3, -0.35)));
  if (k == 1) return min(min(wedgeSeg(g, vec2(-0.5, -1.0), vec2(-0.5, 1.0)), wedgeSeg(g, vec2(0.5, -1.0), vec2(0.5, 1.0))), wedgeSeg(g, vec2(-0.5, 0.0), vec2(0.5, 0.0)));
  if (k == 2) return abs(length(g * vec2(1.0, 0.56)) - 0.56) * 0.85;
  if (k == 3) return min(min(wedgeSeg(g, vec2(-0.45, -1.0), vec2(-0.45, 1.0)), wedgeSeg(g, vec2(-0.45, 1.0), vec2(0.5, 1.0))), min(wedgeSeg(g, vec2(-0.45, 0.0), vec2(0.35, 0.0)), wedgeSeg(g, vec2(-0.45, -1.0), vec2(0.5, -1.0))));
  if (k == 4) return min(wedgeSeg(g, vec2(-0.55, 1.0), vec2(0.55, 1.0)), wedgeSeg(g, vec2(0.0, 1.0), vec2(0.0, -1.0)));
  if (k == 5) return min(wedgeSeg(g, vec2(-0.45, 1.0), vec2(-0.45, -1.0)), wedgeSeg(g, vec2(-0.45, -1.0), vec2(0.55, -1.0)));
  if (k == 6) return min(min(wedgeSeg(g, vec2(-0.5, -1.0), vec2(-0.5, 1.0)), wedgeSeg(g, vec2(0.5, -1.0), vec2(0.5, 1.0))), wedgeSeg(g, vec2(-0.5, 1.0), vec2(0.5, -1.0)));
  return min(min(wedgeSeg(g, vec2(-0.5, 1.0), vec2(0.5, 1.0)), wedgeSeg(g, vec2(0.5, 1.0), vec2(-0.5, -1.0))), wedgeSeg(g, vec2(-0.5, -1.0), vec2(0.5, -1.0)));
}
vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  float ax = 0.9 * ASPECT;
  if (abs(p.x) > ax || abs(p.y) > 0.97) return vec4(0.0);
  float r = wedgeReveal(p, p_front, p_width, p_focus, p_slant);
  if (r <= 0.0) return vec4(0.0);
  float cols = max(1.0, floor(p_cols + 0.5));
  float cw = 2.0 * ax / cols;
  float ci = clamp(floor((p.x + ax) / cw), 0.0, cols - 1.0);
  vec2 cc = vec2(-ax + (ci + 0.5) * cw, 0.0);
  vec2 lp = p - cc;
  float rise = p_drop * (1.0 - r) * (1.0 - r);
  lp.y += rise;
  bool face = p_mode > 0.5;
  if (!face) lp -= vec2(p_sx, p_sy);
  const float HH = 0.55;                                    // half-height of a letter in p units
  vec2 g = lp / HH;
  g.x /= min(1.0, 0.5 * cw / (0.62 * HH));                  // narrow a letter that would overrun its cell
  float h = hash21(vec2(ci * 2.7 + 5.0, PLAY * 37.0));
  int k = int(floor(h * 7.999));
  float dist = wedgeGlyph(g, k) * HH;
  float full = 0.21 * p_weight * HH;
  // A flat style has no blur and no see-through paint: the stroke grows from half weight instead.
  float grow = mix(1.0, 0.5 + 0.5 * smoothstep(0.0, 0.6, r), p_flat);
  float hw = full * grow * step(0.001, r);
  float d = dist - hw;
  float a = fillw(d, 0.06 + (1.0 - r) * p_soft * 0.9 * (1.0 - p_flat)) * mix(smoothstep(0.0, 0.3, r), 1.0, p_flat);
  if (!face) return vec4(c2, a * 0.85);
  float depth = clamp(-d / max(hw, 1e-4), 0.0, 1.0);
  vec3 face0 = mix(c0, c2, 0.55 * (1.0 - smoothstep(-0.9, 0.3, g.y)));   // face, deepening toward the foot
  vec3 col = mix(c1, face0, smoothstep(0.0, 0.45, depth));    // hot rim
  col = mix(col, c1, (1.0 - r) * 0.7);                      // a letter arrives hot and settles
  return vec4(inked(col, d), a);
}`,
});
