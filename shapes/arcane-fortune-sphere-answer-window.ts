// Shapes for arcane.fortune-sphere-answer-window: crystal fortune glass sphere,
// blooming murkwell ink cloud with periodic domain-warped fbm, and triangular answer window.
import { defineShape } from '../core/define.ts';

/** Sealed crystal fortune glass sphere with liquid rim tint, curved studio specular crescent, and sealed base collar. */
export const fortuneGlassOrb = defineShape({
  name: 'fortune-glass-orb',
  about: 'A sealed glass sphere holding tinted liquid with curved specular highlights and a subtle base collar.',
  params: {
    radius: 0.72,
    tint: 1,
    glowAmt: 1,
    phase: 0,
    lightBg: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float R = clamp(p_radius, 0.25, 0.82);
  float dOrb = r - R;
  float edgeGuard = (1.0 - smoothstep(0.80, 1.0, r));
  float breath = 0.92 + 0.08 * sin(p_phase * 6.2831853);

  float orbCov = fillw(dOrb, 0.45);

  // Curved glass rim thickness + Fresnel sheen near the sphere edge.
  float rimW = max((EDGE > 0.2 ? 0.042 : 0.056) * (0.75 + 0.25 * p_tint), PIXEL * 0.72);
  float rimCov = stroke(dOrb + rimW * 0.5, rimW * 0.5);
  float fresnel = pow(clamp(r / max(R, 1e-4), 0.0, 1.0), 2.5) * orbCov;

  // Concentric curved studio specular reflection crescent hugging the upper-left glass rim.
  float ang = atan(uv.y, uv.x);
  float specAngDiff = abs(atan(sin(ang - 2.35), cos(ang - 2.35)));
  float specTaper = clamp(1.0 - specAngDiff / 0.54, 0.0, 1.0);
  float specW = max(R * 0.068 * sqrt(max(specTaper, 0.0)), PIXEL * 0.45);
  float dSpec = abs(r - R * 0.80) - specW;
  float specCov = fillw(dSpec, 0.16) * step(0.02, specTaper) * orbCov;

  // Delicate secondary specular dot near the upper-left tip.
  float dSpecDot = length(uv - vec2(-R * 0.46, R * 0.62)) - max(R * 0.046, PIXEL * 0.55);
  float specDotCov = fillw(dSpecDot, 0.24) * orbCov;

  // Concentric lower-right caustic rim bounce hugging the bottom-right glass curvature.
  float caustAngDiff = abs(atan(sin(ang + 0.82), cos(ang + 0.82)));
  float caustTaper = clamp(1.0 - caustAngDiff / 0.65, 0.0, 1.0);
  float caustW = max(R * 0.042 * sqrt(max(caustTaper, 0.0)), PIXEL * 0.42);
  float dCaust = abs(r - R * 0.85) - caustW;
  float caustCov = fillw(dCaust, 0.16) * step(0.02, caustTaper) * orbCov;

  // Small sealed neck collar at the bottom of the fortune sphere (secondary colour c1).
  vec2 colP = uv - vec2(0.0, -R * 0.94);
  vec2 colB = vec2(R * 0.36, R * 0.10);
  vec2 cd = abs(colP) - colB + vec2(0.025);
  float dCollar = length(max(cd, 0.0)) + min(max(cd.x, cd.y), 0.0) - 0.025;
  float collarCov = fillw(dCollar, 0.18);

  vec3 hiCol = mix(c2, vec3(1.0), 0.55 * (1.0 - p_lightBg));
  vec3 tintScale = mix(c0, c1, 0.45);

  if (EDGE > 0.2) {
    // Soft themes: translucent tinted glass bath, bright rim, soft outer aura, crisp curved studio crescent.
    float bathA = orbCov * (0.24 + 0.18 * clamp(p_tint, 0.0, 2.0) + 0.26 * fresnel);
    float outerHalo = EDGE * 0.38 * clamp(p_tint, 0.0, 2.0) * breath * halo(max(dOrb, 0.0), 0.18 + 0.06 * clamp(p_glowAmt, 0.0, 2.0)) * edgeGuard;

    vec3 col = mix(tintScale * 0.65, c0, clamp(fresnel * 1.15, 0.0, 1.0));
    col = mix(col, mix(c0, c2, 0.45), clamp(rimCov, 0.0, 1.0));
    col = mix(col, hiCol, clamp((specCov + specDotCov) * 0.88 + caustCov * 0.58, 0.0, 1.0));
    col = mix(col, c1, clamp(collarCov, 0.0, 1.0));

    float outA = max(max(bathA, max(rimCov * 0.85, collarCov)), max(max(max(specCov, specDotCov) * 0.88, caustCov * 0.55), outerHalo));
    return vec4(col, clamp(outA * edgeGuard, 0.0, 1.0));
  }

  // Flat themes (toon / pixel): crisp solid cel-shaded glass orb with bold curved specular crescent and collar.
  vec3 flatCol = mix(c0 * 0.86, c1 * 0.92, step(0.78, r / max(R, 1e-4)));
  flatCol = mix(flatCol, c2, clamp(caustCov * 0.88, 0.0, 1.0));
  flatCol = mix(flatCol, hiCol, clamp(max(specCov, specDotCov), 0.0, 1.0));
  flatCol = mix(flatCol, c1, collarCov);

  float dSolid = min(dOrb, dCollar);
  float inkD = dSolid * max(1.0, 0.14 / max(R * 0.4, 1e-4));
  return vec4(inked(flatCol, inkD), clamp(max(orbCov, collarCov), 0.0, 1.0));
}`,
});

/** Slow billowing dye cloud blooming outward inside the liquid sphere toward the rim. */
export const murkwellInkBloom = defineShape({
  name: 'murkwell-ink-bloom',
  about: 'A billowing fluid cloud of dark dye blooming outward inside a glass sphere.',
  params: {
    radius: 0.68,
    density: 1,
    spread: 1,
    phase: 0,
    turns: 1,
    lightBg: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float R = clamp(p_radius, 0.22, 0.78);
  float insideOrb = fillw(r - R, 0.28);
  if (insideOrb < 0.002) return vec4(0.0);

  // Seamless periodic motion over p_phase in 0..1 using circular coordinates on the noise plane.
  float ang = p_phase * 6.2831853;
  vec2 loopDrift = vec2(cos(ang), sin(ang)) * 0.48;
  float spinAng = -ang * p_turns * 0.35 + r * 2.0 * p_turns * 0.35;
  vec2 spun = rot2(spinAng) * uv;

  // Smoother organic domain-warped ink billow (bold fluid lobes in toon/pixel, silky clouds in neon).
  float freq = EDGE > 0.2 ? 1.32 : 1.02;
  vec2 nCoord = fract(spun * freq + loopDrift * 0.30 + vec2(PLAY * 3.1, PLAY * 5.7)) * 5.2;
  float w1 = fbm(nCoord);
  float w2 = fbm(nCoord + vec2(w1 * 1.45, -w1 * 1.25) + vec2(1.7, 2.9));
  float billow = mix(w1, w2, 0.60);

  // Expressive bloom cycle: dye gathers dense around the window, blooms outward to the glass rim, and thins to even blue.
  float bloomCycle = 0.5 - 0.5 * cos(ang);
  float reach = clamp((0.40 + 0.36 * p_spread) * (0.78 + 0.34 * bloomCycle), 0.28, 1.12) * R;
  float radial = clamp(1.0 - r / max(reach, 0.12), 0.0, 1.0);
  float cloudField = radial * 0.80 + (billow - 0.34) * (0.50 + 0.22 * clamp(p_spread, 0.3, 1.8));
  float dens = clamp(p_density, 0.2, 2.0);
  // As the cloud reaches the rim, it thins subtly into a smooth even liquid bath.
  float thinWash = mix(1.0, 0.82, bloomCycle * 0.6);

  if (EDGE > 0.2) {
    float cloudA = smoothstep(0.14, 0.66, cloudField) * (0.50 + 0.32 * clamp(dens * 0.65, 0.0, 1.2)) * thinWash;
    float coreCloud = smoothstep(0.36, 0.82, cloudField);
    float veinMask = smoothstep(0.46, 0.56, billow) * (1.0 - smoothstep(0.56, 0.68, billow)) * smoothstep(0.12, 0.45, cloudField);

    vec3 deepDye = mix(c0 * (0.52 + 0.26 * p_lightBg), c0 * 0.95, 0.35);
    vec3 midDye = mix(c1, c0, 0.44);
    vec3 col = mix(midDye, deepDye, coreCloud * thinWash);
    col = mix(col, c2, veinMask * 0.72);

    return vec4(col, clamp(cloudA * insideOrb, 0.0, 0.94));
  }

  // Flat themes (toon / pixel): bold, smooth 3-tier cel-shaded swirling ink clouds inside the sphere (zero dither!).
  float thresh = 0.40 - 0.10 * clamp(dens - 0.8, -0.6, 1.0);
  float outerBand = step(thresh, cloudField);
  float midBand = step(thresh + 0.14, cloudField);
  float deepBand = step(thresh + 0.28, cloudField);
  if (outerBand < 0.5) return vec4(0.0);

  vec3 flatCol = c2;
  if (midBand > 0.5) flatCol = c1;
  if (deepBand > 0.5) flatCol = c0;
  return vec4(flatCol, insideOrb * outerBand);
}`,
});

/** Surfacing triangular fortune-die answer window inside the sphere. */
export const triangleAnswerPane = defineShape({
  name: 'triangle-answer-pane',
  about: 'A small equilateral triangular answer window with glowing bevel and reading marks surfacing through liquid.',
  params: {
    size: 0.46,
    phase: 0,
    bob: 1,
    lightBg: 0,
  },
  glsl: `float sdEquiTri(vec2 p, float r) {
  float k = 1.7320508;
  p.x = abs(p.x) - r;
  p.y = p.y + r / k;
  if (p.x + k * p.y > 0.0) {
    p = vec2(p.x - k * p.y, -k * p.x - p.y) * 0.5;
  }
  p.x -= clamp(p.x, -2.0 * r, 0.0);
  return -length(p) * sign(p.y);
}
vec4 shape(vec2 uv) {
  if (p_size < 0.04) return vec4(0.0);
  float ang = p_phase * 6.2831853;
  // Gentle buoyant float & subtle tilt inside the liquid sphere.
  vec2 offset = vec2(sin(ang) * 0.03, cos(ang) * 0.045) * p_bob;
  vec2 p = rot2(sin(ang) * 0.09 * p_bob) * (uv - offset);
  // Point downward like a classic fortune-die answer triangle.
  p.y = -p.y;

  float s = clamp(p_size, 0.1, 0.65);
  float dTri = sdEquiTri(p, s) - 0.03;
  float triCov = fillw(dTri, 0.28);

  // Crisp glowing bevel frame around the triangular pane.
  float rimW = max(s * 0.12, PIXEL * 0.65);
  float rimCov = stroke(dTri + rimW * 0.65, rimW * 0.55);

  // Two subtle geometric reading glyph bars inside the triangle.
  vec2 b1 = abs(p - vec2(0.0, 0.08 * s)) - vec2(0.32 * s, max(0.045 * s, PIXEL * 0.52));
  float dBar1 = length(max(b1, 0.0)) + min(max(b1.x, b1.y), 0.0);
  vec2 b2 = abs(p - vec2(0.0, -0.14 * s)) - vec2(0.20 * s, max(0.042 * s, PIXEL * 0.52));
  float dBar2 = length(max(b2, 0.0)) + min(max(b2.x, b2.y), 0.0);
  float glyphCov = fillw(min(dBar1, dBar2), 0.16) * triCov;

  float edgeGuard = (1.0 - smoothstep(0.78, 1.0, length(uv)));
  vec3 hiCol = mix(c2, vec3(1.0), 0.35 * (1.0 - p_lightBg));
  vec3 col = mix(c1 * 0.68, c0, 0.48);
  col = mix(col, c0, clamp(rimCov, 0.0, 1.0));
  col = mix(col, hiCol, clamp(glyphCov, 0.0, 1.0));

  if (EDGE > 0.2) {
    float paneHalo = EDGE * 0.48 * halo(max(dTri, 0.0), 0.24) * edgeGuard;
    vec3 outCol = mix(c0, col, clamp(triCov, 0.0, 1.0));
    return vec4(outCol, clamp(max(triCov * 0.90, paneHalo) * edgeGuard, 0.0, 1.0));
  }

  float inkD = dTri * max(1.0, 0.14 / max(s, 1e-4));
  return vec4(inked(col, inkD), triCov);
}`,
});
