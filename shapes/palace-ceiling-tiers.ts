// Bespoke shapes for light.palace-ceiling-tiers:
// 1. palaceTier: one octagonal coffered palace ceiling tier plate seen from below.
// 2. tierGlow: the luminous overlay that lights a tier's rim, coffers and field.
// 3. risingCrest: the upward-rising pointed wave of light that climbs from tier to tier.
// 4. apexCrown: the royal rosette and sunburst that opens at the top medallion.
import { defineShape } from '../core/define.ts';

const HELPERS = `
float pcW(float v) { return max(v, 0.35 * PIXEL); }
vec4 pcOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
/** Octagon inradius distance with side normals on the axes and diagonals. */
float pcOct(vec2 p, float r) {
  p = abs(p);
  return max(max(p.x, p.y), (p.x + p.y) * 0.70710678) - r;
}
/** Fold a point into one eighth of the octagon: q.x is octagon radius, q.y runs 0..0.414*q.x from side centre to corner. */
vec2 pcFold(vec2 uv) {
  vec2 p = abs(uv);
  if (p.y > p.x) p = p.yx;
  float a = atan(p.y, p.x);
  a = min(a, 0.78539816 - a);
  float r = length(uv);
  return r * vec2(cos(a), sin(a));
}
`;

export const palaceTier = defineShape({
  name: 'palace-tier',
  about:
    'An octagonal palace ceiling tier plate (c0 outer/body, c1 inner field, c2 carved trim) with a coffered rim band. ' +
    'p_band is the band share of the tier radius; p_coffers sets the carved panels per octagon side.',
  thin: '',
  params: { radius: 0.74, band: 0.17, coffers: 3, simple: 0 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float R = clamp(p_radius, 0.4, 0.9);
  float s = R / 0.74;
  float band = clamp(p_band, 0.06, 0.55) * R;
  float m = max(1.0, floor(p_coffers + 0.5));
  float simple = step(0.5, p_simple);
  vec2 q = pcFold(uv);
  float dOct = q.x - R;
  if (dOct > 0.03) return vec4(0.0);

  // Inner field: c1 brightening into c0 toward the carved rim, with one octagonal groove.
  float across = clamp(q.x / max(R - band, 1e-3), 0.0, 1.0);
  vec3 col = mix(c1, c0, across * 0.72);
  float groove = abs(q.x - (R - band) * 0.52) - pcW(0.011 * s);
  col = mix(col, c2, fillw(groove, 0.22) * 0.72 * (1.0 - simple));

  // Carved coffer band hugging the outer rim.
  float inBand = step(R - band, q.x);
  vec3 bandCol = mix(c0, c1, 0.26 - 0.14 * simple);

  float cellW = 0.41421356 * max(q.x, 1e-4) / m;
  float v = q.y / max(q.x, 1e-4) / 0.41421356;
  float cellF = fract(v * m);
  float pcx = q.x - (R - band * 0.5);
  float pcy = (cellF - 0.5) * cellW;

  // Recessed coffer panel with an inset border line.
  float dPan = max(abs(pcx) - band * 0.27, abs(pcy) - cellW * 0.29);
  bandCol = mix(bandCol, mix(c0, c1, 0.66), fillw(dPan, 0.34) * 0.92);
  float dPanLine = abs(dPan + 0.012 * s) - pcW(0.009 * s);
  bandCol = mix(bandCol, c2, fillw(dPanLine, 0.28) * 0.68 * (1.0 - simple));

  // Diamond boss at the centre of every coffer.
  float dw = max(min(band * 0.16, cellW * 0.23), 0.6 * PIXEL);
  float dDia = (abs(pcx) / (band * 0.16) + abs(pcy) / (cellW * 0.23) - 1.0) * dw;
  bandCol = mix(bandCol, c2, fillw(dDia, 0.24) * (1.0 - simple));

  // Ribs at the coffer edges and along both edges of the band; simplified flat styles keep just the dividers.
  float ribY = min(cellF, 1.0 - cellF) * cellW;
  float dRib = mix(min(ribY, min(q.x - (R - band), R - q.x)), ribY, simple) - pcW(0.011 * s);
  bandCol = mix(bandCol, mix(c2, c0, 0.3), fillw(dRib, 0.3) * 0.88);
  if (simple > 0.5) {
    float dInnerLine = abs(q.x - (R - band)) - pcW(0.01 * s);
    bandCol = mix(bandCol, c2, fillw(dInnerLine, 0.25) * 0.7);
  }

  // Bright outer rim trim.
  float dRimLine = abs(q.x - (R - 0.022 * s)) - pcW(0.014 * s);
  bandCol = mix(bandCol, c2, fillw(dRimLine, 0.3));
  col = mix(col, bandCol, inBand);

  float a = fill(dOct);
  return vec4(inked(col, dOct), a);
}`,
});

export const tierGlow = defineShape({
  name: 'tier-glow',
  about:
    'Light washing over one octagonal ceiling tier: bright carved rim, glowing coffers and a soft field pool (c0 hottest trim, ' +
    'c1 coffers, c2 wash). p_solid 1 draws crisp opaque bands for flat themes.',
  thin: '',
  params: { radius: 0.74, band: 0.17, coffers: 3, bloom: 0.7, solid: 0, glint: 1, phase: 0, simple: 0 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float R = clamp(p_radius, 0.4, 0.9);
  float s = R / 0.74;
  float band = clamp(p_band, 0.06, 0.55) * R;
  float m = max(1.0, floor(p_coffers + 0.5));
  float S = clamp(p_solid, 0.0, 1.0);
  float B = clamp(p_bloom, 0.1, 1.6);
  float simple = step(0.5, p_simple);
  vec2 q = pcFold(uv);
  float dOct = q.x - R;
  float ang = atan(uv.y, uv.x);
  float gleam = p_glint > 0.5 ? 0.74 + 0.26 * cos(ang * 4.0 - T * 1.7 + p_phase) : 0.88;

  float cellW = 0.41421356 * max(q.x, 1e-4) / m;
  float v = q.y / max(q.x, 1e-4) / 0.41421356;
  float cellF = fract(v * m);
  float pcx = q.x - (R - band * 0.5);
  float pcy = (cellF - 0.5) * cellW;
  float dPan = max(abs(pcx) - band * 0.27, abs(pcy) - cellW * 0.29);
  float dw = min(band * 0.16, cellW * 0.23);
  float dDia = (abs(pcx) / (band * 0.16) + abs(pcy) / (cellW * 0.23) - 1.0) * dw;
  float ribY = min(cellF, 1.0 - cellF) * cellW;
  float dBand = max(R - band - q.x, q.x - R);
  float dRib = max(min(ribY, min(q.x - (R - band), R - q.x)) - pcW(0.012 * s), dBand);

  vec4 col = vec4(0.0);

  if (S > 0.5) {
    // Flat themes: crisp opaque light bands and bright carved details laid over the tier plate,
    // leaving the plate's field and band base visible so the ceiling keeps its carved body.
    // Outer companion ring: the blocky echo of the glow halo.
    float Rg = R + (0.035 + 0.05 * B) * s;
    float dRing = abs(q.x - Rg) - pcW(0.026 * s);
    col = vec4(c1, fill(dRing) * 0.92);

    // Lit band base: the deep wash colour filling the carved band.
    col = pcOver(vec4(mix(c2, c1, 0.12 - 0.07 * simple), fill(dBand)), col);

    // Inner border of the glowing band.
    if (simple < 0.5) {
      float dInner = abs(q.x - (R - band)) - pcW(0.02 * s);
      col = pcOver(vec4(c1, fill(dInner) * 0.95), col);
    }

    // Lit coffer panels and bright ribs, studs and rim.
    col = pcOver(vec4(mix(c1, c0, 0.3 + 0.4 * gleam), fillw(dPan, 0.4)), col);
    if (simple < 0.5) {
      col = pcOver(vec4(c0, max(fillw(dRib, 0.28), fillw(dDia, 0.28))), col);
    }
    float dRim = abs(q.x - (R - 0.022 * s)) - pcW(0.02 * s);
    col = pcOver(vec4(c0, fill(dRim)), col);
    return col;
  }

  // Soft themes: warm halo outside the tier, luminous band and a subtle pool of light inside.
  float aura = halo(max(dOct, 0.0), (0.06 + 0.12 * B) * s);
  float auraA = EDGE * 0.7 * aura;
  col = vec4(mix(c2, c1, 0.5), auraA);

  // Soft pool over the inner field, letting the carved plate show through.
  float pool = clamp(1.0 - q.x / R, 0.0, 1.0);
  float poolA = fill(dOct) * pow(pool, 1.7) * 0.3 * (0.55 + 0.45 * gleam);
  col = pcOver(vec4(mix(c2, c1, pool * 0.5), poolA), col);

  // Glowing coffer band: wash with brighter panels.
  float bandA = fill(dBand) * (0.24 + 0.2 * gleam);
  col = pcOver(vec4(mix(c1, c2, 0.45), bandA), col);

  // Bright carved panels and ribs.
  float panA = fillw(dPan, 0.4) * (0.26 + 0.24 * gleam);
  float studA = max(fillw(dRib, 0.28), fillw(dDia, 0.28)) * 0.92;
  col = pcOver(vec4(mix(c1, c0, 0.35 + 0.3 * gleam), panA), col);
  col = pcOver(vec4(mix(c1, c0, 0.7 + 0.25 * gleam), studA), col);

  // Hot rim line with bloom around it.
  float rimCore = stroke(q.x - (R - 0.022 * s), pcW((0.018 + 0.008 * B) * s));
  float rimBloom = halo(abs(q.x - (R - 0.022 * s)), (0.045 + 0.075 * B) * s) * 0.42;
  col = pcOver(vec4(mix(c0, c1, 0.25), max(rimCore, rimBloom) * (0.72 + 0.28 * gleam)), col);

  // Keep the quad edge clean in soft themes.
  float edgeClip = 1.0 - smoothstep(0.97, 1.0, max(abs(uv.x), abs(uv.y)));
  col.a *= edgeClip;
  return col;
}`,
});

export const risingCrest = defineShape({
  name: 'rising-crest',
  about:
    'A wide upward-pointing chevron wave of light with a trailing glow below it (c0 leading edge, c1 body, c2 trail). ' +
    'p_solid 1 draws crisp double bands for flat themes.',
  thin: 'thick',
  params: { solid: 0, thick: 0.14, span: 0.78 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float th = clamp(p_thick, 0.04, 0.32);
  float span = clamp(p_span, 0.5, 0.82);
  float arc = 0.42 - 0.78 * pow(abs(uv.x), 1.2);
  float dy = uv.y - arc;
  float xm = abs(uv.x);
  float endCut = (xm - span) * 0.85;

  if (S > 0.5) {
    // Flat themes: a crisp main chevron with a second trailing band.
    float dMain = max(abs(dy) - th, endCut);
    float dTail = max(abs(dy + th * 2.6) - th * 0.55, endCut - 0.04);
    vec4 c = vec4(c1, fill(dTail));
    c = pcOver(vec4(c0, fill(dMain)), c);
    return c;
  }

  // Soft themes: a bright leading band with glow and a wide trailing wake below it.
  float dMain = max(abs(dy) - th, endCut);
  float lead = fillw(dMain, 0.35);
  float around = halo(max(abs(dy) - th, endCut), 0.14);
  float below = arc - uv.y;
  float wake = halo(max(below, 0.0), 0.48) * smoothstep(0.0, 0.08, below) * (1.0 - smoothstep(span - 0.16, span + 0.04, xm)) * 0.46;
  float core = halo(max(abs(dy), endCut), th * 0.55) * 0.9;
  vec4 col = vec4(c2, wake);
  col = pcOver(vec4(c1, clamp(around * 0.7 + lead * 0.6, 0.0, 1.0)), col);
  col = pcOver(vec4(c0, clamp(core + lead * 0.75, 0.0, 1.0)), col);
  return col;
}`,
});

export const apexCrown = defineShape({
  name: 'apex-crown',
  about:
    'A palace ceiling crown medallion: an octagonal rosette (c1 rim, c2 ring, c0 jewel) inside a sunburst of p_rays tapering ' +
    'rays (c1, bright c0 spines) that open with p_open. p_solid 1 draws crisp flat wedges.',
  thin: 'open',
  params: { rays: 12, open: 1, solid: 0, spin: 1, phase: 0 },
  glsl: `${HELPERS}
vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float open = clamp(p_open, 0.0, 1.0);
  float n = max(3.0, floor(p_rays + 0.5));
  float r = length(uv);
  float a = atan(uv.y, uv.x) + p_phase + (p_spin > 0.5 ? T * 0.32 : 0.0);
  float sector = 6.2831853 / n;
  float cellIdx = floor((a + sector * 0.5) / sector);
  float da = abs(mod(a + sector * 0.5, sector) - sector * 0.5);
  float alt = mod(cellIdx + 64.0, 2.0);
  float tip = mix(0.3, 0.94, open) * (0.7 + 0.3 * alt);
  float baseR = 0.17;
  float cross = r * sin(da);
  float taper = 1.0 - clamp((r - baseR) / max(tip - baseR, 1e-3), 0.0, 1.0);
  float rayW = 0.062 * (0.3 + 0.7 * taper);
  float dRay = max(abs(cross) - rayW, max(baseR - r, r - tip));
  float dSpine = max(abs(cross) - rayW * 0.32, max(baseR - r, r - tip));

  float dRos = pcOct(uv, 0.195);
  float dRim = abs(pcOct(uv, 0.195)) - pcW(0.024);
  float dRing2 = abs(pcOct(uv, 0.125)) - pcW(0.02);
  float dJewel = pcOct(uv, 0.078 * (0.7 + 0.3 * open));

  vec4 col = vec4(0.0);
  if (S > 0.5) {
    // Flat themes: crisp opaque rays, rosette disc, rings and jewel.
    col = pcOver(vec4(c1, fill(dRay)), col);
    col = pcOver(vec4(c0, fill(dSpine)), col);
    col = pcOver(vec4(c2, fill(dRos)), col);
    col = pcOver(vec4(c0, fill(dRim)), col);
    col = pcOver(vec4(c1, fill(dRing2)), col);
    col = pcOver(vec4(c0, fill(dJewel)), col);
    return col;
  }

  // Soft themes: halo behind the rosette, soft rays, crisp rosette and hot jewel.
  float glowA = EDGE * 0.85 * halo(max(dRos, 0.0), 0.32 + 0.26 * open) * 0.65;
  col = vec4(mix(c2, c1, 0.5), glowA);
  float rayA = fillw(dRay, 0.32) * (0.46 + 0.34 * taper) * (0.45 + 0.55 * open);
  col = pcOver(vec4(mix(c1, c0, 0.15 + 0.35 * taper), rayA), col);
  float spineA = fillw(dSpine, 0.26) * (0.72 + 0.26 * taper) * (0.4 + 0.6 * open);
  col = pcOver(vec4(c0, spineA), col);
  col = pcOver(vec4(mix(c1, c0, 0.35), fillw(dRos, 0.8) * 0.96), col);
  col = pcOver(vec4(c0, fillw(dRim, 0.3)), col);
  col = pcOver(vec4(mix(c1, c0, 0.55), fillw(dRing2, 0.3)), col);
  col = pcOver(vec4(c0, fillw(dJewel, 0.5)), col);
  return col;
}`,
});
