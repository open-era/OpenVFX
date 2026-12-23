// Shapes for debuff.tarnish-silver-spoon-hex:
// - silverSpoon: heirloom silver teaspoon with spreading dull tarnish patches, creeping hex border and shrinking bright rim
// - hexMiasmaRing: notched apothecary hex-curse seal revolving slowly around the tarnished spoon bowl
import { defineShape } from '../core/define.ts';

export const silverSpoon = defineShape({
  name: 'silver-spoon',
  about:
    'An heirloom silver teaspoon (c1 polished silver rim and handle, c0 spreading dull tarnish patches on the bowl, c2 creeping hex corrosion border).',
  params: {
    /** Number of dull tarnish patches blooming across the spoon bowl (1..5). */
    patchCount: 2,
    /** Matte darkening strength inside the tarnish patches (0.25..1.0). */
    dullness: 0.72,
    /** Spread of the tarnish patch across the bowl toward the outer rim (0.2..0.98). */
    sheenLoss: 0.68,
    /** Open-phase creep progress (0..1) so tarnish widens smoothly on appearance. */
    creep: 1.0,
  },
  thin: '',
  glsl: `
float sminS(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  // Heirloom teaspoon oriented along local x:
  // 1) Bold concave oval spoon bowl on the left (centred at x = -0.34, rx = 0.43, ry = 0.34)
  vec2 bp = vec2((uv.x + 0.34) / 0.43, uv.y / 0.34);
  float dBowl = (length(bp) - 1.0) * 0.34;

  // 2) Graceful sturdy tapered handle shaft extending right from x = +0.02 to x = +0.76
  float ht = clamp((uv.x + 0.02) / 0.78, 0.0, 1.0);
  float shaftW = mix(0.088, 0.068, smoothstep(0.0, 0.35, ht)) + 0.075 * smoothstep(0.50, 0.92, ht);
  float dxShaft = max(abs(uv.x - 0.37) - 0.39, 0.0);
  float dShaft = length(vec2(dxShaft, max(abs(uv.y) - shaftW * 0.62, 0.0))) - shaftW * 0.38;

  // 3) Rounded ornate teardrop finial at the tip of the handle (x = +0.73)
  vec2 fp = vec2((uv.x - 0.72) / 0.155, uv.y / 0.145);
  float dFinial = (length(fp) - 1.0) * 0.145;

  float dSpoon = sminS(dBowl, min(dShaft, dFinial), 0.06);
  float spoonA = fillw(dSpoon, 0.085);

  // Subtle concave bowl depression + polished outer rim mask
  float bowlDepth = clamp(-dBowl / 0.34, 0.0, 1.0);
  float rimSheen = smoothstep(0.0, 0.15, bowlDepth) * (1.0 - smoothstep(0.15, 0.36, bowlDepth));
  // Crisp curved upper-left specular highlight inside the bowl (shrinks as sheenLoss increases)
  float specKeep = clamp(1.0 - p_sheenLoss * 0.72 * p_creep, 0.22, 1.0);
  vec2 spP = vec2((uv.x + 0.44) / (0.24 * specKeep + 0.06), (uv.y - 0.14) / (0.085 * specKeep + 0.025));
  float bowlSpec = exp(-dot(spP, spP) * 1.4) * step(dBowl, -0.02);

  // Handle specular ridge running along the centre of the shaft
  float handleMask = smoothstep(-0.04, 0.08, uv.x);
  float handleSpec = exp(-pow(abs((uv.y - 0.025) / 0.04), 2.0)) * handleMask * (1.0 - 0.35 * p_dullness);

  // Spreading dull tarnish patches on the spoon bowl (1..5 organic blooms driven by patchCount & sheenLoss)
  float nPatch = clamp(floor(p_patchCount + 0.5), 1.0, 5.0);
  float spread = clamp(p_sheenLoss, 0.2, 0.98) * clamp(p_creep, 0.0, 1.0);
  // Subtle seamless breathing ripple around the creeping tarnish edge
  float phase = U * 6.2831853;
  float edgeRipple = 0.024 * sin(atan(uv.y, uv.x + 0.34) * 5.0 + phase) + 0.014 * cos(atan(uv.y, uv.x + 0.34) * 3.0 - phase);

  // Primary dull patch centred in the spoon bowl, widening toward the bright rim
  float rMain = (0.10 + 0.195 * spread) + edgeRipple;
  vec2 mp = vec2((uv.x + 0.35) / 1.18, uv.y / 0.94);
  float dPatch = length(mp) - rMain;

  // Satellite tarnish blooms placed around the bowl quadrants and spoon neck (activated cleanly for patchCount 2..5)
  float rSat = 0.08 + 0.125 * spread;
  float dP2 = length(vec2((uv.x + 0.56) / 1.05, (uv.y - 0.12) / 0.95)) - rSat;
  float dP3 = length(vec2((uv.x + 0.14) / 1.05, (uv.y + 0.11) / 0.95)) - rSat;
  float dP4 = length(vec2((uv.x + 0.51) / 1.05, (uv.y + 0.13) / 0.92)) - (rSat * 0.96);
  float dP5 = length(vec2((uv.x - 0.02) / 1.08, (uv.y - 0.02) / 0.92)) - (rSat * 0.92);

  dPatch = mix(dPatch, sminS(dPatch, dP2, 0.04), step(1.5, nPatch));
  dPatch = mix(dPatch, sminS(dPatch, dP3, 0.04), step(2.5, nPatch));
  dPatch = mix(dPatch, sminS(dPatch, dP4, 0.04), step(3.5, nPatch));
  dPatch = mix(dPatch, sminS(dPatch, dP5, 0.04), step(4.5, nPatch));

  // Also a smaller secondary blight smudge creeping onto the ornate handle finial
  float dFinPatch = length(vec2((uv.x - 0.71) / 1.1, uv.y / 0.95)) - (0.062 + 0.052 * spread);
  dPatch = min(dPatch, dFinPatch);

  // Confine tarnish cleanly inside the spoon silhouette so a thin bright rim always survives around the edge
  float innerLimit = dSpoon + mix(0.058, 0.024, spread);
  float dActivePatch = max(dPatch, innerLimit);

  float patchMask = fillw(dActivePatch, 0.075);
  // Eerie hex-corrosion rim glowing right along the spreading boundary of each dull patch
  float borderBand = exp(-pow(abs(dActivePatch / 0.042), 2.0)) * step(dSpoon, 0.0);

  // Polished silver body in crisp c1 (primary) with metallic shading
  float metalGrad = 0.84 + 0.18 * (1.0 - abs(uv.y) * 1.6) + 0.14 * rimSheen;
  vec3 silverCol = c1 * metalGrad;
  silverCol = mix(silverCol, mix(c1, vec3(1.0), 0.55), clamp(bowlSpec * 0.85 + handleSpec * 0.55, 0.0, 0.9));

  // Matte dull tarnish surface in rich c0 (secondary) scaled by dullness + organic cloudy oxide mottle
  float dull = clamp(p_dullness, 0.25, 1.0);
  float mottle = 0.88 + 0.10 * sin(uv.x * 24.0 + sin(uv.y * 19.0) * 1.6) * cos(uv.y * 22.0 - sin(uv.x * 17.0) * 1.5);
  vec3 tarnishCol = c0 * mix(0.95, 0.52, dull) * mottle;

  // Creeping iridescent hex corrosion rim in vibrant c2 (accent)
  vec3 hexEdgeCol = c2 * (1.02 + 0.22 * sin(phase));

  // Ornate engraved accent dot inside the handle finial
  float finialRing = exp(-pow(abs((length(fp) - 0.58) / 0.14), 2.0)) * step(0.55, uv.x);

  vec3 bodyCol = mix(silverCol, tarnishCol, patchMask * 0.94);
  bodyCol = mix(bodyCol, hexEdgeCol, clamp(borderBand * 0.88 + finialRing * 0.55, 0.0, 0.95));

  float edgeGuard = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float haloA = EDGE * (0.22 + 0.34 * spread) * halo(max(dActivePatch, 0.0), 0.15) * edgeGuard;
  float a = clamp(max(spoonA, haloA), 0.0, 1.0);
  if (a <= 0.001) return vec4(0.0);

  vec3 col = mix(c2, inked(bodyCol, dSpoon), clamp(spoonA / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});

export const hexMiasmaRing = defineShape({
  name: 'hex-miasma-ring',
  about:
    'A rotating notched apothecary curse seal framing a hexed object (c0 outer curse arcs, c1 inner hairline, c2 glowing hex notches).',
  params: {
    /** Ring radius in uv units. */
    radius: 0.72,
    /** Ring stroke thickness in uv units. */
    width: 0.07,
    /** Number of cursed notches around the seal (4..12). */
    notches: 6,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float nNotch = max(4.0, floor(p_notches + 0.5));
  float phase = U * 6.2831853;

  // Segmented outer hex ring with slow seamless rotation (crisp solid gaps in flat themes, soft bridges in glow themes)
  float dRing = abs(r - p_radius) - p_width * 0.5;
  float segWave = cos(ang * nNotch - phase);
  float gapCut = EDGE > 0.2 ? (0.28 + 0.72 * smoothstep(-0.35, -0.05, segWave)) : step(-0.22, segWave);
  float ringA = fillw(dRing, 0.08) * gapCut;

  // Small diamond curse barbs tucked along the outer edge of each arc
  float notchPeak = pow(max(0.0, segWave), 4.0);
  float dBarb = abs(r - (p_radius + p_width * 0.82)) - p_width * 0.55 * notchPeak;
  float barbA = fillw(dBarb, 0.08) * step(0.35, notchPeak);

  // Fine inner tracking circle (full opacity in flat themes so toon/pixel never ghost or dither)
  float dInner = abs(r - (p_radius - p_width * 1.45)) - p_width * 0.28;
  float innerA = fillw(dInner, 0.07) * (EDGE > 0.2 ? 0.78 : 1.0) * step(0.015, p_width);

  float solidA = max(max(ringA, barbA), innerA);
  float edgeGuard = 1.0 - smoothstep(0.84, 0.99, r);
  float haloA = EDGE * 0.42 * halo(max(dRing, 0.0), 0.16) * edgeGuard;
  float a = clamp(max(solidA, haloA), 0.0, 1.0);
  if (a <= 0.001) return vec4(0.0);

  vec3 baseCol = mix(c0 * 0.92, c2 * 1.08, clamp(notchPeak * 0.85 + barbA * 0.7, 0.0, 1.0));
  baseCol = mix(baseCol, c1 * 0.95, clamp(innerA * (1.0 - ringA), 0.0, 1.0));
  vec3 col = mix(c2, inked(baseCol, min(dRing, dBarb)), clamp(solidA / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});
