// Shapes for light.cabin-reading-light-click: an overhead cabin reading-lamp bezel & lens,
// a tapered volumetric spotlight cone, and a pale oval landing pool on the armrest.
import { defineShape } from '../core/define.ts';

/**
 * Overhead cabin reading-lamp bezel and glowing glass lens (`space: 'view'`).
 * Padded inside -1..1 with radial edgeFade so soft glow never clips at the quad border.
 */
export const cabinLamp = defineShape({
  name: 'cabin-lamp',
  about:
    'An overhead cabin reading lamp bezel and warm glass lens: c0 glowing lens glass, c1 luminous switch-ring rim ' +
    'and lens highlight, c2 metallic lamp housing. Pass solid: 1 on flat themes.',
  params: {
    /** Warmup progress 0..1 as the filament climbs to warm brightness. */
    warmup: 1,
    /** Warmth and breadth of the inner glowing glass lens (0.2..1.4). */
    warmth: 0.8,
    /** 1 draws crisp opaque flat-style lamp; 0 draws soft glowing cabin lamp. */
    solid: 0,
  },
  glsl: `
vec4 clOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float W = clamp(p_warmth, 0.15, 1.5);
  float WU = clamp(p_warmup, 0.0, 1.0);
  float r = length(uv);
  float edgeFade = 1.0 - smoothstep(0.80, 0.98, r);

  // 1. Metallic overhead bezel housing in c2 (padded inside r = 0.68).
  float dHousing = r - 0.66;
  float hA = max(fill(dHousing), (1.0 - S) * EDGE * 0.55 * halo(max(dHousing, 0.0), 0.14 * W) * edgeFade);
  vec4 col = vec4(c2, clamp(hA, 0.0, 1.0));

  // 2. Glowing outer switch bezel ring in c1 (catches the lens light cleanly in all themes).
  float dRing = abs(r - 0.54) - max(0.065, 0.9 * PIXEL);
  float rA = max(fillw(dRing, 0.14), (1.0 - S) * EDGE * 0.75 * halo(max(dRing, 0.0), 0.12) * edgeFade) * (0.45 + 0.55 * WU);
  col = clOver(vec4(c1, clamp(rA, 0.0, 1.0)), col);

  // 3. Warm glowing glass lens disc in c0.
  float lensR = 0.42;
  float dLens = r - lensR;
  float lensA = max(fill(dLens), (1.0 - S) * EDGE * 0.85 * halo(max(dLens, 0.0), 0.18 + 0.10 * W) * edgeFade);
  vec3 lensC = mix(c0, c1, clamp((0.28 + 0.35 * W) * WU * (1.0 - smoothstep(0.0, lensR, r)), 0.0, 1.0));
  col = clOver(vec4(lensC, clamp(lensA, 0.0, 1.0)), col);

  // 4. Crisp specular lens glint in c1.
  float glintR = 0.10 + 0.07 * W;
  float dGlint = length(uv - vec2(-0.12, 0.12)) - glintR;
  float glintA = max(fillw(dGlint, glintR * 1.5), (1.0 - S) * EDGE * 0.8 * halo(max(dGlint, 0.0), 0.10) * edgeFade) * WU;
  col = clOver(vec4(c1, clamp(glintA, 0.0, 1.0)), col);

  return vec4(inked(col.rgb, dHousing * 1.6), clamp(col.a, 0.0, 1.0));
}`,
});

/**
 * A tapered volumetric spotlight cone running from the overhead lamp lens (top of quad) down to the armrest oval
 * (bottom of quad). Padded inside -1..1 with border edgeFade so outer softness never clips.
 */
export const spotBeam = defineShape({
  name: 'light-cabin-reading-light-click-spot-beam',
  about:
    'A narrow volumetric reading-lamp cone from top to bottom: c0 main spotlight shaft, c1 bright central filament ray, ' +
    'c2 soft outer cone halo. Pass solid: 1 on flat themes.',
  params: {
    /** Cone width scale inside the padded quad (0.4..1.4). */
    width: 0.85,
    /** Warmup progress 0..1; beam edge softens and core brightens as warmup rises. */
    warmup: 1,
    /** Outer cone edge softness / halo breadth (0.15..1.4). */
    soft: 0.75,
    /** Warmth of the inner filament ray (0.2..1.4). */
    warmth: 0.8,
    /** 1 draws crisp layered flat-style spotlight cone; 0 draws soft volumetric light. */
    solid: 0,
  },
  glsl: `
vec4 sbOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float BW = clamp(p_width, 0.35, 1.35);
  float WU = clamp(p_warmup, 0.0, 1.0);
  float SF = clamp(p_soft, 0.15, 1.5);
  float W = clamp(p_warmth, 0.15, 1.5);

  // Fade softly before the -1..1 quad border so outer glow never clips at the quad edge.
  float borderFade = (1.0 - smoothstep(0.80, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.82, 0.98, abs(uv.y)));

  // Vertical travel t: 0 at overhead lens (y = +0.76), 1 at armrest landing oval (y = -0.76).
  float t = clamp((0.76 - uv.y) / 1.52, 0.0, 1.0);
  float halfW = mix(0.10, 0.43, t) * BW;
  // Rounded elliptical bottom edge so the spotlight cone merges smoothly into the armrest landing oval.
  float xFrac = clamp(uv.x / max(halfW, 1e-4), -1.2, 1.2);
  float botY = -0.72 - 0.10 * sqrt(max(0.0, 1.0 - min(1.0, xFrac * xFrac)));
  float dSide = abs(uv.x) - halfW;
  float dTop = uv.y - 0.76;
  float dBot = botY - uv.y;
  float dCone = max(dSide, max(dTop, dBot));

  // Soft vertical mask on glowing themes so top & bottom blend seamlessly into lens and pool.
  float vMask = smoothstep(-0.88, -0.64, uv.y) * (1.0 - smoothstep(0.64, 0.84, uv.y));

  // 1. Soft outer volumetric cone envelope in c2 (visibly widens & softens as warmup climbs).
  float pad = (0.04 + 0.13 * SF * (0.18 + 0.82 * WU)) * BW;
  float dOuter = max(abs(uv.x) - (halfW + pad), max(dTop, dBot - 0.02));
  float outerSoft = halo(max(dCone, 0.0), 0.10 + 0.18 * SF * (0.2 + 0.8 * WU)) * vMask * borderFade * (0.35 + 0.35 * WU);
  float outerFlat = fill(dOuter);
  float outerA = mix(outerSoft, outerFlat, S);
  vec4 col = vec4(c2, clamp(outerA, 0.0, 1.0));

  // 2. Main narrow spotlight shaft in c0.
  float shaftSoft = (1.0 - smoothstep(halfW * (0.72 - 0.24 * SF * WU), halfW * (1.02 + 0.18 * SF * WU), abs(uv.x))) * vMask * borderFade;
  float shaftA = mix(shaftSoft * (0.55 + 0.35 * WU) * (1.0 - 0.22 * t), fill(dCone), S);
  col = sbOver(vec4(c0, clamp(shaftA, 0.0, 1.0)), col);

  // 3. Bright central filament ray in c1 (grows visibly with p_warmth and warmup in both soft and flat themes).
  float coreHalf = halfW * clamp(0.18 + 0.28 * W * (0.25 + 0.75 * WU), 0.12, 0.64);
  float dCore = max(abs(uv.x) - coreHalf, max(dTop + 0.03, dBot + 0.06));
  float coreSoft = (1.0 - smoothstep(0.0, coreHalf * 1.45, abs(uv.x))) * vMask * borderFade * (0.45 + 0.48 * W * WU);
  float coreA = mix(coreSoft, fill(dCore), S);
  col = sbOver(vec4(c1, clamp(coreA, 0.0, 1.0)), col);

  // Ink only the diagonal outer cone edges (leave the bottom edge open into the armrest oval on toon themes).
  float inkSide = max(abs(uv.x) - (halfW + pad), dTop);
  return vec4(inked(col.rgb, inkSide * 1.8), clamp(col.a, 0.0, 1.0));
}`,
});

/**
 * The pale illuminated oval pool landing on the armrest (`space: 'ground'`).
 * Soft outer penumbra (`c2`), warm pale reading oval (`c0`), and crisp inner highlight & catch rim (`c1`).
 */
export const armrestPool = defineShape({
  name: 'armrest-pool',
  about:
    'A pale oval pool of reading-lamp light on an armrest (`space: "ground"`): c0 main illuminated oval, ' +
    'c1 focal hotspot and subtle rim catch, c2 outer penumbra falloff. Pass solid: 1 on flat themes.',
  params: {
    /** Warmup progress 0..1; oval edge softens as the lamp warms. */
    warmup: 1,
    /** Warmth and breadth of the central pale hotspot (0.2..1.4). */
    warmth: 0.8,
    /** Outer penumbra softness (0.15..1.4). */
    soft: 0.75,
    /** 1 draws crisp cel-shaded pool bands; 0 draws soft luminous oval. */
    solid: 0,
  },
  glsl: `
vec4 apOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float WU = clamp(p_warmup, 0.0, 1.0);
  float W = clamp(p_warmth, 0.15, 1.5);
  float SF = clamp(p_soft, 0.15, 1.5);

  // Subtle oval shape inside -1..1 (wider horizontally than deep, padded cleanly inside 0.78).
  vec2 ep = uv / vec2(0.74, 0.56);
  float er = length(ep);
  float dOval = (er - 1.0) * 0.56;
  float borderFade = 1.0 - smoothstep(0.82, 0.98, length(uv));

  // 1. Soft outer penumbra rim in c2.
  float penA = max(fill(dOval), (1.0 - S) * EDGE * 0.75 * halo(max(dOval, 0.0), 0.12 + 0.12 * SF * WU) * borderFade);
  vec4 col = vec4(c2, clamp(penA * mix(0.65 + 0.25 * WU, 1.0, S), 0.0, 1.0));

  // 2. Main pale illuminated oval in c0.
  float innerR = clamp(0.86 - 0.14 * SF, 0.56, 0.92);
  float dInner = (er - innerR) * 0.56;
  float innerA = mix(smoothstep(1.02, innerR - 0.22 * SF, er) * (0.7 + 0.25 * WU), fill(dInner), S);
  col = apOver(vec4(c0, clamp(innerA, 0.0, 1.0)), col);

  // 3. Luminous focal hotspot & subtle outer optical catch ring in c1.
  float hotR = clamp(0.32 + 0.24 * W * (0.45 + 0.55 * WU), 0.22, 0.74);
  float dHot = (er - hotR) * 0.56;
  float hotA = mix(smoothstep(hotR + 0.28, hotR * 0.15, er) * (0.65 + 0.3 * W * WU), fill(dHot), S);
  float dRim = abs(dOval + 0.03) - max(0.025, 0.85 * PIXEL);
  float rimA = max(fillw(dRim, 0.08), (1.0 - S) * EDGE * 0.55 * halo(max(dRim, 0.0), 0.06) * borderFade) * (0.45 + 0.45 * WU);
  col = apOver(vec4(c1, clamp(max(hotA, rimA), 0.0, 1.0)), col);

  return vec4(inked(col.rgb, dOval * 1.7), clamp(col.a, 0.0, 1.0));
}`,
});
