// Shapes for water.waterfall-foam: the churning white-water boil along the impact line and the broken,
// outward-pushing surface ripples across the pool. Both read U (0..1 per loop) with whole-number cycle
// counts so every 2 s loop joins seamlessly.
import { defineShape } from '../core/define.ts';

/**
 * The churning foam cushion sitting along a horizontal waterfall impact line. Six overlapping, softly unioned
 * billows heave and roll over a gentle waterline arc, shading from aerated water at the plunging base to a
 * continuous turbulent froth crest along the top contour.
 */
export const waterfallBoil = defineShape({
  name: 'waterfall-boil',
  about:
    'A churning white-water cushion along a horizontal line: rolling foam billows over a pool waterline, shading ' +
    'from c2/c0 aerated water at the plunging base to bright c1 froth crests along the turbulent top.',
  params: {
    /** Half-length of the horizontal impact line as a share of the quad's half-width. */
    seg: 0.62,
    /** Vertical half-height of the foam mound in uv units. */
    height: 0.46,
    /** How strongly the lobes heave up and down over the loop. */
    churn: 1,
    /** Whole churn cycles per layer period; integer values keep the loop seamless. */
    cycles: 2,
    /** 1 uses c2 for the plunging base trough; 0 shades c0 darker (used when a theme has only one water hue). */
    tri: 1,
    /** Soft glow strength on soft themes; ignored on flat themes. */
    bloom: 1,
  },
  glsl: `float sminFoam(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
float smaxFoam(float a, float b, float k) {
  return -sminFoam(-a, -b, k);
}
vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float halfSeg = p_seg * ASPECT;
  float cycles = floor(p_cycles + 0.5);
  float d = 1e4;

  // Six overlapping billowing foam pillows across the impact line, taller near the plunging centre.
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    float norm = (fi + 0.5) / 6.0 * 2.0 - 1.0;
    float ph = 6.2831853 * (U * cycles + fract(fi * 0.618034 + PLAY));
    float edgeTaper = 1.0 - 0.32 * norm * norm;
    float sway = 0.075 * halfSeg * sin(ph + fi * 0.7);
    float lx = norm * halfSeg + sway;
    float ly = -0.18 + (0.10 * sin(ph) + 0.05 * cos(ph * 2.0 + fi)) * p_churn * edgeTaper;
    float rx = (halfSeg * 0.27 + 0.16) * (0.86 + 0.16 * cos(ph + fi));
    float ry = p_height * edgeTaper * (0.74 + 0.26 * (0.5 + 0.5 * sin(ph)));
    vec2 rel = (q - vec2(lx, ly)) / max(vec2(rx, ry), vec2(0.06));
    float lobeD = (length(rel) - 1.0) * min(rx, ry);
    d = sminFoam(d, lobeD, 0.16);
  }

  // Gentle curved pool waterline along the base so the foam sits naturally on the water surface.
  float arch = 0.055 * (q.x * q.x) / max(halfSeg * halfSeg, 0.2);
  float waterWave = -0.44 + arch + 0.03 * sin(q.x * 4.8 - 6.2831853 * U * cycles + PLAY * 6.2831853);
  d = smaxFoam(d, waterWave - q.y, 0.09);

  // Turbulent rolling froth texture across the whole foam bank, periodic in U (no circular bullseyes).
  float phaseU = 6.2831853 * U * cycles;
  float waveA = 0.5 + 0.5 * sin(q.x * 5.2 + phaseU + 0.8 * cos(q.y * 4.5 - phaseU));
  float waveB = 0.5 + 0.5 * cos(q.x * 8.4 - phaseU * 2.0 + q.y * 6.2);
  float churnTex = 0.62 * waveA + 0.38 * waveB;

  // Continuous frothy cap along the upper billows and plunging impact line; deeper aerated trough along the waterline.
  float upperCap = smoothstep(-0.24, 0.18, q.y) * smoothstep(-0.34, -0.02, d);
  float froth = clamp(upperCap * (0.55 + 0.65 * churnTex) + smoothstep(-0.08, 0.24, q.y) * 0.45, 0.0, 1.0);
  float trough = 1.0 - smoothstep(-0.42, -0.04, q.y);

  // Three-band water-to-foam shading: plunging trough, aerated body, bright froth crest.
  vec3 deep = mix(c0 * 0.64, c2, step(0.5, p_tri));
  float soft = step(0.2, EDGE);
  float tBand = mix(step(0.44, trough), smoothstep(0.10, 0.85, trough), soft);
  float fBand = mix(step(0.54, froth), smoothstep(0.22, 0.88, froth), soft);
  vec3 body = mix(c0, deep, tBand * 0.82);
  body = mix(body, c1, fBand * 0.88);

  float inside = fill(d);
  float glowA = soft * EDGE * 0.42 * p_bloom * halo(max(d, 0.0), 0.18);
  float safe = 1.0 - smoothstep(0.84, 0.97, max(abs(uv.x), abs(uv.y)));
  float cov = max(inside, glowA) * safe;
  float keepFlat = mix(step(0.95 * px, p_height), 1.0, soft);
  vec3 outRgb = inked(body, d);
  return vec4(mix(c0, outRgb, clamp(inside / max(cov, 0.0001), 0.0, 1.0)), cov * keepFlat);
}`,
});

/**
 * Broken, organic surface ripples pushing outward from a horizontal waterfall line across the pool.
 * Stronger along the open pool in front and to the sides, broken into natural wave arcs so they never read
 * as a stiff closed stadium border. Draw in space: 'ground'.
 */
export const waterfallRipples = defineShape({
  name: 'waterfall-ripples',
  about:
    'Broken concentric water ripples pushing outward from a horizontal waterfall base across a pool surface: ' +
    'c0 deeper wave band, c1 bright leading foam crest. Draw in space: ground.',
  params: {
    /** Half-length of the horizontal source line as a share of the quad's half-width. */
    seg: 0.54,
    /** Starting distance from the source line, in uv-y units. */
    inner: 0.18,
    /** Outer reach before a ripple breaks away, in uv-y units (keep <= 0.84 for quad margin). */
    outer: 0.84,
    /** Peak half-width of each ripple arc, in uv-y units. */
    width: 0.042,
    /** Whole waves per layer period; integer values keep the loop seamless. */
    waves: 2,
    /** Closing scale (animated 1 -> 0 in close.p) so flat themes thin ripples away instead of fading. */
    scale: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float halfSeg = p_seg * ASPECT;
  float dx = max(abs(q.x) - halfSeg, 0.0);
  // Slightly wider reach in front of the fall (q.y < 0) than behind the rock wall (q.y > 0).
  float yStretch = q.y > 0.0 ? 1.25 : 0.94;
  float dLine = length(vec2(dx, q.y * yStretch));
  float ang = atan(q.y, q.x - clamp(q.x, -halfSeg, halfSeg));
  float waves = max(1.0, floor(p_waves + 0.5));
  float soft = step(0.2, EDGE);
  float isPix = step(0.0001, PIXEL);

  // Open pool lies in front and to the sides; soften behind the waterfall curtain.
  float poolBias = mix(0.48, 1.0, (1.0 - smoothstep(-0.20, 0.45, q.y)));
  float shimmer = 0.022 * sin(q.x * 5.0 + 6.2831853 * U * waves) + 0.015 * cos(ang * 3.0 - 6.2831853 * U * waves);

  float cov = 0.0;
  float crestMix = 0.0;
  float bestD = 1e4;

  // Three staggered expanding ripple rings, broken into organic water-wave arcs as they spread.
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float ph = fract(U * waves + fi / 3.0);
    float rad = mix(p_inner, p_outer, pow(ph, 0.82)) + shimmer * smoothstep(0.0, 0.25, ph);
    float env = smoothstep(0.0, 0.14, ph) * (1.0 - smoothstep(0.45, 0.94, ph));

    // Break each ring into undulating foam-wave arcs that fragment gently as the wave travels out.
    float arcPattern = 0.5 + 0.5 * sin(q.x * (3.2 + fi * 0.6) + ang * 2.0 + fi * 2.3 + PLAY * 6.2831853);
    float gapCut = smoothstep(0.12 + 0.34 * ph, 0.42 + 0.28 * ph, arcPattern);
    float localEnv = env * poolBias * (0.28 + 0.72 * gapCut);

    float w = p_width * (0.30 + 0.70 * localEnv) * p_scale;
    float dr = dLine - rad;
    float band = abs(dr) - w;
    bestD = min(bestD, band);

    // Flat themes stay crisp and solid, dropping cleanly before turning into hairline ink ghosts.
    float widthOk = mix(step(1.45 * px, w), step(0.55 * PIXEL, w), isPix);
    float flatKeep = widthOk * step(0.24, localEnv) * step(0.24, gapCut) * step(0.28, p_scale);
    float flatBand = stroke(dr, max(w, 0.75 * PIXEL)) * flatKeep;
    float softBand = max(stroke(dr, w), EDGE * 0.42 * halo(max(band, 0.0), w * 2.0 + 0.025)) * localEnv * p_scale;
    float a = mix(flatBand, softBand, soft);

    float lead = smoothstep(-w, w * 0.65, dr);
    crestMix = mix(crestMix, lead, step(cov, a));
    cov = max(cov, a);
  }

  float safe = 1.0 - smoothstep(0.86, 0.98, max(abs(uv.x), abs(uv.y)));
  vec3 col = mix(c0, c1, mix(step(0.45, crestMix), crestMix, soft));
  float inkD = bestD * max(1.0, 0.14 / max(p_width * p_scale, 0.001));
  vec3 finalRgb = inked(col, inkD);
  return vec4(finalRgb, cov * safe);
}`,
});
