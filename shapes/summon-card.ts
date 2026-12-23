// Flipping and dissolving summon card shape for summon.card-summon.
// Draws a stylized rectangular card with distinct ornate back and bright summoning face, 3D turn foreshortening,
// reveal flare, and bottom-to-top geometric dissolve (clean in flat/pixel themes with zero alpha ghosting).
import { defineShape } from '../core/define.ts';

/**
 * A glowing rectangular summon card: `c0` is the bright card face and back frame, `c1` is the deep card back and
 * face emblem, and `c2` is the glowing frame, corner pips, back crest, reveal flare and upward dissolve edge.
 * Animate `flip` 0..1 to turn face-down to face-up, `flare` 0..1 at reveal, and `dissolve` 0..1 to erode upward.
 */
export const summonCard = defineShape({
  name: 'summon-card',
  about: 'A glowing rectangular game card that turns from ornate back to bright face, flares, and dissolves upward.',
  params: {
    /** Turn progress from face-down (0) through edge-on (0.5) to face-up (1). */
    flip: 0,
    /** Reveal flare intensity brightening the card face and halo, 0..1. */
    flare: 0,
    /** Upward dissolve progress from bottom to top, 0 (intact) to 1 (gone). */
    dissolve: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float ang = clamp(p_flip, 0.0, 1.0) * 3.14159265;
  float cosA = cos(ang);
  float sinA = sin(ang);
  float scaleX = max(abs(cosA), max(0.06, 1.5 * PIXEL));
  float hx = 0.42;
  float hy = 0.60;

  // Mild 3D keystone tilt as the card turns edge-on.
  float persp = 1.0 + 0.13 * sinA * clamp(uv.x / max(hx * scaleX, 0.05), -1.0, 1.0);
  vec2 lc = vec2(uv.x / scaleX, uv.y / persp);

  // Rounded card silhouette in local card coordinates.
  float rad = 0.055;
  vec2 q = abs(lc) - vec2(hx - rad, hy - rad);
  float dLocal = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - rad;
  // Scale horizontal distance softly so the edge stays crisp when turned thin.
  float dCard = dLocal * mix(1.0, scaleX, 0.55);

  // Geometric bottom-to-top dissolve with vertical noise wisps so flat/pixel themes never ghost.
  float wisps = vnoise(vec2(lc.x * 7.5 + PLAY * 13.7, lc.y * 4.2 - p_dissolve * 3.2));
  float cutY = mix(-hy - 0.24, hy + 0.26, clamp(p_dissolve, 0.0, 1.0)) + (wisps - 0.5) * 0.24;
  float dCut = cutY - lc.y;
  float dissolving = step(0.005, p_dissolve);
  float d = mix(dCard, max(dCard, dCut), dissolving);

  float bodyA = fill(d) * (1.0 - step(0.995, p_dissolve));

  // Soft outer halo in soft themes, smoothly tapered to 0 before the quad border.
  float edgeFade = 1.0 - smoothstep(0.76, 0.94, max(abs(uv.x), abs(uv.y)));
  float haloFade = 1.0 - smoothstep(0.86, 1.0, p_dissolve);
  float glowA = EDGE * (0.34 + 0.48 * p_flare) * halo(max(d, 0.0), 0.16) * edgeFade * haloFade;

  // Inner frame band and decorative motifs on back vs face.
  vec2 fi = abs(lc) - vec2(hx - 0.10, hy - 0.11);
  float dInner = length(max(fi, vec2(0.0))) + min(max(fi.x, fi.y), 0.0);
  float frameMask = fillw(abs(dInner) - 0.032, 0.14);

  // Diamond crest in the centre of the card.
  float dDiam = (abs(lc.x) * 1.1 + abs(lc.y) * 0.74) - 0.23;
  float diamFill = fillw(dDiam, 0.16);
  float diamRing = fillw(abs(dDiam + 0.035) - 0.036, 0.15);

  // Small corner pips on the face.
  vec2 pipP = abs(lc) - vec2(hx - 0.14, hy - 0.16);
  float pipMask = fillw(length(pipP) - 0.048, 0.13);

  // Face-down back: deep c1 field, bold c0 inner frame, glowing c2 centre diamond crest.
  vec3 backRgb = mix(c1, c0, frameMask * 0.92);
  backRgb = mix(backRgb, c2, max(diamRing * 0.95, fillw(dDiam + 0.10, 0.15) * 0.95));

  // Face-up front: radiant c0 field, c2 ornate frame & corner pips, c1 inner emblem with c2 highlight.
  vec3 faceRgb = mix(c0, c2, clamp(frameMask * 0.92 + pipMask * 0.95, 0.0, 1.0));
  faceRgb = mix(faceRgb, c1, diamFill * 0.86);
  faceRgb = mix(faceRgb, c2, fillw(dDiam + 0.11, 0.15) * 0.95);
  faceRgb = mix(faceRgb, c2, clamp(p_flare * 0.48, 0.0, 0.58));

  float isFront = step(0.5, p_flip);
  vec3 col = mix(backRgb, faceRgb, isFront);

  // Hot glowing edge along the upward dissolve line.
  float burn = (1.0 - smoothstep(0.0, 0.14, abs(dCut))) * dissolving * (1.0 - step(0.99, p_dissolve));
  col = mix(col, c2, burn * 0.9);

  float cov = clamp(max(bodyA, glowA), 0.0, 1.0);
  vec3 bodyRgb = inked(col, d);
  vec3 auraRgb = mix(c0, c2, clamp(isFront * 0.5 + p_flare * 0.5, 0.0, 1.0));
  vec3 finalRgb = mix(auraRgb, bodyRgb, clamp(bodyA / max(cov, 0.0001), 0.0, 1.0));
  return vec4(finalRgb, cov);
}`,
});
