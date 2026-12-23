// Shapes for portal.chord-keyed-gate ("Tarn Keyed Gate Panel Slide"):
// 1. chordGatePanel: tall carved bronze mountain-gate panel with beveled moulding, harmonic grooves, chord sigil & glowing seam edge.
// 2. chordPortalAperture: tall vaulted stone doorway threshold & harmonic seam rift revealed between parting panels.
// 3. chordGlyphRing: resonant circular chord-lock sigil ring with radial note ticks lighting up as the gate unlocks.
import { defineShape } from '../core/define.ts';

/**
 * Tall carved bronze gate panel that grinds sideways along a mountain-gate track.
 * `p_side` (-1 left panel, +1 right panel) puts the glowing vertical seam on the parting inner edge!
 * Paint with color 'secondary' (bronze stone panel face), color2 'primary' (luminous seam line & beveled trim),
 * color3 'accent' (carved chord sigil & harmonic tuning bars).
 * Stays strictly inside |uv.x| <= 0.84, |uv.y| <= 0.84.
 */
export const chordGatePanel = defineShape({
  name: 'chord-gate-panel',
  about: 'A tall carved bronze gate panel with beveled stone trim, harmonic tuning bars and a glowing parting seam edge.',
  params: { seamGlow: 1, lockLit: 0, side: -1, phase: 0, px: 0 },
  glsl: `float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  if (abs(uv.x) > 0.86 || abs(uv.y) > 0.86) return vec4(0.0);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float sg = clamp(p_seamGlow, 0.35, 1.9);
  float lit = clamp(p_lockLit, 0.0, 1.0);
  float sgn = p_side >= 0.0 ? 1.0 : -1.0;

  // Tall bronze slab sits cleanly inside [-0.56, +0.56] x [-0.78, +0.78]
  float dSlab = sdBox(uv, vec2(0.56, 0.78), 0.045);
  float slabMask = fillw(dSlab, 0.32);

  // Recessed inner bevel panel frame
  float dInset = sdBox(uv, vec2(0.42, 0.64), 0.025);
  float bevelW = max(mix(0.022, 0.030, cel), PIXEL * 0.75);
  float insetLine = (1.0 - smoothstep(bevelW * 0.35, bevelW * 1.15, abs(dInset))) * slabMask;

  // Three horizontal harmonic tuning bars carved across the bronze face
  float bar1 = abs(uv.y - 0.38);
  float bar2 = abs(uv.y);
  float bar3 = abs(uv.y + 0.38);
  float barDist = min(bar1, min(bar2, bar3));
  float barW = max(mix(0.024, 0.032, cel), PIXEL * 0.78);
  float bars = (1.0 - smoothstep(barW * 0.35, barW * 1.1, barDist)) * step(abs(uv.x), 0.36) * slabMask;

  // Carved diamond chord-note emblem near the panel heart
  float dSigil = abs(uv.x) * 1.35 + abs(uv.y) * 0.9 - 0.17;
  float sigilMask = fillw(dSigil, 0.24) * slabMask;
  float sigilRing = (1.0 - smoothstep(barW * 0.4, barW * 1.15, abs(dSigil))) * slabMask;

  // Inner parting edge sits at x = -sgn * 0.56 (so left panel's inner edge is +0.56, right panel's is -0.56)
  float innerX = -sgn * 0.56;
  float dSeam = abs(uv.x - innerX);
  float seamY = step(abs(uv.y), 0.76);
  float seamW = max(mix(0.032, 0.046, cel) * (0.72 + 0.38 * sg), PIXEL * 0.85);
  float seamCore = (1.0 - smoothstep(seamW * 0.3, seamW * 1.1, dSeam)) * seamY;
  float seamHalo = mix(halo(max(dSeam - seamW * 0.4, 0.0), 0.14 * sg) * seamY * 0.72, 0.0, cel);

  // Subtle cast-bronze texture in c0 (secondary)
  float grain = fbm(vec2(uv.x * 5.5 + 8.0 + fract(p_phase) * 4.0, uv.y * 5.5 + 6.0));
  float bronzeShade = mix(0.66 + 0.28 * grain, 0.78 + 0.16 * step(0.52, grain), cel);
  vec3 panelCol = c0 * bronzeShade;

  float quadGuard = (1.0 - smoothstep(0.75, 0.85, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.85, abs(uv.y)));
  float a = clamp(max(slabMask, max(seamCore, seamHalo)), 0.0, 1.0) * quadGuard;
  if (a <= 0.002) return vec4(0.0);

  // c0 = secondary (carved bronze slab), c1 = primary (glowing parting seam & bevel frame), c2 = accent (chord emblem & harmonic bars)
  vec3 col = mix(panelCol, c1, clamp(insetLine * 0.62 + seamCore * 0.96 + seamHalo * 0.75, 0.0, 1.0));
  col = mix(col, c2, clamp(bars * (0.65 + 0.32 * lit) + sigilMask * (0.58 + 0.38 * lit) + sigilRing * 0.9, 0.0, 1.0));
  if (slabMask > 0.42) col = inked(col, dSlab);
  return vec4(col, a);
}`,
});

/**
 * Tall vaulted mountain-gate portal threshold & glowing musical rift revealed as the panels part.
 * Paint with color 'primary' (luminous doorway light), color2 'accent' (harmonic resonance ribs & lintel light),
 * color3 'secondary' (carved stone threshold frame).
 * Stays strictly inside |uv.x| <= 0.84, |uv.y| <= 0.84.
 */
export const chordPortalAperture = defineShape({
  name: 'chord-portal-aperture',
  about: 'A tall vaulted mountain-gate doorway glowing with vertical harmonic light between parting bronze panels.',
  params: { open: 0.4, seamGlow: 1, phase: 0, px: 0 },
  glsl: `float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.02, 1.0);
  if (abs(uv.x) > 0.86 || abs(uv.y) > 0.86) return vec4(0.0);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float sg = clamp(p_seamGlow, 0.35, 1.9);

  // Widening luminous vertical doorway slot with a slight vaulted mountain-gate arch at the top
  float halfW = mix(0.06, 0.56, op);
  float topArch = 0.70 - 0.14 * (uv.x * uv.x) / max(halfW * halfW, 0.08) * step(0.15, uv.y);
  float dSlot = sdBox(vec2(uv.x, uv.y - 0.02), vec2(halfW, clamp(topArch, 0.52, 0.72)), 0.05);
  float slotMask = fillw(dSlot, 0.30);

  // Outer carved mountain-gate stone threshold lintel & horizontal sliding track grooves at top and bottom
  float dArch = sdBox(uv, vec2(halfW + 0.12, 0.78), 0.055);
  float frameBand = fillw(dArch, 0.28) * (1.0 - slotMask);
  float trackW = max(mix(0.024, 0.032, cel), PIXEL * 0.78);
  float topTrack = (1.0 - smoothstep(trackW * 0.35, trackW * 1.15, abs(uv.y - 0.74))) * step(abs(uv.x), 0.80);
  float botTrack = (1.0 - smoothstep(trackW * 0.35, trackW * 1.15, abs(uv.y + 0.74))) * step(abs(uv.x), 0.80);
  float tracks = max(topTrack, botTrack);

  // Vertical harmonic chord waves shimmering inside the open passage
  float chordWave = 0.5 + 0.5 * sin(uv.y * 16.0 - p_phase * 6.2831853 * 2.0);
  float centerBeam = exp(-pow(abs(uv.x) / max(halfW * 0.48, 0.05), 2.0)) * slotMask;
  float edgeGlow = exp(-pow(abs(abs(dSlot) / mix(0.09 * sg, 0.04, cel)), 2.0));
  float softHalo = mix(halo(max(dSlot, 0.0), 0.18 * sg) * 0.55, 0.0, cel);

  float quadGuard = (1.0 - smoothstep(0.76, 0.85, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.85, abs(uv.y)));
  float a = clamp(max(max(slotMask, max(frameBand, tracks)), softHalo), 0.0, 1.0) * quadGuard;
  if (a <= 0.002) return vec4(0.0);

  // c2 = secondary (carved lintel & track grooves), c0 = primary (radiant doorway core), c1 = accent (harmonic wave & rim)
  vec3 slotCol = mix(c0 * 0.80, c1, clamp(chordWave * 0.42 + edgeGlow * 0.52, 0.0, 0.90));
  slotCol = mix(slotCol, min(c0 * 1.35 + c1 * 0.25, vec3(1.0)), centerBeam * mix(0.62, 0.32, cel));
  vec3 col = mix(c2 * 0.76, slotCol, clamp(slotMask + softHalo * 0.6, 0.0, 1.0));
  col = mix(col, c1, clamp(tracks * 0.75 * (1.0 - slotMask), 0.0, 0.85));
  if (frameBand > 0.4) col = inked(col, dArch);
  return vec4(col, a);
}`,
});

/**
 * Resonant circular chord-lock glyph halo with 8 radial tuning ticks (branchless 8-step loop).
 * Paint with color 'accent' (outer chord ring & radial ticks), color2 'primary' (inner resonant ring),
 * color3 'secondary' (subtle harmonic arc highlight).
 * Stays strictly inside |uv| <= 0.84.
 */
export const chordGlyphRing = defineShape({
  name: 'chord-glyph-ring',
  about: 'A circular music-lock glyph ring with radial harmonic tuning ticks that lights up when a chord unlocks a gate.',
  params: { prog: 1, seamGlow: 1, rotPhase: 0, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float pr = clamp(p_prog, 0.0, 1.0);
  float r = length(uv);
  if (pr <= 0.005 || r > 0.86) return vec4(0.0);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float sg = clamp(p_seamGlow, 0.35, 1.9);

  float outerR = mix(0.26, 0.70, pr);
  float innerR = outerR * 0.68;
  float ringW = max(mix(0.030, 0.050, cel) * (0.76 + 0.32 * sg), PIXEL * 0.9);

  float dOuter = abs(r - outerR) - ringW;
  float dInner = abs(r - innerR) - ringW * 0.72;
  float outerMask = fillw(dOuter, 0.26);
  float innerMask = fillw(dInner, 0.26);

  // 8 radial musical tuning ticks spanning between innerR and outerR (no break/continue, exactly 8 steps)
  float ang = atan(uv.y, uv.x) + p_rotPhase * 6.2831853;
  float tickMask = 0.0;
  float rBand = step(innerR - ringW, r) * step(r, outerR + ringW * 1.4);
  for (int i = 0; i < 8; i++) {
    float ta = float(i) * 0.78539816;
    float diff = abs(atan(sin(ang - ta), cos(ang - ta)));
    float arcD = diff * max(r, 0.1);
    float tw = max(mix(0.026, 0.042, cel), PIXEL * 0.85);
    float litStep = smoothstep(float(i) * 0.09, float(i) * 0.09 + 0.14, pr);
    tickMask = max(tickMask, (1.0 - smoothstep(tw * 0.35, tw * 1.1, arcD)) * rBand * litStep);
  }

  float softGlow = mix(halo(max(min(dOuter, dInner), 0.0), 0.13 * sg) * 0.6, 0.0, cel);
  float quadGuard = 1.0 - smoothstep(0.76, 0.85, r);
  float a = clamp(max(max(outerMask, innerMask), max(tickMask, softGlow)), 0.0, 1.0) * quadGuard;
  if (a <= 0.002) return vec4(0.0);

  // Keep energy glyph crisp & bright in cel/pixel without dark ink eating the thin rings
  vec3 col = mix(c1, c0, clamp(outerMask * 0.86 + tickMask * 0.94, 0.0, 1.0));
  col = mix(col, c2, clamp(softGlow * 0.45, 0.0, 0.5));
  return vec4(col, a);
}`,
});
