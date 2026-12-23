// Custom shapes for heal.choral-healing-motes: a fen-water harmonic reed ring,
// an individual lighting marsh lantern, and a scalloped choral chord halo.
import { defineShape } from '../core/define.ts';

/** Fen-water harmonic ring ringed with delicate reed tufts that ripples as the choir joins the chord. */
export const reedRing = defineShape({
  name: 'reed-ring',
  about: 'A marsh water ring with reed tufts: c0 deep reed rim, c1 glowing water ripple, c2 sunlit crest.',
  params: {
    /** Outer ring radius in uv units. */
    radius: 0.72,
    /** Ring band thickness in uv units; 0 draws nothing. */
    width: 0.16,
    /** Number of reed-tuft accents around the ring (4..12). */
    tufts: 8,
    /** Chord swell progress expanding an inner ripple, 0..1. */
    chord: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minW = (EDGE < 0.2) ? 0.042 : 0.005;
  if (p_width < minW || p_radius <= 0.06) return vec4(0.0);

  // Generous quad margin so soft neon water ripples never clip the border.
  vec2 q = uv * 1.36;
  float r = length(q);
  float ang = atan(q.y, q.x);
  float tufts = clamp(floor(p_tufts + 0.5), 4.0, 12.0);
  float w = min(max(p_width, 1.2 * px), 0.22);

  // Subtle reed-cluster scallop along the outer fen bank ring.
  float reedWave = pow(0.5 + 0.5 * cos(ang * tufts), 3.0);
  float outerR = p_radius + 0.065 * reedWave;
  float dOuter = (abs(r - outerR) - w * 0.5) / 1.36;

  // Inner concentric healing water ripple expanding gently as the choir joins the chord.
  float innerR = p_radius * (0.36 + 0.42 * clamp(p_chord, 0.0, 1.0));
  float innerW = w * 0.76;
  float dInner = (abs(r - innerR) - innerW * 0.5) / 1.36;

  float haloR = min(w * 0.8 + 0.015, 0.095);
  float outerA = max(fill(dOuter), EDGE * 0.42 * halo(max(dOuter, 0.0), haloR));
  float innerA = max(fill(dInner), EDGE * 0.45 * halo(max(dInner, 0.0), haloR * 0.85)) * smoothstep(0.06, 0.24, p_chord);

  float a = clamp(max(outerA, innerA * 0.92), 0.0, 1.0);
  if (a <= 0.003) return vec4(0.0);

  // c0 deep fen reed ring -> c1 luminous healing water ripple -> c2 sunlit reed tips.
  // Step reed tips cleanly on flat themes so complementary c0/c2 never blend into grey.
  float isInner = clamp(innerA * (1.0 - fill(dOuter) * 0.7), 0.0, 1.0);
  vec3 col = mix(c0, c1, isInner);
  float tuftMix = (EDGE < 0.2) ? step(0.48, reedWave) : reedWave * 0.72;
  col = mix(col, c2, clamp(tuftMix * fill(dOuter), 0.0, 1.0));

  // Keep ink outline crisp and narrow so flat themes preserve vivid ring colours.
  float dAll = min(dOuter, dInner);
  float inkD = dAll * max(1.0, 0.22 / max(innerW / 1.36, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});

/** Small reed-marsh lantern that brightens from dim ember to radiant green-gold beacon as its singer joins. */
export const choirLantern = defineShape({
  name: 'choir-lantern',
  about: 'A small marsh lantern: c0 warm lantern glass and halo, c1 reed cap and rim, c2 blazing flame core.',
  params: {
    /** How brightly this singer lantern is lit, 0.2 (unlit/dim) to 1.0 (full voice). */
    lit: 1,
    /** Radiance and halo reach multiplier, 0.35..1.8. */
    glow: 1,
  },
  glsl: `float sdRoundBox(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + vec2(r);
  return length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  // Generous quad margin so radiant lantern halos never touch the quad border.
  vec2 q = uv * 1.48;
  float lit = clamp(p_lit, 0.15, 1.2);
  float gl = clamp(p_glow, 0.3, 1.8);

  // Chunky, clear lantern silhouette: pointed reed hood cap, warm rounded glass cage, compact base foot.
  float dGlass = sdRoundBox(q - vec2(0.0, -0.02), vec2(0.28, 0.31), 0.10);
  float dCap = sdRoundBox(q - vec2(0.0, 0.33), vec2(0.36, 0.09), 0.05);
  float dFoot = sdRoundBox(q - vec2(0.0, -0.37), vec2(0.29, 0.075), 0.04);
  float dBody = min(dGlass, min(dCap, dFoot));
  float dUv = dBody / 1.48;

  // Radiant halo around the lit lantern glass (on soft themes) and inner flame heart.
  float rFlame = length((q - vec2(0.0, 0.0)) * vec2(1.12, 0.85));
  float dFlame = (rFlame - (0.16 + 0.10 * lit)) / 1.48;
  float haloR = clamp(0.14 + 0.13 * lit * gl, 0.08, 0.32);
  float glowA = EDGE * (0.4 + 0.38 * lit) * clamp(gl * 0.75, 0.35, 1.12) * halo(max(dUv, 0.0), haloR);

  float bodyA = fill(dUv);
  float a = clamp(max(bodyA, glowA), 0.0, 1.0);
  if (a <= 0.003) return vec4(0.0);

  // c1 cap/foot reed frame, c0 warm glowing lantern glass & halo, c2 hot core flame.
  float isFrame = step(dCap, dGlass) + step(dFoot, dGlass);
  vec3 col = mix(c0, c1, clamp(isFrame, 0.0, 1.0) * 0.85);
  float flameA = fillw(dFlame, 0.16) * clamp(0.45 + 0.65 * lit, 0.0, 1.0);
  col = mix(col, c2, clamp(flameA * 0.9, 0.0, 1.0));
  col = mix(c0, col, clamp(bodyA + 0.25, 0.0, 1.0));

  float inkD = dUv * 1.25;
  return vec4(inked(col, inkD), a);
}`,
});

/** Scalloped harmonic chord ring rising above the choir as all voices lock into harmony. */
export const chordRing = defineShape({
  name: 'chord-ring',
  about: 'A scalloped harmonic chord halo: c0 healing band, c1 golden wave crests, c2 bright inner edge.',
  params: {
    /** Mean ring radius in uv units. */
    radius: 0.66,
    /** Ring thickness in uv units; 0 draws nothing. */
    width: 0.14,
    /** Number of harmonic voice waves around the ring (4..12). */
    voices: 8,
    /** Rotation angle in radians. */
    spin: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float minW = (EDGE < 0.2) ? 0.048 : 0.005;
  if (p_width < minW || p_radius <= 0.06) return vec4(0.0);

  vec2 q = rot2(p_spin) * (uv * 1.36);
  float r = length(q);
  float ang = atan(q.y, q.x);
  float voices = clamp(floor(p_voices + 0.5), 4.0, 12.0);
  float w = min(max(p_width, 1.2 * px), 0.20);

  float wave = 0.5 + 0.5 * cos(ang * voices);
  float rr = p_radius + 0.055 * (wave - 0.5);
  float d = (abs(r - rr) - w * 0.5) / 1.36;

  float haloR = min(w * 0.85 + 0.015, 0.095);
  float a = max(fill(d), EDGE * 0.48 * halo(max(d, 0.0), haloR));
  if (a <= 0.003) return vec4(0.0);

  vec3 col = mix(c0, c1, smoothstep(0.2, 0.85, wave));
  col = mix(col, c2, (1.0 - smoothstep(-0.02, 0.04, abs(r - rr))) * 0.65);

  float inkD = d * max(1.0, 0.22 / max(w / 1.36, 1e-4));
  return vec4(inked(col, inkD), a);
}`,
});
