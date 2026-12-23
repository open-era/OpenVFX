// Custom shapes for beam.timing-gate-light-beam: slim alpine photocell timing gate posts with
// snow-mound collars and hooded emitter/receiver lenses, the pulsing optical crossbeam between
// them, and the emitter lens's standby-to-pulse halo.
import { defineShape } from '../core/define.ts';

/**
 * Slim alpine photocell timing gate post standing in a small snow collar:
 * - c0 (`primary`): glowing emitter/receiver lens glass, top beacon core and upper racing stripe
 * - c1 (`secondary`): slim vertical post body, protective sensor housing and packed snow base collar
 * - c2 (`accent`): lens bezel, pulse rim glow, lower racing stripe and snow-base light ring
 * `p_side`: -1 for left emitter post (lens faces +x), +1 for right receiver post (lens faces -x).
 */
export const photocellPost = defineShape({
  name: 'photocell-post',
  about:
    'A slim piste photocell timing post: c1 shaft/housing/snow collar, c0 optical lens and stripe, c2 bezel, racing band and base halo.',
  params: { side: -1, pulse: 0.4, glow: 1, lens: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float edgeM = (1.0 - smoothstep(0.85, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.85, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);

  // Facing direction of the optical lens (+1 on left emitter post, -1 on right receiver post).
  float dir = -sign(p_side + 0.001);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float gStr = clamp(p_glow, 0.2, 2.0);
  float lScale = clamp(p_lens, 0.45, 1.8);

  // 1. Compact snow-drift collar mound at the post foot (y around -0.68).
  vec2 baseP = vec2(uv.x / 0.34, (uv.y + 0.68) / 0.15);
  float dBase = (length(baseP) - 1.0) * 0.16;
  dBase = max(dBase, -(uv.y + 0.74));
  float baseMask = fillw(dBase, 0.35);

  // Subtle pulsing snow-crust light ring right around the post foot.
  float snowRingD = abs(length(vec2(uv.x / 0.40, (uv.y + 0.68) / 0.12)) - 0.86) * 0.15;
  float snowRing = stroke(snowRingD, mix(0.020, 0.024, flatMode)) * step(-0.74, uv.y) * step(uv.y, -0.52);

  // 2. Slim vertical timing post shaft (x in -0.095..+0.095, y in -0.68..+0.58).
  vec2 shaftQ = abs(vec2(uv.x, uv.y + 0.05)) - vec2(0.095, 0.62);
  float dShaft = length(max(shaftQ, vec2(0.0))) + min(max(shaftQ.x, shaftQ.y), 0.0) - 0.018;
  float shaftMask = fillw(dShaft, 0.32);

  // 3. Photocell sensor housing box + angled snow hood overhanging the lens side (y around +0.26).
  vec2 headQ = abs(vec2(uv.x - dir * 0.03, uv.y - 0.26)) - vec2(0.165, 0.15);
  float dHead = length(max(headQ, vec2(0.0))) + min(max(headQ.x, headQ.y), 0.0) - 0.030;
  vec2 hoodQ = abs(vec2(uv.x - dir * 0.13, uv.y - 0.42)) - vec2(0.15, 0.030);
  float dHood = length(max(hoodQ, vec2(0.0))) + min(max(hoodQ.x, hoodQ.y), 0.0) - 0.010;
  float dPost = min(min(dShaft, dHead), dHood);
  float postMask = fillw(dPost, 0.32);

  // 4. Top indicator cap beacon (y around +0.60).
  float dBeacon = length(vec2(uv.x, uv.y - 0.59)) - 0.075;
  float beaconMask = fillw(dBeacon, 0.32);

  // 5. Recessed optical emitter / receiver lens facing across the piste.
  vec2 lensC = vec2(dir * 0.135, 0.25);
  float lensR = 0.095 * lScale;
  float dLens = length(uv - lensC) - lensR;
  float lensMask = fillw(dLens, 0.30);
  float bezelMask = stroke(dLens, mix(0.030, 0.028, flatMode));

  // Clear contrast between dim standby shine and bright pulse surge around the lens.
  float auraR = (0.18 + 0.32 * pulse) * (0.65 + 0.35 * gStr) * (0.7 + 0.3 * lScale);
  float lensAura = halo(max(dLens, 0.0), auraR) * (0.20 + 0.80 * pulse) * clamp(gStr * 0.78, 0.25, 1.0) * (1.0 - flatMode);

  // Post shaft shading & alpine racing stripes (makes primary, secondary, accent all read boldly!).
  float cylShade = 0.80 + 0.24 * (1.0 - abs(uv.x) / 0.16);
  vec3 postRgb = c1 * mix(cylShade, 0.92 + 0.10 * step(uv.x * dir, 0.03), flatMode);

  // Two crisp horizontal alpine gate bands on the lower/mid shaft.
  float band1 = 1.0 - smoothstep(0.0, 0.015, abs(uv.y + 0.12) - 0.068);
  float band2 = 1.0 - smoothstep(0.0, 0.015, abs(uv.y + 0.34) - 0.062);
  postRgb = mix(postRgb, c0 * 1.04, mix(band1, step(0.5, band1), flatMode) * shaftMask);
  postRgb = mix(postRgb, c2 * 1.02, mix(band2, step(0.5, band2), flatMode) * shaftMask);

  // Snow base collar painted in c1 brightened slightly, rimmed with pulsing c2 snow glow.
  vec3 baseRgb = mix(c1 * 1.06, c2 * (0.95 + 0.35 * pulse), snowRing * (0.55 + 0.45 * pulse));

  // Optical lens colour: standby glow brightening cleanly to a bright flare on pulse peak.
  float lensCenter = clamp(1.0 - length(uv - lensC) / max(lensR, 0.01), 0.0, 1.0);
  vec3 lensRgb = mix(c0 * (0.85 + 0.45 * pulse), mix(c0, vec3(1.0), 0.55 * pulse + 0.22), pow(lensCenter, 1.6));
  vec3 beaconRgb = mix(c2 * 0.92, mix(c0, vec3(1.0), 0.45 * pulse), 0.35 + 0.65 * pulse);

  // Compose layers back-to-front.
  float solidA = max(max(baseMask, postMask), max(beaconMask, max(lensMask, bezelMask)));
  vec3 rgb = baseRgb;
  rgb = mix(rgb, postRgb, postMask);
  rgb = mix(rgb, beaconRgb, beaconMask);
  rgb = mix(rgb, c2 * (0.92 + 0.32 * pulse), bezelMask);
  rgb = mix(rgb, lensRgb, lensMask);

  float dAll = min(min(dBase, dPost), min(dBeacon, dLens - 0.025));
  rgb = inked(rgb, dAll);

  // Add soft optical aura outside the lens on soft themes.
  vec3 auraRgb = mix(c0, c2, 0.42);
  rgb = mix(auraRgb, rgb, clamp(solidA / max(solidA + lensAura, 1e-4), 0.0, 1.0));
  if (solidA < 0.01) rgb = auraRgb;

  float a = clamp(solidA + lensAura * 0.75, 0.0, 1.0);
  a = mix(a, step(0.5, solidA), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});

/**
 * Horizontal infrared photocell timing beam bridging the left emitter and right receiver lenses:
 * - c0 (`primary`): luminous optical beam body
 * - c1 (`core` or `primary`): razor-sharp bright laser centre line and traveling pulse peak
 * - c2 (`accent`): outer infrared dispersion sheath and traveling calibration wave
 */
export const timingBeam = defineShape({
  name: 'timing-beam',
  about:
    'A pulsing infrared timing gate crossbeam: c1 bright centre filament, c0 optical beam body, c2 outer sheath and traveling pulse waves.',
  params: { phase: 0, pulse: 0.4, width: 1, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  float bw = clamp(p_width, 0.0, 2.5) * open;
  if (bw <= 0.015) return vec4(0.0);

  float flatMode = step(EDGE, 0.2);

  // Keep ends tucked cleanly inside the quad (no border clipping!) and fade out vertically before ±0.96.
  float xCap = 1.0 - smoothstep(0.80, 0.94, abs(uv.x));
  float yMargin = (1.0 - smoothstep(0.84, 0.98, abs(uv.y)));

  float pulse = clamp(p_pulse, 0.0, 1.0);
  // Subtle cold-air shimmer along the piste line + traveling optical pulse packet from emitter (-x) to receiver (+x).
  float shimmer = sin(uv.x * 14.0 - p_phase * 6.283185) * 0.026 * (0.35 + 0.65 * pulse);
  float distY = abs(uv.y - shimmer);

  float packetWave = 0.5 + 0.5 * cos(((uv.x * 0.5 + 0.5) - p_phase) * 6.283185);
  float packet = pow(packetWave, 4.0);

  // Slightly thicker optical flare right at the emitter/receiver ends and strong surge on pulse peaks.
  float endFlare = 1.0 + 0.28 * smoothstep(0.55, 0.86, abs(uv.x));
  float pulseBoost = (0.58 + 0.62 * pulse + 0.44 * packet) * endFlare;

  float coreW = 0.055 * bw * pulseBoost;
  float midW = 0.145 * bw * pulseBoost;
  float sheathW = 0.29 * bw * pulseBoost;

  float coreMask = stroke(distY, coreW);
  float midMask = stroke(distY, midW);
  float sheathMask = mix(halo(max(distY - midW * 0.4, 0.0), max(sheathW, 0.04)), stroke(distY, sheathW * 0.72), flatMode);

  // Blend core (c1), optical mid-beam (c0), and outer infrared sheath (c2).
  vec3 rgb = c2 * (0.92 + 0.25 * packet);
  rgb = mix(rgb, c0 * (0.95 + 0.25 * pulse), midMask);
  rgb = mix(rgb, mix(c1, vec3(1.0), 0.25 * packet * (1.0 - flatMode)), coreMask);

  // Crisp ink edge along the outer beam ribbon on cel/toon/pixel themes.
  float beamD = distY - sheathW * 0.72;
  rgb = inked(rgb, beamD);

  float rawA = clamp(max(coreMask, max(midMask * 0.92, sheathMask * (0.58 + 0.34 * pulse + 0.22 * packet))), 0.0, 1.0);
  float a = mix(rawA * xCap * yMargin, step(0.45, max(midMask, sheathMask * 0.85)) * step(abs(uv.x), 0.86) * step(0.08, bw), flatMode);
  return vec4(rgb, a);
}`,
});

/**
 * Concentric emitter lens standby-and-pulse halo centered on the left photocell lens:
 * - c0 (`primary`): standby optical halo around the emitter lens
 * - c1 (`core` or `primary`): hot pulse inner ring & cross-glint
 * - c2 (`accent`): expanding calibration pulse wave ring
 */
export const lensHalo = defineShape({
  name: 'beam-timing-gate-light-beam-lens-halo',
  about:
    'Emitter lens standby and pulse halo: c0 standby glow, c1 bright lens glint, c2 expanding optical pulse ring.',
  params: { pulse: 0.4, ringPos: 0.3, glow: 1, open: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.01) return vec4(0.0);

  float edgeM = (1.0 - smoothstep(0.84, 0.98, abs(uv.x))) * (1.0 - smoothstep(0.84, 0.98, abs(uv.y)));
  float flatMode = step(EDGE, 0.2);

  float r = length(uv);
  float pulse = clamp(p_pulse, 0.0, 1.0);
  float gStr = clamp(p_glow, 0.25, 2.0);

  // Dim standby ring close to the lens that flares vividly on each emitter pulse.
  float standbyR = 0.24 * (0.75 + 0.25 * gStr);
  float standbyRing = stroke(r - standbyR, mix(0.024 + 0.048 * pulse, 0.026 + 0.036 * pulse, flatMode));
  float standbyGlow = halo(r, (0.34 + 0.46 * pulse) * clamp(0.62 + 0.34 * gStr, 0.45, 1.0)) * (0.20 + 0.80 * pulse) * (1.0 - flatMode);

  // Expanding thin optical calibration pulse ring radiating outward on each beat.
  float waveR = mix(0.20, 0.78, clamp(p_ringPos, 0.0, 1.0));
  float waveW = mix(0.058, 0.012, clamp(p_ringPos, 0.0, 1.0)) * (0.65 + 0.35 * gStr);
  float waveFade = (1.0 - smoothstep(0.64, 0.96, p_ringPos)) * smoothstep(0.0, 0.08, p_ringPos);
  float waveMask = stroke(r - waveR, max(waveW, 0.01)) * mix(waveFade, step(0.20, waveFade), flatMode);

  // Crisp slender four-point optical lens flare glint: tiny dot on standby, sharp star on pulse peak.
  float dCross = min(abs(uv.x) + abs(uv.y) * 5.4, abs(uv.y) + abs(uv.x) * 5.4) - (0.08 + 0.28 * pulse) * open;
  float crossMask = fillw(dCross, 0.30) * (0.14 + 0.86 * pulse);

  vec3 rgb = c0;
  rgb = mix(rgb, c2 * (0.96 + 0.25 * pulse), clamp(waveMask + standbyRing * 0.5, 0.0, 1.0));
  rgb = mix(rgb, c1, clamp(crossMask, 0.0, 1.0));

  float solidA = max(max(standbyRing * (0.55 + 0.45 * pulse), waveMask), crossMask);
  float a = clamp(solidA * (0.56 + 0.44 * pulse) + standbyGlow * 0.78, 0.0, 1.0);
  a = mix(a * open, step(0.42, max(max(standbyRing, waveMask), crossMask)) * step(0.16, open), flatMode);
  a *= mix(edgeM, step(0.5, edgeM), flatMode);
  return vec4(rgb, a);
}`,
});
