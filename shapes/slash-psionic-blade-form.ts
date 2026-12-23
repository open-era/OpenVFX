// Custom shapes for slash.psionic-blade-form: the glowing psychic palm coal, the condensing crystalline psionic blade,
// and the crisp ignition star-ring at the emitter. All geometry stays well inside the quad borders so glow halos never
// clip, and flat themes (EDGE <= 0.2 or pixel) draw solid cel-shaded bands with clean outlines instead of grey fades.
import { defineShape } from '../core/define.ts';

/**
 * The glowing psychic coal and tightening swirl-sigil in the caster's palm.
 * Paint with color 'primary', color2 'secondary', color3 'accent'.
 */
export const psionicPalmCoal = defineShape({
  name: 'psionic-palm-coal',
  about: 'A glowing psionic coal surrounded by a tightening diamond sigil ring that condenses in the palm.',
  params: { charge: 0.5, ring: 0.5, spin: 0, pulse: 1, glowAmt: 1, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ch = clamp(p_charge, 0.0, 1.0);
  if (ch <= 0.02) return vec4(c0, 0.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float r = length(uv);
  if (r > 0.94) return vec4(c0, 0.0);

  // Rotating diamond-octagram sigil ring that tightens inward ONLY during gathering (p_ring 0..1) and vanishes on ignition.
  float rg = clamp(p_ring, 0.0, 1.0);
  float ringEnv = smoothstep(0.05, 0.22, rg) * (1.0 - smoothstep(0.92, 1.0, rg));
  float ringR = mix(0.72, 0.24, rg);
  float ringW = mix(0.085, 0.055, rg) * ringEnv * (hard > 0.5 ? 1.25 : 1.0);
  vec2 rq = rot2(p_spin) * uv;
  float ang = atan(rq.y, rq.x + 1e-5);
  float facet = 1.0 + 0.12 * cos(ang * 4.0);
  float dRing = abs(r * facet - ringR) - ringW * 0.5;
  float ringFill = ringW > 0.018 ? mix(fillw(dRing, 0.32), step(dRing, 0.0), hard) : 0.0;

  // Central glowing coal core that swells and intensifies as motes gather.
  float coreR = (0.12 + 0.28 * ch) * (0.94 + 0.06 * p_pulse);
  float coalFacet = 1.0 - 0.10 * cos(ang * 4.0 + 0.785);
  float dCoal = r * coalFacet - coreR;
  float coalFill = mix(fillw(dCoal, 0.42), step(dCoal, 0.0), hard);

  // Inner bright ember heart.
  float heartR = coreR * 0.54;
  float dHeart = r - heartR;
  float heartFill = mix(fillw(dHeart, 0.35), step(dHeart, 0.0), hard);

  // Soft themes get a luminous coal aura tightly bounded inside r <= 0.90; flat themes stay crisp & solid.
  float aura = (1.0 - cel) * halo(max(dCoal, 0.0), max(0.05, 0.86 - coreR)) * 0.62 * ch * clamp(p_glowAmt, 0.2, 1.6);
  float ringGlow = (1.0 - cel) * halo(max(dRing, 0.0), 0.16) * 0.48 * ch * ringEnv;

  float solidMask = max(coalFill, ringFill);
  float a = clamp(max(solidMask, max(aura, ringGlow)), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  // Colouring: outer aura & sigil ring in c1 (secondary), coal body in c0 (primary), inner heart in c2 (accent).
  vec3 col = c1;
  col = mix(col, c0, clamp(coalFill + aura * 0.5, 0.0, 1.0));
  col = mix(col, c1, ringFill * (1.0 - coalFill) * 0.9);
  col = mix(col, c2, clamp(heartFill * 0.92 + ringFill * 0.25, 0.0, 1.0));
  // Ink outline on the solid coal body only (never on the thin sigil ring).
  if (uStyle.z > 0.0 && coalFill > 0.05) {
    col = inked(col, dCoal);
  }
  return vec4(col, a);
}`,
});

/**
 * The condensed crystalline psionic blade erupting along +x from the palm (uv.x = -0.84) to the tip (uv.x = +0.86).
 * Paint with color 'primary', color2 'secondary', color3 'accent'.
 */
export const psionicBlade = defineShape({
  name: 'psionic-blade',
  about: 'A razor-sharp faceted psionic energy blade extending from the palm along +x with a bright spine and hum veins.',
  params: { extend: 1, thin: 1, shimmer: 0, edgeHard: 1, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ext = clamp(p_extend, 0.0, 1.0);
  float th = clamp(p_thin, 0.0, 1.0);
  if (ext <= 0.02 || th <= 0.04) return vec4(c0, 0.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));

  // As thin drops below 0.35, also draw the blade tip cleanly forward/inward so pixel mode leaves no thin full-length stick.
  float fadeLen = mix(0.32, 1.0, smoothstep(0.04, 0.42, th));
  float x0 = -0.84;
  float len = max(1.70 * ext * fadeLen, 0.06);
  float s = (uv.x - x0) / len;
  if (s < -0.08 || s > 1.08) return vec4(c0, 0.0);

  // Faceted psi-blade width profile along s (0 at palm hilt, 1 at needle tip):
  // swells rapidly out of the palm into a sharp swept cross-guard shoulder at s = 0.20, then tapers to a crystalline point.
  float sc = clamp(s, 0.0, 1.0);
  float rise = smoothstep(0.0, 0.20, sc);
  float guardBoost = 0.16 * exp(-pow(abs((sc - 0.17) / 0.075), 2.0));
  float taper = pow(max(0.0, 1.0 - max(0.0, (sc - 0.16) / 0.84)), 0.72);
  // Subtle harmonic hum flutter along the cutting edge.
  float hum = 1.0 + 0.05 * sin(sc * 18.0 - p_shimmer * 12.0 + PLAY * 6.2831853) * sin(sc * 3.14159265);
  float halfW = 0.64 * th * ((0.16 + 0.84 * rise) * taper + guardBoost) * hum;
  // In pixel themes, cleanly cut off sub-pixel slivers instead of clamping up to a 1-pixel stick.
  if (hard > 0.5 && halfW < PIXEL * 0.55) return vec4(c0, 0.0);

  float dY = abs(uv.y) - halfW;
  float dX = max(x0 - uv.x, uv.x - (x0 + len));
  float dBlade = max(dY, dX);

  float bodyMask = mix(fillw(dBlade, 0.26), step(dBlade, 0.0), hard);

  // Outer cutting bevel (secondary c1), main crystalline blade body (primary c0), razor energy spine (accent c2).
  float across = abs(uv.y) / max(halfW, 0.001);
  float bevelMask = mix(smoothstep(0.42, 0.80, across), step(0.56, across), cel);
  // Crisp psychic energy veins sliding smoothly toward the tip.
  float grain = 0.5 + 0.5 * sin(sc * 20.0 - p_shimmer * 14.0 + across * 4.5 + PLAY * 6.2831853);
  float spineHalf = 0.30 * (1.0 - 0.32 * sc);
  float spineMask = mix(1.0 - smoothstep(spineHalf * 0.35, spineHalf * 1.35, across), step(across, spineHalf), cel);
  float tipAccent = smoothstep(0.65, 0.98, sc) * (1.0 - across * 0.55);

  // Soft outer psionic energy halo in soft themes (strictly bounded inside quad margin <= 0.95).
  float edgeMargin = (1.0 - smoothstep(0.84, 0.95, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.95, abs(uv.y)));
  float haloAmt = (1.0 - cel) * halo(max(dBlade, 0.0), 0.24 * th + 0.04) * 0.66 * edgeMargin;

  float a = clamp(max(bodyMask, haloAmt), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  vec3 col = mix(c0, c1, clamp(bevelMask * 0.88 + (1.0 - bodyMask) * 0.78, 0.0, 1.0));
  col = mix(col, c2, clamp(spineMask * 0.90 + tipAccent * 0.58 + grain * 0.18 * (1.0 - bevelMask), 0.0, 0.96));
  if (uStyle.z > 0.0 && bodyMask > 0.05) {
    col = inked(col, dBlade);
  }
  return vec4(col, a);
}`,
});

/**
 * The crisp 4-point diamond star flash and expanding psionic emitter ring at the palm when the blade ignites.
 * Paint with color 'accent', color2 'primary', color3 'secondary'.
 */
export const psionicIgnitionStar = defineShape({
  name: 'psionic-ignition-star',
  about: 'A four-point psionic star flash and expanding emitter ring at the palm when the blade forms.',
  params: { ringR: 0.3, ringW: 0.08, starSize: 0.7, rot: 0, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_ringW <= 0.002 && p_starSize <= 0.02) return vec4(c0, 0.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float r = length(uv);
  if (r > 0.94) return vec4(c0, 0.0);

  // Expanding crisp emitter shock ring: stays vibrant without ink outline, cuts cleanly on flat themes before turning hair-thin.
  float minW = cel > 0.5 ? 0.032 : 0.004;
  float rw = p_ringW >= minW ? p_ringW : 0.0;
  if (hard > 0.5 && rw > 0.0) rw = max(rw, PIXEL * 1.15);
  float dRing = abs(r - p_ringR) - rw * 0.5;
  float ringMask = rw > 0.0 ? mix(fillw(dRing, 0.28), step(dRing, 0.0), hard) : 0.0;

  // Four-point elongated diamond ignition star.
  vec2 sq = rot2(p_rot) * uv;
  float sx = abs(sq.x) / max(p_starSize * 1.2, 0.01);
  float sy = abs(sq.y) / max(p_starSize * 0.9, 0.01);
  float dStar = (sqrt(sx) + sqrt(sy) - 0.92) * p_starSize * 0.42;
  float starMask = p_starSize > 0.04 ? mix(fillw(dStar, 0.28), step(dStar, 0.0), hard) : 0.0;

  float edgeFade = 1.0 - smoothstep(0.78, 0.92, r);
  float starGlow = (1.0 - cel) * halo(max(dStar, 0.0), 0.20) * 0.58 * step(0.03, p_starSize) * edgeFade;
  float ringGlow = (1.0 - cel) * halo(max(dRing, 0.0), 0.14) * 0.50 * step(0.004, rw) * edgeFade;

  float solidMask = max(ringMask, starMask);
  float a = clamp(max(solidMask, max(starGlow, ringGlow)), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  vec3 col = mix(c2, c1, clamp(ringMask * 0.85 + ringGlow * 0.6, 0.0, 1.0));
  col = mix(col, c0, clamp(starMask * 0.95 + starGlow * 0.5, 0.0, 1.0));
  // Ink outline on the solid ignition star only (never on the expanding shock ring).
  if (uStyle.z > 0.0 && starMask > 0.05) {
    col = inked(col, dStar);
  }
  return vec4(col, a);
}`,
});
