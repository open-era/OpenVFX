// Shapes for ambient.turndown-mint-fold ("Turndown Cart Brass Ring"):
// 1. carpetSeamStrip: woven carpet runner & brass transition strip catching a warm rolling wheel sheen.
// 2. turndownBrassRing: thinning brass ring of light spreading across the floor with warm specular lobes and inner sheen.
// 3. turndownWheelGlint: brief gliding brass caster glint crossing the seam at the ring's origin.
import { defineShape } from '../core/define.ts';

/**
 * Carpet threshold seam with a slender polished-brass divider bar across the floor.
 * Paint with color 'secondary' (woven carpet runner), color2 'primary' (brass strip), color3 'accent' (rolling contact sheen).
 * Stays cleanly inside |uv.x| <= 0.84, |uv.y| <= 0.84.
 */
export const carpetSeamStrip = defineShape({
  name: 'carpet-seam-strip',
  about: 'A carpet seam with a slender brass threshold strip that catches a warm rolling glint.',
  params: { pass: 0, glow: 1, phase: 0, px: 0 },
  glsl: `float sdBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  // Subtle tapered carpet threshold seam hugging the brass divider strip (|uv.y| <= 0.19)
  float endTaper = 1.0 - 0.35 * clamp((abs(uv.x) - 0.45) / 0.35, 0.0, 1.0);
  float dMat = sdBox(uv, vec2(0.78, 0.17 * endTaper), 0.045);
  float matMask = fillw(dMat, 0.35);
  if (matMask <= 0.002) return vec4(0.0);

  // Fine woven carpet cross-hatch texture
  float ph = fract(p_phase) * 8.0 + 4.0;
  float weave = 0.5 + 0.5 * sin(uv.x * 46.0 + ph) * sin(uv.y * 46.0 - ph);
  float carpetTone = mix(0.76 + 0.24 * weave, 0.84 + 0.16 * step(0.55, weave), cel);

  // Slender polished-brass threshold strip running horizontally across the seam + subtle brass seam rivets
  float dBrass = sdBox(uv, vec2(0.76, 0.045), 0.015);
  float brassMask = fillw(dBrass, 0.22);
  float rivetX = abs(fract((uv.x + 0.72) * 3.5) - 0.5) / 3.5;
  float rivet = fillw(length(vec2(rivetX, uv.y)) - 0.022, 0.18) * step(abs(uv.x), 0.68);

  // Gliding warm sheen travelling along the seam as the cart wheel crosses x = 0
  float sweepX = (p_pass - 0.5) * 1.35;
  float dx = (uv.x - sweepX) / 0.28;
  float dy = uv.y / 0.14;
  float contactGlint = exp(-(dx * dx + dy * dy)) * clamp(p_glow, 0.3, 2.0);
  float edgeTrim = exp(-pow(abs(abs(abs(uv.y) - 0.15 * endTaper) / mix(0.024, 0.014, cel)), 2.0)) * step(abs(uv.x), 0.74);

  // Soft themes: carpet mat fades gently toward its outer ends; flat themes: 100% solid inked carpet & brass strip
  float softFade = exp(-pow(abs(uv.x) / 0.62, 2.2)) * exp(-pow(abs(uv.y) / 0.15, 2.2));
  float a = mix(max(matMask * softFade * 0.76, brassMask * 0.9), matMask, cel);
  if (a <= 0.002) return vec4(0.0);

  // c0 = secondary (woven carpet), c1 = primary (brass threshold strip), c2 = accent (gliding contact sheen & rivets)
  vec3 carpetCol = c0 * carpetTone;
  vec3 brassCol = mix(c1 * 0.82, c2, clamp(contactGlint * 0.78 + rivet * 0.65, 0.0, 0.92));
  vec3 col = mix(carpetCol, brassCol, brassMask);
  col = mix(col, c2, clamp(edgeTrim * 0.42 + contactGlint * 0.48 * (1.0 - brassMask), 0.0, 0.85));
  col = inked(col, dMat);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

/**
 * Spreading brass floor ring that thins smoothly as it expands toward the foot of the bed.
 * Paint with color 'primary' (warm brass ring), color2 'secondary' (inner echo sheen), color3 'accent' (specular rim glints).
 * Stays cleanly inside length(uv) <= 0.86 so quad borders never clip.
 */
export const turndownBrassRing = defineShape({
  name: 'turndown-brass-ring',
  about: 'A warm brass ring of light spreading across the floor and thinning as it expands.',
  params: { radius: 0.3, width: 0.08, glow: 1, lobes: 6, phase: 0, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float w = clamp(p_width, 0.0, 0.24);
  if (w <= 0.002) return vec4(0.0);
  float r = length(uv);
  if (r > 0.88) return vec4(0.0);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float ph = fract(p_phase) * 6.2831853;
  float g = clamp(p_glow, 0.3, 2.0);
  float nLobes = clamp(floor(p_lobes + 0.5), 3.0, 10.0);
  float ang = atan(uv.y, uv.x + 1e-5);
  float shimmer = 0.5 + 0.5 * cos(ang * nLobes + ph + r * 3.5);

  float rad = clamp(p_radius, 0.04, 0.78);
  float dRing = r - rad;
  // Crisp brass ring core (guaranteed >= 1 art pixel in pixel themes when width > 0.006)
  float ringCore = stroke(dRing, max(w * 0.5, PIXEL * 0.75 * step(0.006, w)));
  // Delicate inner trailing brass band hugging just inside the expanding ring
  float innerRad = max(0.02, rad - w * 1.45);
  float dInner = r - innerRad;
  float innerBand = stroke(dInner, max(w * 0.24, PIXEL * 0.6 * step(0.01, w))) * step(0.14, rad);

  // Soft themes: warm floor-bounce glow around & softly trailing inside the expanding brass ring; flat themes: 100% solid rings
  float softHalo = halo(abs(dRing), max(w * (1.85 + 0.55 * g), 0.03)) * (0.5 + 0.28 * shimmer) * clamp(g * 0.8, 0.3, 1.18);
  float innerWash = halo(max(rad - r, 0.0), max(rad * 0.42, 0.08)) * step(r, rad) * 0.22 * clamp(g * 0.7, 0.25, 1.0) * smoothstep(0.0, 0.06, w);
  float borderGuard = 1.0 - smoothstep(0.76, 0.86, r);
  float softA = max(max(ringCore, innerBand * 0.72), max(softHalo, innerWash)) * borderGuard;
  float flatA = max(ringCore, innerBand) * step(r, 0.84);
  float a = clamp(mix(softA, flatA, cel), 0.0, 1.0);
  if (a <= 0.002) return vec4(0.0);

  // c0 = primary (main brass ring), c1 = secondary (inner trailing ripple & outer warmth), c2 = accent (specular rim glints)
  float glAmt = mix(shimmer * 0.72 * clamp(g * 0.75, 0.3, 1.0), step(0.55, shimmer) * 0.8, cel);
  vec3 mainCol = mix(c0, c2, glAmt);
  vec3 col = mix(c1, mainCol, clamp(ringCore + softHalo * 0.65, 0.0, 1.0));
  if (cel > 0.5 && innerBand > ringCore) col = c1;
  return vec4(col, a);
}`,
});

/**
 * Brief gliding brass caster-wheel glint crossing the carpet seam at the origin of the ring.
 * Paint with color 'accent', color2 'core', color3 'primary'.
 * Stays cleanly inside |uv| <= 0.84.
 */
export const turndownWheelGlint = defineShape({
  name: 'turndown-wheel-glint',
  about: 'A crisp gliding brass wheel glint and star sparkle at the carpet seam crossing.',
  params: { open: 1, glow: 1, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= 0.004 || length(uv) > 0.84) return vec4(0.0);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float g = clamp(p_glow, 0.3, 2.0);
  vec2 aq = abs(uv);

  // Sleek brass caster-wheel glint + crisp 4-point brass star highlight
  float rDisc = 0.165 * op;
  float dDisc = length(vec2(uv.x * 0.88, uv.y * 1.45)) - rDisc;
  float discMask = fillw(dDisc, 0.24);

  float starLen = (0.52 + 0.14 * g) * op;
  float rayX = max(aq.x - starLen, aq.y - max(0.032 * op * (1.0 - aq.x / max(starLen, 0.05)), 0.007));
  float rayY = max(aq.y - starLen * 0.78, aq.x - max(0.028 * op * (1.0 - aq.y / max(starLen * 0.78, 0.05)), 0.007));
  float dStar = min(rayX, rayY);
  float starMask = fillw(dStar, 0.22);

  float softGlow = mix(halo(length(uv), 0.68 * op) * 0.62, 0.0, cel);
  float a = clamp(max(max(discMask, starMask), softGlow), 0.0, 1.0);
  if (a <= 0.002) return vec4(0.0);

  vec3 col = mix(c2, c0, clamp(max(starMask, discMask) * 0.9, 0.0, 1.0));
  col = mix(col, c1, clamp(discMask * 0.75 + starMask * 0.35, 0.0, 1.0));
  return vec4(col, a);
}`,
});
