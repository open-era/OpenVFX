// Custom shapes for ice.cage-roof-slam: the overhead ice roof slab with frozen teeth along its underside, and the
// cage of ice pillars, bars and frozen base it drops onto. Both read as solid ice in every theme: an inked
// silhouette filled with faceted colour roles, no literal colours, GLSL ES 3.00 and WGSL-portable.
import { defineShape } from '../core/index.ts';

/**
 * Beveled overhead slab of blue ice: broad diagonal facets (c0 body, c1 shade), a pale snow bevel and side
 * rims (c2), a row of pointed frost teeth along its underside, cracks that spread as it breaks up (crack), and a
 * cold seam glow along the bite edge when it seals shut (seal).
 * c0: main ice slab face (primary), c1: shaded facets and tooth shadows (secondary), c2: bright bevel, tooth
 * tips, cracks and seam glow (core or accent).
 */
export const iceRoofSlab = defineShape({
  name: 'ice-cage-roof-slab',
  about: 'A beveled slab of ice with frost teeth along its underside, bright bevel and spreading cracks.',
  thin: '',
  params: {
    /** Crack progress across the slab, 0 intact to 1 about to shatter. */
    crack: 0,
    /** Cold glow along the underside seam as the roof seals, 0 to 1. */
    seal: 0,
    /** Number of underside teeth (rounded, at least 1). */
    teeth: 5,
  },
  glsl: `
float slabBox(vec2 p, vec2 b) {
  vec2 q = abs(p) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}
vec4 shape(vec2 uv) {
  if (abs(uv.x) > 1.0 || abs(uv.y) > 1.0) return vec4(0.0);
  float seed = floor(PLAY * 53.0 + 1.0);
  // Beveled slab body: spans x -0.90..0.90, y -0.42..0.76 in quad units.
  float dB = slabBox(uv - vec2(0.0, 0.17), vec2(0.82, 0.51)) - 0.08;
  // Row of pointed frost teeth hanging from the underside edge.
  float botY = -0.42;
  float nx = clamp((uv.x + 0.86) / 1.72, 0.0, 0.999);
  float n = max(floor(p_teeth + 0.5), 1.0);
  float cellF = nx * n;
  float cell = floor(cellF);
  float frac = fract(cellF);
  float prof = abs(frac - 0.5) * 2.0;
  float len = 0.24 + 0.18 * hash21(vec2(cell + 2.0, seed));
  float toothY = botY - len * pow(max(0.0, 1.0 - prof * prof), 0.56);
  float dT = max(max(abs(uv.x) - 0.84, uv.y - botY), toothY - uv.y);
  float d = min(dB, dT);
  float a = fill(d);
  if (a <= 0.003) return vec4(0.0);

  // Broad diagonal ice facets.
  float diag = uv.x * 0.78 + uv.y * 0.62;
  float f1 = 0.5 + 0.5 * sin(diag * 8.5 + seed * 1.7);
  float f2 = 0.5 + 0.5 * sin(uv.x * 7.0 - uv.y * 11.0 + seed * 0.9);
  vec3 col = mix(c1, c0, smoothstep(0.22, 0.68, 0.55 * f1 + 0.45 * f2 + 0.10));
  // Pale snow bevel along the top edge and bright side rims.
  float cap = smoothstep(0.56, 0.71, uv.y) * (0.55 + 0.45 * sin(uv.x * 10.0 + seed * 2.3));
  col = mix(col, c2, clamp(cap, 0.0, 1.0) * 0.85);
  float sideRim = smoothstep(0.72, 0.89, abs(uv.x)) * smoothstep(-0.36, -0.08, uv.y);
  col = mix(col, c2, sideRim * 0.55);
  // Teeth: darker fracture faces with pale frost tips.
  float bodyMask = fillw(dB, 0.6);
  float tip = 1.0 - smoothstep(toothY, toothY + 0.15, uv.y);
  vec3 toothCol = mix(c1, c0, 0.30 + 0.35 * f2);
  toothCol = mix(toothCol, c2, tip * 0.82);
  col = mix(col, toothCol, 1.0 - bodyMask);
  // Cracks spreading through the slab as it gives way.
  float ck = clamp(p_crack, 0.0, 1.0);
  float zig1 = 0.20 - 0.78 * uv.x + 0.07 * sin(uv.x * 15.0 + seed);
  float zig2 = -0.12 + 0.86 * uv.x + 0.06 * sin(uv.x * 12.0 - seed * 2.0);
  float zig3 = abs(uv.x - 0.14 * sin(uv.y * 13.0 + seed)) - 0.02;
  float cDist = min(min(abs(uv.y - zig1), abs(uv.y - zig2)), abs(zig3)) * 0.72;
  float cw = 0.012 + 0.045 * ck;
  float cMask = (1.0 - smoothstep(cw * 0.35, cw, cDist)) * smoothstep(0.03, 0.22, ck);
  col = mix(col, c2, cMask * 0.92);
  // Cold seam glow along the lower bite edge when the roof seats.
  float sk = clamp(p_seal, 0.0, 1.0);
  float seam = (1.0 - smoothstep(0.0, 0.16, abs(uv.y - botY))) * (1.0 - smoothstep(0.76, 0.90, abs(uv.x)));
  col = mix(col, c2, clamp(seam * sk, 0.0, 1.0));
  return vec4(inked(col, d), a);
}`,
});

/**
 * Ice cage around the target: two thick outer ice pillars, three thinner inner bars and a frozen base mound, all
 * rising from the ground to the roof line. Cracks spread through them as the cage gives way (crack).
 * c0: pillar bodies and lit facets (primary), c1: inner bars, shaded pillar sides and frozen base (secondary),
 * c2: frost rims, bar edges, base crest and cracks (accent).
 */
export const iceCageWalls = defineShape({
  name: 'ice-cage-walls',
  about: 'Two thick ice pillars and three thinner bars rising from a frozen base mound to form a cage.',
  thin: '',
  params: {
    /** Half-width of the cage in quad-height units (width of cage divided by quad half-height). */
    px: 1.0,
    /** Half-width of an outer pillar in quad-height units. */
    barHalf: 0.12,
    /** Crack progress through the pillars and bars, 0 intact to 1 about to shatter. */
    crack: 0,
  },
  glsl: `
float pillarShape(vec2 q, float cx, float hw, float top, float bot, float s) {
  float jag = 0.014 * sin(q.y * 17.0 + s) + 0.009 * sin(q.y * 33.0 - s * 2.0);
  float u = abs((q.x - cx) / max(hw, 0.001));
  float topEdge = top - 0.05 * u * u;
  float dx = abs(q.x - cx) - (hw + jag);
  float dy = max(bot - q.y, q.y - topEdge);
  return max(dx, dy);
}
float barShape(vec2 q, float cx, float hw, float top, float bot, float s) {
  float jag = 0.008 * sin(q.y * 23.0 + s);
  float dx = abs(q.x - cx) - (hw + jag);
  float dy = max(bot - q.y, q.y - top);
  return max(dx, dy);
}
vec4 shape(vec2 uv) {
  if (abs(uv.x) > 1.0 || abs(uv.y) > 1.0) return vec4(0.0);
  float seed = floor(PLAY * 47.0 + 1.0);
  float x = uv.x * ASPECT;
  float y = uv.y;
  float px = max(p_px, 0.05);
  float bh = max(p_barHalf, 0.01);
  float dL = pillarShape(vec2(x, y), -px + bh, bh, 0.98, -0.96, seed + 1.0);
  float dR = pillarShape(vec2(x, y), px - bh, bh, 0.98, -0.96, seed + 4.0);
  float dPil = min(dL, dR);
  float ix = 0.40 * px;
  float ibh = bh * 0.42;
  float dB1 = barShape(vec2(x, y), -ix, ibh, 0.94, -0.92, seed + 7.0);
  float dB2 = barShape(vec2(x, y), 0.0, ibh, 0.97, -0.92, seed + 9.0);
  float dB3 = barShape(vec2(x, y), ix, ibh, 0.94, -0.92, seed + 11.0);
  float dBar = min(dB1, min(dB2, dB3));
  float baseHalf = px + bh * 0.55;
  float baseTop = -0.82 + 0.055 * sin(x * 7.5 + seed) + 0.045 * sin(x * 13.0 - seed * 2.0);
  float dBase = max(max(abs(x) - baseHalf, y - baseTop), -0.99 - y);
  float d = min(dPil, min(dBar, dBase));
  float a = fill(d);
  if (a <= 0.003) return vec4(0.0);

  float ck = clamp(p_crack, 0.0, 1.0);
  float cw = 0.012 + 0.030 * ck;
  float crackOn = smoothstep(0.03, 0.22, ck);

  // Frozen base mound: shaded secondary body with a pale crest.
  vec3 baseCol = mix(c1, c0, smoothstep(baseTop - 0.10, baseTop, y));
  baseCol = mix(baseCol, c2, smoothstep(baseTop - 0.035, baseTop + 0.01, y) * 0.72);

  // Inner bars: thin bars in secondary with a lit facet and pale tip.
  float bx = abs(x) > 0.2 * px ? sign(x) * ix : 0.0;
  float lbx = (x - bx) / max(ibh, 0.001);
  float barFacet = 0.5 + 0.5 * sin(y * 9.0 + seed + x * 6.0);
  vec3 barCol = mix(c1, c0, 0.42 + 0.40 * barFacet);
  barCol = mix(barCol, c2, smoothstep(0.50, 0.96, lbx) * 0.58);
  float barCrack = (1.0 - smoothstep(cw * 0.35, cw, abs(lbx - 0.20 * sin(y * 11.0 + seed)) * ibh)) * crackOn;
  barCol = mix(barCol, c2, barCrack * 0.9);

  // Outer pillars: broad faceted columns, shaded right side, pale rim and frost on the upper shoulder.
  float sgn = x < 0.0 ? -1.0 : 1.0;
  float cx = sgn * (px - bh);
  float lx = (x - cx) / max(bh, 0.001);
  float facet = 0.5 + 0.5 * sin(y * 8.5 + lx * 2.6 + seed * 1.3);
  float shade = clamp(0.62 + 0.30 * (facet - 0.5) * 2.0 + 0.18 * lx, 0.0, 1.0);
  vec3 pilCol = mix(c1, c0, smoothstep(0.05, 0.60, shade));
  float rim = smoothstep(0.66, 0.97, abs(lx));
  pilCol = mix(pilCol, c2, rim * 0.68 * smoothstep(0.06, 0.62, shade));
  float frostTip = smoothstep(0.50, 0.95, y) * (0.5 + 0.5 * sin(lx * 9.0 + y * 5.0 + seed));
  pilCol = mix(pilCol, c2, frostTip * 0.46);
  float pilCrack = (1.0 - smoothstep(cw * 0.35, cw, abs(lx - 0.20 * sin(y * 9.0 + seed + sgn)) * bh)) * crackOn;
  pilCol = mix(pilCol, c2, pilCrack * 0.9);

  vec3 col = baseCol;
  col = mix(col, barCol, fillw(dBar, 0.4));
  col = mix(col, pilCol, fillw(dPil, 0.5));
  return vec4(inked(col, d), a);
}`,
});
