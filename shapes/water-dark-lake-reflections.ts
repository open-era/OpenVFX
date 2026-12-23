// Shapes for water.dark-lake-reflections: an organic dark lake plane, distinct blurry wave-sheared dark
// inverted reflections of shoreline pines and crags, horizontal ripple streaks and a matching top shore bank.
// All shapes share the exact same lake contour, waterline and tree silhouette math so every part stays aligned.
import { defineShape } from '../core/define.ts';

/** Shared lake basin contour, horizontal waterline and silhouette profile (mirrored below the waterline). */
const LAKE_COMMON = `
float waterlineY(float x, float play) {
  float ph = play * 6.2831853;
  return 0.40 + 0.032 * sin(x * 3.1 + ph) + 0.018 * cos(x * 5.7 - ph * 1.2) - 0.14 * x * x;
}

float lakeD(vec2 uv, float play) {
  float ph = play * 6.2831853;
  float wl = waterlineY(uv.x, play);
  // Wide natural lake basin below the waterline, curving softly at the sides and foreground shore.
  float wobX = 0.045 * sin(uv.y * 3.4 + ph) + 0.022 * cos(uv.y * 5.6 - ph);
  float wobB = 0.045 * sin(uv.x * 2.9 - ph * 1.1) + 0.024 * cos(uv.x * 5.1 + ph * 0.7);
  vec2 q = vec2(uv.x / (0.89 + wobX), (uv.y + 0.16) / (0.64 + wobB));
  float ovalD = (length(q) - 1.0) * 0.72;
  // Softly clip the top cleanly along the organic waterline.
  float topD = uv.y - wl;
  float k = 0.08;
  float h = clamp(0.5 - 0.5 * (topD - ovalD) / k, 0.0, 1.0);
  return mix(topD, ovalD, h) + k * h * (1.0 - h);
}

// Distinct pine clusters and a headland along the upper shore, with wide open-water channels between them
// so the dark inverted reflections read unmistakably against the luminous rippled water.
float canopyHeight(float x, float play) {
  float sx = x + (play - 0.5) * 0.22;
  // Left pine pair
  float p1 = 0.78 * exp(-((sx + 0.62) * 7.8) * ((sx + 0.62) * 7.8));
  float p2 = 0.96 * exp(-((sx + 0.44) * 6.4) * ((sx + 0.44) * 6.4));
  float p3 = 0.62 * exp(-((sx + 0.29) * 8.5) * ((sx + 0.29) * 8.5));
  // Open luminous water channel around sx = -0.10..+0.08
  // Right-center tall spruce & crag cluster
  float p4 = 1.05 * exp(-((sx - 0.24) * 5.8) * ((sx - 0.24) * 5.8));
  float p5 = 0.74 * exp(-((sx - 0.40) * 7.6) * ((sx - 0.40) * 7.6));
  // Far-right small promontory
  float p6 = 0.66 * exp(-((sx - 0.64) * 6.8) * ((sx - 0.64) * 6.8));
  float trees = max(max(max(p1, p2), max(p3, p4)), max(p5, p6));
  float rough = 0.06 * sin(sx * 24.0 + play * 6.2831853) * smoothstep(0.15, 0.65, trees);
  return clamp(trees + rough, 0.0, 1.15);
}
`;

/** 1. The dark lake water plane with twilight sheen, open-water channels and slow rolling swells. */
export const darkLakeBasin = defineShape({
  name: 'dark-lake-basin',
  about: 'Organic dark lake surface with twilight water sheen, depth gradient and rolling horizontal swells.',
  params: { darkness: 0.65, amp: 0.55, freq: 2, cycles: 2, solid: 0 },
  glsl: `${LAKE_COMMON}
vec4 shape(vec2 uv) {
  float d = lakeD(uv, PLAY);
  float flatMode = step(0.5, p_solid) + step(EDGE, 0.2);
  float body = fill(d);
  if (body <= 0.001 && flatMode > 0.5) return vec4(0.0);

  float tau = 6.2831853;
  float tPhase = U * tau * p_cycles;
  float f = 4.2 + p_freq * 3.4;
  float wl = waterlineY(uv.x, PLAY);
  float depth = clamp((wl - uv.y) / 1.22, 0.0, 1.0);

  float swell1 = 0.5 + 0.5 * sin(uv.y * f * 2.5 - tPhase + 0.65 * sin(uv.x * 3.2 + PLAY * tau));
  float swell2 = 0.5 + 0.5 * sin(uv.y * f * 4.8 + tPhase - uv.x * 2.4 + PLAY * 4.0);
  float swell = mix(swell1, swell2, 0.35);

  // Subtle brighter reflection channels in the water so the dark inverted silhouettes have strong contrast.
  float sx = uv.x + (PLAY - 0.5) * 0.22;
  float ch1 = exp(-((sx + 0.04) * 4.4) * ((sx + 0.04) * 4.4));
  float ch2 = exp(-((sx - 0.52) * 5.2) * ((sx - 0.52) * 5.2));
  float channel = clamp(ch1 + 0.72 * ch2, 0.0, 1.0);

  // c0 = primary (upper twilight water sheen), c1 = secondary (broad mid-to-deep lake water), c2 = accent (swell highlights).
  float shade = mix(1.0, 0.62, p_darkness);
  vec3 water = mix(c0 * 0.84, c1 * 0.88, smoothstep(0.06, 0.68, depth)) * shade;
  water = mix(water, mix(c0, c2, 0.5) * 0.92 * mix(1.0, 0.78, p_darkness), channel * 0.40 * (1.0 - smoothstep(0.05, 0.92, depth)));
  float crest = smoothstep(0.52, 0.92, swell) * (0.28 + 0.32 * p_amp);
  water = mix(water, c2 * 0.86 * mix(1.0, 0.76, p_darkness), crest);

  // Soft horizon rim sheen so the lake reads cleanly on both dark and light backdrops.
  float rim = smoothstep(-0.14, -0.01, d) * (1.0 - smoothstep(-0.02, 0.03, d));
  water = mix(water, mix(c1, c2, 0.5) * 0.90, rim * 0.45);

  if (flatMode > 0.5) {
    float band = step(0.62, swell);
    vec3 flatCol = mix(c0 * 0.82, c1 * 0.86, smoothstep(0.08, 0.66, depth)) * shade;
    flatCol = mix(flatCol, c2 * 0.90, (band * 0.36 + channel * 0.24));
    return vec4(inked(flatCol, d), body);
  }

  float edgeGlow = EDGE * 0.20 * halo(max(d, 0.0), 0.10);
  float a = max(body, edgeGlow);
  vec3 col = mix(c1 * 0.62, water, clamp(body, 0.0, 1.0));
  return vec4(inked(col, d), a);
}`,
});

/** 2. Blurry, wave-sheared dark inverted reflections of pines and crags stretching downward into the lake. */
export const blurryDarkReflections = defineShape({
  name: 'blurry-dark-reflections',
  about: 'Blurry, horizontally smeared dark inverted tree and shoreline reflections on the lake surface.',
  params: { blur: 0.68, darkness: 0.65, amp: 0.55, freq: 2, cycles: 2, solid: 0 },
  glsl: `${LAKE_COMMON}
vec4 shape(vec2 uv) {
  float d = lakeD(uv, PLAY);
  float win = fillw(d + 0.022, 0.035);
  if (win <= 0.001) return vec4(0.0);

  float tau = 6.2831853;
  float tPhase = U * tau * p_cycles;
  float f = 4.6 + p_freq * 4.0;
  float wl = waterlineY(uv.x, PLAY);
  float depth = clamp((wl - uv.y) / 1.18, 0.0, 1.0);

  // Horizontal blur and ripple shear intensify naturally as reflections stretch farther down the lake.
  float blurX = (0.025 + 0.24 * p_blur) * (0.35 + 0.95 * depth);
  float blurY = (0.02 + 0.14 * p_blur) * (0.35 + 0.80 * depth);

  float acc = 0.0;
  for (int i = -2; i <= 2; i++) {
    float fi = float(i) * 0.5;
    float sy = uv.y + fi * blurY * 0.65;
    float w1 = sin(sy * f * 3.4 - tPhase + uv.x * 3.0 + PLAY * tau);
    float w2 = sin(sy * f * 6.2 + tPhase * 2.0 - uv.x * 4.6 + PLAY * 3.0);
    float shear = p_amp * (0.075 + 0.14 * p_blur) * (0.22 + 1.0 * depth) * (w1 + 0.52 * w2);
    float sx = uv.x + fi * blurX + shear;

    float reach = canopyHeight(sx, PLAY) * 0.94;
    float distDown = max(0.0, wl - sy);
    float softEdge = 0.03 + 0.24 * p_blur;
    float inside = smoothstep(0.02, 0.10, reach) * (1.0 - smoothstep(reach - softEdge, reach + softEdge, distDown));

    // Horizontal ripple bands slice cleanly across the dark reflections, growing stronger with depth.
    float rib = 0.5 + 0.5 * sin(sy * f * 5.6 - tPhase + 0.9 * sin(sx * 5.2 + PLAY * tau));
    float breakup = mix(1.0, 0.14 + 0.86 * rib, (0.38 + 0.62 * p_amp) * smoothstep(0.04, 0.76, depth));

    float weight = (i == 0) ? 0.30 : ((i == -1 || i == 1) ? 0.22 : 0.13);
    acc += inside * breakup * weight;
  }

  acc *= (1.0 - smoothstep(0.76, 1.02, depth));

  float flatMode = step(0.5, p_solid) + step(EDGE, 0.2);
  // Deep brooding reflection silhouette color (noticeably darker than the lake sheen while keeping full hue chroma).
  vec3 deepDark = mix(c0 * 0.32, c1 * 0.18, 0.38) * mix(1.38, 0.54, p_darkness);
  vec3 edgeBlur = mix(c0 * 0.64, c2 * 0.48, 0.34) * mix(1.18, 0.70, p_darkness);

  if (flatMode > 0.5) {
    // Crisp horizontal reflection bands sliced by water waves: solid coverage, zero checkerboard dither.
    float sliceFreq = 7.5 + p_freq * 4.8;
    float sliceWave = 0.5 + 0.5 * sin(uv.y * sliceFreq * 2.6 - tPhase + 0.55 * sin(uv.x * 4.2 + PLAY * tau));
    float cut = acc * mix(0.52, 1.24, sliceWave);
    float maskOuter = fillw(0.32 - cut, 0.045) * win;
    if (maskOuter <= 0.001) return vec4(0.0);
    float maskInner = fillw(0.56 - cut, 0.045);
    vec3 flatCol = mix(edgeBlur, deepDark, maskInner);
    return vec4(flatCol, maskOuter);
  }

  float penumbra = clamp(acc * (1.0 - acc) * 4.0, 0.0, 1.0);
  vec3 col = mix(edgeBlur, deepDark, smoothstep(0.14, 0.64, acc));
  col = mix(col, c2 * 0.48, penumbra * (0.20 + 0.22 * p_blur));
  float a = win * smoothstep(0.05, 0.70, acc) * mix(0.78, 0.97, p_darkness);
  return vec4(col, a);
}`,
});

/** 3. Horizontal water-ripple streaks and faint broken reflection sheen slicing across the dark reflections. */
export const lakeRippleStreaks = defineShape({
  name: 'lake-ripple-streaks',
  about: 'Horizontal water-ripple bands and dim fractured twilight shimmer slicing across the dark lake.',
  params: { blur: 0.68, amp: 0.55, freq: 2, cycles: 2, glitter: 0.55, solid: 0 },
  glsl: `${LAKE_COMMON}
vec4 shape(vec2 uv) {
  float d = lakeD(uv, PLAY);
  float win = fillw(d + 0.035, 0.035);
  if (win <= 0.001) return vec4(0.0);

  float tau = 6.2831853;
  float tPhase = U * tau * p_cycles;
  float f = 4.8 + p_freq * 4.2;
  float wl = waterlineY(uv.x, PLAY);
  float depth = clamp((wl - uv.y) / 1.18, 0.0, 1.0);

  // Shimmer gathers in the open-water lanes between the dark reflections and skims across the lower ripples.
  float sx = uv.x + (PLAY - 0.5) * 0.22;
  float lane1 = exp(-((sx + 0.04) * 4.6) * ((sx + 0.04) * 4.6));
  float lane2 = exp(-((sx - 0.52) * 5.2) * ((sx - 0.52) * 5.2));
  float lanes = clamp(lane1 + 0.78 * lane2, 0.0, 1.0);

  float warp = p_amp * 0.14 * sin(uv.y * f * 2.2 - tPhase + uv.x * 2.8);
  float bars1 = 0.5 + 0.5 * sin((uv.y + warp * 0.25) * f * 5.6 - tPhase + sin((uv.x + warp) * 5.2 + PLAY * tau));
  float bars2 = 0.5 + 0.5 * sin(uv.y * f * 8.6 + tPhase * 2.0 - uv.x * 3.6 + PLAY * 5.0);
  float xSeg = 0.5 + 0.5 * sin((uv.x + warp * 1.4) * (5.2 + p_freq * 1.8) + tPhase * 0.5 + PLAY * tau);
  float streak = bars1 * bars1 * mix(0.42, 1.0, bars2) * mix(0.32, 1.0, xSeg);

  float bandField = mix(streak * streak, streak, 0.30 + 0.58 * p_blur);
  float strength = bandField * (0.24 + 0.92 * lanes) * smoothstep(0.02, 0.14, depth) * (1.0 - smoothstep(0.72, 1.0, depth));
  float level = strength * (0.38 + 0.95 * p_glitter);

  float flatMode = step(0.5, p_solid) + step(EDGE, 0.2);
  if (flatMode > 0.5) {
    float thresh = mix(0.56, 0.24, p_glitter);
    float m = fillw(thresh - strength, 0.045) * win;
    if (m <= 0.001) return vec4(0.0);
    float hot = fillw(thresh + 0.18 - strength, 0.045);
    vec3 fc = mix(mix(c2, c0, 0.55), c1, hot * 0.75);
    return vec4(fc, m);
  }

  float a = win * smoothstep(0.12, 0.62, level) * mix(0.34, 0.84, p_glitter);
  vec3 col = mix(c2, c0, smoothstep(0.15, 0.55, level));
  col = mix(col, c1, smoothstep(0.42, 0.82, level) * 0.84);
  return vec4(col, a);
}`,
});

/** 4. Matching right-side-up silhouetted far shoreline bank & pines along the upper waterline (objects: ['shoreBank']). */
export const lakeShoreBank = defineShape({
  name: 'lake-shore-bank',
  about: 'A dark silhouetted shoreline bank and pine tops along the upper waterline casting the inverted reflections below.',
  params: { darkness: 0.65, solid: 0 },
  glsl: `${LAKE_COMMON}
vec4 shape(vec2 uv) {
  float xFade = (1.0 - smoothstep(0.70, 0.90, abs(uv.x)));
  if (xFade <= 0.001) return vec4(0.0);

  float wl = waterlineY(uv.x, PLAY);
  // Compact right-side-up pine tips & bank ridge (about 0.38x the reflection stretch) so the lake dominates the frame.
  float ridge = (0.045 + 0.34 * canopyHeight(uv.x, PLAY)) * xFade;

  float lowerD = wl - 0.02 - uv.y;
  float upperD = uv.y - (wl + ridge);
  float d = max(lowerD, upperD);
  float mask = fillw(d, 0.032) * fillw(abs(uv.x) - 0.88, 0.04);
  if (mask <= 0.001) return vec4(0.0);

  float t = clamp((uv.y - (wl - 0.02)) / max(ridge + 0.02, 0.02), 0.0, 1.0);
  float shade = mix(0.72, 0.36, p_darkness);
  // Crisp backlit waterline edge (c1) and soft twilight crest rim (c2) so the dark shore reads on black and light backdrops.
  vec3 col = mix(c1 * 0.74, c0 * 0.30, smoothstep(0.0, 0.26, t)) * shade;
  col = mix(col, mix(c1, c2, 0.55) * 0.82, smoothstep(0.72, 1.0, t) * 0.55);
  return vec4(inked(col, d), mask);
}`,
});
