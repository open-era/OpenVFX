// Screen shape for blinking dark top-edge vignettes (screen.top-edge-vignette).
// uv spans -1..1 across the whole screen (uv.y = +1 is the top edge); middle and lower screen stay clear.
import { defineShape } from '../core/define.ts';

/**
 * A blinking dark top-edge vignette separated into four independently styleable passes (`mode`):
 * 0 = main arched dark top canopy, 1 = curved upper-corner drapes, 2 = blinking top-edge rim and arch crest,
 * 3 = hanging atmospheric shadow wisps and subtle top scan ridges.
 * Smoothly feathered in soft themes and cleanly stepped into graphic bands in flat and pixel themes.
 * Uses only c0 and c1 so any single-colour or multi-colour recolour reaches every drawn pixel.
 */
export const topEdgeVignette = defineShape({
  name: 'top-edge-vignette',
  about:
    'A blinking dark top-edge screen vignette curving deeper into the two top corners, with clear centre and bottom. ' +
    'Select mode 0 (canopy), 1 (corners), 2 (blinkRim) or 3 (wisps) to draw each named part.',
  params: {
    /** Which part this layer draws: 0 canopy, 1 corners, 2 blinkRim, 3 wisps. */
    mode: 0,
    /** How far down from the top edge the vignette reaches, 0.22..0.78. */
    depth: 0.48,
    /** How deeply the top vignette curves down into the top-left and top-right corners, 0..1. */
    arch: 0.72,
    /** Live blink pulse level 0..1 driven by the effect (0 resting trough, 1 peak dark blink). */
    blink: 0.85,
    /** Feather width of the lower edge on soft themes, 0.3..1.6. */
    softness: 0.85,
    /** Shadow darkness depth 0.2..1; higher deepens the top border toward dark shadow. */
    darkness: 0.78,
    /** Seamless loop phase 0..1 used through sin/cos so looping noise closes with zero seam. */
    drift: 0,
    /** Per-play random seed 0..1 for organic shadow contour and wisp variation. */
    seed: 0.25,
    /** 1 for flat/stepped themes (graphic banded silhouette), 0 for soft velvety themes. */
    flat: 0,
    /** Theme art pixel size (fx.look.theme.pixel) for crisp pixel-stepped bands in pixel themes. */
    px: 0,
    /** 1 over dark backdrops (lifts inner rim contrast), 0 over light backdrops (deepens shadow). */
    onDark: 1,
    /** 1 when the game or variant explicitly recoloured this part (keeps requested colours vivid instead of crushing to black). */
    recol: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float topDist = 1.0 - uv.y;
  if (topDist > 1.55) return vec4(c0, 0.0);

  float depth = clamp(p_depth, 0.18, 0.85);
  float arch = clamp(p_arch, 0.0, 1.0);
  float blink = clamp(p_blink, 0.0, 1.0);
  float softParam = clamp(p_softness, 0.25, 1.8);
  float darkness = clamp(p_darkness, 0.0, 1.0);
  float flatMode = clamp(p_flat, 0.0, 1.0);
  float isPixel = step(0.5, p_px);
  float onDark = clamp(p_onDark, 0.0, 1.0);
  float recol = clamp(p_recol, 0.0, 1.0);
  // Keep full moody shadow darkening by default; moderate darkening when recoloured so custom colour lists stay vivid.
  float darkEff = darkness * mix(1.0, 0.36, recol);

  // Seamless cyclic drift and per-play seed offsets (wrapped small for GPU hash stability).
  float angD = p_drift * 6.2831853;
  vec2 driftOff = vec2(cos(angD) * 0.24, sin(angD) * 0.16);
  float s1 = fract(p_seed * 13.37) * 8.0;
  float s2 = fract(p_seed * 7.91 + 0.37) * 8.0;
  float seedWave = sin(uv.x * 3.14159 + s1) * 0.065 + (fract(p_seed * 5.17) - 0.5) * 0.14 * uv.x;

  // Arched top-edge silhouette: deepest in the two upper corners, smooth concave arch across the top middle.
  float ax = abs(uv.x);
  float centerReach = mix(0.2, 0.68, depth) * (0.56 + 0.48 * blink);
  float cornerDrop = arch * mix(0.18, 0.56, depth) * pow(ax, 1.4) * (0.62 + 0.42 * blink);
  float edgeNoise = (fbm(vec2(uv.x * 2.2 + s1, uv.y * 1.6 + s2) + driftOff) - 0.5) * 0.11;
  float reachY = centerReach + cornerDrop + seedWave + edgeNoise * (0.35 + 0.65 * depth);

  // Strictly keep the lower half of the screen completely clear.
  float lowerClear = (1.0 - smoothstep(0.86, 1.36, topDist));
  float feather = mix(0.14, 0.56, clamp((softParam - 0.3) / 1.3, 0.0, 1.0));
  float rawCurtain = (1.0 - smoothstep(reachY - feather * 0.7, reachY + feather * 0.6, topDist)) * lowerClear;

  // Flat and pixel themes step the vignette into crisp graphic shadow bands rather than muddy gradients.
  float bands = mix(4.0, 3.0, isPixel);
  float stepped = floor(rawCurtain * bands + 0.22) / bands * step(0.08, rawCurtain);
  float curtain = mix(rawCurtain, mix(rawCurtain, stepped, 0.78), flatMode);

  // ---- Mode 0: Main dark top-edge shadow canopy (c0 primary, c1 secondary)
  if (p_mode < 0.5) {
    float deepTop = smoothstep(max(0.15, reachY * 1.05), 0.0, topDist);
    float baseFloor = mix(mix(0.05, 0.2, onDark), mix(0.04, 0.12, onDark), flatMode);
    float darkFloor = mix(baseFloor, 0.42, recol);
    float darkScale = mix(1.0, darkFloor, darkEff * (0.72 + 0.28 * deepTop));
    vec3 col = mix(c1, c0, 0.45 + 0.42 * deepTop) * darkScale;
    float a = curtain * (0.16 + 0.84 * blink);
    return vec4(col, clamp(a, 0.0, 1.0));
  }

  // ---- Mode 1: Curved upper-left and upper-right corner shadow drapes (c0 secondary, c1 primary)
  if (p_mode < 1.5) {
    vec2 fromCorner = vec2(1.0 - ax, topDist);
    float cr = length(fromCorner * vec2(0.8, 1.06));
    float cNoise = (vnoise(vec2(ax * 3.4 + s2, topDist * 2.8 + s1) + driftOff * 1.2) - 0.5) * 0.11;
    float cReach = mix(0.4, 1.0, depth) * (0.58 + 0.42 * arch) * (0.62 + 0.44 * blink);
    float cRaw = (1.0 - smoothstep(cReach * 0.2, cReach + feather * 0.5, cr + cNoise)) * lowerClear;
    cRaw *= smoothstep(0.05, 0.42, ax);
    float cStep = floor(cRaw * bands + 0.22) / bands * step(0.09, cRaw);
    float cMask = mix(cRaw, mix(cRaw, cStep, 0.78), flatMode);

    float apex = smoothstep(max(0.16, cReach), 0.0, cr);
    float baseFloor = mix(mix(0.06, 0.24, onDark), mix(0.05, 0.15, onDark), flatMode);
    float cFloor = mix(baseFloor, 0.44, recol);
    float cDark = mix(1.0, cFloor, darkEff * (0.64 + 0.36 * apex));
    vec3 col = mix(c0, c1, 0.14 + 0.18 * (1.0 - apex)) * cDark;
    float a = cMask * (0.16 + 0.82 * blink);
    return vec4(col, clamp(a, 0.0, 1.0));
  }

  // ---- Mode 2: Moody blinking arched edge contour & slim top border pulse (c0 accent, c1 primary)
  if (p_mode < 2.5) {
    float archDist = abs(topDist - reachY * 0.8);
    float archW = 0.1 + 0.12 * feather;
    float archGlow = (1.0 - smoothstep(archW * 0.1, archW * 1.45, archDist)) * lowerClear;
    float topLip = (1.0 - smoothstep(0.02, 0.14 + 0.08 * depth, topDist)) * 0.62;

    float rimRaw = max(archGlow * 0.92, topLip);
    float rimStep = floor(rimRaw * bands + 0.22) / bands * step(0.1, rimRaw);
    float rimMask = mix(rimRaw, mix(rimRaw, rimStep, 0.78), flatMode);

    float topDepth = smoothstep(max(0.15, reachY), 0.0, topDist);
    float baseFloor = mix(mix(0.1, 0.34, onDark), mix(0.08, 0.2, onDark), flatMode);
    float rimFloor = mix(baseFloor, 0.56, recol);
    float rimDark = mix(1.0, rimFloor, darkEff * (0.56 + 0.36 * topDepth));
    float lift = rimDark * (0.74 + 0.32 * blink);
    vec3 col = mix(c0, c1, 0.12 * topLip) * lift;
    float a = rimMask * (0.08 + 0.72 * blink);
    return vec4(col, clamp(a, 0.0, 1.0));
  }

  // ---- Mode 3: Soft smoky shadow folds tucked smoothly inside the top curtain (c0 secondary, c1 accent)
  vec2 wp = vec2(uv.x * 2.5 + s1, topDist * 2.2 - blink * 0.18 + s2);
  float cloudA = fbm(wp + driftOff * 0.9);
  float cloudB = fbm(wp * 1.85 - driftOff * 0.65 + vec2(3.1, 1.7));
  float fold = smoothstep(0.32, 0.76, cloudA * 0.62 + cloudB * 0.38);

  float wave = (0.5 + 0.5 * sin(topDist * 10.5 - blink * 2.2 + s1)) * (1.0 - smoothstep(0.0, max(0.18, reachY * 0.92), topDist));
  float pattern = mix(fold, max(fold, wave * 0.48), 0.4);

  float wRaw = pattern * smoothstep(0.08, 0.5, rawCurtain) * lowerClear;
  float wStep = floor(wRaw * bands + 0.22) / bands * step(0.12, wRaw);
  float wMask = mix(wRaw, mix(wRaw, wStep, 0.78), flatMode);

  float baseFloor = mix(mix(0.08, 0.28, onDark), mix(0.06, 0.17, onDark), flatMode);
  float wFloor = mix(baseFloor, 0.48, recol);
  float wDark = mix(1.0, wFloor, darkEff * 0.74);
  vec3 col = mix(c0, c1, 0.42 + 0.24 * fold) * wDark * (0.76 + 0.32 * blink);
  float a = wMask * (0.1 + 0.62 * blink);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
