// Shapes for text.pickup-label: a growing tapered underline, a faceted rarity crest, and a pickup origin marker.
// Every shape uses smooth analytical SDFs, stays WGSL-safe, keeps flat themes solid (no soft halo when EDGE < 0.2),
// scales ink distance on thin features so toon outlines stay crisp without drowning interior colour, and keeps all
// glows strictly inside the quad.
import { defineShape } from '../core/define.ts';

/**
 * A sleek horizontal underline that grows outward from the centre beneath a rising pickup label.
 * c0 is the bar body; c1 is the subtle sheen highlight that glides across it once open.
 */
export const pickupUnderline = defineShape({
  name: 'pickup-underline',
  about: 'A tapered horizontal underline growing outward from centre beneath a pickup label, with a soft sheen.',
  thin: '',
  params: { span: 0.84, thick: 0.26, sheen: -1.5, sheenAmp: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float vis = step(0.04, p_span) * step(0.02, p_thick);
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float halfLen = max(p_span * ASPECT, 0.001);
  float along = clamp(abs(q.x) / halfLen, 0.0, 1.0);
  float taper = mix(1.0, 0.34, along * along);
  float hw = max(p_thick * taper, 0.72 * PIXEL);
  float capSpan = max(halfLen - hw, 0.0);
  vec2 delta = vec2(max(abs(q.x) - capSpan, 0.0), abs(q.y));
  float d = length(delta) - hw;
  float softGlow = smoothstep(0.2, 0.4, EDGE);
  float body = fillw(d, 0.52) * vis;
  float glowA = softGlow * 0.44 * halo(max(d, 0.0), p_thick * 1.45 + 0.09) * vis;
  float a = max(body, glowA);
  float wave = exp(-pow(abs((uv.x - p_sheen) * 4.0), 2.0)) * p_sheenAmp;
  vec3 col = mix(c0, c1, clamp(wave * (0.48 + 0.32 * softGlow), 0.0, 0.76));
  float inkD = d * max(2.2, 0.38 / max(hw, 0.01));
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * A faceted central rarity diamond and flanking pips riding on the midpoint of the pickup underline.
 * c0 is the emblem body; c1 is the inner facet highlight; c2 is the flanking pip tint.
 */
export const pickupCrest = defineShape({
  name: 'pickup-crest',
  about: 'A central faceted diamond crest with rarity-scaled flanking pips sitting on the pickup underline.',
  thin: '',
  params: { gem: 0.44, tier: 0, spread: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float vis = step(0.04, p_gem);
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  vec2 p = abs(q);
  float g = max(p_gem, 0.75 * PIXEL);
  float dMain = (p.x * 0.84 + p.y * 1.12) - g;
  float s1 = g * mix(0.5, 0.66, clamp(p_tier / 1.5, 0.0, 1.0));
  float pip1X = min(max(ASPECT * 0.38, g * 1.55), g * 1.8 + 0.32) * p_spread;
  float dPip1 = (abs(p.x - pip1X) * 0.9 + p.y * 1.1) - max(s1, 0.72 * PIXEL);
  float tier2 = smoothstep(1.15, 2.15, p_tier);
  float s2 = g * 0.52 * tier2;
  float pip2X = min(max(ASPECT * 0.68, g * 2.4), g * 3.05 + 0.62) * p_spread;
  float dPip2 = tier2 > 0.05 ? (abs(p.x - pip2X) * 0.9 + p.y * 1.1) - max(s2, 0.72 * PIXEL) : 10.0;
  float dPips = min(dPip1, dPip2);
  float dAll = min(dMain, dPips);
  float softGlow = smoothstep(0.2, 0.4, EDGE);
  float body = fillw(dAll, 0.5) * vis;
  float glowA = softGlow * 0.46 * halo(max(dAll, 0.0), g * 0.78 + 0.09) * vis;
  float a = max(body, glowA);
  float isMain = step(dMain, dPips);
  float facet = fillw(dMain + g * 0.48, 0.45);
  vec3 baseCol = mix(c2, c0, isMain);
  vec3 col = mix(baseCol, c1, facet * isMain * (0.42 + 0.28 * softGlow));
  float inkD = dAll * max(1.9, 0.28 / max(g, 0.02));
  return vec4(inked(col, inkD), a);
}`,
});

/**
 * A delicate faceted diamond ring and short vertical lift stem marking the exact pickup spot.
 * c0 is the expanding diamond ring; c1 is the four corner ticks and lift stem; c2 is the stem tip glint.
 */
export const pickupMarker = defineShape({
  name: 'pickup-marker',
  about: 'A small faceted diamond pulse and brief lift stem marking the spot an item was picked up from.',
  thin: '',
  params: { radius: 0.62, width: 0.16, stem: 0.48 },
  glsl: `vec4 shape(vec2 uv) {
  float visRing = step(0.02, p_width);
  float w = max(p_width * 0.5, 0.72 * PIXEL);
  vec2 p = abs(uv);
  float diam = p.x + p.y;
  float dRing = (abs(diam - p_radius) - w) * 0.70710678;
  float stemH = max(p_stem, 0.0);
  float visStem = step(0.04, stemH) * visRing;
  vec2 sp = vec2(0.0, clamp(uv.y, 0.0, stemH));
  float dStem = length(uv - sp) - max(w * 0.65, 0.72 * PIXEL);
  float dR = visRing > 0.5 ? dRing : 10.0;
  float dS = visStem > 0.5 ? dStem : 10.0;
  float dAll = min(dR, dS);
  float softGlow = smoothstep(0.2, 0.4, EDGE);
  float body = fillw(dAll, 0.48) * max(visRing, visStem);
  float glowA = softGlow * 0.42 * halo(max(dAll, 0.0), w * 1.85 + 0.08) * max(visRing, visStem);
  float a = max(body, glowA);
  float isStem = step(dS, dR);
  float nearCorner = (1.0 - smoothstep(0.04, 0.28, min(p.x, p.y)));
  vec3 ringCol = mix(c0, c1, nearCorner * 0.72);
  vec3 col = mix(ringCol, mix(c1, c2, clamp(uv.y / max(stemH, 0.01), 0.0, 1.0) * 0.5), isStem);
  float inkD = dAll * max(2.1, 0.28 / max(w, 0.01));
  return vec4(inked(col, inkD), a);
}`,
});
