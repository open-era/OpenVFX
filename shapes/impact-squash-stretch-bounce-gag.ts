// Shapes for impact.squash-stretch-bounce-gag: a volume-conserving squash-and-stretch rubber ball and comic star-lines.
import { defineShape } from '../core/define.ts';

/**
 * A glossy, striped rubber ball that squashes into a flat-bottomed pancake disc and stretches into a tall oval.
 * Uses exact ellipse gradient normalisation so the ink outline stays even at extreme squash/stretch ratios.
 * Colours: c0 = upper rubber body (primary), c1 = equatorial stripe & shaded belly (secondary), c2 = glossy highlight (core).
 */
export const rubberBall = defineShape({
  name: 'rubber-ball',
  about:
    'A glossy cartoon rubber ball with an equatorial stripe and curved specular highlight. ' +
    'Animate sx, sy and flat for volume-conserving pancake squash and tall elastic rebound stretch.',
  params: {
    /** Horizontal scale of the ball ellipse (>1 widens into a pancake, <1 narrows into a stretched oval). */
    sx: 1,
    /** Vertical scale of the ball ellipse (<1 flattens into a pancake, >1 stretches tall). */
    sy: 1,
    /** Bottom flattening against the floor surface during pancake impact, 0..1. */
    flat: 0,
    /** Thickness of the equatorial rubber-ball stripe in ball-space radii. */
    stripe: 0.25,
    /** Brightness of the glossy crescent highlight, 0..1. */
    gloss: 0.9,
    /** Overall reveal scale 0..1 so flat themes pop out cleanly without ghosting. */
    open: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float openS = clamp(p_open, 0.0, 1.0);
  // Cut cleanly in flat/pixel themes before shrinking into a tiny stray dot.
  float minOpen = EDGE < 0.2 ? 0.30 : 0.05;
  if (openS < minOpen) return vec4(0.0);

  float sx = max(p_sx, 0.22);
  float sy = max(p_sy, 0.22);
  // Base radius 0.39 gives headroom for wide 2.2x pancakes and tall 2.0x ovals inside -1..1.
  float R = 0.39 * openS;

  // Ball-space coordinates (deformed with the squash/stretch).
  vec2 q = vec2(uv.x / sx, uv.y / sy);
  float ql = length(q);
  // True Euclidean SDF approximation for an ellipse so toon ink stays uniform around an extreme pancake.
  vec2 grad = vec2(q.x / sx, q.y / sy);
  float gradLen = max(length(grad) / max(ql, 1e-4), 0.12);
  float dEll = (ql - R) / gradLen;

  // Smooth bottom flattening against the landing surface during peak pancake squash.
  float yFloor = -R * sy * (1.0 - 0.24 * clamp(p_flat, 0.0, 1.0));
  float dFloor = yFloor - uv.y;
  float blendK = max(0.085 * R * sy, 0.014);
  float h = clamp(0.5 + 0.5 * (dFloor - dEll) / blendK, 0.0, 1.0);
  float d = mix(dEll, dFloor, h) + blendK * h * (1.0 - h);

  // Local coordinates normalized to unit circle inside the ball, stretching with the rubber.
  vec2 b = q / max(R, 1e-4);

  // Classic equatorial stripe + lower hemisphere cel shading in c1 (secondary).
  float curveY = b.y + 0.11 * (1.0 - b.x * b.x) - 0.04;
  float stripeD = abs(curveY) - p_stripe;
  float stripeMask = 1.0 - smoothstep(-0.04, 0.04, stripeD);
  float bellyShade = (1.0 - smoothstep(-0.56, 0.16, b.y - 0.18 * b.x));
  float secMix = clamp(max(stripeMask * 0.94, bellyShade * 0.74), 0.0, 1.0);
  float secBand = mix(smoothstep(0.32, 0.56, secMix), secMix, EDGE);
  vec3 body = mix(c0, c1, secBand);

  // Curved glossy cartoon crescent highlight near upper-left in c2 (core).
  vec2 hlPos = (b - vec2(-0.28, 0.38)) * vec2(1.1, 1.9);
  float hlDist = length(hlPos) - 0.35;
  float hlMask = (1.0 - smoothstep(-0.08, 0.12, hlDist)) * p_gloss;
  float hlSmall = (1.0 - smoothstep(-0.04, 0.08, length((b - vec2(-0.56, 0.08)) * vec2(1.4, 1.4)) - 0.13)) * p_gloss;
  float glossAmt = clamp(max(hlMask, hlSmall * 0.85), 0.0, 1.0);
  float glossBand = mix(smoothstep(0.38, 0.62, glossAmt), glossAmt, EDGE);
  body = mix(body, c2, glossBand * 0.92);

  // Subtle top rim sheen under compression.
  float rim = smoothstep(0.55, 0.96, ql / max(R, 1e-4)) * smoothstep(-0.1, 0.7, b.y) * 0.34 * p_gloss;
  body = mix(body, c2, rim * EDGE);

  float inkScale = max(1.0, 0.12 / max(R * min(sx, sy), 0.045));
  float aFill = fillw(d, max(R * min(sx, sy) * 1.4, 0.08));
  float edgeMask = 1.0 - smoothstep(0.88, 1.0, max(abs(uv.x), abs(uv.y)));
  float bloom = EDGE * 0.42 * halo(max(d, 0.0), 0.12) * edgeMask;

  float cover = max(aFill, bloom);
  vec3 fillCol = inked(body, d * inkScale);
  vec3 col = mix(mix(c0, c2, 0.3), fillCol, clamp(aFill / max(cover, 1e-4), 0.0, 1.0));
  return vec4(col, cover);
}`,
});

/**
 * Comic radial impact star-lines snapping outward from the landing contact point.
 * Colours: c0 = outer tapered rays (accent), c1 = hot inner ray cores (core), c2 = inner impact accents (secondary).
 */
export const impactStarRays = defineShape({
  name: 'impact-star-rays',
  about:
    'Tapered cartoon impact star-lines radiating outward from a bounce landing. ' +
    'Animate inner and outer radii outward while tapering width to zero.',
  params: {
    /** Number of radial impact rays, rounded to a whole number. */
    rays: 10,
    /** Inner start radius of the rays in uv units. */
    inner: 0.32,
    /** Outer tip radius of the rays in uv units. */
    outer: 0.94,
    /** Half-width of each ray at its widest point in uv units. */
    width: 0.072,
    /** Rotation offset in radians. */
    rot: 0,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minW = EDGE < 0.2 ? max(0.022, 0.9 * px) : max(0.007, 0.5 * px);
  if (p_width < minW || p_outer <= p_inner + 0.05) return vec4(0.0);

  float r = length(uv);
  float ang = atan(uv.y, uv.x) - p_rot;
  float rays = max(4.0, floor(p_rays + 0.5));
  float cell = 6.2831853 / rays;
  float idx = floor(ang / cell + 0.5);
  float localA = ang - idx * cell;

  // Alternate slightly longer and shorter rays for lively hand-drawn comic rhythm.
  float alt = 0.82 + 0.18 * cos(idx * 3.14159265);
  float rIn = p_inner;
  float rOut = mix(p_inner, p_outer, alt);
  float t = clamp((r - rIn) / max(rOut - rIn, 0.02), 0.0, 1.0);

  // Diamond-tapered comic wedge: crisp near inner-mid, needle-sharp at tip.
  float taper = sin(t * 3.14159265) * (1.0 - 0.32 * t);
  float halfW = max(p_width * taper, PIXEL * 0.55 * step(0.10, taper));

  float dPerp = abs(sin(localA)) * r - halfW;
  float dRad = max(rIn - r, r - rOut);
  float d = max(dPerp, dRad);

  float aFill = fillw(d, max(p_width * 1.4, 0.05));
  float edgeMask = 1.0 - smoothstep(0.88, 1.0, r);
  float bloom = EDGE * 0.45 * halo(max(d, 0.0), p_width * 1.4 + 0.03) * edgeMask;
  float cover = max(aFill, bloom);

  float coreMask = (1.0 - smoothstep(0.0, 0.55, t)) * (1.0 - smoothstep(0.0, max(halfW, 0.01), abs(sin(localA)) * r));
  vec3 rayCol = mix(mix(c0, c2, smoothstep(0.55, 1.0, t) * 0.45), c1, coreMask * 0.8);
  float inkScale = max(1.0, 0.08 / max(p_width, 1e-4));
  vec3 fillCol = inked(rayCol, d * inkScale);
  vec3 col = mix(c0, fillCol, clamp(aFill / max(cover, 1e-4), 0.0, 1.0));
  return vec4(col, cover);
}`,
});
