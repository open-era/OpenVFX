// Shapes for ambient.lute-fret-binding: a turning wooden spool of wound sheep gut on its peg,
// and a tapered pale lute neck with fret-binding layout notches and an illuminated alignment groove.
import { defineShape } from '../core/define.ts';

/**
 * A wooden spool on a central peg, wound with concentric spiral coils of pale gut.
 * `wound` (0..1) shrinks the gut winding inward as thread pays off; `spin` turns the spool and coils;
 * `coils` sets the ridge density; `gloss` drives the diagonal lamp sheen; `open` scales cleanly to 0 for flat themes.
 * c0 = wound gut coils, c1 = wooden flanges and coil grooves, c2 = central peg and glossy rim highlight.
 */
export const gutSpool = defineShape({
  name: 'gut-spool',
  about: 'A turning wooden spool wound with spiral gut coils on a central peg, shrinking as thread unwinds.',
  params: { wound: 1, spin: 0, coils: 6, gloss: 1, open: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  float live = step(0.02, op);
  vec2 q = uv / max(op, 0.02);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float turn = ang - p_spin;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Outer wooden spool flange (radius 0.90) and wound gut body.
  float dOuter = r - 0.90;
  float bodyA = fill(dOuter) * live;

  // Wound gut radius shrinks noticeably as thread unwinds from the spool.
  float gutR = mix(0.42, 0.78, clamp(p_wound, 0.0, 1.0));
  float pegR = 0.28;
  float pinR = 0.16;

  // Masks for the concentric rings of the spool face.
  float inGut = fill(max(r - gutR, pegR - r));
  float inCollar = fill(max(r - pegR, pinR - r));
  float inPin = fill(r - pinR);

  // Turned wooden flange with four bold rotating spokes so spool rotation reads at a glance.
  float spoke = 0.5 + 0.5 * cos(turn * 4.0);
  vec3 flangeRgb = mix(c1, c2, 0.34 * smoothstep(0.55, 0.92, spoke));

  // Archimedean spiral windings across the gut face, rotating with p_spin.
  float spiralPhase = r * max(p_coils, 2.0) * 6.2831853 - turn;
  float ridge = 0.5 + 0.5 * sin(spiralPhase);
  float groove = smoothstep(0.12, 0.88, ridge);
  vec3 gutRgb = mix(mix(c1, c0, 0.36), c0, groove);

  // Workshop lamp specular gloss across the wound coils (diagonal highlight band).
  vec2 nq = q / max(r, 1e-4);
  float lamp = abs(dot(nq, vec2(0.7071, 0.7071)));
  float glossAmt = clamp(p_gloss, 0.0, 2.5);
  float sheen = smoothstep(0.52, 0.95, lamp) * smoothstep(0.28, 0.88, ridge) * clamp(0.42 * glossAmt, 0.0, 0.9);
  gutRgb = mix(gutRgb, c2, sheen);

  // Inner wooden hub collar and rotating peg pin with a clear cross-grain notch.
  float notch = smoothstep(0.70, 0.95, abs(cos(turn * 2.0)));
  vec3 collarRgb = mix(c1, c0, 0.28 * notch);
  vec3 pinRgb = mix(c2, c1, 0.42 * (1.0 - smoothstep(0.0, 0.035, abs(sin(turn)) * r - 0.025)));

  // Composite face colours cleanly from outside in.
  vec3 face = flangeRgb;
  face = mix(face, gutRgb, inGut);
  face = mix(face, collarRgb, inCollar);
  face = mix(face, pinRgb, inPin);

  // Crisp divider rings between flange, gut, and hub (kept visible in flat and pixel themes).
  float seamW = max(0.022, 0.7 * px);
  float seam = max(stroke(r - gutR, seamW), stroke(r - pegR, seamW));
  face = mix(face, mix(c1, INK, 0.48), seam * 0.7);

  // Apply the theme's ink outline on the outer rim and soft outer glow in soft themes.
  vec3 rgb = inked(face, dOuter);
  float glowA = EDGE * 0.36 * clamp(0.5 + 0.35 * glossAmt, 0.0, 1.0) * halo(max(dOuter, 0.0), 0.16) * live;
  float a = max(bodyA, glowA);
  vec3 outRgb = mix(mix(c0, c2, 0.45), rgb, bodyA / max(a, 1e-4));
  return vec4(outRgb, a);
}`,
});

/**
 * A tapered pale lute neck lying horizontally across the bench, marked with fret-binding notches
 * and a central alignment groove that lights up from left to right as the gut thread settles flat.
 * c0 = wooden neck body, c1 = fret notch ticks and end nut, c2 = lit thread-alignment groove.
 */
export const luteNeck = defineShape({
  name: 'lute-neck',
  about: 'A tapered lute neck bar with fret-binding notches and a central groove that lights up as the thread settles.',
  params: { len: 0.9, taper: 0.24, frets: 7, lit: 0, open: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  float live = step(0.02, op);
  vec2 sz = max(SIZE, vec2(0.01));
  vec2 p = uv * sz;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  // Neck half-length and gently tapered half-height in real effect units.
  float hx = sz.x * clamp(p_len, 0.2, 0.96);
  float tx = clamp((p.x + hx) / max(2.0 * hx, 1e-4), 0.0, 1.0);
  float baseH = sz.y * 0.68 * op;
  float halfH = baseH * mix(1.0, 1.0 - clamp(p_taper, 0.0, 0.5), tx);
  float corner = max(halfH * 0.28, 0.01);

  // Rounded tapered neck silhouette in units, normalised by sz.y for theme-consistent edge and ink.
  float dx = abs(p.x) - max(hx - corner, 0.0);
  float dy = abs(p.y) - max(halfH - corner, 0.0);
  float dBar = length(max(vec2(dx, dy), 0.0)) + min(max(dx, dy), 0.0) - corner;
  float dNorm = dBar / sz.y;
  float bodyA = fill(dNorm) * live;

  // Subtle horizontal wood grain and slight bevel across the neck width.
  float across = clamp(abs(p.y) / max(halfH, 1e-4), 0.0, 1.0);
  vec3 wood = mix(c0, mix(c0, c2, 0.24), (1.0 - across) * 0.55);

  // Evenly spaced fret-binding layout marks across the fingerboard, plus the right-hand nut bar.
  float fretCount = max(p_frets, 3.0);
  float fPos = tx * fretCount;
  float fDist = abs(fract(fPos) - 0.5) * (2.0 * hx / fretCount);
  float fLine = fill((fDist - max(0.021, 0.65 * px * sz.y)) / sz.y) * step(0.08, tx) * step(tx, 0.90);
  float nut = smoothstep(0.89, 0.92, tx);
  vec3 col = mix(wood, c1, max(fLine * 0.92, nut * 0.95));

  // Central thread-seating groove that brightens left-to-right as the gut settles flat along the neck.
  float litMask = smoothstep(p_lit + 0.04, p_lit - 0.08, tx) * step(0.01, p_lit);
  float grooveH = max(halfH * 0.26, 0.65 * px * sz.y);
  float groove = fill((abs(p.y) - grooveH) / sz.y) * step(0.03, tx) * step(tx, 0.92);
  col = mix(col, c2, groove * mix(0.28, 0.92, litMask));

  // Scale ink distance slightly on thin bars so the outline never swallows the whole neck.
  float inkScale = max(1.0, 0.16 / max(halfH / sz.y, 0.02));
  vec3 rgb = inked(col, dNorm * inkScale);
  float glowA = EDGE * 0.32 * (0.35 + 0.65 * litMask) * halo(max(dNorm, 0.0), 0.22) * live;
  float a = max(bodyA, glowA);
  vec3 outRgb = mix(mix(c0, c2, 0.55), rgb, bodyA / max(a, 1e-4));
  return vec4(outRgb, a);
}`,
});
