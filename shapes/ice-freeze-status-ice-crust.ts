// Shapes for ice.freeze-status-ice-crust ("Rime Seed Fingertip Bloom"):
// 1. rimeCrustPlate: star-indented faceted crystal crust hugging the inner core of the rosette so hairline needles protrude cleanly.
// 2. rimeStarRosette: 1..4 sharp dendritic rime-star rosettes with hairline spines, 60-degree crystal side-twigs and travelling glints.
// 3. rimeSeedBead: nucleation rime bead(s) with crisp crystalline diamond sparkle at the centre of each star.
import { defineShape } from '../core/define.ts';

/**
 * Shared seed layout helper (1 to 4 rime nucleation points inside the quad, staying well within length <= 0.84).
 * Seed 0 is always at the centre; additional seeds form an organic asymmetric frost cluster rotated by `phase`.
 */
const SEEDS_GLSL = `vec3 rimeSeedInfo(int idx, float count, float phase) {
  float a0 = fract(phase) * 6.2831853;
  if (idx == 0) {
    float sc = count < 1.5 ? 1.0 : 0.78;
    return vec3(0.0, 0.0, sc);
  }
  float fi = float(idx - 1);
  float denom = max(count - 1.0, 1.0);
  float ang = a0 + fi * (6.2831853 / denom) + 0.35;
  float rad = 0.34;
  float sc = 0.52 - 0.04 * fi;
  return vec3(cos(ang) * rad, sin(ang) * rad, sc);
}
`;

/**
 * Star-indented faceted crystalline ice-crust plate hugging the inner portion of the frost star
 * so the delicate hairline crystal needles protrude boldly past the crust into open air.
 * Paint with color 'secondary' (deep faceted crystal plate), color2 'primary' (inner bevel sheen), color3 'accent' (rim glints).
 */
export const rimeCrustPlate = defineShape({
  name: 'rime-crust-plate',
  about: 'A star-indented faceted crystalline frost plate that forms across the inner core of the rime rosette.',
  params: { grow: 1, branches: 6, fill: 0.85, glint: 1, phase: 0, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_grow <= 0.004) return vec4(0.0);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float ph = fract(p_phase) * 6.2831853;
  float n = clamp(floor(p_branches + 0.5), 4.0, 8.0);
  float r = length(uv);
  if (r > 0.84) return vec4(0.0);

  // Align star-crust vertices along the rosette spines, deeply indented between branches
  float ang = atan(uv.y, uv.x + 1e-5) - ph;
  float sec = 6.2831853 / n;
  float localA = abs(mod(ang + sec * 0.5, sec) - sec * 0.5);
  float fracA = localA / max(sec * 0.5, 0.01); // 0 along branch spine, 1 midway between spines

  // Inner crystalline webbing: peaks along branch spines (~0.62 max) and dips between them,
  // leaving the sharp dendritic branch tips (0.78) jutting cleanly out past the plate!
  float fAmt = clamp(p_fill, 0.25, 1.4);
  float spineR = clamp(p_grow, 0.0, 1.0) * (0.42 + 0.16 * fAmt);
  float valleyR = spineR * 0.64;
  float starR = mix(spineR, valleyR, smoothstep(0.0, 0.88, fracA));
  float dPlate = r - min(starR, 0.66);
  float plateMask = fillw(dPlate, 0.34);
  if (plateMask <= 0.002) return vec4(0.0);

  // Crisp internal crystal facets & glowing crystalline rim bevel
  float facetId = floor((ang + 3.14159265) / sec);
  float facetTone = 0.25 + 0.75 * fract(sin(facetId * 12.9898 + p_phase * 31.7) * 43758.5453);
  float bevel = exp(-pow(abs(abs(dPlate) / mix(0.06, 0.028, cel)), 2.0));
  float innerHex = exp(-pow(abs(abs(r - spineR * 0.52) / mix(0.036, 0.016, cel)), 2.0));
  float shine = clamp((bevel * 0.85 + innerHex * 0.55) * clamp(p_glint, 0.3, 2.0), 0.0, 1.0);

  // Soft themes: rich frosted crystal sheet; flat themes: 100% solid cel-faceted star crust
  float softA = plateMask * clamp(0.56 + 0.24 * fAmt + shine * 0.2, 0.42, 0.92);
  float a = mix(softA, plateMask, cel);

  // Keep plate body rich in c0 (secondary) with crisp c2 (accent) crystalline bevel glints
  float innerShade = mix(facetTone * 0.26, step(0.55, facetTone) * 0.28, cel);
  vec3 col = mix(c0, c1, clamp(innerShade, 0.0, 0.32));
  col = mix(col, c2, mix(shine * 0.72, step(0.48, shine) * 0.82, cel));
  col = inked(col, dPlate);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/**
 * 1 to 4 sharp dendritic rime-star rosettes opening from nucleation seeds with hairline spines,
 * 60-degree crystal side-twigs protruding cleanly past the crust, and travelling catch-lights.
 * Paint with color 'primary' (main hairline spines), color2 'accent' (side-twigs & catch-lights), color3 'core' (hot glints).
 * Stays cleanly inside length(uv) <= 0.86 so quad borders never clip.
 */
export const rimeStarRosette = defineShape({
  name: 'rime-star-rosette',
  about: 'A sharp dendritic frost star of hairline crystal branches and angled side-twigs that opens and glitters.',
  params: { grow: 1, seeds: 1, branches: 6, width: 1, glint: 1, wave: 0, phase: 0, px: 0 },
  glsl: `${SEEDS_GLSL}
float sdSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}

vec4 shape(vec2 uv) {
  if (p_grow <= 0.004) return vec4(0.0);
  if (length(uv) > 0.88) return vec4(0.0);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float ph = fract(p_phase) * 6.2831853;
  float nSeeds = clamp(floor(p_seeds + 0.5), 1.0, 4.0);
  float nBranches = clamp(floor(p_branches + 0.5), 4.0, 8.0);
  float sec = 6.2831853 / nBranches;
  float wScale = clamp(p_width, 0.55, 1.8);
  float gGain = clamp(p_glint, 0.3, 2.0);

  float mainMask = 0.0;
  float twigMask = 0.0;
  float glintMask = 0.0;
  float minD = 1.0;

  // Evaluate 1 to 4 crystalline rime rosettes (fixed 4-step loop, WGSL-portable)
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < nSeeds - 0.1) {
      vec3 info = rimeSeedInfo(i, nSeeds, p_phase);
      float gLocal = clamp((p_grow - fi * 0.07) / max(1.0 - fi * 0.07, 0.2), 0.0, 1.0);
      if (gLocal > 0.005) {
        vec2 q = (uv - info.xy) / max(info.z, 0.15);
        float rq = length(q);
        if (rq < 0.88) {
          float ang = atan(q.y, q.x + 1e-5) - (ph + fi * 0.52);
          float foldA = abs(mod(ang + sec * 0.5, sec) - sec * 0.5);
          vec2 bp = vec2(cos(foldA), sin(foldA)) * rq;

          // Long sharp hairline crystal needle reaching cleanly to 0.78 (well beyond the crust!)
          float armLen = 0.78 * gLocal;
          float taper = 1.0 - mix(0.6, 0.36, cel) * clamp(bp.x / max(armLen, 0.05), 0.0, 1.0);
          float flatFloor = cel * 0.018 / max(info.z, 0.25);
          float spineW = max(max((0.022 + 0.015 * wScale) * taper, flatFloor), PIXEL * 0.78 / max(info.z, 0.25));
          float dSpine = sdSeg(bp, vec2(0.0, 0.0), vec2(armLen, 0.0)) - spineW;

          // Crisp 60-degree dendritic side-twigs sprouting off each primary spine at two stations
          vec2 dir60 = vec2(0.5, 0.8660254);
          float t1Grow = clamp((gLocal - 0.22) / 0.48, 0.0, 1.0);
          float t2Grow = clamp((gLocal - 0.48) / 0.44, 0.0, 1.0);
          float twigW = max(max(spineW * mix(0.78, 0.86, cel), flatFloor * 0.85), PIXEL * 0.72 / max(info.z, 0.25));
          float dTwig1 = t1Grow > 0.01 ? sdSeg(bp, vec2(0.32, 0.0), vec2(0.32, 0.0) + dir60 * (0.26 * t1Grow)) - twigW : 1.0;
          float dTwig2 = t2Grow > 0.01 ? sdSeg(bp, vec2(0.56, 0.0), vec2(0.56, 0.0) + dir60 * (0.17 * t2Grow)) - twigW : 1.0;
          // Delicate inner crystal lattice bridge near the seed centre
          float dWeb = gLocal > 0.18 ? sdSeg(bp, vec2(0.18, 0.0), vec2(0.18 * cos(sec * 0.5), 0.18 * sin(sec * 0.5))) - twigW * 0.85 : 1.0;
          float dTwigs = min(min(dTwig1, dTwig2), dWeb);
          float dAll = min(dSpine, dTwigs);
          minD = min(minD, dAll * info.z);

          float mSpine = fillw(dSpine, 0.2);
          float mTwig = fillw(dTwigs, 0.2);
          // Soft crystal sheen halo in soft themes only
          float sheen = mix(halo(max(dAll, 0.0), 0.085) * 0.44, 0.0, cel);

          // Travelling catch-light wave gliding outward along the growing branches + sparkling tip glint
          float wavePos = p_wave * armLen;
          float dw = (rq - wavePos) / 0.14;
          float dt = (rq - armLen) / 0.095;
          float catchLight = exp(-(dw * dw)) * gGain;
          float tipGlint = exp(-(dt * dt)) * 0.82 * gGain;
          float gl = clamp((catchLight + tipGlint) * max(mSpine, mTwig), 0.0, 1.0);

          mainMask = max(mainMask, max(mSpine, sheen));
          twigMask = max(twigMask, mTwig);
          glintMask = max(glintMask, gl);
        }
      }
    }
  }

  float mask = clamp(max(mainMask, twigMask), 0.0, 1.0);
  if (mask <= 0.002) return vec4(0.0);

  // c0 = primary (hairline star spines), c1 = accent (dendritic side-twigs, sheen & catch-lights), c2 = core (tight tip glints)
  vec3 col = mix(c0, c1, clamp(twigMask * 0.92 + glintMask * 0.42, 0.0, 1.0));
  col = mix(col, c2, clamp(glintMask * 0.46, 0.0, 1.0));
  if (cel > 0.5) {
    col = mix(c0, c1, step(0.5, twigMask) * 0.84);
    col = mix(col, c2, step(0.55, glintMask) * 0.65);
  }
  return vec4(col, mask);
}`,
});

/**
 * Nucleation rime seed bead(s) with crisp crystalline diamond sparkle at each seed centre.
 * Paint with color 'accent', color2 'core', color3 'primary'.
 */
export const rimeSeedBead = defineShape({
  name: 'rime-seed-bead',
  about: 'Pale crystalline rime seed bead(s) with a four-point sparkle glint at the rosette centres.',
  params: { seeds: 1, glint: 1, pulse: 1, phase: 0, px: 0 },
  glsl: `${SEEDS_GLSL}
vec4 shape(vec2 uv) {
  if (p_pulse <= 0.004 || length(uv) > 0.84) return vec4(0.0);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float nSeeds = clamp(floor(p_seeds + 0.5), 1.0, 4.0);
  float gGain = clamp(p_glint, 0.3, 2.0);

  float beadA = 0.0;
  float starA = 0.0;
  float auraA = 0.0;

  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < nSeeds - 0.1) {
      vec3 info = rimeSeedInfo(i, nSeeds, p_phase);
      vec2 q = (uv - info.xy) / max(info.z, 0.18);
      float r = length(q);
      if (r < 0.55) {
        float dBead = r - (0.088 + 0.018 * gGain) * p_pulse;
        beadA = max(beadA, fillw(dBead, 0.25));

        vec2 aq = abs(q);
        float starLen = (0.24 + 0.08 * gGain) * p_pulse;
        float rayX = max(aq.x - starLen, aq.y - max(0.016 * (1.0 - aq.x / max(starLen, 0.05)), 0.004));
        float rayY = max(aq.y - starLen, aq.x - max(0.016 * (1.0 - aq.y / max(starLen, 0.05)), 0.004));
        float dStar = min(rayX, rayY);
        starA = max(starA, fillw(dStar, 0.2));

        float softAura = mix(halo(r, 0.26 * p_pulse) * 0.62, 0.0, cel);
        auraA = max(auraA, softAura);
      }
    }
  }

  float a = clamp(max(max(beadA, starA), auraA), 0.0, 1.0);
  if (a <= 0.002) return vec4(0.0);

  vec3 col = mix(c0, c2, clamp(auraA * 0.35, 0.0, 1.0));
  col = mix(col, c1, clamp(beadA * 0.72 + starA * 0.22, 0.0, 1.0));
  return vec4(col, a);
}`,
});
