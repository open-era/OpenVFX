// Shapes for a liquid spill on the floor: an uneven lobed puddle (`spillPuddle`) whose fingers push outward and
// decelerate to a stop, plus a matching surface highlight (`spillSheen`) clipped to the same puddle boundary.
// Pass the same `seed`, `progress`, `dry`, `lobes` and `fingers` parameters to both so the highlight sits cleanly
// inside the wet surface in every theme and art style.
import { defineShape } from '../core/define.ts';

/** Shared parameters that define the puddle silhouette for both the body and the gliding sheen. */
const PUDDLE = {
  /** How far the puddle has spread, 0..1. */
  progress: 1,
  /** How far the puddle has dried / receded inward from its outer fingers, 0..1. */
  dry: 0,
  /** Number of uneven liquid lobes pushing out around the pool, 3..8. */
  lobes: 6,
  /** How far the fingers reach past the core pool, 0.12..0.78. */
  fingers: 0.56,
  /** Per-play seed 0..1 so the puddle body and sheen share the exact same organic silhouette. */
  seed: 0.37,
};

/**
 * Shared GLSL: polynomial smooth minimum and the organic lobed puddle SDF.
 * Returns signed distance in quad uv units (negative inside the liquid, positive outside).
 * Bounded safely inside length(uv) < 0.87 at max lobes and fingers so soft halos never clip at the quad edge.
 */
const PUDDLE_GLSL = `
float spillSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}

float spillSdf(vec2 uv) {
  float prog = clamp(p_progress, 0.0, 1.0);
  float grow = 1.0 - pow(1.0 - prog, 2.5);
  float lobeCount = clamp(floor(p_lobes + 0.5), 3.0, 8.0);
  float sd = fract(p_seed);

  // Core pool starts under the stream landing point (-0.30, 0) and swells forward along +x as it spreads.
  vec2 org = vec2(mix(-0.30, -0.07, grow), 0.0);
  float baseR = (0.29 + 0.09 * (1.0 - p_fingers)) * grow;
  vec2 qBase = (uv - org) * vec2(0.85, 1.06);
  float d = length(qBase) - baseR;

  // Up to 8 uneven liquid fingers pushing out from the pool with staggered timing, pinched necks and bulbous tips.
  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float keep = step(fi + 0.5, lobeCount);
    float h1 = hash21(vec2(fi * 1.9 + 0.7, sd * 41.0 + 1.3));
    float h2 = hash21(vec2(fi * 3.1 + 4.5, sd * 59.0 + 2.9));
    float h3 = hash21(vec2(fi * 4.3 + 8.1, sd * 73.0 + 5.7));
    float h4 = hash21(vec2(fi * 5.7 + 2.3, sd * 97.0 + 8.1));

    float ang = (fi / lobeCount) * 6.2831853 + (h1 - 0.5) * (3.1 / lobeCount) + sd * 6.2831853;
    vec2 dir = vec2(cos(ang), sin(ang));
    // Strong bias forward along +x so the spill clearly flows outward from the tipped container at the origin.
    float fwd = 0.5 + 0.5 * dir.x;

    // Staggered push-out per finger: forward tongues creep out first, side/back lobes follow and settle smoothly.
    float delay = 0.03 + 0.28 * h2 * (1.0 - 0.42 * fwd);
    float lt = clamp((prog - delay) / max(1.0 - delay, 0.15), 0.0, 1.0);
    float push = 1.0 - pow(1.0 - lt, 3.0);

    // Per-lobe length variety: some broad rounded lobes, 2-3 long creeping tongues.
    float lenVar = 0.45 + 0.85 * h3;
    float reach = (0.17 + 0.51 * p_fingers * lenVar) * (0.64 + 0.44 * fwd) * push;
    vec2 tip = org + dir * reach;
    float tipR = (0.086 + 0.064 * h4) * (0.5 + 0.5 * push) * smoothstep(0.0, 0.16, grow);

    vec2 pa = uv - org;
    vec2 ba = tip - org;
    float ba2 = max(dot(ba, ba), 1e-5);
    float seg = clamp(dot(pa, ba) / ba2, 0.0, 1.0);
    // Narrower neck along extended tongues widening into a rounded surface-tension fingertip bulb.
    float waist = 0.036 * sin(seg * 3.1415926) * push * smoothstep(0.20, 0.52, reach);
    float rad = mix(tipR * 1.04, tipR * 1.15, seg) - waist;
    float dFinger = length(pa - ba * seg) - max(rad, 0.018);
    float fillet = 0.078 + 0.028 * (1.0 - p_fingers);
    float dMix = spillSmin(d, dFinger, fillet);
    d = mix(d, dMix, keep);
  }

  // Subtle floor-grain unevenness along the shoreline while keeping smooth curved liquid edges.
  float grain = (vnoise(uv * 4.0 + vec2(sd * 19.0, sd * 11.0)) - 0.5) * 0.038 * grow;
  d += grain;

  // Drying / receding pulls thin tongues back first, then shrinks cleanly to zero without leaving stray dots.
  float dryNoise = (vnoise(uv * 2.6 + vec2(sd * 13.0, sd * 29.0)) - 0.5) * 0.045 * (1.0 - p_dry);
  float dryPull = p_dry * 0.44 + p_dry * p_dry * p_dry * 0.14;
  d += dryPull + dryNoise * step(0.01, p_dry);
  return d;
}
`;

export const spillPuddle = defineShape({
  name: 'spill-puddle',
  about:
    'An uneven lobed floor puddle with creeping liquid fingers: c0 main liquid body, c1 deep interior pool, ' +
    'c2 bright wet meniscus rim. Animate progress 0..1 to spread and dry 0..1 to recede cleanly.',
  params: {
    ...PUDDLE,
  },
  glsl: `${PUDDLE_GLSL}
vec4 shape(vec2 uv) {
  float d = spillSdf(uv);
  // Crisp surface-tension shoreline even on soft-light themes (fillw avoids blurry edges on detailed lobes).
  float bodyA = fillw(d, 0.36) * step(0.002, p_progress) * step(p_dry, 0.96);

  // Depth from the outer shoreline inward: deeper thicker liquid in c1, spreading mid-body in c0.
  float depth = clamp(-d / 0.26, 0.0, 1.0);
  float flow = vnoise(uv * 4.2 - vec2(p_progress * 1.4, 0.0) + vec2(fract(p_seed) * 17.0, 3.1));
  float deepBand = mix(
    step(0.50, depth + (flow - 0.5) * 0.14),
    smoothstep(0.24, 0.86, depth + (flow - 0.5) * 0.18),
    EDGE
  );
  vec3 col = mix(c0, c1, deepBand * 0.82);

  // Luminous surface-tension meniscus rim inside the edge, clearly catching c2 (accent).
  float lit = clamp(0.72 + 0.28 * (uv.x * 0.5 + uv.y * 0.7), 0.45, 1.0);
  float rimSoft = smoothstep(-0.14, -0.025, d) * (1.0 - smoothstep(-0.012, 0.01, d));
  float rimHard = step(-0.095, d) * step(d, -0.012);
  float rimMask = mix(rimHard, rimSoft, EDGE) * lit;
  col = mix(col, c2, rimMask * mix(0.92, 0.88, EDGE));

  // Subtle wet depth-contour catching accent inside the deeper pool.
  float contour = mix(
    step(abs(depth - 0.54), 0.055) * 0.32,
    exp(-pow(abs((depth - 0.54) * 8.5), 2.0)) * 0.34,
    EDGE
  );
  col = mix(col, c2, contour * lit);

  // Soft wet halo outside the shoreline on glowing themes only, tapered strictly before the quad border.
  float edgeFade = 1.0 - smoothstep(0.86, 0.97, length(uv));
  float glowA = EDGE * 0.38 * halo(max(d, 0.0), 0.10) * edgeFade * step(0.002, p_progress) * (1.0 - p_dry);
  float cover = max(bodyA, glowA);
  // Thin ink slightly at the very end of drying so the final drop never turns into a lone dark ink dot.
  float inkD = d * (1.0 + 1.8 * smoothstep(0.68, 0.95, p_dry));
  vec3 finalRgb = mix(c0, inked(col, inkD), clamp(bodyA / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

export const spillSheen = defineShape({
  name: 'spill-sheen',
  about:
    'A curved wet specular highlight gliding across the settled spill puddle, clipped cleanly to the same lobed ' +
    'boundary: c0 bright highlight core, c1 accent sheen edge, c2 subtle liquid reflection.',
  params: {
    ...PUDDLE,
    /** Position of the gliding highlight sweep across the puddle, -1.1..1.1. */
    glide: 0,
    /** Width/strength of the specular band, 0..1.8; take to 0 to end cleanly without alpha ghosts on flat themes. */
    band: 1,
  },
  glsl: `${PUDDLE_GLSL}
vec4 shape(vec2 uv) {
  float d = spillSdf(uv);
  // Inset inside the shoreline so the sheen glides cleanly across the wet surface without touching the ink rim.
  float insetD = d + 0.055;
  float inside = fillw(insetD, 0.32) * step(0.002, p_progress) * step(p_dry, 0.96);

  // Curved glossy specular highlight bowing gently across the convex liquid dome.
  float wave = 0.055 * (vnoise(uv * 3.0 + vec2(fract(p_seed) * 23.0, 4.7)) - 0.5);
  float dome = 0.14 * dot(uv, uv);
  float coord = dot(uv, vec2(0.74, -0.67)) + dome + wave;
  float pxMin = max(PIXEL * 1.2, 0.0);
  float wMain = max(0.088 * p_band, pxMin * step(0.15, p_band));
  float wSub = max(0.036 * p_band, pxMin * step(0.25, p_band));
  float dMain = abs(coord - p_glide) - wMain;
  float dSub = abs(coord - (p_glide - 0.21)) - wSub;

  // Curved wet crescent catchlight hugging the upper inner contour as the highlight glides past.
  float crescentZone = clamp(uv.y * 0.85 - uv.x * 0.22 + 0.48, 0.0, 1.0);
  float dCrescent = abs(d + 0.105) - 0.034 * p_band * crescentZone;
  float sweepNear = (1.0 - smoothstep(0.0, 0.78, abs(coord - p_glide)));

  float mainA = mix(fillw(dMain, 0.14), max(fillw(dMain, 0.22), 0.85 * halo(max(dMain, 0.0), 0.12 * p_band + 0.02)), EDGE);
  float subA = mix(fillw(dSub, 0.10), max(fillw(dSub, 0.15), 0.65 * halo(max(dSub, 0.0), 0.07 * p_band + 0.015)), EDGE);
  float cresA = mix(fillw(dCrescent, 0.10), halo(max(dCrescent, 0.0), 0.06), EDGE) * sweepNear * 0.95;

  float sheenA = max(mainA, max(subA * mix(1.0, 0.85, EDGE), cresA));
  float showMask = step(0.02, p_band) * inside;
  float a = clamp(sheenA * showMask, 0.0, 1.0);

  // Crisp bright white-core main glint (c0), bordered by accent (c1) on the trailing sub-band.
  float coreBand = clamp(fillw(dMain + wMain * 0.15, 0.10), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, clamp(max(coreBand, cresA * 0.85), 0.0, 1.0));
  rgb = mix(c2, rgb, clamp(max(mainA, max(subA, cresA)), 0.0, 1.0));
  return vec4(rgb, a);
}`,
});
