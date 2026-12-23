// Custom shapes for ambient.pen-scrape-dust:
// - paperScrape: the dry scraped groove revealed along the stroke, ragged torn edges, a bright fibre core
//   and dry skips, erased again from the tail.
// - penNib: a steel fountain-pen nib with a slit, breather hole, collar rings and a bright specular edge.
import { defineShape } from '../core/define.ts';

/** Dry scraped paper groove revealed from the left between tail and head, ragged and grainy like torn fibre. */
export const paperScrape = defineShape({
  name: 'paper-scrape',
  about: 'A ragged dry scrape groove with a bright fibre core, revealed along x between tail and head.',
  params: {
    /** Leading edge of the reveal along the stroke, 0..1. */
    head: 0.5,
    /** Trailing edge of the erase along the stroke, 0..1. */
    tail: 0,
    /** Hand wobble and raggedness, 0..1. */
    rough: 0.5,
    /** Per-play phase so each seed draws a different wobble. */
    phase: 0,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float r = clamp(p_rough, 0.0, 1.0);
  float ph = p_phase * 6.2831853;
  float xr = (uv.x + 0.86) / 1.72;
  float x = clamp(xr, 0.0, 1.0);

  // Hand wobble of the groove centre line; the effect's nib follows the same sine sum.
  float yc = sin(x * 19.0 + ph) * 0.55 + sin(x * 43.0 + ph * 2.3) * 0.30 + sin(x * 97.0 + ph * 4.1) * 0.15;
  yc *= 0.50 * r;
  float y = uv.y - yc;

  // Ragged torn walls and dry skips where the nib only scuffed the paper.
  float tearA = vnoise(vec2(x * 14.0 + ph * 1.3, 2.4));
  float tearB = vnoise(vec2(x * 37.0 - ph * 2.1, 7.1));
  float hw = 0.18 * (0.60 + 0.34 * tearA + 0.16 * tearB);
  float skip = smoothstep(0.06, 0.42, vnoise(vec2(x * 11.0 + 4.0 + ph, 0.7)));
  hw *= 0.40 + 0.60 * skip;
  // The groove frays out at both ends of the stroke.
  hw *= smoothstep(0.0, 0.07, x) * (1.0 - smoothstep(0.93, 1.0, x));

  float fringe = (vnoise(vec2(x * 52.0 + ph * 3.1, uv.y * 6.0)) - 0.5) * 0.10 * (0.5 + 0.5 * r);
  float dBand = abs(y) - hw + fringe;
  float bandA = fillw(dBand, 0.22);

  // Narrow bright scraped-fibre core running along the middle of the groove.
  float coreY = y - 0.022 * sin(x * 61.0 + ph);
  float dCore = abs(coreY) - hw * 0.26;
  float coreA = fillw(dCore, 0.11);

  // c0 groove body, c1 torn lip and shadowed wall, c2 exposed fibre core.
  float edgeT = clamp(abs(y) / max(hw, 0.001), 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.12, 1.0, edgeT));
  col = mix(col, c2, clamp(coreA * 0.85, 0.0, 1.0));

  // Progressive reveal and erase along x, with a slightly ragged front edge.
  float xm = xr + (tearB - 0.5) * 0.05;
  float on = step(p_tail, xm) * step(xm, p_head);

  float edgeY = 1.0 - smoothstep(0.80, 0.97, abs(uv.y));
  float a = max(bandA, coreA * 0.9) * on * edgeY;
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/** A steel pen nib pointing down toward its tip, with a slit, breather hole and collar rings. */
export const penNib = defineShape({
  name: 'pen-nib',
  about: 'A pointed steel pen nib with a slit, breather hole and bright specular edge, shading c0 lit to c1 shade with a c2 glint.',
  params: {
    /** Strength of the specular glint and face highlight, 0.2..2.5. */
    shine: 1,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float y = uv.y;
  float sh = clamp(p_shine, 0.2, 2.5);

  // Leaf tip at y=-0.84 flaring to the shoulders at y=0.16, then a rounded shaft up to y=0.80.
  float t = clamp((y + 0.84) / 1.00, 0.0, 1.0);
  float leafW = 0.41 * pow(t, 1.30);
  float shaftW = mix(0.41, 0.26, smoothstep(0.16, 0.38, y));
  float topT = clamp((y - 0.54) / 0.26, 0.0, 1.0);
  float hw = mix(leafW, shaftW, step(0.16, y)) * sqrt(max(0.0, 1.0 - topT * topT));
  float cap = max(-0.84 - y, y - 0.82);
  float d = max(abs(uv.x) - hw, cap);

  float side = clamp(uv.x / max(hw, 0.02), -1.0, 1.0);
  // Lit left face c0 falling to shaded right flank c1.
  vec3 col = mix(c0, c1, smoothstep(-0.25, 0.85, side));
  // Narrow specular glint along the lit edge, strongest on the blade.
  float glint = (1.0 - smoothstep(0.0, 0.30, abs(side + 0.52))) * smoothstep(-0.80, -0.10, y);
  col = mix(col, c2, clamp(glint * 0.80 * sh, 0.0, 1.0));
  // Long soft sheen down the spine of the blade.
  float spine = (1.0 - smoothstep(0.0, 0.22, abs(side + 0.05))) * (1.0 - smoothstep(-0.55, 0.10, y));
  col = mix(col, c2, clamp(spine * 0.35 * sh, 0.0, 1.0));

  // Dark slit from near the tip up to the breather hole.
  float dSlit = max(abs(uv.x) - 0.045, max(-0.81 - y, y - 0.04));
  float slitA = fillw(dSlit, 0.12);
  col = mix(col, c1 * 0.30, slitA * 0.92);
  // Round breather hole just above the slit.
  float dHole = length(vec2(uv.x, y - 0.15)) - 0.110;
  float holeA = fillw(dHole, 0.16);
  col = mix(col, c1 * 0.30, holeA * 0.92);
  // Collar rings on the shaft and the nib shoulder seam.
  float ring1 = fillw(abs(y - 0.38) - 0.045, 0.14);
  float ring2 = fillw(abs(y - 0.64) - 0.040, 0.14);
  float seam = fillw(abs(y - 0.16) - 0.022, 0.14);
  float lines = clamp(max(ring1, max(ring2, seam)), 0.0, 1.0);
  col = mix(col, mix(c1 * 0.55, c2, 0.35), lines * 0.75);
  // Slightly darker rolled edge along both flanks.
  float rim = smoothstep(0.62, 1.0, abs(side));
  col = mix(col, c1 * 0.60, rim * 0.55);

  float a = fill(d);
  return vec4(inked(col, d), a);
}`,
});
