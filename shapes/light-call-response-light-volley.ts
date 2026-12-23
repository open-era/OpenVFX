import { defineShape } from '../core/define.ts';

/**
 * Hanging bell-shaped plaza lantern suspended from a curved bronze hook.
 * Features a top hook loop, flared bronze bell canopy, ribbed luminous glass body,
 * forged base chalice + bottom finial, and an inner acoustic flare that blooms on the caller's note.
 */
export const bellLantern = defineShape({
  name: 'bell-lantern',
  about: 'A hanging bell-shaped lantern: c0 luminous glass and inner flame, c1 forged bronze hook/canopy/ribs/base, c2 acoustic flare and glowing rim.',
  params: {
    flare: 0,
    glow: 1.15,
    solid: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float fl = clamp(p_flare, 0.0, 1.2);
  float gl = clamp(p_glow, 0.35, 2.2);
  float flatMode = step(0.5, p_solid);

  float aa = max(0.015, PIXEL * 0.65);

  // Keep full silhouette safely inside [-0.68, 0.68] so halos and ink outlines never clip quad edges.

  // 1. Curved bronze hanging hook at top (y around +0.52..+0.64).
  float rHook = length(uv - vec2(0.0, 0.56)) - 0.085;
  float dHook = max(abs(rHook) - 0.032, -(uv.y - 0.50));
  vec2 qStem = abs(uv - vec2(0.0, 0.44)) - vec2(0.032, 0.08);
  float dStem = length(max(qStem, 0.0)) + min(max(qStem.x, qStem.y), 0.0);
  float dTopHook = min(dHook, dStem);

  // 2. Flared bronze bell canopy roof (y from +0.24 to +0.39, smoothly curved bell-metal flare).
  float roofT = clamp((0.39 - uv.y) / 0.16, 0.0, 1.0);
  float roofHalfW = 0.08 + 0.27 * pow(roofT, 0.85);
  float dRoof = max(abs(uv.x) - roofHalfW, max(uv.y - 0.39, 0.24 - uv.y)) - 0.032;

  // 3. Bell-shaped luminous glass chamber (y from -0.30 to +0.24, gentle convex curve).
  float glassT = clamp((0.24 - uv.y) / 0.54, 0.0, 1.0);
  float glassHalfW = 0.29 + 0.06 * sin(glassT * 3.14159) - 0.06 * glassT;
  float dGlass = max(abs(uv.x) - glassHalfW, max(uv.y - 0.24, -0.30 - uv.y)) - 0.025;

  // 4. Forged bronze base chalice + hanging bottom finial (y from -0.58 to -0.30).
  float baseT = clamp((-0.30 - uv.y) / 0.14, 0.0, 1.0);
  float baseHalfW = 0.30 - 0.14 * baseT;
  float dBase = max(abs(uv.x) - baseHalfW, max(uv.y + 0.30, -0.44 - uv.y)) - 0.020;
  float dFinial = length((uv - vec2(0.0, -0.52)) / vec2(0.08, 0.11)) * 0.09 - 0.085;
  float dBottom = min(dBase, dFinial);

  float dFrame = min(dTopHook, min(dRoof, dBottom));
  float dAll = min(dFrame, dGlass);

  float inAll = fill(dAll);
  float inGlass = 1.0 - smoothstep(-aa, aa, dGlass);
  float inFrame = 1.0 - smoothstep(-aa, aa, dFrame);

  // Cylindrical bronze shading on hook, canopy, and base (rich c1 bronze with crisp c0 edge highlight).
  float shadeX = smoothstep(-0.34, 0.34, uv.x);
  vec3 bronzeCol = mix(mix(c1, c0, 0.18), c1, 0.28 + 0.68 * shadeX);
  // Warm bounce light under the canopy brim and above the chalice from the flaring glass.
  float bounceRim = (1.0 - smoothstep(0.0, 0.08, abs(uv.y - 0.24))) + (1.0 - smoothstep(0.0, 0.07, abs(uv.y + 0.30)));
  bronzeCol = mix(bronzeCol, c2, clamp(bounceRim * (0.20 + 0.35 * fl), 0.0, 0.65));

  // Inner glass lantern core: bright c0 primary glass with focused c2 accent flare at the flame heart.
  vec2 flamePos = (uv - vec2(0.0, -0.02)) / vec2(0.24, 0.26);
  float flameR = length(flamePos);
  float flameCore = exp(-flameR * flameR * (3.0 - 0.9 * clamp(fl, 0.0, 1.0)));
  float flareAmt = clamp(fl * gl, 0.0, 1.8);

  vec3 glassCol = mix(c0, c2, clamp(0.14 + 0.42 * flameCore + flareAmt * 0.26, 0.0, 0.88));

  // Vertical forged bronze cage ribs across the glass (skipped on ultra-coarse pixel so glass stays bright).
  float ribCenter = 1.0 - smoothstep(0.016, 0.032, abs(uv.x));
  float ribSide = 1.0 - smoothstep(0.016, 0.032, abs(abs(uv.x) - glassHalfW * 0.62));
  float ribMask = max(ribCenter, ribSide) * inGlass * (1.0 - inFrame);
  if (PIXEL > 0.07) {
    ribMask = 0.0;
  }

  // Subtle horizontal acoustic ripple band sweeping across the glass when the caller's note hits.
  float glassWave = exp(-pow(abs((uv.y - (-0.25 + 0.55 * clamp(fl, 0.0, 1.0))) * 9.0), 2.0)) * fl * inGlass;
  glassCol = mix(glassCol, c2, clamp(glassWave * 0.65, 0.0, 0.85));

  // Compose lantern colours: glowing glass + ribs + forged bronze frame.
  vec3 bodyCol = mix(glassCol, bronzeCol, clamp(ribMask * 0.82, 0.0, 1.0));
  bodyCol = mix(bodyCol, bronzeCol, inFrame);

  vec3 col = inked(bodyCol, dAll);

  // Soft outer lantern bloom on soft themes (rich c1 bronze canopy aura + c0/c2 glass glow).
  float glassGlow = EDGE * (1.0 - flatMode) * (0.26 + 0.48 * clamp(flareAmt, 0.0, 1.3)) * halo(max(dGlass, 0.0), 0.22);
  float frameGlow = EDGE * (1.0 - flatMode) * 0.58 * halo(max(dFrame, 0.0), 0.24);
  vec3 haloCol = mix(c1, mix(c0, c2, 0.5), clamp(glassGlow / max(glassGlow + frameGlow, 0.001), 0.0, 0.65));

  vec3 outCol = mix(haloCol, col, inAll);
  float outA = max(inAll, max(glassGlow, frameGlow));
  if (flatMode > 0.5) {
    outA = inAll;
  }
  return vec4(outCol, outA);
}`,
});
