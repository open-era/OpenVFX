// Custom shapes for beam.respawn-beacon-rematerialise: the ground respawn pad & harmonic ripple, the rising
// tuning-fork beacon column, the climbing harmonic standing-wave rings, and the crown flare between the twin prongs.
// All geometry stays well inside the quad borders so halos never clip, and flat themes draw solid cel-shaded bands.
import { defineShape } from '../core/define.ts';

/**
 * Ground-plane respawn plinth ring and expanding harmonic ripples around the beacon base.
 * Paint with color 'primary', color2 'secondary', color3 'accent'.
 */
export const beaconBaseRing = defineShape({
  name: 'beacon-base-ring',
  about: 'A respawn pad ring with concentric expanding harmonic ripples on the ground.',
  params: { padR: 0.45, padW: 0.08, waveR: 0.7, waveW: 0.06, pulse: 0.5, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_padW <= 0.002 && p_waveW <= 0.002) return vec4(c0, 0.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float r = length(uv);
  if (r > 0.94) return vec4(c0, 0.0);

  // Inner plinth ring around the post base.
  float minPadW = cel > 0.5 ? 0.025 : 0.003;
  float pw = p_padW >= minPadW ? p_padW : 0.0;
  if (hard > 0.5 && pw > 0.0) pw = max(pw, PIXEL * 1.1);
  float dPad = abs(r - p_padR) - pw * 0.5;
  float padMask = pw > 0.0 ? mix(fillw(dPad, 0.30), step(dPad, 0.0), hard) : 0.0;

  // Inner core disc at the base of the beacon post.
  float coreR = p_padR * 0.48 * clamp(p_pulse, 0.0, 1.0);
  float dCore = r - coreR;
  float coreMask = coreR > 0.02 ? mix(fillw(dCore, 0.35), step(dCore, 0.0), hard) : 0.0;

  // Expanding outer harmonic ripple across the pad.
  float minWaveW = cel > 0.5 ? 0.028 : 0.003;
  float ww = p_waveW >= minWaveW ? p_waveW : 0.0;
  if (hard > 0.5 && ww > 0.0) ww = max(ww, PIXEL * 1.1);
  float dWave = abs(r - p_waveR) - ww * 0.5;
  float waveMask = ww > 0.0 ? mix(fillw(dWave, 0.30), step(dWave, 0.0), hard) : 0.0;

  // Soft ground pool glow in soft themes (strictly bounded inside r <= 0.90).
  float edgeFade = 1.0 - smoothstep(0.76, 0.92, r);
  float glowAmt = (1.0 - cel) * (
    halo(max(dPad, 0.0), 0.16) * 0.52 * step(0.004, pw)
    + halo(max(dWave, 0.0), 0.14) * 0.45 * step(0.004, ww)
    + halo(max(dCore, 0.0), 0.25) * 0.48 * step(0.02, coreR)
  ) * edgeFade;

  float solidMask = max(max(padMask, coreMask), waveMask);
  float a = clamp(max(solidMask, glowAmt), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  vec3 col = mix(c1, c0, clamp(padMask * 0.9 + glowAmt * 0.45, 0.0, 1.0));
  col = mix(col, c1, waveMask * (1.0 - padMask) * 0.85);
  col = mix(col, c2, clamp(coreMask * 0.92 + padMask * 0.28, 0.0, 1.0));
  if (uStyle.z > 0.0 && coreMask > 0.05) {
    col = inked(col, dCore);
  }
  return vec4(col, a);
}`,
});

/**
 * Tall vertical respawn beacon column lighting from base (uv.y = -0.86) upward to crown (uv.y = +0.86) with twin
 * inner tuning-fork core rails and rising standing-wave resonance bands.
 * Paint with color 'primary', color2 'secondary', color3 'accent'.
 */
export const beaconColumn = defineShape({
  name: 'beacon-column',
  about: 'A vertical respawn beacon light column lighting from the base upward with twin core rails and rising resonance bands.',
  params: { rise: 1, thin: 1, shimmer: 0, vibe: 1, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float rUp = clamp(p_rise, 0.0, 1.0);
  float th = clamp(p_thin, 0.0, 1.0);
  if (rUp <= 0.02 || th <= 0.04) return vec4(c0, 0.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));

  float y0 = -0.86;
  float fadeH = mix(0.28, 1.0, smoothstep(0.04, 0.36, th));
  float h = max(1.72 * rUp * fadeH, 0.06);
  float s = (uv.y - y0) / h;
  if (s < -0.06 || s > 1.06) return vec4(c0, 0.0);

  float sc = clamp(s, 0.0, 1.0);
  // Subtle tuning-fork profile: sturdy base flare, slender waist, gentle flare toward the forked crown, soft taper at cap.
  float baseFlare = 0.22 * exp(-sc * 6.5);
  float topTaper = 1.0 - smoothstep(0.84, 1.0, sc);
  float crownFlare = 0.14 * exp(-pow(abs((sc - 0.80) / 0.14), 2.0));
  float hum = 1.0 + 0.04 * p_vibe * smoothstep(0.35, 0.7, th) * sin(sc * 16.0 - p_shimmer * 12.0 + PLAY * 6.2831853) * sin(sc * 3.14159265);
  float halfW = 0.56 * th * (0.64 + baseFlare + crownFlare) * (0.25 + 0.75 * topTaper) * hum;
  if (hard > 0.5 && halfW < PIXEL * 0.72) return vec4(c0, 0.0);

  float dX = abs(uv.x) - halfW;
  float dY = max(y0 - uv.y, uv.y - (y0 + h));
  float dCol = max(dX, dY);

  float bodyMask = mix(fillw(dCol, 0.26), step(dCol, 0.0), hard);

  // Across-column shading: outer sheath (secondary c1), main column (primary c0), twin tuning-fork rails & rising wave (accent c2).
  float across = abs(uv.x) / max(halfW, 0.001);
  float sheathMask = mix(smoothstep(0.52, 0.86, across), step(0.62, across), cel);

  // Twin bright vertical tuning-fork rails inside the column that split slightly near the top.
  float railPos = mix(0.16, 0.34, smoothstep(0.45, 0.92, sc));
  float dRail = abs(across - railPos);
  float railMask = mix(1.0 - smoothstep(0.06, 0.22, dRail), step(dRail, 0.14), cel);
  // Rising harmonic standing-wave shimmer bands climbing the pillar.
  float wavePhase = fract(sc * 3.5 - p_shimmer * 1.4);
  float waveBand = mix(
    smoothstep(0.55, 0.82, wavePhase) * (1.0 - smoothstep(0.82, 0.98, wavePhase)),
    step(0.70, wavePhase) * (1.0 - step(0.84, wavePhase)),
    cel
  ) * (1.0 - sheathMask * 0.65);

  // Soft outer aura strictly bounded inside quad borders.
  float edgeMargin = (1.0 - smoothstep(0.76, 0.95, abs(uv.x))) * (1.0 - smoothstep(0.86, 0.96, abs(uv.y)));
  float haloAmt = (1.0 - cel) * halo(max(dCol, 0.0), 0.26 * th + 0.04) * 0.60 * edgeMargin;

  float a = clamp(max(bodyMask, haloAmt), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  vec3 col = mix(c0, c1, clamp(sheathMask * 0.86 + (1.0 - bodyMask) * 0.78, 0.0, 1.0));
  col = mix(col, c2, clamp(railMask * 0.84 + waveBand * 0.45, 0.0, 0.95));
  if (uStyle.z > 0.0 && bodyMask > 0.05) {
    col = inked(col, dCol);
  }
  return vec4(col, a);
}`,
});

/**
 * A crisp harmonic standing-wave ring wrapping the beacon column as it climbs.
 * Paint with color 'accent', color2 'primary', color3 'secondary'.
 */
export const beaconHarmonicRing = defineShape({
  name: 'beacon-harmonic-ring',
  about: 'A thin luminous harmonic ring climbing around the respawn beacon column.',
  params: { radius: 0.6, width: 0.1, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float minW = cel > 0.5 ? 0.032 : 0.004;
  float w = p_width >= minW ? p_width : 0.0;
  if (w <= 0.0) return vec4(c0, 0.0);
  if (hard > 0.5) w = max(w, PIXEL * 1.15);
  float r = length(uv);
  if (r > 0.94) return vec4(c0, 0.0);

  float d = abs(r - p_radius) - w * 0.5;
  float mask = mix(fillw(d, 0.28), step(d, 0.0), hard);
  float edgeFade = 1.0 - smoothstep(0.78, 0.93, r);
  float glowAmt = (1.0 - cel) * halo(max(d, 0.0), 0.16) * 0.55 * edgeFade;

  float a = clamp(max(mask, glowAmt), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);
  // Crisp outer hue c1/c2 transitioning to bright inner ring c0 (no ink outline so thin rings stay colourful in toon).
  vec3 col = mix(c2, c1, clamp(glowAmt * 0.85, 0.0, 1.0));
  col = mix(col, c0, clamp(mask * 0.92, 0.0, 1.0));
  return vec4(col, a);
}`,
});

/**
 * The radiant vertical diamond crown star blooming between the twin tuning-fork prongs at the top of the beacon.
 * Paint with color 'accent', color2 'primary', color3 'secondary'.
 */
export const beaconCrownStar = defineShape({
  name: 'beacon-crown-star',
  about: 'A crisp four-point diamond beacon flare humming between the tuning-fork prongs at the top of the column.',
  params: { size: 0.75, pulse: 0.5, px: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float sz = clamp(p_size, 0.0, 1.0);
  if (sz <= 0.04) return vec4(c0, 0.0);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float r = length(uv);
  if (r > 0.94) return vec4(c0, 0.0);

  float s = sz * (0.92 + 0.08 * p_pulse);
  // Elongated horizontal-and-vertical resonance star (slender tall flare + crisp crossbar).
  float sx = abs(uv.x) / max(s * 0.88, 0.01);
  float sy = abs(uv.y) / max(s * 1.15, 0.01);
  float dStar = (sqrt(sx) + sqrt(sy) - 0.92) * s * 0.42;
  float starMask = mix(fillw(dStar, 0.28), step(dStar, 0.0), hard);

  // Inner bright diamond node.
  float dNode = (abs(uv.x) + abs(uv.y)) * 0.7071 - s * 0.24;
  float nodeMask = mix(fillw(dNode, 0.30), step(dNode, 0.0), hard);

  float edgeFade = 1.0 - smoothstep(0.76, 0.92, r);
  float glowAmt = (1.0 - cel) * halo(max(dStar, 0.0), 0.22) * 0.62 * edgeFade;

  float a = clamp(max(starMask, glowAmt), 0.0, 1.0);
  if (a <= 0.002) return vec4(c0, 0.0);

  vec3 col = mix(c2, c1, clamp(glowAmt * 0.8 + starMask * 0.5, 0.0, 1.0));
  col = mix(col, c0, clamp(starMask * 0.78 + nodeMask * 0.95, 0.0, 1.0));
  if (uStyle.z > 0.0 && starMask > 0.05) {
    col = inked(col, dStar);
  }
  return vec4(col, a);
}`,
});
