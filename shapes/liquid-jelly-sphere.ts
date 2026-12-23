// Shapes for bobbing, pulsing jelly spheres: a translucent glossy jelly orb that squashes, stretches, wobbles and
// pulses from within, plus a soft wobbling buoyant aura ring for flat themes.
//
// The outline combines volume-preserving squash-and-stretch with two periodic surface wobble modes (2-lobe and 3-lobe)
// driven by `phase` (in turns of the effect period, 0..1), so looping animations close without a seam.
// Colours: c0 is the main jelly body, c1 is the pulsing inner nucleus and specular gloss, c2 is the deeper rim/shadow.
import { defineShape } from '../core/define.ts';

export const jellySphere = defineShape({
  name: 'liquid-jelly-sphere',
  about:
    'A glossy, translucent jelly sphere that squashes, wobbles and pulses: c0 body, c1 pulsing core and specular gloss, ' +
    'c2 deep rim and under-shadow. phase is in turns of the period (0..1) so wobble loops seamlessly.',
  params: {
    /** Base radius inside the -1..1 quad, leaving generous room for squash, wobble and halo. */
    radius: 0.52,
    /** Vertical stretch (+) or squash (-), roughly -0.26..0.26; preserves area. */
    squash: 0,
    /** Organic gelatinous surface ripple amplitude, 0..2. */
    wobble: 0.9,
    /** Loop phase in turns (0..1); harmonics use integer multiples so loops close cleanly. */
    phase: 0,
    /** Pulsing core intensity and expansion, 0..1. */
    pulse: 0.5,
    /** Per-sphere seed offset in 0..1 so neighbouring spheres wobble independently. */
    seed: 0,
    /** 1 for flat/cel themes (opaque banded shading, no see-through paint); 0 for soft translucent themes. */
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sq = clamp(p_squash, -0.28, 0.28);
  float sy = 1.0 + sq;
  float sx = 1.0 / sqrt(max(sy, 0.5));
  vec2 q = vec2(uv.x / sx, uv.y / sy);

  float len = length(q);
  float a = atan(q.y, q.x);
  float ph = p_phase * 6.2831853;
  float sd = fract(p_seed + PLAY) * 6.2831853;

  // Periodic two-mode jelly surface wobble.
  float w2 = sin(2.0 * a + 2.0 * ph + sd);
  float w3 = sin(3.0 * a - 3.0 * ph + sd * 1.7);
  float re = p_radius * (1.0 + 0.048 * p_wobble * (0.62 * w2 + 0.38 * w3));

  float d = (len - re) * min(sx, sy);
  float rr = clamp(len / max(re, 0.001), 0.0, 1.0);
  float pulseVal = clamp(p_pulse, 0.0, 1.0);

  // Depth shading: vibrant jelly body (c0) deepening toward the rim and lower-right shadow (c2).
  vec2 nDir = q / max(len, 0.001);
  float dirShade = clamp(dot(nDir, vec2(0.45, -0.62)) * 0.5 + 0.5, 0.0, 1.0);
  float rim = pow(rr, 1.75);
  float shade = clamp(0.56 * rim + 0.44 * dirShade * (0.35 + 0.65 * rr), 0.0, 1.0);
  float flatShade = step(0.44, shade) * 0.55 + step(0.74, shade) * 0.45;
  vec3 col = mix(c0, c2, mix(shade, flatShade, p_solid));

  // Broad, luminous pulsing jelly core (c1) that swells smoothly from trough to peak.
  vec2 coreOff = q - vec2(-0.04, 0.04) * re;
  float coreR = re * mix(0.3, 0.66, pulseVal);
  float coreSoft = exp(-dot(coreOff, coreOff) / max(coreR * coreR * 0.95, 0.004));
  float coreHard = fillw(length(coreOff) - coreR * 0.68, 0.22);
  float coreStrength = mix(0.28 + 0.64 * pulseVal, 0.42 + 0.52 * pulseVal, p_solid);
  float coreMix = mix(coreSoft, coreHard, p_solid) * coreStrength;
  col = mix(col, c1, clamp(coreMix, 0.0, 0.88));

  // Curved upper-left specular meniscus crescent (reads as glossy jelly on both dark and light backdrops).
  float topSide = smoothstep(0.25, 0.78, dot(nDir, vec2(-0.62, 0.78)));
  float specBand = fillw(abs(rr - 0.64) * re - 0.075 * re, 0.14) * topSide;

  // Lower-right translucent caustic bounce crescent where light exits the jelly.
  float botSide = smoothstep(0.35, 0.8, dot(nDir, vec2(0.64, -0.77)));
  float causticBand = fillw(abs(rr - 0.8) * re - 0.055 * re, 0.14) * botSide;

  float shine = max(specBand * 0.9, causticBand * (0.45 + 0.45 * pulseVal));
  col = mix(col, c1, shine * mix(0.72, 0.92, p_solid));

  // Coverage: translucent meniscus + soft outer pulse halo in soft themes, crisp opaque cel body in flat themes.
  float bodyAlpha = mix(mix(0.66, 0.96, rr * rr), 1.0, p_solid);
  float edgeFade = (1.0 - smoothstep(0.86, 1.0, max(abs(uv.x), abs(uv.y))));
  float inside = fill(d) * max(bodyAlpha, max(coreMix * 0.85, shine)) * edgeFade;
  float outerGlow = (1.0 - p_solid) * EDGE * (0.2 + 0.42 * pulseVal) * halo(max(d, 0.0), 0.13) * edgeFade;
  float alpha = max(inside, outerGlow);
  vec3 outCol = mix(mix(c0, c1, 0.4 * pulseVal), inked(col, d), clamp(fill(d), 0.0, 1.0));
  return vec4(outCol, alpha);
}`,
});

export const jellyAura = defineShape({
  name: 'liquid-jelly-aura',
  about:
    'Three curved, wobbling buoyant shimmer arcs for flat themes: c0 outer half, c1 inner half, crisp in pixel art.',
  params: {
    radius: 0.78,
    width: 0.08,
    wobble: 0.9,
    phase: 0,
  },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float len = length(uv);
  float a = atan(uv.y, uv.x);
  float ph = p_phase * 6.2831853;
  float w = 0.6 * sin(3.0 * a + 2.0 * ph + PLAY * 6.2831853) + 0.4 * sin(2.0 * a - 3.0 * ph);
  float re = p_radius * (1.0 + 0.032 * p_wobble * w);
  // Three evenly spaced curved arcs that slowly drift around the cluster so it reads airy, not caged.
  float arcWave = cos(3.0 * a - ph + PLAY * 6.2831853);
  float arcTaper = smoothstep(-0.08, 0.42, arcWave);
  float r = len - re;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float halfW = max(p_width * 0.5 * arcTaper, 0.85 * PIXEL);
  float d = abs(r) - halfW;
  float inkD = d * max(1.0, 0.12 / max(halfW, 1e-4));
  float visible = step(0.55 * px, p_width * 0.5 * arcTaper);
  return vec4(inked(mix(c1, c0, step(0.0, r)), inkD), stroke(r, halfW) * visible);
}`,
});
