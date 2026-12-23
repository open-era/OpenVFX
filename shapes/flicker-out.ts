// Flicker-out silhouette shape: a WGSL-portable GLSL shape for death.flicker-out with two modes:
// mode 0: a hollow standing character/sprite silhouette outline that blinks on and off with retro scanline bars,
//         thinning and shrinking on each weaker blink (c0 primary, c1 secondary, c2 accent).
// mode 1: an arcade double-image echo / outer energy halo flanking the blinking silhouette
//         (c0 accent, c1 primary, c2 secondary).
//
// All coordinates are padded inside uv in [-0.78, +0.78] so neither silhouette nor soft halo ever touches
// the quad border. On flat themes (p_solid > 0.5) every blink draws crisp opaque coverage via fill() and
// weakens by thinning and shrinking rather than alpha fading, with scaled ink distance so thin lines keep
// their vibrant colour instead of turning all ink.
import { defineShape } from '../core/define.ts';

export const flickerOutline = defineShape({
  name: 'flicker-outline',
  about:
    'A hollow standing sprite silhouette outline (mode 0) and its retro scan-echo halo (mode 1) for classic arcade ' +
    'flicker-out vanishes. Animate strength for on/off blinks and scan for retro horizontal slice bands.',
  params: {
    /** 0 = main hollow silhouette outline, 1 = outer retro scan-echo halo. */
    mode: 0,
    /** Blink strength, 0..1; 0 draws nothing (off gap), lower values make weaker, thinner blinks. */
    strength: 1,
    /** Width/build of the body silhouette, 0.7..1.4. */
    wide: 1,
    /** Outline rim thickness, 0.05..0.22. */
    rim: 0.12,
    /** Retro horizontal scanline break strength, 0..1; 0 is a clean unbroken outline. */
    scan: 0.45,
    /** Blink index / phase offset so each blink shifts scan bars and echo jitter slightly. */
    phase: 0,
    /** 1 on flat themes (fx.look.solid > 0) for crisp cel-shaded bands and zero semi-transparent edges. */
    solid: 0,
  },
  glsl: `
float foSmin(float a, float b, float k) {
  float h = max(k - abs(a - b), 0.0) / max(k, 1e-4);
  return min(a, b) - h * h * k * 0.25;
}

float foSeg(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a;
  vec2 ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

// Standing stylized character/enemy sprite silhouette, feet at y = -0.72, head top at y = +0.72.
float foBody(vec2 p, float wide) {
  float w = clamp(wide, 0.65, 1.45);
  float dHead = length(p - vec2(0.0, 0.46)) - (0.22 + 0.03 * w);
  float shW = 0.25 * w;
  float dShoulders = foSeg(p, vec2(-shW, 0.12), vec2(shW, 0.12)) - 0.16;
  float tY = clamp((0.12 - p.y) / 0.80, 0.0, 1.0);
  float torsoR = mix(0.28 * w, 0.20 * w, tY);
  float dTorso = foSeg(p, vec2(0.0, 0.14), vec2(0.0, -0.52)) - torsoR;
  float dFeet = foSeg(p, vec2(-0.15 * w, -0.58), vec2(0.15 * w, -0.58)) - 0.12;
  float dUpper = foSmin(dHead, dShoulders, 0.10);
  float dLower = foSmin(dTorso, dFeet, 0.09);
  return foSmin(dUpper, dLower, 0.10);
}

vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float st = clamp(p_strength, 0.0, 1.0);
  if (st < 0.015) return vec4(c0, 0.0);

  float ph = fract(PLAY + p_phase * 0.37) * 6.2831853;
  // Soft halos vanish well inside the quad border so the quad edge never clips light.
  float edgeMask = 1.0 - smoothstep(0.76, 0.95, max(abs(uv.x), abs(uv.y)));

  // Padded interior coordinates keep the silhouette, echo bars and glow cleanly inside uv in [-0.76, +0.76].
  // Shrinks slightly on each weaker blink so progressive fade is unmistakable even in flat/pixel themes.
  float sc = 0.78 + 0.22 * st;
  vec2 p = uv * (1.36 / sc);
  float dScale = sc / 1.36;

  // Coarse retro horizontal scanline wave (chunky enough to stay crisp in pixel art without checker dither).
  float scanAmt = clamp(p_scan, 0.0, 1.0);
  float scanWave = 0.5 + 0.5 * sin(uv.y * 20.0 + p_phase * 3.1 + ph);

  // ---- mode 1: outer retro double-image scan-echo & soft aura halo
  if (p_mode > 0.5) {
    float shift = (0.14 + 0.08 * (1.0 - st)) * (0.45 + 0.55 * scanAmt);
    float dL = foBody(p - vec2(-shift, 0.0), p_wide) * dScale;
    float dR = foBody(p - vec2(shift, 0.0), p_wide) * dScale;
    float dEcho = min(dL, dR);
    float echoW = max(p_rim * (0.42 + 0.36 * st), 0.95 * PIXEL * S);
    float dBand = abs(dEcho - 0.03) - echoW * 0.5;
    // Slice echo into crisp horizontal arcade ghost bars when scan > 0.
    float barThresh = 0.34 + 0.20 * (1.0 - st);
    float barKeep = step(barThresh, scanWave);
    float dBar = mix(dBand, max(dBand, (barThresh + 0.04 - scanWave) * 0.16), scanAmt * 0.85);

    float covFlat = fill(dBar) * mix(1.0, barKeep, scanAmt * 0.78);
    // Soft themes: glowing outline aura around the echo (hollow inside so it never turns into a fuzzy blob).
    float softGlow = (1.0 - S) * EDGE * (0.42 * st) * halo(abs(dEcho - 0.03), 0.14) * edgeMask;
    float softRim = (1.0 - S) * fill(dBar) * (0.50 * st + 0.18);
    float a = mix(max(softRim, softGlow), covFlat, S);

    float ty = clamp((p.y + 0.72) / 1.44, 0.0, 1.0);
    float sideZone = smoothstep(0.08, 0.44, abs(p.x));
    vec3 colSoft = mix(c1, c2, (1.0 - smoothstep(0.12, 0.55, ty)));
    colSoft = mix(colSoft, c0, clamp(0.45 + 0.55 * sideZone, 0.0, 1.0));
    vec3 colFlat = mix(c0, c1, step(0.56, ty));
    colFlat = mix(colFlat, c2, step(0.62, 1.0 - ty));
    vec3 col = mix(colSoft, colFlat, S);
    // Scale ink distance so thin echo strokes keep their vibrant colour in toon instead of turning all ink.
    float inkD = dBar * max(1.0, 0.09 / max(echoW * 0.5, 1e-4));
    return vec4(inked(col, inkD), a);
  }

  // ---- mode 0: hollow standing sprite silhouette outline
  float dBody = foBody(p, p_wide) * dScale;
  // Rim thickness thins clearly from blink 1 to blink 3, staying >= 1 art pixel on pixel themes.
  float rimW = max(p_rim * (0.44 + 0.66 * st), 0.95 * PIXEL * S);
  float dRim = abs(dBody) - rimW * 0.5;

  // Keep the silhouette cleanly hollow; scanlines carve crisp retro horizontal breaks along the rim as blinks weaken.
  float rimNotch = max(0.0, scanAmt * (0.28 + 0.42 * (1.0 - st)) - scanWave) * 0.18;
  float dFinal = dRim + rimNotch;

  float cov = fill(dFinal);
  // Soft themes: crisp luminous outline with a tight soft halo hugging the contour (stays hollow inside!).
  float softHalo = (1.0 - S) * EDGE * (0.65 * st) * halo(max(dRim, 0.0), 0.13) * edgeMask;
  float softCore = (1.0 - S) * cov * (0.35 + 0.65 * st);
  float a = mix(max(softCore, softHalo), cov, S);

  // Three-role colour architecture along the hollow silhouette:
  // - Lower stance & inner shadow: c1 (secondary)
  // - Mid torso outline: c0 (primary)
  // - Upper shoulders, head crown & bright inner contour: c2 (accent)
  float ty = clamp((p.y + 0.72) / 1.44, 0.0, 1.0);
  float lowZone = (1.0 - smoothstep(0.10, 0.46, ty));
  float innerEdge = smoothstep(0.01, -rimW * 0.48, dBody);
  float crestZone = clamp(smoothstep(0.56, 0.86, ty) + innerEdge * 0.45, 0.0, 1.0);

  vec3 colSoft = mix(c0, c1, lowZone * 0.88);
  colSoft = mix(colSoft, c2, crestZone * 0.85);
  vec3 colFlat = c0;
  colFlat = mix(colFlat, c1, step(0.45, lowZone));
  colFlat = mix(colFlat, c2, step(0.54, crestZone));
  vec3 col = mix(colSoft, colFlat, S);
  // Keep toon ink to a clean edge even as the outline thins on blink 3.
  float inkD = dFinal * max(1.0, 0.09 / max(rimW * 0.5, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
