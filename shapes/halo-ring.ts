// Horizontal saintly halo ring shape: a foreshortened ring of light hovering above a character's head with a
// travelling specular shine and smooth upward lift on stop.
import { defineShape } from '../core/define.ts';

/**
 * A foreshortened horizontal halo ring with a slow travelling shine and built-in upward lift parameter (`lift`) so a
 * sustained halo can rise smoothly out of any phase of its bob on `stop()` without a hand-off jump. Uses isotropic
 * coordinates scaled by `ASPECT` and exact 3-step Newton ellipse distance so flat tilts and thick rims never pinch.
 */
export const haloRing = defineShape({
  name: 'halo-ring',
  about: 'A horizontal foreshortened halo ring of c0 with a hot c1 travelling shine and clean pixel-safe thinning.',
  params: {
    /** Horizontal half-axis as a share of the quad half-width. */
    radius: 0.66,
    /** Vertical foreshortening (height over width): 0.18 nearly edge-on, 0.62 elevated view. */
    tilt: 0.34,
    /** Rim thickness in quad half-width units; animates to 0 to vanish cleanly on flat themes. */
    width: 0.11,
    /** Strength of the travelling shine bead around the ring (0..1.5). */
    shine: 1,
    /** Whole turns the shine makes per layer period (read from U for seamless loops). */
    shineTurns: 1,
    /** Constant per-play starting phase of the shine, in turns. */
    phase: 0,
    /** Standing vertical offset in quad half-width units (negative leaves headroom above for the stop lift). */
    baseY: -0.18,
    /**
     * Upward lift displacement in quad half-width units. Keep a tiny standing sentinel (0.001, ignored below 0.005)
     * so `close.p.lift` can scale it smoothly upward when the halo ends.
     */
    lift: 0.001,
    /** Soft outer glow strength on glowing themes (0..1). */
    bloom: 1,
    /** Layer pass: 0 draws the shaded halo ring body (c0 front, c1 back/aura); 1 draws the specular shine & star crest (c0). */
    mode: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float invA = 1.0 / max(ASPECT, 0.25);
  vec2 p = vec2(uv.x, uv.y * invA);
  // One art pixel in isotropic quad-half-width units (PIXEL is in uv.y units).
  float pxArt = PIXEL * invA;
  float px = max(pxArt, 0.7071 * length(fwidth(p)));

  float liftY = p_lift > 0.005 ? p_lift : 0.0;
  vec2 pc = p - vec2(0.0, p_baseY + liftY);

  float a = max(p_radius, 0.04);
  float b = max(a * clamp(p_tilt, 0.12, 0.9), 0.025);
  // Exact Euclidean signed distance to the horizontal ellipse via 3 Newton steps in the first quadrant.
  vec2 ap = abs(pc);
  float t = atan(ap.y * a, ap.x * b);
  for (int i = 0; i < 3; i += 1) {
    float ct = cos(t);
    float st = sin(t);
    float rx = a * ct - ap.x;
    float ry = b * st - ap.y;
    float f = -rx * a * st + ry * b * ct;
    float df = a * a * st * st + b * b * ct * ct - rx * a * ct - ry * b * st;
    t = clamp(t - f / max(df, 0.1 * b * b), 0.0, 1.5707963);
  }
  vec2 ce = vec2(a * cos(t), b * sin(t));
  vec2 q = pc / vec2(a, b);
  float k0 = length(q);
  float sd = (k0 < 1.0 ? -1.0 : 1.0) * length(ap - ce);

  vec2 nrm = k0 < 1e-4 ? vec2(0.0, -1.0) : q / k0;
  float baseHalf = p_width * 0.5;
  // Smooth/clean visibility cutoff: never drops slim rings at small render sizes, yet vanishes cleanly as p_width -> 0.
  float visible = PIXEL > 0.0
    ? step(0.012, p_width)
    : (EDGE > 0.2 ? smoothstep(0.004, 0.016, p_width) : step(0.012, p_width));

  // Subtle front-arc weight in smooth themes; solid uniform thickness in pixel themes so thin sides never break.
  float front = (1.0 - smoothstep(-0.75, 0.75, nrm.y));
  float minHalf = EDGE > 0.2 ? 0.55 * px : 0.85 * px;
  float rawHalf = baseHalf * mix(1.0, 0.86 + 0.16 * front, step(PIXEL, 0.0));
  float halfW = max(rawHalf, minHalf * visible);
  float d = abs(sd) - halfW;
  float edgeFade = (1.0 - smoothstep(0.9, 1.0, abs(uv.x))) * (1.0 - smoothstep(0.9, 1.0, abs(uv.y)));

  // Travelling specular shine gliding round the ring every period, plus a crisp star glint at its crest.
  float ang = atan(q.y, q.x);
  float sAng = 6.2831853 * (p_shineTurns * U + p_phase);
  float dAng = atan(sin(ang - sAng), cos(ang - sAng));

  if (p_mode > 0.5) {
    float shineAmt = clamp(p_shine, 0.0, 1.5);
    float starMask = step(0.05, shineAmt) * visible;
    float glintArc = shineAmt * exp(-dAng * dAng * 2.1);

    // Specular highlight ribbon riding inside the ring body (inset in toon so it stays inside the ink outline).
    float hiHalf = EDGE > 0.2 ? halfW * 0.78 : halfW * 0.62;
    float dHi = abs(sd) - max(hiHalf, 0.55 * px);
    float bandCover = 0.0;
    if (PIXEL > 0.0) {
      bandCover = step(abs(sd), max(halfW * 0.9, 1.0 * pxArt)) * step(0.28, glintArc) * starMask;
    } else if (EDGE > 0.2) {
      float coreShape = fill(dHi);
      bandCover = coreShape * clamp(0.32 * shineAmt + 0.85 * glintArc, 0.0, 1.0) * starMask;
    } else {
      bandCover = fill(dHi) * step(0.26, glintArc) * starMask;
    }

    // Crisp 4-point star glint at the travelling shine crest.
    vec2 sPos = vec2(a * cos(sAng), b * sin(sAng));
    vec2 gRel = pc - sPos;
    float gLen = max(p_width * 2.5 + 0.055, pxArt * 2.5);
    float gArm = max(p_width * 0.38, pxArt * 0.95);
    float dCross = min(
      max(abs(gRel.x) - gLen, abs(gRel.y) - gArm * max(0.28, 1.0 - abs(gRel.x) / max(gLen, 1e-4))),
      max(abs(gRel.y) - gLen * 0.85, abs(gRel.x) - gArm * max(0.28, 1.0 - abs(gRel.y) / max(gLen * 0.85, 1e-4)))
    );
    float starCover = (PIXEL > 0.0 ? step(dCross, 0.0) : fillw(dCross, gLen * 1.4)) * starMask;

    // Soft bloom around the travelling glint and star on glowing themes.
    float haloR = min(0.2, p_width * 1.1 + 0.05);
    float arcGlow = EDGE * 0.62 * p_bloom * halo(max(d, 0.0), haloR) * glintArc * edgeFade * starMask;
    float starGlow = EDGE * 0.78 * p_bloom * shineAmt * halo(length(gRel), gLen * 1.65) * edgeFade * starMask;
    float solidCover = max(bandCover, starCover);
    float cover = max(solidCover, max(arcGlow, starGlow));
    vec3 rgb = mix(c1, c0, clamp(0.65 + 0.35 * max(solidCover, glintArc), 0.0, 1.0));
    return vec4(rgb, cover);
  }

  // Ring body pass (mode 0): c0 leads the luminous front arc, c1 shades the back arc, outer bevel and outer aura.
  float ringCover = PIXEL > 0.0 ? step(abs(sd), max(halfW, 1.05 * pxArt)) * visible : fill(d) * visible;
  float haloR = min(0.22, p_width * 1.35 + 0.055);
  float glowA = EDGE * 0.7 * p_bloom * halo(max(d, 0.0), haloR) * edgeFade * visible;
  float cover = max(ringCover, glowA);

  float inkD = d * max(1.0, 0.1 / max(halfW, 1e-4));
  float edgeFrac = clamp(abs(sd) / max(halfW, 1e-4), 0.0, 1.0);
  float toneMix = PIXEL > 0.0
    ? step(0.46, front)
    : clamp(front * 0.82 + (1.0 - edgeFrac) * 0.32 - 0.14, 0.0, 1.0);
  vec3 ringTone = mix(c1, c0, toneMix) * (0.82 + 0.18 * front);
  vec3 rimRgb = inked(ringTone, inkD);
  vec3 auraRgb = mix(c1, c0, 0.28 + 0.42 * front);
  vec3 outRgb = mix(auraRgb, rimRgb, clamp(ringCover / max(cover, 1e-4), 0.0, 1.0));
  return vec4(outRgb, cover);
}`,
});
