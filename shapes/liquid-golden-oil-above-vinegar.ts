// Shapes for a pool of vinegar with a golden oil film floating above it:
// - vinegarPool: the probed, lobed vinegar puddle on the floor, its drifting wave bands, wet meniscus rim and the soft
//   cast shadow of the golden film hovering over it. Painted only from c0, c1 and c2.
// - goldenOilFilm: the golden oil layer floating in the air above the pool: marbled molten-gold bands, suspended
//   droplets and a rolled bright meniscus rim, with a soft wet halo. Painted only from c0, c1 and c2.
// - oilRipples: expanding rings across the vinegar surface where rising oil beads break the surface.
import { defineShape } from '../core/define.ts';

/** A lobed vinegar puddle with drifting wave bands, a wet meniscus rim and the cast shadow of a hovering film. */
export const vinegarPool = defineShape({
  name: 'vinegar-pool',
  about: 'A lobed vinegar pool from above with drifting wave bands, a bright meniscus rim and the cast shadow of a film hovering above it.',
  params: {
    /** Base pool radius in uv units. */
    radius: 0.74,
    /** Irregularity of the lobed puddle outline (0.05..1.3). */
    jitter: 0.55,
    /** Integer wave-band cycles per loop. */
    cycles: 2,
    /** 1 in reduced motion (no wave drift). */
    calm: 0,
    /** Strength of the cast shadow of the floating oil (0..1). */
    shadow: 0.7,
    /** Centre of the cast shadow in the pool quad's uv units. */
    shx: 0.12,
    /** Centre of the cast shadow in the pool quad's uv units. */
    shy: -0.08,
    /** Radius of the cast shadow in uv units. */
    shr: 0.62,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float seedA = fract(PLAY * 13.7) * 6.2831853;
  float seedB = fract(PLAY * 7.3) * 6.2831853;
  // Slightly elongated along x so the puddle does not read as a stamped circle.
  vec2 p = vec2(uv.x * 0.94, uv.y * 1.06);
  float ang = atan(p.y, p.x);
  float r = length(p);
  float wob = 0.10 * sin(ang * 2.0 + seedA) + 0.065 * cos(ang * 3.0 - seedA * 1.6) + 0.035 * sin(ang * 5.0 + seedA * 0.7);
  float grain = (fbm(uv * 2.4 + vec2(fract(PLAY * 4.1) * 5.0, 1.7)) - 0.5) * 0.09;
  float edgeR = min(p_radius + (wob + grain) * clamp(p_jitter, 0.05, 1.3), 0.90);
  float d = r - edgeR;

  // Broad vinegar currents drifting slowly, warped so they swirl instead of forming rings; integer cycles keep the loop seamless.
  float flowT = mix(U * max(1.0, floor(p_cycles + 0.5)), 0.0, clamp(p_calm, 0.0, 1.0));
  vec2 wq = p * 1.55 + vec2(seedB, seedA) * 0.35;
  vec2 ww = vec2(fbm(wq + vec2(1.3, 2.1)), fbm(wq + vec2(-1.9, 0.6)));
  float warp = fbm(wq + 0.85 * (ww - 0.5) + vec2(0.0, flowT * 0.45));
  float phase = warp * 5.0 + r * 1.4 + sin(ang * 2.0 + seedA) * 0.6 - flowT * 6.2831853;
  float wave = sin(phase);
  float band = smoothstep(0.55, 0.86, wave);
  float crest = pow(max(wave, 0.0), 7.0);

  vec3 col = mix(c0 * 0.86, c1, band * 0.88);
  col = mix(col, c2, crest * 0.42);

  // Soft cast shadow of the golden oil film hovering above the pool.
  vec2 sv = (uv - vec2(p_shx, p_shy)) / vec2(max(p_shr, 0.08), max(p_shr * 0.88, 0.08));
  float sd = 1.0 - smoothstep(0.42, 1.12, dot(sv, sv));
  float sh = sd * clamp(p_shadow, 0.0, 1.0);
  col *= mix(1.0, 0.40, sh * 0.95);
  col = mix(col, c0, sh * 0.25);

  // Wet meniscus rim: a lighter lip around the pool edge.
  float rim = smoothstep(-0.10, -0.03, d) * (1.0 - smoothstep(-0.006, 0.02, d));
  col = mix(col, c1, rim * 0.5);
  col = mix(col, c2, rim * rim * 0.3);

  float body = fill(d);
  float outer = EDGE * 0.28 * halo(max(d, 0.0), 0.10) * (1.0 - smoothstep(0.85, 0.99, length(uv)));
  float cover = max(body, outer);
  vec3 rgb = mix(c0, inked(col, d), clamp(body / max(cover, 1e-4), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/** A golden oil film floating in the air: marbled golden bands, suspended droplets and a bright rolled rim. */
export const goldenOilFilm = defineShape({
  name: 'golden-oil-film',
  about: 'A lobed golden oil film seen from above with marbled molten-gold bands, suspended droplets and a bright rolled meniscus rim.',
  params: {
    /** Base film radius in uv units. */
    radius: 0.74,
    /** Irregularity of the lobed film outline (0.05..1.3). */
    jitter: 0.55,
    /** Frequency and curl of the marbled golden bands (0..2). */
    swirl: 1,
    /** Integer marbling cycles per loop. */
    cycles: 2,
    /** 1 in reduced motion (no marbling flow). */
    calm: 0,
    /** Sheen and highlight strength (0.2..2). */
    sheen: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float seedA = fract(PLAY * 9.1) * 6.2831853;
  float seedB = fract(PLAY * 5.3) * 6.2831853;
  vec2 p = vec2(uv.x * 0.94, uv.y * 1.06);
  float ang = atan(p.y, p.x);
  float r = length(p);
  float wob = 0.09 * sin(ang * 2.0 + seedA) + 0.06 * cos(ang * 3.0 - seedA * 1.5) + 0.03 * sin(ang * 5.0 + seedA * 0.6);
  float grain = (fbm(uv * 2.6 + vec2(fract(PLAY * 3.7) * 4.0, 0.6)) - 0.5) * 0.085;
  float edgeR = min(p_radius + (wob + grain) * clamp(p_jitter, 0.05, 1.3), 0.90);
  float d = r - edgeR;

  // Marbled golden bands swirling across the film; integer cycles keep the loop seamless.
  float flowT = mix(U * max(1.0, floor(p_cycles + 0.5)), 0.0, clamp(p_calm, 0.0, 1.0));
  vec2 q = p * 2.0 + vec2(seedB, seedA) * 0.3;
  vec2 warp = vec2(fbm(q + vec2(1.9, 2.4) + vec2(seedA * 0.1, 0.0)), fbm(q + vec2(-2.6, 0.7) - vec2(0.0, seedB * 0.1)));
  float curl = fbm(q + (warp - 0.5) * (1.3 + 0.7 * clamp(p_swirl, 0.0, 2.0)));
  float freq = 0.5 + 0.55 * clamp(p_swirl, 0.0, 2.0);
  float phase = curl * 2.1 + r * freq - flowT;
  float band = 0.5 + 0.5 * sin(phase * 6.2831853);
  float ridge = pow(band, 1.6);
  float hot = smoothstep(0.66, 0.97, band);
  float gloss = clamp(p_sheen, 0.2, 2.0);

  vec3 col = c0 * (0.62 + 0.46 * ridge);
  col = mix(col, c1, ridge * 0.20 + hot * (0.30 + 0.12 * gloss));
  col = mix(col, c2, hot * hot * 0.32 * clamp(gloss - 0.35, 0.0, 1.2));

  // Round oil droplets suspended inside the film.
  float eye = 0.0;
  float eyeRim = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float a0 = seedA + fi * 2.15 + 0.55;
    vec2 ctr = vec2(cos(a0), sin(a0)) * (0.24 + 0.14 * fi);
    float rr = 0.072 + 0.03 * fract(PLAY * (3.1 + fi));
    float de = length(uv - ctr) - rr;
    eye = max(eye, (1.0 - smoothstep(-0.010, 0.016, de)));
    eyeRim = max(eyeRim, stroke(de, 0.024));
  }
  col = mix(col, c0 * 1.12, eye * 0.42);
  col = mix(col, c1, eye * 0.24);
  col = mix(col, c2, eyeRim * 0.46 * gloss);

  // Bright rolled meniscus rim around the whole film.
  float rim = smoothstep(-0.12, -0.035, d) * (1.0 - smoothstep(-0.01, 0.02, d));
  col = mix(col, c1, rim * 0.52);
  col = mix(col, c2, rim * rim * 0.4);
  // Gentle dome light across the film.
  col *= 0.92 + 0.16 * clamp(1.0 - r / max(edgeR, 0.1), 0.0, 1.0) * (0.6 + 0.4 * gloss);

  float body = fill(d);
  float outer = EDGE * 0.30 * gloss * halo(max(d, 0.0), 0.10) * (1.0 - smoothstep(0.85, 0.99, length(uv)));
  float cover = max(body, outer);
  vec3 rgb = mix(c0, inked(col, d), clamp(body / max(cover, 1e-4), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/** Expanding ripples travelling outward across the vinegar surface where rising oil beads surface. */
export const oilRipples = defineShape({
  name: 'oil-ripples',
  about: 'Three staggered rings expanding outward across the liquid surface, tapering as they widen.',
  params: {
    /** Furthest ring radius in uv units. */
    reach: 0.78,
    /** Starting line thickness in uv units. */
    width: 0.06,
    /** Integer ripple pulses per loop. */
    cycles: 2,
    /** 1 in reduced motion (rings stand still). */
    calm: 0,
    /** Base pool radius in uv units, matching the pool so ripples stay inside its outline. */
    radius: 0.74,
    /** Irregularity of the pool outline, matching the pool. */
    jitter: 0.55,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float seedA = fract(PLAY * 13.7) * 6.2831853;
  vec2 p = vec2(uv.x * 0.94, uv.y * 1.06);
  float ang = atan(p.y, p.x);
  float r = length(p);
  float wob = 0.10 * sin(ang * 2.0 + seedA) + 0.065 * cos(ang * 3.0 - seedA * 1.6) + 0.035 * sin(ang * 5.0 + seedA * 0.7);
  float grain = (fbm(uv * 2.4 + vec2(fract(PLAY * 4.1) * 5.0, 1.7)) - 0.5) * 0.09;
  float edgeR = min(p_radius + (wob + grain) * clamp(p_jitter, 0.05, 1.3), 0.90);
  float cycles = max(1.0, floor(p_cycles + 0.5));
  float flowT = mix(U * cycles, 0.0, clamp(p_calm, 0.0, 1.0));
  float off = fract(PLAY * 5.7);
  float dMin = 10.0;
  for (int i = 0; i < 3; i++) {
    float ph = fract(flowT + float(i) / 3.0 + off);
    float grow = 1.0 - (1.0 - ph) * (1.0 - ph) * (1.0 - ph);
    float rad = mix(0.12, min(p_reach, edgeR * 0.80), grow);
    float w = p_width * (1.0 - ph) * smoothstep(0.0, 0.12, ph) * (0.55 + 0.45 * sin(3.14159265 * clamp(ph, 0.0, 1.0)));
    float d = abs(r - rad) - w * 0.5;
    dMin = min(dMin, d);
  }
  // Stay strictly inside the lobed vinegar outline, with a margin below the wet rim.
  float a = fill(dMin) * fill(r - (edgeR - 0.10));
  float crest = clamp(1.0 + dMin / max(p_width, 0.001), 0.0, 1.0);
  vec3 col = mix(c0, c1, crest * crest);
  return vec4(col, a);
}`,
});
