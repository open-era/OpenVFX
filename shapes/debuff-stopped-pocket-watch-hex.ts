// Custom shapes for debuff.stopped-pocket-watch-hex (Hexed Watch Second Hand Stall):
//  - pocketWatch: ornate fantasy pocket watch with carved bezel, top stem & fluted winding crown,
//    bow ring loop, 12 radial hour tick marks, frozen hour/minute hands, a sleek second hand that
//    jerks forward and stalls between ticks, hairline hex cracks, and a pulsing silver dial glow.
//  - stasisSeal: outer notched clockwork-hex ring with 12 arcane dial teeth and locking stasis
//    crescents that tighten and flash whenever the second hand stalls.
//
// All colours come strictly from c0, c1, c2; all GLSL is WGSL-portable (no discard, loops <= 8).
import { defineShape } from '../core/define.ts';

/** Ornate fantasy pocket watch with jerking/stalling second hand, hairline crystal cracks and dial freeze-pulse. */
export const pocketWatch = defineShape({
  name: 'pocket-watch',
  about:
    'Ornate fantasy pocket watch frozen mid-tick: c0 carved bezel, winding crown, bow ring and major hands, ' +
    'c1 recessed watch dial, hour ticks and hairline cracks, c2 stalling second hand and silver freeze-pulse.',
  params: {
    /** Current angle (radians) of the thin second hand as it jerks and locks. */
    secAng: 1.1,
    /** Starting reference angle (radians) of the second hand to show its stalled jerk arc. */
    secStart: 0.65,
    /** Instantaneous silver freeze-pulse intensity 0..1 radiating from the dial center on each stall. */
    pulse: 0,
    /** Prominence of hairline hex cracks radiating from the central jewel pin (0.25..2.0). */
    crack: 1,
    /** 0..1 progress of hairline cracks spreading across the glass. */
    crackGrow: 1,
    /** 0 on dark backdrop, 1 on light backdrop (keeps silver pulse and crystal sheen bright & recolour-pure). */
    lightBg: 0,
  },
  glsl: `float sdSeg2(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-4), 0.0, 1.0);
  return length(pa - ba * h);
}

float sdBox2(vec2 p, vec2 b) {
  vec2 d = abs(p) - b;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0);
}

vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  float seed = PLAY * 6.2831853;

  // Watch body centered slightly low at (0, -0.10) so stem, crown and bow fit cleanly inside [-0.80, +0.80].
  vec2 c = vec2(0.0, -0.10);
  vec2 p = uv - c;
  float r = length(p);
  float ang = atan(p.y, p.x);

  float rCase = 0.56;
  float rDial = 0.445;

  // Main round watch case + stem neck + fluted crown + top bow loop.
  float dCase = r - rCase;
  float dStem = sdBox2(p - vec2(0.0, 0.59), vec2(0.055, 0.065)) - 0.01;
  float dCrown = sdBox2(p - vec2(0.0, 0.675), vec2(0.095, 0.040)) - 0.018;
  float dBow = abs(length(p - vec2(0.0, 0.745)) - 0.115) - 0.024;
  // Trim lower bow behind crown cleanly.
  float dWatch = min(min(dCase, dStem), min(dCrown, dBow));

  float cover = fillw(dWatch, 0.22);
  if (cover < 0.002 && EDGE <= 0.2) return vec4(0.0);

  float dialMask = fillw(r - rDial, 0.18);

  // --- Ornate carved bezel, crown & bow (c0) ---
  float bezelNorm = clamp((r - rDial) / max(rCase - rDial, 0.01), 0.0, 1.0);
  float bevelRidge = 0.72 + 0.34 * sin(bezelNorm * 3.14159) + 0.14 * cos(ang * 2.0 + 0.8);
  // Fluted ridges on the winding crown.
  float flute = 0.85 + 0.18 * sin(p.x * 110.0) * step(0.61, p.y);
  vec3 metalCol = c0 * mix(bevelRidge * flute, 0.82 + 0.22 * step(0.85, bevelRidge), flatMode);
  vec3 specCol = mix(c2, clamp(metalCol * 1.45 + (c0 + c1) * 0.42, 0.0, 1.0), p_lightBg);
  float bezelGlint = exp(-pow(abs(sin(ang - 0.85)), 2.0) * 10.0) * (1.0 - dialMask) * (0.45 + 0.35 * p_pulse);
  metalCol = mix(metalCol, specCol, clamp(mix(bezelGlint, step(0.45, bezelGlint) * 0.65, flatMode), 0.0, 0.75));

  // --- Recessed watch dial face (c1) ---
  float rn = r / rDial;
  float dialShade = 0.84 + 0.22 * (1.0 - rn * rn) - 0.12 * smoothstep(0.75, 1.0, rn);
  vec3 dialCol = c1 * dialShade;
  // Subtle inner chapter ring groove.
  float chapterRing = exp(-pow(abs((rn - 0.78) / 0.026), 2.0));
  dialCol = mix(dialCol, c0 * 0.55, chapterRing * 0.45);

  // 12 crisp radial hour tick marks around the dial!
  float sector = fract((ang + 3.14159265) / 6.2831853 * 12.0 + 0.5) - 0.5;
  float arcDist = abs(sector) * (6.2831853 / 12.0) * r;
  // Emphasize the 4 cardinal 12/3/6/9 ticks!
  float cardSector = fract((ang + 3.14159265) / 6.2831853 * 4.0 + 0.5) - 0.5;
  float isCard = step(abs(cardSector), 0.14);
  float tickInner = mix(0.355, 0.315, isCard);
  float tickW = mix(0.011, 0.020, isCard);
  float inTickR = smoothstep(tickInner - 0.008, tickInner + 0.008, r) * (1.0 - smoothstep(0.415, 0.428, r));
  float tickMask = (1.0 - smoothstep(tickW * 0.6, tickW * 1.15, arcDist)) * inTickR;
  dialCol = mix(dialCol, c0 * 0.42, tickMask * 0.88);

  // Swept clockwise ghost-arc behind the jerking second hand so the stalled lunge reads clearly!
  float cwFromStart = mod(p_secStart - ang + 6.2831853, 6.2831853);
  float jerkSpan = clamp(p_secStart - p_secAng, 0.0, 2.8);
  float inJerkArc = step(cwFromStart, jerkSpan) * step(0.02, jerkSpan)
                  * smoothstep(0.08, 0.14, r) * (1.0 - smoothstep(0.38, 0.42, r));
  float arcFade = clamp(cwFromStart / max(jerkSpan, 0.05), 0.0, 1.0);
  dialCol = mix(dialCol, specCol, inJerkArc * arcFade * (0.28 + 0.34 * p_pulse));

  // Branching hairline hex cracks crawling from the central jewel pin across the crystal!
  float crackReach = rDial * clamp(p_crackGrow * (0.42 + 0.34 * p_crack), 0.18, 0.96);
  float crackHit = 0.0;
  for (int i = 0; i < 5; i++) {
    float fi = float(i);
    float ca = fi * 1.256637 + 0.38 + seed * 0.15;
    vec2 cDir = vec2(cos(ca), sin(ca));
    vec2 cPerp = vec2(-cDir.y, cDir.x);
    float along = dot(p, cDir);
    float bend = 0.024 * sin(along * 26.0 + fi * 2.1) * smoothstep(0.04, 0.25, along);
    float distC = abs(dot(p, cPerp) - bend);
    float cLen = crackReach * (0.72 + 0.28 * fract(sin(fi * 17.3 + 1.1) * 43.0));
    float segM = smoothstep(0.02, 0.05, along) * (1.0 - smoothstep(cLen - 0.02, cLen + 0.015, along));
    float cW = (0.0055 + 0.0055 * clamp(p_crack, 0.25, 2.0)) * (1.0 - 0.45 * clamp(along / max(cLen, 0.1), 0.0, 1.0));
    float line = (1.0 - smoothstep(cW * 0.5, cW * 1.35, distC)) * segM;
    crackHit = max(crackHit, line);
  }
  float crackStyled = mix(crackHit, step(0.38, crackHit), flatMode);
  dialCol = mix(dialCol, mix(c0 * 0.35, specCol, 0.62), crackStyled * clamp(0.45 + 0.35 * p_crack, 0.35, 0.95));

  // Silver freeze-pulse ring radiating from the central jewel pin whenever the second hand stalls!
  float pulseWave = exp(-pow(abs((rn - (0.20 + 0.68 * (1.0 - p_pulse))) / 0.14), 2.0)) * p_pulse;
  float centerGlow = exp(-rn * rn * 6.0) * (0.26 + 0.68 * p_pulse);
  dialCol = mix(dialCol, specCol, clamp(mix(pulseWave * 0.72 + centerGlow * 0.60, step(0.32, pulseWave + centerGlow * 0.62) * 0.78, flatMode), 0.0, 0.86));

  // --- Frozen Hour & Minute Hands (c0 dark carved brass) ---
  float hAng = 2.38 + seed * 0.08;
  float mAng = 0.62 + seed * 0.08;
  vec2 hTip = vec2(cos(hAng), sin(hAng)) * 0.245;
  vec2 mTip = vec2(cos(mAng), sin(mAng)) * 0.36;
  float dHour = sdSeg2(p, vec2(0.0), hTip) - 0.026;
  float dMin = sdSeg2(p, vec2(0.0), mTip) - 0.018;
  float majorHands = fillw(min(dHour, dMin), 0.14);
  dialCol = mix(dialCol, c0 * 0.34, majorHands * 0.94);

  // --- Sleek Thin Second Hand jerking forward and stalling between ticks (shadow-backed for high contrast!) ---
  vec2 sDir = vec2(cos(p_secAng), sin(p_secAng));
  float dSec = sdSeg2(p, -sDir * 0.11, sDir * 0.41) - 0.013;
  float dSecHalo = sdSeg2(p, -sDir * 0.115, sDir * 0.415) - 0.025;
  float secBack = fillw(dSecHalo, 0.16);
  float secMask = fillw(dSec, 0.14);
  dialCol = mix(dialCol, c0 * 0.28, secBack * 0.65);
  dialCol = mix(dialCol, specCol, secMask * 0.98);

  // Central jewel pivot pin.
  float dPin = r - 0.044;
  float pinMask = fillw(dPin, 0.14);
  dialCol = mix(dialCol, mix(c0, specCol, 0.55 + 0.35 * p_pulse), pinMask);

  // Subtle curved crystal dome specular reflection at upper-left of the watch glass.
  float domeSpec = exp(-pow(length((p - vec2(-0.16, 0.18)) * vec2(1.1, 1.8)) / 0.14, 2.0)) * 0.32;
  dialCol = mix(dialCol, specCol, mix(domeSpec, step(0.18, domeSpec) * 0.35, flatMode));

  // Composite bezel + dial with crisp inner bezel rim seam on flat themes!
  vec3 col = mix(metalCol, dialCol, dialMask);
  float innerRim = (1.0 - smoothstep(0.0, mix(0.012, 0.022, flatMode), abs(r - rDial))) * flatMode;
  col = mix(col, col * 0.38, innerRim * 0.72);

  float outerHalo = EDGE * 0.26 * halo(max(dWatch, 0.0), 0.14) * (0.6 + 0.55 * p_pulse);
  float alpha = mix(max(cover, outerHalo), cover, flatMode);
  vec3 finalCol = mix(c1, inked(col, dWatch), clamp(cover / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(finalCol, clamp(alpha, 0.0, 1.0));
}`,
});

/** Outer notched clockwork-hex stasis seal tightening around the stopped pocket watch. */
export const stasisSeal = defineShape({
  name: 'stasis-seal',
  about:
    'Notched arcane clockwork stasis seal framing a stopped pocket watch: c0 vivid hex ring and 12 clock teeth, ' +
    'c1 inner lock arcs, c2 flashing stall pulse glints.',
  params: {
    /** Outer seal ring radius inside the quad (0.52..0.78). */
    radius: 0.68,
    /** Instantaneous pulse flash 0..1 when the second hand stalls. */
    pulse: 0,
    /** Subtle locked rotation angle (radians). */
    spin: 0,
    /** 0 on dark backdrop, 1 on light backdrop. */
    lightBg: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  float flatMode = step(EDGE, 0.2);
  vec2 p = rot2(p_spin) * uv;
  float r = length(p);
  float ang = atan(p.y, p.x);

  // Outer broken clockwork ring with 4 clean cardinal notches (chunkier fill on flat themes for crisp cel ink!).
  float ringW = mix(0.028, 0.042, flatMode) + 0.012 * p_pulse;
  float cardGap = abs(fract((ang + 3.14159265) / 6.2831853 * 4.0 + 0.5) - 0.5);
  float dRing = abs(r - p_radius) - ringW + (1.0 - smoothstep(0.02, 0.06, cardGap)) * 0.12;

  // 12 radial clockwork teeth projecting outward around the stasis seal!
  float sec12 = fract((ang + 3.14159265) / 6.2831853 * 12.0 + 0.5) - 0.5;
  float toothArc = abs(sec12) * (6.2831853 / 12.0) * max(r, 0.1);
  float toothR = max(r - (p_radius + 0.082), (p_radius + 0.005) - r);
  float dTeeth = max(toothArc - mix(0.024, 0.032, flatMode), toothR);

  // Twin opposing inner lock-bar crescents!
  float a2 = fract((ang + 0.4) / 3.14159265);
  float arcSpan = smoothstep(0.08, 0.18, a2) * (1.0 - smoothstep(0.68, 0.80, a2));
  float dInner = abs(r - (p_radius - 0.102)) - (mix(0.018, 0.028, flatMode) + 0.008 * p_pulse) + (1.0 - arcSpan) * 0.15;

  float dSeal = min(min(dRing, dTeeth), dInner);
  float inside = fillw(dSeal, 0.20);
  if (inside < 0.002 && EDGE <= 0.2) return vec4(0.0);

  float onInner = step(dInner, min(dRing, dTeeth));
  vec3 baseCol = mix(c0, c1, onInner * 0.65);
  vec3 specCol = mix(c2, clamp(baseCol * 1.65 + (c0 + c1) * 0.35, 0.0, 1.0), p_lightBg);
  float flash = clamp(0.22 + 0.58 * p_pulse, 0.0, 0.82);
  vec3 col = mix(baseCol, specCol, mix(flash, step(0.48, p_pulse) * 0.55, flatMode));

  float outerHalo = EDGE * 0.32 * halo(max(dSeal, 0.0), 0.10) * (0.6 + 0.55 * p_pulse);
  float alpha = mix(max(inside, outerHalo), inside, flatMode);
  vec3 finalCol = mix(c0, inked(col, dSeal), clamp(inside / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(finalCol, clamp(alpha, 0.0, 1.0));
}`,
});
