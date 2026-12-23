// Tilted arcane rune ring: a foreshortened celestial band with twin border rails and marching geometric glyphs.
// Turns by `spin` whole turns per period (U), so integer spin values loop seamlessly without jumps.
import { defineShape } from '../core/define.ts';

export const runeRing = defineShape({
  name: 'rune-ring-2',
  about:
    'A tilted 3D-foreshortened arcane ring with twin rails and marching geometric runes. Colour with c0 (main), c1 (highlight) and c2 (deep back side).',
  params: {
    /** Major radius as a fraction of the quad half-size; leave margin for band width and bloom. */
    radius: 0.76,
    /** Seconds to unfold from the centre and turns left to unwind at the start. */
    opening: 0.28,
    winding: 0,
    /** Full width of the rune band in plane units. */
    width: 0.16,
    /** Vertical foreshortening cos(inclination), 0.25..1.0: smaller is more steeply tilted. */
    tilt: 0.5,
    /** Number of rune cells around the circumference; rounded to an integer in GLSL. */
    runes: 12,
    /** Full turns per period (read from U). Keep an integer for a seamless loop. */
    spin: 1,
    /** Extra turn offset, in turns. Keep at 1 in a looping layer so close.p.turn can spin it out smoothly. */
    turn: 0,
    /** Constant per-ring angular phase and glyph seed, 0..1. */
    phase: 0,
    /** Multiplier on the inner/outer rails; animate to 0 on close to dissolve cleanly on flat themes. */
    rim: 1,
    /** Multiplier on the rune glyphs; animate to 0 on close. */
    glyph: 1,
    /** Opacity of the luminous ribbon fill between rails (0 on flat/pixel themes). */
    band: 0.18,
    /** Stroke thickness multiplier (scaled by theme chunk for crisp flat/pixel lines). */
    line: 1,
    /** Soft glow halo strength on soft-edge themes. */
    bloom: 1,
  },
  glsl: `float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

// Eight crisp geometric arcane runes in local cell space q in [-1, 1]^2.
float sdRune(vec2 q, float id) {
  int k = int(mod(floor(id + 0.5), 8.0));
  if (k == 0) {
    // Staff with inscribed lozenge
    float d = sdSeg(q, vec2(0.0, -0.80), vec2(0.0, 0.80));
    vec2 a = abs(q);
    d = min(d, abs(a.x * 0.82 + a.y * 0.57 - 0.38));
    return d;
  }
  if (k == 1) {
    // Apex chevron with crossbar
    float d = sdSeg(q, vec2(-0.56, -0.74), vec2(0.0, 0.80));
    d = min(d, sdSeg(q, vec2(0.56, -0.74), vec2(0.0, 0.80)));
    d = min(d, sdSeg(q, vec2(-0.48, -0.08), vec2(0.48, -0.08)));
    return d;
  }
  if (k == 2) {
    // Branched arcane staff
    float d = sdSeg(q, vec2(0.0, -0.80), vec2(0.0, 0.80));
    d = min(d, sdSeg(q, vec2(0.0, 0.10), vec2(0.56, 0.70)));
    d = min(d, sdSeg(q, vec2(0.0, -0.10), vec2(-0.56, -0.70)));
    return d;
  }
  if (k == 3) {
    // Capped hourglass sigil
    float d = sdSeg(q, vec2(-0.50, -0.74), vec2(0.50, 0.74));
    d = min(d, sdSeg(q, vec2(0.50, -0.74), vec2(-0.50, 0.74)));
    d = min(d, sdSeg(q, vec2(-0.50, 0.74), vec2(0.50, 0.74)));
    return d;
  }
  if (k == 4) {
    // Forked trident
    float d = sdSeg(q, vec2(0.0, -0.80), vec2(0.0, 0.80));
    d = min(d, sdSeg(q, vec2(-0.54, 0.70), vec2(0.0, 0.06)));
    d = min(d, sdSeg(q, vec2(0.54, 0.70), vec2(0.0, 0.06)));
    return d;
  }
  if (k == 5) {
    // Stacked twin chevrons
    float d = sdSeg(q, vec2(-0.54, 0.08), vec2(0.0, 0.76));
    d = min(d, sdSeg(q, vec2(0.54, 0.08), vec2(0.0, 0.76)));
    d = min(d, sdSeg(q, vec2(-0.48, -0.74), vec2(0.0, -0.14)));
    d = min(d, sdSeg(q, vec2(0.48, -0.74), vec2(0.0, -0.14)));
    return d;
  }
  if (k == 6) {
    // Open bracket with focus dot
    float d = sdSeg(q, vec2(-0.36, -0.70), vec2(-0.36, 0.70));
    d = min(d, sdSeg(q, vec2(-0.36, 0.70), vec2(0.28, 0.48)));
    d = min(d, sdSeg(q, vec2(-0.36, -0.70), vec2(0.28, -0.48)));
    d = min(d, length(q - vec2(0.24, 0.0)) - 0.14);
    return d;
  }
  // Angled Z-glyph
  float d = sdSeg(q, vec2(-0.50, 0.72), vec2(0.50, 0.72));
  d = min(d, sdSeg(q, vec2(0.50, 0.72), vec2(-0.50, -0.72)));
  d = min(d, sdSeg(q, vec2(-0.50, -0.72), vec2(0.50, -0.72)));
  return d;
}

vec4 shape(vec2 point) {
  // Only the opening reads elapsed time. The ongoing tilt and full turns use the periodic clock.
  float back = clamp(T / max(1e-4, p_opening), 0.0, 1.0) - 1.0;
  float grow = 1.0 + 0.78 * back * back * (2.70158 * back + 1.70158);
  vec2 uv = point / grow;
  float tilt = clamp(p_tilt, 0.24, 1.0);
  vec2 p = vec2(uv.x, uv.y / tilt);
  float r = length(p);
  float R = max(p_radius, 0.06);
  float halfW = p_width * 0.5;
  // First-order gradient magnitude of r(uv) so rails keep uniform screen-space weight around the tilted ellipse.
  float grad = max(1.0, length(vec2(p.x, p.y / tilt)) / max(r, 1e-4));

  float drPlane = r - R;
  float dBandScreen = (abs(drPlane) - halfW) / grad;

  // Twin border rails framing the rune band.
  float railOff = halfW * 0.90;
  float railW = max(0.015 * p_line * p_rim, 0.0);
  float dOuter = abs(drPlane - railOff) / grad;
  float dInner = abs(drPlane + railOff) / grad;
  float dRails = min(dOuter, dInner);
  float railsA = p_rim > 0.005 ? stroke(dRails, railW) : 0.0;

  // Marching runes around the circumference, seamless across +-PI and integer spin turns.
  float count = max(4.0, floor(p_runes + 0.5));
  float cell = 6.2831853 / count;
  float rot = 6.2831853 * (p_spin * U + p_turn + p_phase - p_winding * back * back);
  float ang = atan(p.y, p.x);
  float a = ang - rot;
  float idx = floor(a / cell + 0.5);
  float localA = a - idx * cell;

  float cellHalfArc = 0.5 * cell * R;
  float glyphScale = min(halfW * 0.68, cellHalfArc * 0.68);
  vec2 q = vec2(localA * R, drPlane) / max(glyphScale, 0.01);

  float kMod = mod(idx, count);
  float seedVal = fract(p_phase * 13.7 + PLAY * 5.3) * 17.0;
  float runeId = floor(hash21(vec2(kMod + 1.0, seedVal)) * 8.0);
  float dGlyph = (sdRune(q, runeId) * glyphScale) / sqrt(grad);
  // Keep glyph strokes neatly inside the band rails.
  dGlyph = max(dGlyph, (abs(drPlane) - halfW * 0.78) / grad);
  float glyphW = max(0.018 * p_line * p_glyph, 0.0);
  float glyphA = p_glyph > 0.005 ? stroke(dGlyph, glyphW) : 0.0;

  // For outlined themes (e.g. toon), draw a crisp ink rim behind the coloured rails and runes so thin strokes pop
  // cleanly without turning solid ink. Drop the ink rim early as p_rim / p_glyph shrink so closing leaves no dark wires.
  float inkA = 0.0;
  if (uStyle.z > 0.0 && uStyle.x < 0.5) {
    float pad = clamp(uStyle.z * 0.11, 0.0, 0.022);
    float rPad = pad * smoothstep(0.28, 0.72, p_rim);
    float gPad = pad * 0.75 * smoothstep(0.28, 0.72, p_glyph);
    float rInk = p_rim > 0.28 ? stroke(dRails, railW + rPad) : 0.0;
    float gInk = p_glyph > 0.28 ? stroke(dGlyph, glyphW + gPad) : 0.0;
    inkA = max(rInk, gInk);
  }

  // Subtle ribbon fill on soft themes (set p_band = 0 on flat/pixel themes to avoid translucent patches or dithering).
  float bandFill = p_band * fillw(dBandScreen, 0.35) * clamp(p_rim, 0.0, 1.0);

  // Soft bloom fading out cleanly before the quad edge so glow is never clipped into a square.
  float edgeFade = 1.0 - smoothstep(0.88, 0.99, length(uv));
  float bloomA = EDGE * p_bloom * 0.55 * (
    halo(dRails, railW * 3.2 + 0.055) * clamp(p_rim, 0.0, 1.0) +
    halo(max(dGlyph, 0.0), glyphW * 2.8 + 0.045) * clamp(p_glyph, 0.0, 1.0) * 0.78
  ) * edgeFade;

  // Gentle 3D depth shading: front arc (p.y < 0) reads hotter and brighter, back arc (p.y > 0) shifts toward c2.
  float front = (1.0 - smoothstep(-0.78, 0.78, sin(ang)));
  vec3 railCol = mix(c2, c0, 0.38 + 0.62 * front);
  vec3 glyphCol = mix(c0, c1, 0.42 + 0.58 * front);
  vec3 fillCol = mix(c2, c0, 0.30 + 0.35 * front);

  float paintA = max(railsA, glyphA);
  float solidA = max(paintA, inkA);
  float cover = clamp(max(max(solidA, bandFill), bloomA), 0.0, 1.0);
  vec3 col = fillCol;
  if (inkA > 0.001) {
    col = mix(col, INK, clamp(inkA / max(max(inkA, bandFill), 1e-4), 0.0, 1.0));
  }
  col = mix(col, railCol, clamp(railsA / max(max(railsA, max(inkA, bandFill)), 1e-4), 0.0, 1.0));
  col = mix(col, glyphCol, clamp(glyphA / max(max(paintA, inkA), 1e-4), 0.0, 1.0));
  return vec4(col, cover);
}`,
});
