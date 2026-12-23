// A rainbow arc in the sky: concentric spectral bands spanning an arch above the horizon, with an optional
// reversed order for a faint secondary double-rainbow arc and a travelling shimmer wave along the arch.
//
// In soft themes (solid = 0) each band is a translucent, softly overlapping ribbon that feathers at its outer,
// inner and horizon edges. In flat themes (solid = 1, toon and pixel) bands are drawn crisp and opaque with
// slender ink outlines on the exterior edges only, sweeping open and shut cleanly by reveal and width so no
// half-transparent ghost or checkerboard dither ever appears.
//
// Every animated term reads U (0..1 per layer period) with whole cycles so loops wrap seamlessly.
import { defineShape } from '../core/define.ts';

export const rainbowArc = defineShape({
  name: 'rainbow-arc',
  about:
    'A rainbow arch of two or three bands (c0, c1, c2) spanning a slice of the arc width, or a travelling shimmer ' +
    'gliding along the arch. Combine two slices to paint a five-band spectrum from theme roles.',
  params: {
    /** Centreline radius of the whole rainbow arc, as a share of the quad half-width. */
    radius: 0.72,
    /** Full radial thickness of the rainbow arc, as a share of the quad half-width. */
    width: 0.25,
    /** Share of a full half-circle covered by the arch (0.45 high fragment .. 1.0 horizon to horizon). */
    span: 0.88,
    /** Share of the arch revealed from left foot to right foot (0..1); drives crisp open/close in flat themes. */
    reveal: 1,
    /** Start of this layer's radial slice inside the full width (0 outer .. 1 inner). */
    subA: 0,
    /** End of this layer's radial slice inside the full width (0 outer .. 1 inner). */
    subB: 1,
    /** Number of colour bands in this slice: 2 (c0, c1) or 3 (c0, c1, c2). */
    segs: 3,
    /** 1 reverses the radial band order (for a secondary double rainbow). */
    rev: 0,
    /** Strength of the gentle shimmer wave gliding along the arch (0..1). */
    shimmer: 0,
    /** Shimmer sweeps per layer period (whole number; 0 holds a calm highlight at the apex). */
    shimSpeed: 1,
    /** Phase offset of the shimmer wave, in turns (0..1). */
    shimPhase: 0,
    /** 1 draws only the travelling shimmer light along the arch; 0 draws the coloured bands. */
    shimOnly: 0,
    /** 1 draws crisp opaque stripes with no semi-transparent paint (for themes with fx.look.solid > 0). */
    solid: 0,
    /** Quad half-height divided by half-width, so the arch stays circular while honouring game stretch. */
    yRatio: 0.58,
    /** Vertical shift of the arch centre above the quad bottom, in quad half-width units. */
    lift: 0.5,
    /** Exterior ink-outline edges in flat themes: 1 outer only, 2 inner only, 3 both outer and inner. */
    inkEdges: 3,
  },
  thin: 'width',
  glsl: `
float rainbowBell(float x, float center, float hw) {
  float t = clamp((x - center) / max(hw, 1e-4), -1.0, 1.0);
  return 0.5 + 0.5 * cos(3.14159265 * t);
}

vec4 shape(vec2 uv) {
  const float HALF_PI = 1.5707963;
  float S = clamp(p_solid, 0.0, 1.0);

  // Circular coordinates centred on the horizon midpoint beneath the arch, in quad half-width units.
  vec2 p = vec2(uv.x, uv.y * p_yRatio + p_lift);
  // One pixel in p (quad half-width) units: PIXEL is in uv.y units, so scale by p_yRatio.
  float px = max(PIXEL * p_yRatio, 0.7071 * length(fwidth(p)));

  float r = length(p);
  // Angle from the apex (+y): -HALF_PI at left foot, 0 at apex, +HALF_PI at right foot (no wrap seam).
  float aTop = atan(p.x, p.y);
  float halfSpan = max(0.15, p_span * HALF_PI);
  float arcT = 0.5 + aTop / (2.0 * halfSpan);

  float revAmt = clamp(p_reveal, 0.0, 1.0);
  float halfW = p_width * 0.5;
  float bandU = (p_radius + halfW - r) / max(p_width, 1e-4);
  float uDir = mix(bandU, 1.0 - bandU, step(0.5, p_rev));

  float aLeft = -halfSpan;
  float aRight = -halfSpan + 2.0 * halfSpan * revAmt;
  float dAng = max(aLeft - aTop, aTop - aRight) * p_radius;

  // Travelling shimmer wave position along the arch (-0.28..1.28 so entry and exit are unseen).
  float passes = floor(p_shimSpeed + 0.5);
  float shimAt = passes > 0.5 ? mix(-0.28, 1.28, fract(U * passes + p_shimPhase)) : 0.5;
  float shimDist = abs(arcT - shimAt);
  float shimSoft = p_shimmer * exp(-shimDist * shimDist * 30.0);

  // Shimmer-only pass: a luminous highlight gliding along the arch.
  if (p_shimOnly > 0.5) {
    if (S > 0.5) {
      // Crisp, un-inked diagonal gloss slashes gliding cleanly inside the opaque arch (cartoon sheen / pixel glint).
      float slant = (bandU - 0.5) * 0.14;
      float gMain = abs((arcT - shimAt) - slant);
      float gEcho = abs((arcT - (shimAt - 0.065)) - slant);
      float gHalf = 0.018 * clamp(p_shimmer, 0.4, 1.5);
      float eHalf = 0.007 * clamp(p_shimmer, 0.4, 1.5);
      float dGleam = min((gMain - gHalf) * p_radius, (gEcho - eHalf) * p_radius);
      // Keep strictly inside the arch's ink border so it never collides with the outline.
      float dRad = abs(r - p_radius) - max(0.0, halfW - max(0.016, 1.3 * px));
      float dClip = max(max(dGleam, dRad), dAng + max(0.015, px));
      float onBar = step(max(0.02, 2.0 * px), p_width) * step(0.06, revAmt) * step(0.05, p_shimmer);
      float cov = (PIXEL > 0.0 ? step(dClip, 0.0) : 1.0 - smoothstep(-0.75 * px, 0.75 * px, dClip)) * onBar;
      vec3 sCol = mix(c0, c1, 0.8);
      return vec4(sCol, cov);
    }
    float radial = rainbowBell(bandU, 0.5, 0.52);
    float foot = smoothstep(0.0, 0.16, arcT) * (1.0 - smoothstep(0.84, 1.0, arcT));
    float revSoft = revAmt >= 0.999 ? 1.0 : 1.0 - smoothstep(revAmt - 0.08, revAmt + 0.04, arcT);
    float aShim = clamp(shimSoft * radial * foot * revSoft * 0.62, 0.0, 1.0);
    vec3 sCol = mix(c0, c1, 0.55 * radial);
    return vec4(sCol, aShim);
  }

  float subSpan = max(p_subB - p_subA, 1e-4);
  float localT = (uDir - p_subA) / subSpan;
  float sliceW = p_width * subSpan;

  // Flat / pixel themes: crisp opaque stripes with slender exterior-only ink outlines.
  if (S > 0.5) {
    // In anti-aliased toon mode, slightly pad an internal seam under the neighbour slice to prevent a 1 px hairline.
    float padB = (PIXEL < 0.5 && p_inkEdges < 1.5) ? (1.1 * px / max(p_width, 1e-4)) : 0.0;
    float sA = p_subA;
    float sB = p_subB + padB;
    float sMid = 0.5 * (sA + sB);
    float sHalf = 0.5 * (sB - sA);
    float dSlice = (abs(uDir - sMid) - sHalf) * p_width;
    float dBody = max(dSlice, dAng);
    // Keep slices alive down to ~0.75 art pixels so a delicate outer secondary arc still reads in pixel themes.
    float visible = step(max(0.005, 0.75 * px), sliceW) * step(0.015, revAmt);
    float cov = (PIXEL > 0.0 ? step(dBody, 0.0) : 1.0 - smoothstep(-0.75 * px, 0.75 * px, dBody)) * visible;

    vec3 stripe;
    if (p_segs > 2.5) {
      float aa = PIXEL > 0.0 ? 0.0 : 0.75 * px / max(sliceW, 1e-4);
      vec3 c01 = mix(c0, c1, PIXEL > 0.0 ? step(0.3333, localT) : smoothstep(0.3333 - aa, 0.3333 + aa, localT));
      stripe = mix(c01, c2, PIXEL > 0.0 ? step(0.6667, localT) : smoothstep(0.6667 - aa, 0.6667 + aa, localT));
    } else {
      float aa = PIXEL > 0.0 ? 0.0 : 0.75 * px / max(sliceW, 1e-4);
      stripe = mix(c0, c1, PIXEL > 0.0 ? step(0.5, localT) : smoothstep(0.5 - aa, 0.5 + aa, localT));
    }

    // Subtle hue-preserving lift inside the opaque stripes where the shimmer passes.
    stripe *= 1.0 + 0.12 * clamp(shimSoft, 0.0, 1.0);

    // Exterior ink distance: only ink the outer/inner rim edges this slice owns, plus the arch feet.
    // Scale so the outline stays a slender storybook border (~12% of a stripe) and never swallows the outer bands.
    float dOuter = r - (p_radius + halfW);
    float dInner = (p_radius - halfW) - r;
    float hasOuter = step(0.5, mod(p_inkEdges + 0.1, 2.0));
    float hasInner = step(1.5, p_inkEdges);
    float dEdge = dAng;
    dEdge = mix(dEdge, max(dEdge, dOuter), hasOuter);
    dEdge = mix(dEdge, max(dEdge, dInner), hasInner);
    float stripeW = sliceW / max(p_segs, 1.0);
    float inkScale = max(2.8, 0.036 / max(stripeW * 0.28, 0.004));
    return vec4(inked(stripe, dEdge * inkScale), cov);
  }

  // Soft themes: translucent, softly overlapping atmospheric bands that feather gently at the horizon feet.
  float stepU = subSpan / max(p_segs, 1.0);
  float bellHW = stepU * 1.28;
  float w0 = 0.0;
  float w1 = 0.0;
  float w2 = 0.0;
  if (p_segs > 2.5) {
    w0 = rainbowBell(uDir, p_subA + stepU * 0.5, bellHW);
    w1 = rainbowBell(uDir, p_subA + stepU * 1.5, bellHW);
    w2 = rainbowBell(uDir, p_subA + stepU * 2.5, bellHW);
  } else {
    w0 = rainbowBell(uDir, p_subA + stepU * 0.5, bellHW);
    w1 = rainbowBell(uDir, p_subA + stepU * 1.5, bellHW);
  }
  float wSum = w0 + w1 + w2;
  vec3 softCol = (c0 * w0 + c1 * w1 + c2 * w2) / max(wSum, 1e-4);
  // Gentle shimmer brightening along the arch without washing out the spectrum.
  softCol *= 1.0 + 0.18 * clamp(shimSoft, 0.0, 1.0);

  // Softly fade the feet into the horizon sky, and honour reveal smoothly.
  float footSoft = smoothstep(0.0, 0.15, arcT) * (1.0 - smoothstep(0.85, 1.0, arcT));
  float revSoft = revAmt >= 0.999 ? 1.0 : 1.0 - smoothstep(revAmt - 0.08, revAmt + 0.04, arcT);
  // Subtle cross-arc envelope so outer and inner edges dissolve softly into the sky.
  float env = smoothstep(-0.18, 0.12, uDir) * (1.0 - smoothstep(0.88, 1.18, uDir));
  float aSoft = clamp(min(1.0, wSum * 0.92) * footSoft * revSoft * env, 0.0, 1.0);
  return vec4(softCol, aSoft);
}
`,
});
