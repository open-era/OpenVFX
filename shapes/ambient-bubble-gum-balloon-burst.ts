// Shapes for ambient.bubble-gum-balloon-burst: a plump warming gum wad that squashes on each chew beat,
// plus a breathing glossy film-sheen halo.
// Pure WGSL-portable GLSL ES 3.00: no loops over 8 steps, no textures, no NaN/Inf, colours purely from c0, c1, c2.
import { defineShape } from '../core/define.ts';

/**
 * A soft, organic chewed gum wad that squashes and rebounds on each jaw bite beat, warming from pale to rosy
 * with a bright wet specular sheen that flares on every bite.
 * c0: plump gum body (primary), c1: shaded underside & soft chew crease (secondary), c2: warming rosy glow & glossy bite sheen (accent).
 */
export const bubbleGumWad = defineShape({
  name: 'bubble-gum-wad',
  about:
    'A plump organic gum wad that rhythmically squashes with each chew beat, warming in colour and flashing a wet specular sheen. ' +
    'c0 is the gum body, c1 the shaded cheek and fold, c2 the rosy warmth and glossy highlight.',
  params: {
    /** Base wad radius in uv units (kept well inside quad for zero clipping even on swell). */
    radius: 0.56,
    /** Whole jaw chew beats per loop period (rounded to integer for seamless looping). */
    beats: 2,
    /** Squash-and-stretch amplitude on each chew beat (0.25..1.8). */
    squash: 1,
    /** Warmup intensity and rosy sheen brightness (0.2..1.8). */
    warmth: 1,
    /** Colour balance shifting warmth toward c2 (0..1). */
    tint: 0.55,
    /** Per-play organic lobe seed 0..1. */
    phase: 0,
    /** Rear cheek (-1), midsection (0) or the raised glossy face (1). */
    cheek: 0,
    /** 1 while actively chewing in the loop, 0 during opening handoff. */
    active: 1,
    /** 1 for flat/solid themes (no translucent paint), 0 for soft themes. */
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);

  float b = max(1.0, floor(p_beats + 0.5));
  float ph = p_active > 0.5 ? fract(U * b) : 0.0;
  // Asymmetric chew pulse: crisp bite-down compression near ph = 0.25, plump elastic rebound after.
  float bite = pow(max(0.0, sin(ph * 3.14159265)), 2.2);
  float sq = 0.12 * clamp(p_squash, 0.2, 2.0) * bite;

  // Compress vertically and widen horizontally on each bite, preserving plump volume.
  vec2 q = vec2(uv.x / (1.0 + sq), uv.y * (1.0 + sq * 1.15));
  float r = length(q);
  float ang = atan(q.y, q.x);

  // Soft organic pillowy gum wad silhouette (gently kneading with each chew beat).
  float knead = p_phase * TAU + bite * 0.65;
  float lobe = 0.94
    + 0.048 * sin(3.0 * ang + knead)
    + 0.032 * cos(4.0 * ang - p_phase * 5.0)
    + 0.018 * sin(6.0 * ang + knead * 0.5);
  float R = p_radius * lobe;
  float d = r - R;

  float body = fillw(d, 0.42);
  float warmGlow = (1.0 - S) * EDGE * 0.34 * clamp(p_warmth, 0.2, 1.8) * halo(max(d, 0.0), 0.1);
  float a = max(body, warmGlow);
  if (a < 0.005) return vec4(c0, 0.0);

  vec2 n = q / max(R, 0.1);
  // Soft 3D spherical lighting: plump upper-left highlight, deeper rosy-shaded lower cheek in c1 (secondary).
  float lowerShade = clamp(0.5 - 0.5 * dot(n, vec2(-0.52, 0.85)), 0.0, 1.0);
  float rimWrap = smoothstep(0.58, 0.98, length(n));

  // Subtle soft chew dimple fold near the lower-right cheek that deepens slightly on the bite.
  float dimple = exp(-dot(n - vec2(0.24, -0.22), n - vec2(0.24, -0.22)) * 9.5) * (0.28 + 0.45 * bite);

  // Base gum colour: c0 warmed toward c2 by warmth & tint, shaded smoothly into c1 on lower cheek.
  float warmAmt = clamp((0.14 + 0.28 * p_warmth) * (0.25 + 0.75 * clamp(p_tint, 0.0, 1.0)) + 0.22 * bite, 0.0, 0.72);
  vec3 baseCol = mix(c0, c2, warmAmt);
  vec3 col = mix(baseCol, c1, clamp(smoothstep(0.18, 0.9, lowerShade) * 0.78 + dimple * 0.55, 0.0, 0.85));

  // Luminous rosy subsurface warmth along the translucent outer rim of the stretching gum.
  col = mix(col, c2, clamp(rimWrap * (0.38 + 0.45 * clamp(p_warmth * 0.65, 0.2, 1.0)), 0.0, 0.88));

  // Curved wet glossy sheen crescent on the upper-left face that flashes sharply brighter on each jaw bite!
  float glossScale = 0.9 + 0.28 * bite * clamp(p_warmth * 0.75, 0.4, 1.2);
  vec2 g1 = rot2(-0.58) * (n - vec2(-0.34, 0.36));
  float dGloss1 = (length(g1 / (vec2(0.29, 0.115) * glossScale)) - 1.0) * 0.1;
  float dGloss2 = length(n - vec2(-0.04, 0.56)) - 0.072 * glossScale;
  float glossMask = max(fillw(dGloss1, 0.3), fillw(dGloss2, 0.3));
  float glossBoost = clamp((0.68 + 0.32 * bite) * clamp(p_warmth * 0.9, 0.45, 1.25), 0.0, 1.0);
  // Bright glossy highlight in c2 boosted slightly for crisp wet shine without leaving theme roles.
  vec3 glossCol = min(c2 * 1.28 + c0 * 0.18, vec3(1.0));
  // Cut both cheeks from the same animated contour, keeping the same lighting coordinates.
  if (p_cheek < -0.5) {
    a = fillw(r - R * 0.82, 0.42);
    col = mix(col, c1, 0.38);
  } else if (p_cheek > 0.5) {
    a = mix(1.0 - smoothstep(0.62 * R, 0.9 * R, r), fillw(r - R * 0.78, 0.42), S);
  }
  if (p_cheek > 0.5) col = mix(col, glossCol, clamp(glossMask * glossBoost * 0.96, 0.0, 0.98));

  return vec4(inked(col, d), a);
}
`,
});

/**
 * Breathing glossy film-sheen halo framing the warming gum wad, brightening on each chew beat.
 * c0: warm rosy halo ring (accent), c1: bright specular catchlight crest (core), c2: soft outer blush tint (primary).
 */
export const gumSheenRing = defineShape({
  name: 'gum-sheen-ring',
  about:
    'A soft breathing sheen halo ringing a chewed gum wad that widens and brightens on each jaw bite beat. ' +
    'c0 is the rosy halo band, c1 the specular catchlight crest, c2 the outer blush tint.',
  params: {
    /** Ring radius in uv units. */
    radius: 0.62,
    /** Ring band thickness in uv units. */
    width: 0.045,
    /** Whole jaw chew beats per loop period (rounded to integer). */
    beats: 2,
    /** Squash-and-stretch amplitude matching bubbleGumWad so the halo hugs the chewing form. */
    squash: 1,
    /** Warmup brightness multiplier (0.2..1.8). */
    warmth: 1,
    /** Colour balance 0..1. */
    tint: 0.55,
    /** Per-play organic lobe seed matching bubbleGumWad. */
    phase: 0,
    /** 1 while actively chewing, 0 during opening handoff. */
    active: 1,
    /** 1 for flat/solid themes, 0 for soft themes. */
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));

  float minCut = mix(0.002, max(0.008, 0.65 * px), S);
  if (p_width < minCut) return vec4(c0, 0.0);

  float b = max(1.0, floor(p_beats + 0.5));
  float ph = p_active > 0.5 ? fract(U * b) : 0.0;
  float bite = pow(max(0.0, sin(ph * 3.14159265)), 2.2);
  float sq = 0.12 * clamp(p_squash, 0.2, 2.0) * bite;

  // Match the wad's organic chew squash so the sheen halo hugs it like warm stretching elastic film.
  vec2 q = vec2(uv.x / (1.0 + sq), uv.y * (1.0 + sq * 1.15));
  float r = length(q);
  float ang = atan(q.y, q.x);
  float knead = p_phase * TAU + bite * 0.65;
  float lobe = 0.94
    + 0.048 * sin(3.0 * ang + knead)
    + 0.032 * cos(4.0 * ang - p_phase * 5.0)
    + 0.018 * sin(6.0 * ang + knead * 0.5);

  float breatheR = p_radius * lobe + 0.025 * bite;
  float rw = max(p_width * (0.82 + 0.36 * bite), PIXEL > 0.0 ? 0.9 * PIXEL : 0.0);
  float d = abs(r - breatheR) - rw * 0.5;

  float fillA = fillw(d, 0.3);
  float glowA = (1.0 - S) * EDGE * 0.55 * clamp(p_warmth * 0.8, 0.3, 1.3) * halo(max(d, 0.0), rw * 1.45 + 0.03);
  float a = max(fillA, glowA);
  if (a < 0.005) return vec4(c0, 0.0);

  // Specular glint glides once around the warm sheen ring per loop.
  float glint = pow(max(0.0, cos(ang - TAU * U + 0.8)), 6.0);
  vec3 base = mix(c2, c0, clamp(0.35 + 0.65 * clamp(p_tint, 0.0, 1.0), 0.0, 1.0));
  vec3 col = mix(base, c1, clamp(glint * (0.48 + 0.45 * bite), 0.0, 0.92));

  float inkD = d * max(1.0, 0.11 / max(rw, 1e-4));
  return vec4(inked(col, inkD), a);
}
`,
});
