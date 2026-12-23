// Custom shapes for light.taxiway-light-chase:
// - taxiwayTarmac: converging dark airfield taxiway pavement with painted centreline and night-depth falloff
// - lampSpillPools: perspective light-reflection pools cast across the damp tarmac shoulders by each lit pair
// - taxiwayLampPairs: analytical O(1) paired edge lamps switching on sequentially near-to-far with generous bloom padding
import { defineShape } from '../core/define.ts';

/** Converging airfield taxiway pavement with painted centreline and illuminated shoulders. */
export const taxiwayTarmac = defineShape({
  name: 'taxiway-tarmac',
  about:
    'A perspective taxiway strip narrowing along +x into the dark with painted centreline and damp asphalt sheen: ' +
    'c0 damp tarmac pavement, c1 painted centreline stripe, c2 lit shoulder edge spill.',
  params: {
    progress: 1,
    taper: 0.58,
    brightness: 1.1,
    close: 0,
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float ar = clamp(ASPECT, 0.5, 5.0);
  float cl = clamp(p_close, 0.0, 1.0);
  float openY = 1.0 - cl;
  if (openY < 0.03) return vec4(0.0);

  // Horizontal span [-0.84 .. +0.84] and vertical halfH <= 0.60 keep generous quad padding on all 4 sides
  float s = clamp((uv.x + 0.84) / 1.68, 0.0, 1.0);
  float farRatio = clamp(1.0 - 0.62 * p_taper, 0.25, 0.92);
  float halfH = mix(0.60, 0.60 * farRatio, s) * openY;

  float dx = (abs(uv.x) - 0.84) * ar;
  float dy = abs(uv.y) - halfH;
  float d = max(dx, dy);

  // Chase front illuminates tarmac as lamp pairs click on along +x
  float litAlong = 1.0 - smoothstep(p_progress - 0.09, p_progress + 0.08, s);

  // Concrete expansion joints & damp tarmac grain
  float px = max(PIXEL, 0.012);
  float gScale = mix(1.0, 0.55, step(0.03, px));
  float joint = smoothstep(0.92, 0.99, abs(sin(s * 24.0 * gScale)));
  float grain = vnoise(vec2(uv.x * 16.0 * gScale, uv.y * 12.0 * gScale));

  // Painted taxiway centreline running straight down y = 0
  float yNorm = abs(uv.y) / max(halfH, 0.05);
  float lineW = max(0.068, 1.15 * px / max(halfH, 0.1));
  float centerLine = 1.0 - smoothstep(lineW * 0.6, lineW, yNorm);

  // Damp shoulder light reflection along top & bottom edges where lamps have switched on
  float shoulder = smoothstep(0.52, 0.96, yNorm) * litAlong * clamp(p_brightness * 0.68, 0.25, 1.15);

  // Night darkness ahead of the chase front (dramatic dark runway lighting up pair by pair!)
  float nightDim = mix(mix(0.44, 1.0, litAlong), mix(0.76, 1.0, litAlong), S);
  vec3 tarmacCol = mix(c0 * 0.68, c0, 0.35 + 0.35 * grain + 0.25 * litAlong) * nightDim;
  tarmacCol *= (1.0 - 0.22 * joint);
  tarmacCol = mix(tarmacCol, c2, clamp(shoulder * 0.66, 0.0, 0.80));
  tarmacCol = mix(tarmacCol, c1, clamp(centerLine * (0.48 + 0.48 * litAlong), 0.0, 0.94));

  // Subtle far-end fade into the night in soft themes
  float farDark = mix(1.0 - 0.28 * smoothstep(0.76, 1.0, s), 1.0, S);
  float a = max(fill(d) * farDark, (1.0 - S) * EDGE * 0.18 * halo(max(d, 0.0), 0.09) * litAlong);
  return vec4(inked(tarmacCol, d), clamp(a, 0.0, 1.0));
}`,
});

/** Perspective light-reflection pools cast inward across the damp taxiway edges by each lit lamp pair. */
export const lampSpillPools = defineShape({
  name: 'lamp-spill-pools',
  about:
    'Glowing edge-lamp spill pools shimmering along both shoulders of the taxiway as each pair switches on: ' +
    'c0 bright accent light spill, c1 primary glow wash, c2 hot inner reflection.',
  params: {
    progress: 1,
    pairs: 7,
    taper: 0.58,
    brightness: 1.1,
    close: 0,
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float ar = clamp(ASPECT, 0.5, 5.0);
  float cl = clamp(p_close, 0.0, 1.0);
  float openY = 1.0 - cl;
  if (openY < 0.04 || p_progress < 0.01) return vec4(0.0);

  float N = clamp(floor(p_pairs + 0.5), 4.0, 12.0);
  float s = clamp((uv.x + 0.80) / 1.60, 0.0, 1.0);
  float baseIdx = clamp(floor(s * N), 0.0, N - 1.0);
  float farRatio = clamp(1.0 - 0.62 * p_taper, 0.25, 0.92);
  float borderSafe = (1.0 - smoothstep(0.84, 0.96, abs(uv.y))) * (1.0 - smoothstep(0.88, 0.97, abs(uv.x)));

  // Evaluate 3 neighboring pairs (baseIdx - 1..+1) so elliptical pools overlap seamlessly with zero vertical cuts
  float bestA = 0.0;
  vec3 bestCol = c1;
  for (int o = -1; o <= 1; o++) {
    float idx = baseIdx + float(o);
    float valid = step(-0.1, idx) * step(idx, N - 0.5);
    float ci = clamp(idx, 0.0, N - 1.0);
    float sPair = (ci + 0.5) / N;
    float pairX = mix(-0.80, 0.80, sPair);

    float onAt = ci / max(N - 1.0, 1.0);
    float lit = smoothstep(onAt - 0.03, onAt + 0.09, p_progress) * valid;
    float edgeY = mix(0.54, 0.54 * farRatio, sPair) * openY;

    float poolRx = mix(0.20, 0.12, sPair) * clamp(0.72 + 0.24 * p_brightness, 0.5, 1.25);
    float poolRy = mix(0.16, 0.085, sPair) * clamp(0.72 + 0.24 * p_brightness, 0.5, 1.25) * openY;
    vec2 q = vec2((uv.x - pairX) * ar / max(poolRx * ar, 0.05), (abs(uv.y) - edgeY * 0.90) / max(poolRy, 0.035));
    float dist = length(q);

    float surge = exp(-pow(abs((p_progress - onAt - 0.05) / 0.08), 2.0));
    float softA = exp(-dist * dist * 2.1) * lit * borderSafe * clamp(0.54 + 0.34 * p_brightness + 0.35 * surge, 0.25, 1.0);
    float flatA = fill((dist - 0.72) * min(poolRx, poolRy)) * step(0.35, lit);
    float a = mix(softA, flatA, S);

    vec3 col = mix(c1, c0, clamp(1.0 - dist * 0.65, 0.0, 1.0));
    col = mix(col, c2, clamp(exp(-dist * dist * 4.5) * (0.45 + 0.45 * surge), 0.0, 0.85));

    float pick = step(bestA, a);
    bestCol = mix(bestCol, col, pick);
    bestA = max(bestA, a);
  }

  return vec4(bestCol, clamp(bestA, 0.0, 1.0));
}`,
});

/** Analytical 3-neighbor pairs of airfield edge lamps switching on sequentially down both sides of the taxiway. */
export const taxiwayLampPairs = defineShape({
  name: 'taxiway-lamp-pairs',
  about:
    'Paired taxiway edge lamps along both converging shoulders switching on one pair at a time near-to-far: ' +
    'c0 glowing blue/primary lamp dome, c1 housing collar, c2 hot switch-on filament core.',
  params: {
    progress: 1,
    pairs: 7,
    taper: 0.58,
    brightness: 1.1,
    close: 0,
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float ar = clamp(ASPECT, 0.5, 5.0);
  float cl = clamp(p_close, 0.0, 1.0);
  float openY = 1.0 - cl;
  if (openY < 0.04) return vec4(0.0);

  float N = clamp(floor(p_pairs + 0.5), 4.0, 12.0);
  float s = clamp((uv.x + 0.80) / 1.60, 0.0, 1.0);
  float baseIdx = clamp(floor(s * N), 0.0, N - 1.0);
  float farRatio = clamp(1.0 - 0.62 * p_taper, 0.25, 0.92);
  float px = max(PIXEL, 0.011);
  float borderSafe = (1.0 - smoothstep(0.84, 0.96, abs(uv.y))) * (1.0 - smoothstep(0.88, 0.97, abs(uv.x)));

  // Evaluate 3 neighboring pairs so circular lamp blooms overlap cleanly with zero vertical cell-edge cuts
  float bestA = 0.0;
  float minHouseD = 1e4;
  vec3 bestCol = c1 * 0.55;
  for (int o = -1; o <= 1; o++) {
    float idx = baseIdx + float(o);
    float valid = step(-0.1, idx) * step(idx, N - 0.5);
    float ci = clamp(idx, 0.0, N - 1.0);
    float sPair = (ci + 0.5) / N;
    float pairX = mix(-0.80, 0.80, sPair);
    float edgeY = mix(0.54, 0.54 * farRatio, sPair) * openY;

    float onAt = ci / max(N - 1.0, 1.0);
    float lit = smoothstep(onAt - 0.025, onAt + 0.055, p_progress);
    float surge = exp(-pow(abs((p_progress - onAt - 0.04) / 0.065), 2.0)) * step(onAt - 0.02, p_progress);

    vec2 dVec = vec2((uv.x - pairX) * ar, abs(uv.y) - edgeY);
    float rLamp = length(dVec);
    float baseR = max(mix(0.092, 0.052, sPair) * (0.78 + 0.22 * clamp(p_brightness, 0.45, 1.85)), 1.3 * px);
    float lensR = baseR * (0.76 + 0.28 * lit + 0.18 * surge) * openY;
    float housingR = baseR * 1.12 * openY;

    float dHousing = rLamp - housingR;
    float dLens = rLamp - lensR;
    float dCore = rLamp - lensR * 0.46;

    float houseA = fill(dHousing) * valid;
    float glowR = lensR * (1.7 + 0.95 * clamp(p_brightness, 0.4, 1.8) + 1.0 * surge);
    float bloom = (1.0 - S) * EDGE * lit * valid * borderSafe * halo(max(dLens, 0.0), glowR) * clamp(0.65 + 0.35 * p_brightness, 0.4, 1.0);
    float a = max(houseA, bloom);

    vec3 unlitCol = c1 * 0.55;
    vec3 litDome = mix(c0, c2, clamp(0.28 + 0.38 * surge + 0.20 * clamp(p_brightness - 0.8, 0.0, 1.0), 0.0, 0.9));
    vec3 col = mix(unlitCol, litDome, fill(dLens) * lit);
    col = mix(col, c2, fill(dCore) * lit * (0.78 + 0.22 * surge));
    col = mix(litDome, col, fill(dHousing));

    float pick = step(bestA, a);
    bestCol = mix(bestCol, col, pick);
    bestA = max(bestA, a);
    minHouseD = min(minHouseD, mix(1e4, dHousing, valid));
  }

  return vec4(inked(bestCol, minHouseD * 1.3), clamp(bestA, 0.0, 1.0));
}`,
});
