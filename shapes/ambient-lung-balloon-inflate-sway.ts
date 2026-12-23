// Custom shapes for ambient.lung-balloon-inflate-sway: wrinkled/taut muslin balloon, meadow turf, and sliding shadow.
// All GLSL converts cleanly to WGSL (bounded loops <= 8, finite math, pure role colours, PLAY for loop stability).
import { defineShape } from '../core/define.ts';

/**
 * A cream-muslin-style tethered balloon that swells smoothly and wrinkles as it empties.
 * c0 is sunlit muslin body (primary), c1 fold valleys & underside shading (secondary), c2 backlit sheen/highlight (core).
 */
export const muslinBalloon = defineShape({
  name: 'ambient-muslin-balloon',
  about: 'A soft tethered muslin balloon whose cloth folds smooth out as it swells and wrinkle as it empties.',
  thin: '',
  params: {
    fill: 0.5,
    folds: 1,
    sheen: 1,
    scale: 1,
  },
  glsl: `float balloonSdf(vec2 p, float fillAmt, float foldAmt) {
  // Plump teardrop-balloon silhouette: fuller upper dome tapering gently toward a gathered neck at y = -0.62.
  float yShift = clamp((p.y + 0.55) / 1.15, 0.0, 1.0);
  float widthScale = mix(1.42, 0.94, smoothstep(0.0, 0.65, yShift));
  vec2 q = vec2(p.x * widthScale, (p.y - 0.08) * 0.96);
  float r = length(q);
  float ang = atan(q.y, q.x);

  // When deflated (fillAmt near 0), cloth edge ripples into soft organic pleats; when full, pulls smooth & taut.
  float slack = clamp(1.0 - fillAmt, 0.0, 1.0);
  float ripple = slack * foldAmt * (0.048 * sin(ang * 6.0 + PLAY * 6.283) + 0.024 * cos(ang * 11.0 - PLAY * 4.0));
  float dome = r - (0.58 + ripple);

  // Small gathered cloth tie/neck at the bottom where the thin tether attaches.
  vec2 np = p - vec2(0.0, -0.56);
  float neckW = mix(0.11, 0.075, fillAmt);
  vec2 nq = abs(np) - vec2(neckW, 0.07);
  float neck = length(max(nq, 0.0)) + min(max(nq.x, nq.y), 0.0) - 0.025;

  // Smooth union of balloon dome and gathered muslin neck.
  float k = 0.08;
  float h = clamp(0.5 + 0.5 * (neck - dome) / k, 0.0, 1.0);
  return mix(neck, dome, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float sc = max(0.001, p_scale);
  vec2 p = uv / sc;
  float d = balloonSdf(p, p_fill, p_folds) * sc;
  float bodyA = fill(d) * step(0.08, p_scale);

  // Spherical dome normal approximation for soft cloth lighting.
  vec2 domeP = (p - vec2(0.0, 0.08)) / 0.60;
  float r2 = dot(domeP, domeP);
  float nz = sqrt(max(0.04, 1.0 - min(0.96, r2)));
  float lightDot = clamp(dot(normalize(vec3(domeP, nz)), normalize(vec3(-0.42, 0.56, 0.71))), 0.0, 1.0);

  // Vertical muslin gore seams + dynamic cloth wrinkle creases radiating from the gathered neck.
  float slack = clamp(1.0 - p_fill, 0.0, 1.0);
  float fanX = p.x / max(0.24, 0.58 + p.y * 0.55);
  float gore = 0.5 + 0.5 * cos(fanX * 9.42477);
  float creaseNoise = vnoise(vec2(fanX * 4.5 + PLAY * 11.0, p.y * 3.8 + 2.3));
  float wrinkle = (0.5 + 0.5 * sin(fanX * 15.0 + creaseNoise * 3.2)) * slack * clamp(p_folds, 0.2, 1.8);
  // Subtle woven muslin crosshatch texture.
  float weave = vnoise(vec2(p.x * 18.0 + PLAY * 5.0, p.y * 18.0)) * 0.08;

  // Cloth shading: warm sunlit muslin (c0) deepening into clear pleated fold valleys (c1), smoothing out as fill -> 1.
  float foldShadow = clamp(wrinkle * 0.72 + (1.0 - gore) * (0.16 + 0.30 * slack), 0.0, 0.86);
  float shade = clamp(0.46 + 0.54 * lightDot - foldShadow * 0.62 + weave, 0.14, 1.0);
  vec3 cloth = mix(c1, c0, clamp(shade, 0.0, 1.0));

  // Soft backlit cloth sheen crescent brightening as the muslin stretches taut.
  float sheenBand = pow(clamp(lightDot, 0.0, 1.0), 2.3) * (0.45 + 0.55 * p_fill) * clamp(p_sheen, 0.2, 1.8);
  float rimSheen = smoothstep(0.42, 0.92, sqrt(min(1.0, r2))) * (0.30 + 0.36 * p_fill) * clamp(p_sheen, 0.2, 1.5);
  cloth = mix(cloth, c2, clamp(sheenBand * 0.62 + rimSheen * 0.28, 0.0, 0.86));

  // Tied collar band at the gathered neck.
  float collar = (1.0 - smoothstep(0.015, 0.055, abs(p.y + 0.51))) * (1.0 - smoothstep(0.06, 0.16, abs(p.x)));
  cloth = mix(cloth, c1 * 0.68, collar * 0.75);

  vec3 solidRgb = inked(cloth, d * 1.15);

  // Soft warm backlit glow halo in soft themes, brightening gently as the balloon swells full.
  float softHalo = EDGE * halo(max(d, 0.0), 0.24 * clamp(p_sheen, 0.4, 1.6)) * clamp((0.28 + 0.34 * p_fill) * p_sheen, 0.12, 0.72) * step(0.08, p_scale);
  vec3 haloRgb = mix(c0, c2, 0.4 * p_fill);

  float a = bodyA + softHalo * (1.0 - bodyA);
  vec3 rgb = (solidRgb * bodyA + haloRgb * softHalo * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * A gentle grassy meadow mound beneath the balloon with small swaying grass blades and a tether peg.
 * c0 is meadow turf (secondary), c1 swaying grass blades & rim (accent), c2 dappled sunlight (primary).
 */
export const meadowPatch = defineShape({
  name: 'ambient-muslin-meadow',
  about: 'A soft elliptical meadow grass patch with gently swaying grass tufts and a small tether peg.',
  thin: '',
  params: {
    hw: 1.55,
    hh: 0.42,
    sway: 0,
    sheen: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = vec2(uv.x * p_hw, uv.y * p_hh);
  // Soft horizontal meadow turf oval.
  vec2 ep = vec2(p.x / max(0.2, p_hw * 0.84), (p.y + 0.06) / max(0.1, p_hh * 0.56));
  float dTurf = (length(ep) - 1.0) * p_hh * 0.56;

  // Seven lush grass tufts along the meadow mound that sway softly with the breeze.
  float dTufts = 1e3;
  for (int i = 0; i < 7; i++) {
    float fi = float(i);
    float gx = mix(-1.08, 1.08, fi / 6.0) + 0.06 * sin(fi * 3.1 + PLAY * 6.283);
    float gy = -0.02 - 0.05 * (gx * gx);
    float tipX = gx + p_sway * 0.18 + 0.06 * sin(fi * 2.3);
    float tipY = gy + 0.23 + 0.05 * cos(fi * 1.9);
    vec2 a = vec2(gx, gy);
    vec2 b = vec2(tipX, tipY);
    vec2 pa = p - a;
    vec2 ba = b - a;
    float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
    float dt = length(pa - ba * h) - mix(0.044, 0.016, h);
    dTufts = min(dTufts, dt);
  }

  // Small wooden tether peg anchored at the meadow centre.
  vec2 pq = abs(p - vec2(0.0, 0.04)) - vec2(0.048, 0.095);
  float dPeg = length(max(pq, 0.0)) + min(max(pq.x, pq.y), 0.0) - 0.015;

  float d = min(min(dTurf, dTufts), dPeg);
  float bodyA = fill(d * 2.2);

  float isTuft = step(dTufts, dTurf + 0.015);
  float isPeg = step(dPeg, min(dTurf, dTufts) + 0.005);
  float sunDapple = (1.0 - smoothstep(-0.35, 0.65, ep.y)) * (0.45 + 0.55 * vnoise(vec2(p.x * 3.2 + PLAY * 7.0, p.y * 6.0)));

  vec3 turf = c0 * mix(0.42, 0.72, (1.0 - smoothstep(-0.6, 0.85, ep.y)));
  turf = mix(turf, c2, clamp(sunDapple * 0.36 * clamp(p_sheen, 0.4, 1.4), 0.0, 0.52));
  turf = mix(turf, c1, clamp(isTuft * 0.85 + smoothstep(0.48, 0.92, length(ep)) * 0.36, 0.0, 0.9));
  turf = mix(turf, c2 * 0.65, isPeg * 0.85);

  vec3 solidRgb = inked(turf, d * 2.4);
  float softHalo = EDGE * halo(max(dTurf, 0.0), 0.14) * 0.22;
  float a = bodyA + softHalo * (1.0 - bodyA);
  vec3 rgb = (solidRgb * bodyA + c1 * softHalo * (1.0 - bodyA)) / max(a, 1e-4);
  return vec4(rgb, a);
}`,
});

/**
 * The soft shadow cast by the muslin balloon, sliding smoothly over the meadow grass each cycle.
 * c0 is darkened shadow core (secondary), c1 soft penumbra edge (accent).
 */
export const balloonShadow = defineShape({
  name: 'ambient-muslin-shadow',
  about: 'A soft shadow ellipse that widens and slides smoothly across the grass beneath a swelling balloon.',
  thin: '',
  params: {
    radius: 0.75,
    softness: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float hard = 1.0 - smoothstep(0.1, 0.3, EDGE);
  float r = length(uv);
  float d = r - p_radius;
  float softDisc = smoothstep(p_radius * (1.15 + 0.22 * p_softness), p_radius * 0.12, r) * 0.64;
  float flatDisc = fill(d) * 0.88;
  float a = mix(softDisc, flatDisc, hard);
  vec3 rgb = mix(c0 * 0.28, c1 * 0.48, smoothstep(0.15, max(0.3, p_radius), r));
  rgb = mix(rgb, inked(rgb, d), hard * 0.65);
  return vec4(rgb, a);
}`,
});
