// Screen shapes for screen.inversion-pulse: an outward shock pulse that sweeps the whole screen and flips it
// into an inverted-colour photographic negative as its front passes, then restores the screen.
// uv spans -1..1 across the screen; q = (uv - ANCHOR) * vec2(ASPECT, 1.0) is round, centred on the effect.
// Every radius is measured as a share of the screen corner distance, so the pulse always reaches the same corners
// whatever the screen shape or the effect's unit scale.
import { defineShape } from '../core/define.ts';

/** The expanding inverted-colour field: solarised negative bands filling the disc behind the pulse front. */
export const pulseField = defineShape({
  name: 'inversion-pulse-field',
  about: 'An expanding disc of solarised negative colour bands with film grain, holding brief then clearing.',
  params: { front: 0, clear: 0, feather: 0.09, bands: 4, phase: 0, wobble: 0.25, grain: 0.4, solar: 0.62, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float reach = length(vec2(ASPECT, 1.0) * (1.0 + abs(ANCHOR)));
  float rn = length(q) / max(reach, 0.0001);
  float ang = atan(q.y, q.x);
  float wob = 1.0 + p_wobble * 0.075 * sin(ang * 5.0 + rn * 1.6);
  float re = rn / max(wob, 0.35);
  float crisp = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.35, EDGE));
  float soft = max(0.006, p_feather);
  float insideS = 1.0 - smoothstep(p_front - soft, p_front + soft * 0.15, re);
  float clearS = smoothstep(p_clear - soft * 0.55, p_clear + soft * 0.55, re);
  float hasClear = step(0.0005, p_clear);
  float covS = insideS * mix(1.0, clearS, hasClear);
  float covH = step(re, p_front) * mix(1.0, step(p_clear, re), hasClear);
  float cov = mix(covS, covH, crisp);
  if (cov <= 0.001) return vec4(c0, 0.0);

  // Solarised negative bands running diagonally across the screen, bent gently toward the pulse.
  float diag = dot(q, vec2(0.68, 0.73)) / max(reach, 0.0001);
  float bend = 0.30 * sin(rn * 2.9 - p_phase * 2.0) + 0.10 * sin(ang * 3.0);
  float band = cos((diag * p_bands * 0.62 + bend - p_phase) * 6.2831853);
  float s = mix(mix(0.5, 0.06, clamp(p_solar, 0.0, 1.0)), 0.015, crisp);
  float hi = smoothstep(0.4, 0.4 + s, band);
  float lo = smoothstep(0.4, 0.4 + s, -band);
  float mid = max(0.0, 1.0 - hi - lo);
  vec3 col = c0 * hi + c1 * mid + c2 * lo;

  // Negative tone reversal: a hot centre sinking to deep edges, with crisp contours at each solarisation edge.
  float coreFade = 1.0 - smoothstep(0.0, 0.5, re);
  float rimFade = smoothstep(0.35, 1.15, re);
  col = mix(col, c0, 0.20 * coreFade);
  col = mix(col, c1, 0.32 * rimFade);
  float contour = smoothstep(0.9, 0.985, abs(band));
  col = mix(col, c2, 0.32 * contour * (0.35 + 0.65 * crisp));

  // Bright leading rim riding the clearing front as it restores the screen outward.
  float clearRim = hasClear * step(p_clear, re) * (1.0 - smoothstep(0.0, max(0.014, soft * 0.75), abs(re - p_clear)));
  col = mix(col, c0, 0.8 * clearRim);

  // Emulsion grain and scanlines, held in whole cells so pixel themes stay crisp.
  float cellN = p_px > 0.5 ? 26.0 : 68.0;
  vec2 gv = floor((uv + 1.0) * cellN + vec2(17.0 * floor(fract(PLAY * 3.7 + T * 6.0) * 9.0), 5.0));
  float g = hash21(mod(gv, 113.0)) - 0.5;
  float scan = 0.5 + 0.5 * sin(uv.y * (p_px > 0.5 ? 28.0 : 84.0) + PLAY * 6.2831853 + T * 1.2);
  float tex = clamp(p_grain, 0.0, 1.0) * mix(1.0, 0.45, crisp) * (0.15 * g + 0.17 * (scan - 0.5));
  col = mix(col, c0, clamp(tex, 0.0, 1.0));
  col = mix(col, c1, clamp(-tex, 0.0, 1.0));

  return vec4(col, cov * 0.88);
}`,
});

/** The bright pulse front racing outward from the effect origin, with radial burst streaks when count is set. */
export const pulseFront = defineShape({
  name: 'inversion-pulse-front',
  about: 'A bright expanding wavefront ring with a soft wake, outer halo and burst streaks, crisp in flat themes.',
  params: { front: 0, width: 0.05, halo: 0.6, wobble: 0.25, count: 0, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_front <= 0.001) return vec4(c0, 0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float reach = length(vec2(ASPECT, 1.0) * (1.0 + abs(ANCHOR)));
  float rn = length(q) / max(reach, 0.0001);
  float ang = atan(q.y, q.x);
  float wob = 1.0 + p_wobble * 0.075 * sin(ang * 5.0 + rn * 1.6);
  float re = rn / max(wob, 0.35);
  float crisp = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.35, EDGE));
  float w = max(0.01, p_width);
  float d = re - p_front;

  float coreS = exp(-(d * d) / max(w * w * 0.5, 0.00002));
  float wakeS = d < 0.0 ? exp(d / max(w * 2.6, 0.001)) : 0.0;
  float outerS = d > 0.0 ? exp(-d / max(w * 1.4, 0.001)) : exp(d / max(w * 0.7, 0.001));
  float coreH = step(abs(d), max(w * 0.62, 0.004));
  float wakeH = step(abs(d + w * 2.15), max(w * 0.24, 0.003));
  float outerH = step(abs(d - w * 1.05), max(w * 0.24, 0.003));
  float core = mix(coreS, coreH, crisp);
  float wake = mix(wakeS, wakeH, crisp);
  float outer = mix(outerS, outerH, crisp);
  float haloK = clamp(p_halo, 0.0, 1.5);
  float aRing = max(core, max(wake * 0.68, outer * 0.5 * haloK));
  vec3 colRing = c1;
  colRing = mix(colRing, c2, clamp(outer * (0.45 + 0.4 * haloK), 0.0, 1.0));
  colRing = mix(colRing, c1, clamp(wake * 0.35, 0.0, 0.35));
  colRing = mix(colRing, c0, clamp(core, 0.0, 1.0));

  // Radial burst streaks whose tips ride the front, so the ring and streaks pass a point together.
  float aRay = 0.0;
  vec3 colRay = c1;
  if (p_count >= 0.5) {
    float n = clamp(floor(p_count + 0.5), 3.0, 24.0);
    float sect = ang / 6.2831853 * n;
    float id = floor(sect + 0.5);
    float shift = (hash21(vec2(mod(id * 7.0 + 19.0, 23.0), floor(PLAY * 59.0) + 3.0)) - 0.5) * 0.62;
    float da = ((sect - id) - shift) / n * 6.2831853;
    float h1 = hash21(vec2(mod(id + 32.0, 23.0), floor(PLAY * 41.0) + 5.0));
    float h2 = hash21(vec2(mod(id * 5.0 + 32.0, 29.0), floor(PLAY * 67.0) + 11.0));
    float rOut = p_front * (0.97 + 0.03 * h1);
    float rIn = max(0.0, rOut - p_front * (0.45 + 0.3 * h2));
    float span = max(0.001, rOut - rIn);
    float t = (re - rIn) / span;
    float inRay = step(0.0, t) * step(t, 1.0);
    float wAng = max(0.025, p_width) * (0.55 + 0.65 * h2) / max(rn, 0.07);
    float aS = 1.0 - smoothstep(wAng * 0.3, wAng, abs(da));
    float aCov = mix(aS, step(abs(da), wAng), crisp);
    float rCov = smoothstep(0.0, 0.45, t) * (1.0 - smoothstep(0.88, 1.0, t));
    aRay = inRay * aCov * rCov * smoothstep(0.1, 0.35, p_front) * (1.0 - smoothstep(0.88, 1.12, p_front))
      * (1.0 - smoothstep(0.4, 0.48, U));
    float alt = step(0.5, fract(id * 0.37 + PLAY));
    colRay = mix(mix(c1, c2, alt), c0, smoothstep(0.35, 0.98, t));
  }
  float a = max(aRing, aRay * 0.9);
  if (a <= 0.003) return vec4(c0, 0.0);
  vec3 col = mix(colRay, colRing, clamp(aRing, 0.0, 1.0));
  return vec4(col, clamp(a, 0.0, 1.0) * 0.96);
}`,
});

/** Thin trailing echo rings lagging behind the pulse front. */
export const pulseEchoes = defineShape({
  name: 'inversion-pulse-echoes',
  about: 'Thin echo rings trailing behind the pulse front, each thinner and dimmer than the one before.',
  params: { front: 0, count: 3, gap: 0.11, width: 0.05, wobble: 0.25, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_front <= 0.001) return vec4(c0, 0.0);
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float reach = length(vec2(ASPECT, 1.0) * (1.0 + abs(ANCHOR)));
  float rn = length(q) / max(reach, 0.0001);
  float ang = atan(q.y, q.x);
  float wob = 1.0 + p_wobble * 0.075 * sin(ang * 5.0 + rn * 1.6);
  float re = rn / max(wob, 0.35);
  float crisp = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.35, EDGE));
  float w0 = max(0.008, p_width);
  float n = clamp(floor(p_count + 0.5), 0.0, 5.0);
  vec3 col = c0;
  float best = 0.0;
  for (int i = 1; i <= 5; i += 1) {
    float fi = float(i);
    if (fi <= n + 0.001) {
      float ri = p_front - fi * max(0.03, p_gap) * (0.8 + 0.12 * fi);
      if (ri > 0.004) {
        float w = w0 * max(0.32, 0.86 - 0.11 * fi);
        float d = re - ri;
        float ringS = exp(-(d * d) / max(w * w * 0.55, 0.00002));
        float ringH = step(abs(d), max(w * 0.5, 0.003));
        float cov = mix(ringS, ringH, crisp) * pow(0.82, fi) * clamp(1.0 - ri * 0.18, 0.45, 1.0);
        float alt = step(0.5, fract(fi * 0.5));
        vec3 rc = mix(mix(c1, c2, 0.45), mix(c0, c1, 0.35), alt);
        if (cov > best) { best = cov; col = rc; }
      }
    }
  }
  if (best <= 0.003) return vec4(col, 0.0);
  return vec4(col, clamp(best, 0.0, 1.0) * 0.92);
}`,
});

/** Scene warp at the pulse crest: the picture bends and splits toward the edges as the front passes. */
export const inversionLens = defineShape({
  name: 'inversion-pulse-lens',
  about: 'A travelling radial crest that bends the scene and spreads its colour channels as the pulse passes.',
  params: { front: 0, width: 0.06, strength: 0.08, wobble: 0.25 },
  warp: true, channels: [1.35, 1, 0.62],
  glsl: `vec2 warp(vec2 uv) {
  vec2 q = (uv - ANCHOR) * vec2(ASPECT, 1.0);
  float reach = length(vec2(ASPECT, 1.0) * (1.0 + abs(ANCHOR)));
  float rn = length(q) / max(reach, 0.0001);
  float ang = atan(q.y, q.x);
  float wob = 1.0 + p_wobble * 0.075 * sin(ang * 5.0 + rn * 1.6);
  float re = rn / max(wob, 0.35);
  float w = max(0.02, p_width);
  float crest = exp(-((re - p_front) * (re - p_front)) / max(w * w, 0.0004));
  vec2 dir = q / max(length(q), 0.0001);
  return -dir * crest * p_strength * (1.0 - U * U) * 0.5;
}`,
});
