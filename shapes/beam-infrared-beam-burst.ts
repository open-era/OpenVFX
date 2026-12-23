// Shapes for beam.infrared-beam-burst: a translucent hemispherical glass IR emitter dome (`irEmitterDome`)
// and a spreading cone of coded infrared pulse wavefronts (`irPulseCone`).
import { defineShape } from '../core/define.ts';

export const irEmitterDome = defineShape({
  name: 'ir-emitter-dome',
  about:
    'A clear hemispherical infrared diode dome facing +x: a rounded glass bulb with a housing collar, internal glowing ' +
    'diode cup, sweeping wake shimmer and curved glass specular highlight, painted with c0, c1 and c2.',
  params: {
    /** Shimmer sweep position across the glass dome (-0.6 to +0.9). */
    sweep: 0,
    /** Shifts internal glass tint balance between c0 (0) and c1/c2 (1). */
    tint: 0.5,
    /** Wake glow intensity inside the diode core (0.3..1.5). */
    wake: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // Capsule-like glass LED dome pointing along +x, strictly inside [-0.72, 0.72] of uv.
  float domeR = 0.5;
  float baseX = -0.34;
  float tipX = 0.18;
  float cx = clamp(uv.x, baseX, tipX);
  float dBulb = length(uv - vec2(cx, 0.0)) - domeR;
  // Flat collar lip at the back of the LED housing on the left.
  float dCollar = baseX - 0.16 - uv.x;
  float d = max(dBulb, dCollar);

  // Subtle rim collar band on the left base of the LED dome.
  float collarMask = 1.0 - smoothstep(baseX - 0.12, baseX + 0.04, uv.x);

  // Inner diode emitter cup sitting at the centre-left of the clear glass bulb.
  vec2 cupP = (uv - vec2(-0.14, 0.0)) * vec2(1.3, 1.0);
  float dCup = length(cupP) - 0.22;
  float inCup = fillw(dCup, 0.14);

  // Sweeping circuit-wake shimmer band sliding from the housing base out to the glass tip.
  float sweepBand = exp(-pow(abs((uv.x - p_sweep) / 0.24), 2.0));
  float wakeAmt = clamp(p_wake, 0.25, 1.6);

  // Curved glass rim reflection on the upper-front arc of the dome.
  float rimR = abs(length(uv - vec2(0.1, 0.0)) - 0.39) - max(0.046, PIXEL * 1.1);
  float rimArc = max(rimR, max(-uv.y + 0.05, -uv.x - 0.04));
  float glassGlint = fillw(rimArc, 0.14);

  // Tint-controlled body shading: c0 main hue, c1 deeper glass rim/collar, c2 bright wake shimmer & reflection.
  float rNorm = clamp(length(uv - vec2(-0.04, 0.0)) / 0.58, 0.0, 1.0);
  float tMix = clamp(p_tint, 0.0, 1.0);
  vec3 glassBase = mix(mix(c0, c1, rNorm * 0.65 + tMix * 0.45), mix(c1, c2, 0.35), tMix * 0.45);
  vec3 col = mix(glassBase, mix(c0, c2, 0.6), inCup * 0.88);
  col = mix(col, c1 * 0.82, collarMask * 0.72);
  col = mix(col, c2, clamp(sweepBand * 0.78 * wakeAmt + glassGlint * 0.92, 0.0, 1.0));

  float softGlow = smoothstep(0.18, 0.5, EDGE);
  float a = max(fill(d), softGlow * clamp(0.35 * wakeAmt, 0.15, 0.58) * halo(max(d, 0.0), 0.11));

  return vec4(inked(col, d), a);
}
`,
});

export const irPulseCone = defineShape({
  name: 'ir-pulse-cone',
  about:
    'A spreading cone of coded infrared pulse wavefront arcs marching along +x from the left emitter apex, ' +
    'aspect-aligned to the world cone angle and strictly bounded inside the quad.',
  params: {
    /** World-space cone half-angle in radians (0.2..0.95). */
    spread: 0.55,
    /** Number of coded pulse wavefront arcs across the cone (2..6). */
    pulses: 4,
    /** Forward march progress of the burst (0..1.5). */
    march: 0.5,
    /** Colour tint balance between c0 (0) and c1/c2 (1). */
    tint: 0.5,
    /** Width scale of each coded pulse arc (0..1.2, animate to 0 to close cleanly on flat themes). */
    arcWidth: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // Cone apex sits near the left interior of the quad; wavefronts march strictly inside [-0.74, 0.74].
  float asp = max(ASPECT, 0.25);
  vec2 pUv = uv - vec2(-0.74, 0.0);
  // Aspect-corrected vector so cone angle matches world-space guide ribbons exactly.
  vec2 pWorld = vec2(pUv.x * asp, pUv.y);
  float rWorld = length(pWorld);
  float r = rWorld / asp;
  float ang = abs(atan(pWorld.y, max(pWorld.x, 1e-4)));
  float halfAng = clamp(p_spread, 0.2, 0.96);

  // Keep cone strictly inside both angular bounds and quad box bounds (margin >= 0.22 on every edge).
  float dAngle = (ang - halfAng) * max(r, 0.18);
  float dBoxY = abs(uv.y) - 0.75;
  float dBoxX = max(-0.74 - uv.x, uv.x - 0.74);
  float dOuter = max(r - 1.44, max(dBoxY, dBoxX));
  float dCone = max(max(dAngle, dOuter), 0.08 - r);

  float nPulses = max(2.0, floor(p_pulses + 0.5));
  float arcScale = clamp(p_arcWidth, 0.0, 1.25);
  float march = clamp(p_march, 0.0, 1.65);

  // Leading wavefront advances from r = 0.14 to r = 1.40; wide train window shows 3-4 coded arcs marching together.
  float headR = 0.14 + 1.26 * min(1.0, march);
  float tailR = 0.08 + 1.32 * clamp((march - 0.62) / 0.78, 0.0, 1.0);
  float inTrain = max(r - headR, tailR - r);

  // Coded pulse bands: repeating wavefront arcs spaced by stepR, with bold lead burst and alternating data bits.
  float stepR = 1.16 / nPulses;
  float phaseR = (headR - r) / max(stepR, 0.08);
  float idx = floor(max(phaseR, 0.0));
  float frac = fract(max(phaseR, 0.0));
  float bitDuty = idx < 0.5 ? 0.42 : (mod(idx, 2.0) < 0.5 ? 0.34 : 0.24);
  float halfBand = max(bitDuty * stepR * 0.5 * arcScale, PIXEL * 0.95 * step(0.06, arcScale));
  float dWave = abs(frac - 0.5) * stepR - halfBand;

  // Intersect the coded wavefront arcs with the cone envelope and active pulse train window.
  float dArcs = max(max(dWave, dCone), inTrain);
  float arcA = fill(dArcs) * step(0.05, arcScale);

  // Soft translucent infrared cone haze on soft themes only (zero on flat toon/pixel so no grey fog).
  float softOnly = smoothstep(0.18, 0.5, EDGE);
  float coneFade = (1.0 - smoothstep(0.18, 1.4, r)) * smoothstep(0.06, 0.2, r);
  float hazeA = softOnly * 0.32 * arcScale * coneFade * fill(max(dCone, inTrain)) * (1.0 - smoothstep(0.0, halfAng, ang) * 0.4);

  // Colour coding across pulses: lead pulse in c2/c0, alternating coded data bits in c0 & c1, shifted by p_tint.
  float tMix = clamp(p_tint, 0.0, 1.0);
  float isLead = 1.0 - step(0.5, idx);
  float isAlt = mod(idx, 2.0);
  vec3 bitCol = mix(mix(c0, c1, isAlt), mix(c1, c2, isAlt), tMix * 0.7);
  vec3 arcCol = mix(bitCol, mix(c2, c0, 0.3), isLead * 0.88);
  vec3 hazeCol = mix(c1, c0, 0.4 + 0.3 * (1.0 - tMix));

  float a = max(arcA, max(hazeA, softOnly * 0.4 * arcScale * halo(max(dArcs, 0.0), 0.09)));
  vec3 col = mix(hazeCol, arcCol, clamp(arcA + 0.35 * (1.0 - step(0.04, dArcs)), 0.0, 1.0));

  float inkD = dArcs * 1.65;
  return vec4(inked(col, inkD), a);
}
`,
});
