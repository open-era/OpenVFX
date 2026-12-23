// Status shapes: a soft, expressive question mark for enemies losing track of a target.
// WGSL-safe GLSL ES 3.00: no loops, no break/continue, no literal colour vectors, no active/flat identifiers.
import { defineShape } from '../core/define.ts';

/**
 * A bold, friendly question mark centered inside its quad:
 * c0 is the main hook colour, c1 the shaded lower bevel and underside, c2 the dot and upper highlight crescent.
 * `droop` (0..1) gently slumps the top curve forward and down as the mark sighs and fades.
 * Set `solid: 1` on flat/pixel themes (fx.look.solid > 0) for crisp cel-shaded fills with no soft alpha halo.
 */
export const questionMark = defineShape({
  name: 'question-mark',
  about:
    'A rounded question mark with a separate dot below: c0 upper hook body, c1 shaded underside bevel, c2 dot and ' +
    'upper highlight. Supports gentle droop animation and crisp flat/pixel solid rendering.',
  params: {
    /** Stroke half-thickness of the hook and stem in uv units. */
    thick: 0.115,
    /** Expressive droop 0..1: gently nods the upper hook downward as the mark gives up. */
    droop: 0,
    /** Soft glow halo multiplier in glowing themes (ignored when solid is 1). */
    bloom: 1,
    /** 1 draws crisp opaque cel-shaded fills for flat/pixel themes; 0 draws soft glowing light. */
    solid: 0,
  },
  glsl: `float qmSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-6), 0.0, 1.0);
  return length(pa - ba * h);
}

float qmSmin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / max(k, 1e-5);
  return min(a, b) - h * h * k * 0.25;
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float thick = p_thick;
  float live = step(mix(1e-4, 0.75 * px, S), thick);
  float wDraw = max(thick, 0.75 * PIXEL * S);

  // Expressive droop: slumps the upper hook gently downward and slightly right as p_droop rises.
  float upper = max(0.0, uv.y + 0.22);
  vec2 q = uv + vec2(-0.11 * p_droop * upper, 0.16 * p_droop * upper);

  // Upper circular hook arc: center (0, 0.28), radius 0.29, spanning 180 deg (left curl) over top to -55 deg.
  // Rotate by +27.5 deg so the arc's midpoint (62.5 deg) aligns with +y for exact symmetric arc SDF.
  vec2 dC = q - vec2(0.0, 0.28);
  vec2 qr = vec2(0.88701 * dC.x - 0.46175 * dC.y, 0.46175 * dC.x + 0.88701 * dC.y);
  vec2 qa = vec2(abs(qr.x), qr.y);
  vec2 sc = vec2(0.88701, -0.46175); // sin(117.5 deg), cos(117.5 deg)
  float dArc = (sc.y * qa.x > sc.x * qa.y) ? length(qa - sc * 0.29) : abs(length(qa) - 0.29);

  // Neck curves smoothly from arc's lower-right end (0.166, 0.042) into the centered vertical stem down to -0.22.
  float dNeck = qmSeg(q, vec2(0.166, 0.042), vec2(0.0, -0.075));
  float dStem = qmSeg(q, vec2(0.0, -0.075), vec2(0.0, -0.22));
  float dHook = qmSmin(dArc, qmSmin(dNeck, dStem, 0.035), 0.035) - wDraw;

  // Separate round dot underneath with a clear gap so it never fuses in pixel art.
  vec2 dotPos = vec2(0.0, -0.56 - 0.04 * p_droop);
  float dDot = length(uv - dotPos) - wDraw * 1.12;
  float dAll = min(dHook, dDot);

  float sharp = mix(1.8, 1.0, S);
  float covHook = fill(dHook * sharp) * live;
  float covDot = fill(dDot * sharp) * live;
  float solidCov = max(covHook, covDot);

  // Soft outer aura (soft themes only), fading smoothly before the quad edge so it never clips.
  float edgeFade = 1.0 - smoothstep(0.82, 0.98, length(uv));
  float haloHook = (1.0 - S) * EDGE * p_bloom * 0.58 * halo(max(dHook, 0.0), 0.16) * live * edgeFade;
  float haloDot = (1.0 - S) * EDGE * p_bloom * 0.62 * halo(max(dDot, 0.0), 0.15) * live * edgeFade;
  float haloCov = max(haloHook, haloDot);
  float cov = max(solidCov, haloCov);

  // Shading on the hook: c0 primary upper body, c1 secondary lower bevel/stem, c2 accent upper-left gloss crescent.
  float bevelAxis = q.x * 0.42 - q.y * 0.88 + 0.08;
  float bevel = mix(smoothstep(-0.08, 0.16, bevelAxis), step(0.04, bevelAxis), S);
  vec3 hookRgb = mix(c0, c1, bevel);

  // Upper-left highlight crescent along the outer top arc in c2 (accent).
  vec2 hiC = q - vec2(-0.03, 0.30);
  float dHiArc = abs(length(hiC) - 0.30) - wDraw * 0.36;
  float hiMask = fill(dHiArc * 1.5) * smoothstep(-0.02, 0.16, hiC.y) * (1.0 - smoothstep(-0.04, 0.24, hiC.x));
  hookRgb = mix(hookRgb, c2, clamp(hiMask * mix(0.85, 1.0, S), 0.0, 1.0));

  // Dot painted boldly in c2 (accent) with subtle c1 lower bevel.
  float dotBevel = mix(smoothstep(-0.04, 0.07, -(uv.y - dotPos.y)), step(0.02, -(uv.y - dotPos.y)), S);
  vec3 dotRgb = mix(c2, c1, dotBevel * 0.45);

  vec3 bodyRgb = mix(hookRgb, dotRgb, clamp(covDot / max(solidCov, 1e-4), 0.0, 1.0));
  // Keep ink outline proportional when the shape shrinks cleanly on flat themes.
  float inkD = dAll * max(1.0, 0.095 / max(wDraw, 1e-4));
  bodyRgb = inked(bodyRgb, inkD);

  vec3 glowRgb = mix(mix(c0, c1, 0.45), c2, clamp(haloDot / max(haloCov, 1e-4), 0.0, 1.0));
  float bodyShare = clamp(solidCov / max(cov, 1e-4), 0.0, 1.0);
  vec3 outRgb = mix(glowRgb, bodyRgb, bodyShare);
  return vec4(outRgb, cov);
}`,
});
