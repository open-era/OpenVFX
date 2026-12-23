// Custom shapes for ambient.breathing-pacer-orb:
// - lanternHalo: wide atmospheric breathing aura blooming around the paper orb (single clean outer aura in flat themes)
// - paperLanternOrb: round paper-like lantern orb with mulberry fiber grain, curved lantern ribs and soft swelling edge
// - pacerCore: warm glowing inner lantern core that concentrates as the orb eases back
// - pacerGuideRing: delicate concentric pacing cadence ring with evenly spaced breath-marker beads
import { defineShape } from '../core/define.ts';

/** Soft breathing halo aura blooming around the paper lantern orb. */
export const lanternHalo = defineShape({
  name: 'lantern-halo',
  about:
    'A soft atmospheric breathing halo blooming around the paper orb: c0 luminous halo bloom, c1 deep outer tint, ' +
    'c2 bright inner breath crown. Swells smoothly with cycles whole breaths per period.',
  params: {
    baseR: 0.50,
    swell: 0.28,
    cycles: 2,
    spread: 1,
    phase: 0,
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float r = length(uv);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float breath = 0.5 - 0.5 * cos(TURN * (U * cyc + p_phase));

  // Keep comfortably padded inside quad (max outer radius <= 0.84) so borders never clip
  float R = clamp(p_baseR + p_swell * breath, 0.24, 0.74);
  float outerR = min(0.84, R + (0.14 + 0.08 * clamp(p_spread, 0.4, 1.6)) * (0.62 + 0.38 * breath));
  float dOuter = r - outerR;

  // Soft themes: hollow-centred atmospheric bloom around the paper rim (prevents additive white blowout at center)
  float outerFall = 1.0 - smoothstep(R * 0.42, outerR, r);
  float centerEase = smoothstep(0.0, R * 0.62, r);
  float ripple = 0.5 + 0.5 * cos((r - R * 0.72) * 16.0 - breath * 2.0);
  float softA = pow(clamp(outerFall, 0.0, 1.0), mix(1.8, 1.3, breath)) * (0.38 + 0.62 * centerEase) * (0.72 + 0.20 * ripple);

  // Flat themes: one clean solid breathing aura disc behind the orb (clear accent colour, no stacked black rings!)
  float flatA = fill(dOuter);
  float a = mix(softA, flatA, S);

  float radNorm = clamp(r / max(outerR, 0.1), 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.28, 0.74, radNorm));
  col = mix(col, c1, smoothstep(0.76, 0.98, radNorm) * 0.55);

  return vec4(inked(col, dOuter), clamp(a, 0.0, 1.0));
}`,
});

/** Round paper-like lantern orb with mulberry paper fibers, curved bamboo ribs and soft swelling edge. */
export const paperLanternOrb = defineShape({
  name: 'paper-lantern-orb',
  about:
    'A round paper-like lantern orb that swells slowly outward until its edge is soft and wide, then eases back ' +
    'to a compact glowing core: c0 pale paper lantern shell, c1 curved bamboo ribs and lower shade, c2 warm core glow.',
  params: {
    minR: 0.30,
    maxR: 0.78,
    cycles: 2,
    ribs: 8,
    coreGlow: 1,
    phase: 0,
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  // Smooth cosine breath: 0 at compact glowing core, 1 at wide soft swollen orb, zero sharp change
  float breath = 0.5 - 0.5 * cos(TURN * (U * cyc + p_phase));
  float R = clamp(mix(p_minR, p_maxR, breath), 0.18, 0.80);

  float r = length(uv);
  float d = r - R;
  vec2 s = uv / max(R, 0.05);
  float r2 = min(dot(s, s), 1.0);
  float z = sqrt(1.0 - r2);

  // Spherical lantern coordinates for clearly readable curved bamboo meridian ribs
  float nRibs = max(4.0, floor(p_ribs + 0.5));
  float lon = atan(s.x, max(z, 0.06));
  float lat = asin(clamp(s.y, -0.99, 0.99));
  float px = max(PIXEL, 0.01);
  float ribScale = mix(1.0, 0.72, step(0.035, px));
  float ribPhase = lon * (nRibs * 0.5 * ribScale);
  float ribLine = pow(abs(sin(ribPhase)), 6.0) * (1.0 - smoothstep(0.62, 0.96, abs(s.y)));
  // Subtle horizontal paper-lantern ring bands (north/south collar + delicate mid-ribs)
  float collar = smoothstep(0.76, 0.86, abs(s.y)) * (1.0 - smoothstep(0.92, 0.98, abs(s.y)));
  float pleats = pow(abs(sin(lat * 3.5)), 10.0) * 0.22;

  // Handmade mulberry paper fiber texture (gentle, organic, pixel-safe)
  float fScale = mix(1.0, 0.52, step(0.035, px));
  vec2 paperUv = s * 7.2 * fScale + vec2(fract(PLAY * 5.7) * 9.0, fract(PLAY * 11.3) * 9.0);
  float fiber1 = vnoise(paperUv);
  float fiber2 = vnoise(rot2(0.85) * paperUv * 2.1 + 3.4);
  float paperGrain = 0.6 * fiber1 + 0.4 * fiber2;

  // Inner warm radiance spreading through the paper shell (kept rich, not blown out)
  float innerLight = exp(-r2 * mix(2.6, 1.45, breath)) * clamp(p_coreGlow, 0.35, 1.8);
  float domeShade = clamp(0.55 + 0.35 * s.y - 0.18 * s.x, 0.0, 1.0);
  float rimDark = pow(1.0 - z, 1.55);

  // Colour composition: pale paper shell (c0), curved bamboo ribs & lower shade (c1), inner lantern warmth (c2)
  vec3 col = mix(c0, c1, clamp(0.32 * rimDark + 0.24 * (1.0 - domeShade) + 0.16 * (1.0 - paperGrain), 0.0, 0.66));
  col = mix(col, c1, clamp((ribLine * 0.52 + collar * 0.45 + pleats) * mix(1.0, 0.78, breath), 0.0, 0.66));
  col = mix(col, c2, clamp(innerLight * mix(0.56, 0.46, S) + 0.09 * paperGrain, 0.0, 0.78));

  // As the orb swells outward, its edge softens wide in soft themes; in flat themes it stays crisp and solid.
  float edgeFeather = mix(0.035, 0.16, breath);
  float softFill = 1.0 - smoothstep(-edgeFeather * 0.45, edgeFeather, d);
  float softHalo = EDGE * (0.24 + 0.28 * breath) * halo(max(d, 0.0), 0.11 + 0.09 * breath);
  float softA = max(softFill, softHalo);
  float flatA = fill(d);
  float a = mix(softA, flatA, S);

  return vec4(inked(col, d), clamp(a, 0.0, 1.0));
}`,
});

/** Warm glowing inner lantern core that concentrates as the orb eases back. */
export const pacerCore = defineShape({
  name: 'pacer-core',
  about:
    'The small glowing lantern core at the centre of the breathing orb: c0 hot core heart, c1 warm inner bloom, ' +
    'c2 accent hearth ring.',
  params: {
    radius: 0.36,
    cycles: 2,
    glow: 1,
    phase: 0,
    solid: 0,
  },
  thin: '',
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float breath = 0.5 - 0.5 * cos(TURN * (U * cyc + p_phase));

  // Core remains compact and concentrated at exhale (breath = 0) and softens slightly on inhale
  float R = clamp(p_radius * (0.72 + 0.34 * breath) * (0.66 + 0.34 * clamp(p_glow, 0.35, 1.8)), 0.12, 0.68);
  float r = length(uv);
  float d = r - R;
  float rn = clamp(r / max(R, 0.05), 0.0, 1.0);

  vec3 col = mix(c0, c1, smoothstep(0.12, 0.72, rn));
  col = mix(col, c2, smoothstep(0.65, 1.0, rn) * mix(0.28, 0.55, S));

  // Soft themes: velvety seamless candle-in-paper diffusion (no hard bullseye ring); flat themes: crisp cel core disc
  float softA = exp(-rn * rn * 3.1) * (1.0 - smoothstep(0.72, 1.0, rn));
  float flatA = fill(d);
  float a = mix(softA, flatA, S);

  return vec4(mix(col, inked(col, d * 1.4), S), clamp(a, 0.0, 1.0));
}`,
});

/** Concentric pacing cadence ring with evenly spaced breath-marker beads. */
export const pacerGuideRing = defineShape({
  name: 'pacer-guide-ring',
  about:
    'A serene pacing guide ring with small evenly spaced beads that breathes gently around the orb: ' +
    'c0 subtle ring line, c1 accent cadence beads, c2 bright peak bead sheen.',
  params: {
    minR: 0.44,
    maxR: 0.80,
    width: 0.026,
    cycles: 2,
    beads: 6,
    phase: 0,
    solid: 0,
  },
  thin: 'width',
  glsl: `
vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float cyc = max(1.0, floor(p_cycles + 0.5));
  float breath = 0.5 - 0.5 * cos(TURN * (U * cyc + p_phase));

  float R = clamp(mix(p_minR, p_maxR, breath), 0.26, 0.82);
  float px = max(PIXEL, 0.009);
  float halfW = max(clamp(p_width, 0.010, 0.068) * 0.5, 0.72 * px);
  float r = length(uv);
  float dRing = abs(r - R) - halfW;

  // Evenly spaced calm cadence beads rotating slowly by 1/beads per period (exact seamless symmetry!)
  float nBeads = max(4.0, floor(p_beads + 0.5));
  float sector = TURN / nBeads;
  float ang = atan(uv.y, uv.x) - sector * U;
  float localA = mod(ang + 0.5 * sector, sector) - 0.5 * sector;
  float beadR = max(halfW * (2.5 + 0.55 * breath), 1.25 * px);
  vec2 pLocal = vec2(cos(localA) * r - R, sin(localA) * r);
  float dBead = length(pLocal) - beadR;

  float ringA = max(stroke(r - R, halfW * 1.8), (1.0 - S) * EDGE * 0.35 * halo(max(dRing, 0.0), halfW * 2.6));
  float beadA = max(fill(dBead), (1.0 - S) * EDGE * 0.55 * halo(max(dBead, 0.0), beadR * 1.8));
  float a = max(ringA * mix(0.72, 1.0, S), beadA);

  // Thin ring stays coloured (no heavy ink ring); beads get clean light ink so they read crisply like lantern pearls
  vec3 ringCol = mix(c0, c1, 0.35 * breath);
  vec3 beadCol = mix(c1, c2, clamp(0.45 + 0.42 * breath, 0.0, 0.85));
  vec3 col = mix(ringCol, inked(beadCol, dBead * 1.5), fill(dBead));

  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
