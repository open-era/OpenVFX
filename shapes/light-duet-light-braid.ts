// Shapes for light.duet-light-braid: plucked note-beads climbing twin braided harp-string helices with
// star flares at the crossings, and a resonant ground anchor ring beneath the paired performers.
// Every shape colours strictly from c0, c1, c2, avoids breaks/while loops, and converts cleanly to WGSL.
import { defineShape } from '../core/define.ts';

/**
 * Plucked beads of light travelling upward along the twin braided harp-string helices, plus luminous
 * star-glint flares pulsing at each crossing node where the two light-threads intersect.
 * Seamless over U when p_cycles is an integer.
 * c0 is accent crossing flares & echo beads, c1 is core hot pearl centres, c2 is primary lead beads.
 */
export const harpBeads = defineShape({
  name: 'harp-beads',
  about: 'Plucked beads of light climbing twin braided helices with bright flares at each crossing node.',
  params: {
    strings: 2,
    twists: 2,
    swing: 0.55,
    bead: 0.095,
    spin: 1,
    cycles: 2,
  },
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = smoothstep(0.08, 0.3, EDGE);
  float quadFade = (1.0 - smoothstep(0.78, 0.94, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.95, abs(uv.y)));
  if (quadFade <= 0.001) return vec4(c0, 0.0);

  float twists = clamp(floor(p_twists + 0.5), 1.0, 4.0);
  float spin = floor(p_spin + 0.5);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float nBeads = clamp(floor(p_strings + 0.5), 2.0, 6.0);
  int nInt = int(nBeads);

  float bestA = 0.0;
  float bestCore = 0.0;
  float bestVoice = 0.0;

  // Plucked light-beads climbing smoothly from bottom (uv.y = -0.86) to top (uv.y = +0.86) along each braided strand.
  for (int i = 0; i < 6; i++) {
    if (i < nInt) {
      float fi = float(i);
      float voice = mod(fi, 2.0);
      float localU = fract(U * cyc * 0.5 + fi / nBeads + PLAY * 0.5);
      float by = -0.80 + 1.60 * localU;
      float sNorm = localU;
      float envelope = sin(sNorm * 3.14159265);
      float phase = sNorm * twists * 6.2831853 - U * spin * 6.2831853 + voice * 3.14159265 + floor(fi * 0.5) * 0.55;
      float bx = sin(phase) * p_swing * (0.28 + 0.72 * envelope);

      float rBead = max(p_bead * (0.45 + 0.65 * envelope), PIXEL * 0.95);
      // Correct for quad aspect ratio so every plucked note-bead stays perfectly circular.
      vec2 dVec = (uv - vec2(bx, by)) * vec2(ASPECT, 1.0);
      float d = length(dVec) - rBead;

      float beadCov = fillw(d, max(rBead * 2.1, 0.045));
      float beadHalo = isSoft * 0.65 * halo(max(d, 0.0), rBead * 1.9 + 0.03) * envelope;
      float aHere = max(beadCov, beadHalo) * smoothstep(0.0, 0.12, sNorm) * (1.0 - smoothstep(0.86, 1.0, sNorm));
      float coreHere = fillw(length(dVec) - rBead * 0.5, max(rBead * 1.4, 0.03));

      float take = step(bestA, aHere);
      bestVoice = mix(bestVoice, voice, take);
      bestCore = max(bestCore, coreHere * smoothstep(0.0, 0.12, sNorm) * (1.0 - smoothstep(0.86, 1.0, sNorm)));
      bestA = max(bestA, aHere);
    }
  }

  // Luminous star-glint nodes pulsing gently at the helical braid crossings along x = 0.
  int crossN = int(clamp(twists * 2.0, 2.0, 6.0));
  for (int j = 0; j < 6; j++) {
    if (j < crossN) {
      float fj = float(j);
      float sNode = (fj + 0.5) / float(crossN);
      float cy = -0.80 + 1.60 * sNode;
      float envN = sin(sNode * 3.14159265);
      float pulse = 0.55 + 0.45 * sin(U * 6.2831853 * 2.0 - fj * 1.4 + PLAY * 6.283);
      float rStar = max(p_bead * 0.9 * envN * (0.65 + 0.35 * pulse), PIXEL * 0.85);
      vec2 q = abs((uv - vec2(0.0, cy)) * vec2(ASPECT, 1.0));
      // Symmetrical four-point harmonic star at the strand crossing.
      float dStar = (q.x + q.y) * 0.7071 - rStar;
      float sCov = fillw(dStar, max(rStar * 2.0, 0.045));
      float sHalo = isSoft * 0.5 * halo(max(dStar, 0.0), rStar * 1.9 + 0.03) * pulse;
      float aNode = max(sCov, sHalo) * envN;
      float cNode = fillw(dStar + rStar * 0.45, max(rStar * 1.3, 0.03)) * envN;

      float take = step(bestA, aNode);
      bestVoice = mix(bestVoice, 1.0, take);
      bestCore = max(bestCore, cNode);
      bestA = max(bestA, aNode);
    }
  }

  float a = bestA * quadFade;
  if (a <= 0.001) return vec4(c0, 0.0);
  vec3 baseCol = mix(c2, c0, bestVoice);
  vec3 col = mix(baseCol, c1, clamp(bestCore * 0.86, 0.0, 0.95));
  return vec4(col, a);
}`,
});

/**
 * Resonant paired harp-base ring on the ground beneath the rising light-threads.
 * c0 is secondary outer harmonic ring, c1 is primary inner twin arcs, c2 is accent pluck shimmer.
 */
export const harmonicBase = defineShape({
  name: 'harmonic-base',
  about: 'A resonant paired harmonic ring on the floor beneath rising braided light-threads.',
  params: {
    radius: 0.72,
    width: 0.075,
    spin: 1,
    pulse: 0.5,
  },
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = smoothstep(0.08, 0.3, EDGE);
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float quadFade = 1.0 - smoothstep(0.84, 0.95, r);
  if (quadFade <= 0.001) return vec4(c0, 0.0);

  float spin = floor(p_spin + 0.5);
  float rotA = ang - U * spin * 6.2831853 + PLAY * 6.2831853;
  // Subtle twin-voice wave modulation around the harmonic ring.
  float wave = 0.5 + 0.5 * cos(rotA * 2.0);
  float w = max(p_width, PIXEL * 0.9);
  float dOuter = abs(r - p_radius) - w * 0.5;
  float dInner = abs(r - p_radius * 0.58) - w * 0.36;

  float outerCov = fillw(dOuter, max(w * 2.0, 0.05));
  float innerCov = fillw(dInner, max(w * 1.8, 0.045));
  float haloA = isSoft * 0.45 * (halo(max(dOuter, 0.0), w * 2.0 + 0.035) + halo(max(dInner, 0.0), w * 1.8 + 0.03) * 0.7);
  float a = max(max(outerCov, innerCov), haloA) * quadFade;
  if (a <= 0.001) return vec4(c0, 0.0);

  vec3 ringCol = mix(c0, c1, clamp(innerCov + wave * 0.48, 0.0, 1.0));
  ringCol = mix(ringCol, c2, clamp(pow(wave, 3.0) * (0.45 + 0.45 * p_pulse), 0.0, 0.9));
  float inkD = min(dOuter, dInner) * max(1.0, 0.12 / max(w, 1e-4));
  vec3 col = mix(c1, inked(ringCol, inkD), clamp(max(outerCov, innerCov) / max(a, 1e-4), 0.0, 1.0));
  return vec4(col, a);
}`,
});
