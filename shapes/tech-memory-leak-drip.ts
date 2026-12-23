// Shapes for tech.memory-leak-drip: a riveted leaking cistern with glowing pinholes, swelling lip beads, and a flashing puddle.
// Every animated term reads U (layer time 0..1) with integer cycles per period so the 2 s loop closes seamlessly.
import { defineShape } from '../core/define.ts';

/**
 * Upright riveted memory cistern tank with bolted horizontal bands, vertical sight-glass fill gauge,
 * jagged hairline cracks and glowing pinhole seep spots.
 * c0: main tank body (secondary); c1: bolted bands, cap & rim specular (accent); c2: sight-glass liquid & pinhole glow (primary).
 */
export const leakCistern = defineShape({
  name: 'leak-cistern',
  about:
    'A riveted upright industrial cistern with bolted collars, sight-glass fill gauge and glowing hairline pinholes: c0 tank shell, c1 collar/rim accents, c2 glowing fluid & leaks.',
  params: {
    /** Number of leaking pinholes along the lower tank face (1..4, rounded). */
    holes: 3,
    /** Integer drip cycles per period (1..4, rounded). */
    rate: 2,
    /** Glow intensity of pinhole seep flares (0.35..1.8). */
    glow: 1,
    /** Liquid level inside the sight-glass gauge (0.2..0.95). */
    fill: 0.68,
    /** Constant per-play phase offset 0..1. */
    phase: 0,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft translucent glow. */
    solid: 0,
    /** Solid opening/closing scale (0..1). */
    open: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= mix(0.02, 0.16, S)) return vec4(0.0);

  vec2 p = uv / max(op, 0.05);
  // Broad riveted industrial cylindrical tank with bolted top, mid & bottom flange bands.
  float bandFlare = 0.055 * exp(-pow(abs((p.y - 0.70) * 11.0), 2.0))
                  + 0.055 * exp(-pow(abs((p.y + 0.66) * 11.0), 2.0))
                  + 0.035 * exp(-pow(abs((p.y - 0.04) * 13.0), 2.0));
  vec2 b = vec2(0.66 + bandFlare, 0.74);
  vec2 q = abs(p) - b;
  float dBody = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.10;
  // Top dome cap and twin side pipe lugs for unmistakable industrial cistern silhouette.
  vec2 capQ = abs(p - vec2(0.0, 0.84)) - vec2(0.28, 0.06);
  float dCap = length(max(capQ, vec2(0.0))) + min(max(capQ.x, capQ.y), 0.0) - 0.04;
  float d = min(dBody, dCap) * op;

  float body = fill(d);
  float holes = clamp(floor(p_holes + 0.5), 1.0, 4.0);
  float rate = clamp(floor(p_rate + 0.5), 1.0, 4.0);
  float ph = fract(p_phase);
  float gAmt = clamp(p_glow, 0.3, 1.9);

  // Cylindrical highlight & bolted collar bands in c0 (secondary) and c1 (accent).
  float cylSpec = exp(-pow(abs((p.x + 0.28) * 3.8), 2.0));
  float rimLight = smoothstep(0.48, 0.74, abs(p.x));
  float collarA = 1.0 - smoothstep(0.05, 0.095, abs(p.y - 0.70));
  float collarB = 1.0 - smoothstep(0.05, 0.095, abs(p.y + 0.66));
  float collarC = 1.0 - smoothstep(0.04, 0.075, abs(p.y - 0.04));
  float capMask = step(0.76, p.y);
  float collars = clamp(collarA + collarB + collarC + capMask * 0.85, 0.0, 1.0);

  // Rivet studs along top & bottom collars.
  float rCell = fract((p.x + 0.70) * 4.5) - 0.5;
  float rivetD = length(vec2(rCell / 4.5, min(abs(p.y - 0.70), abs(p.y + 0.66))));
  float rivets = 1.0 - smoothstep(0.025, 0.045, rivetD);

  float accentMask = clamp(collars * 0.68 + mix(cylSpec * 0.38, step(0.44, cylSpec) * 0.45, S) + rimLight * 0.28 + rivets * 0.52, 0.0, 1.0);
  vec3 shellRgb = mix(c0, c1, accentMask);

  // Recessed vertical sight-glass fill gauge centered on the upper tank wall.
  vec2 gQ = abs(p - vec2(0.0, 0.22)) - vec2(0.12, 0.34);
  float dGauge = length(max(gQ, vec2(0.0))) + min(max(gQ.x, gQ.y), 0.0) - 0.03;
  float gaugeIn = 1.0 - smoothstep(-0.015, 0.015, dGauge);
  float gaugeRim = 1.0 - smoothstep(0.0, 0.036, abs(dGauge));
  float fillY = mix(-0.10, 0.54, clamp(p_fill, 0.15, 0.98));
  float waveY = 0.02 * sin(p.x * 22.0 + U * TURN * rate);
  float liquid = gaugeIn * (1.0 - smoothstep(fillY + waveY - 0.02, fillY + waveY + 0.02, p.y));
  float tick = gaugeIn * step(0.02, p.x) * (1.0 - smoothstep(0.012, 0.026, abs(fract((p.y + 0.16) * 5.0) - 0.5) / 5.0));

  shellRgb = mix(shellRgb, mix(c0, c1, 0.30), gaugeIn * 0.65);
  shellRgb = mix(shellRgb, c2, liquid * 0.94);
  shellRgb = mix(shellRgb, c1, clamp(gaugeRim * 0.88 + tick * 0.62, 0.0, 1.0));

  // Glowing jagged hairline fractures & pinhole seep mouths well-spaced across the lower face.
  float seepGlow = 0.0;
  float crackLine = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < holes) {
      float fracX = holes > 1.5 ? (fi / (holes - 1.0) - 0.5) * 0.96 : 0.0;
      float holeY = -0.50 + 0.16 * sin(fi * 2.4 + 0.9);
      vec2 hp = vec2(fracX, holeY);
      float cyc = fract(U * rate + fi / holes + ph);
      float pulse = 0.45 + 0.55 * smoothstep(0.0, 0.66, cyc) * (1.0 - 0.40 * smoothstep(0.70, 0.92, cyc));
      float distH = length(p - hp);
      float spot = exp(-distH * distH * (30.0 / max(gAmt, 0.4))) * pulse;
      seepGlow += spot;

      // Jagged diagonal hairline fracture climbing upward from the leaking pinhole.
      vec2 cr = p - hp;
      float crY = clamp(cr.y, 0.0, 0.34);
      float crDir = mod(fi, 2.0) * 2.0 - 1.0;
      float crX = cr.x - crY * (0.34 * crDir) - 0.032 * sin(crY * 38.0 + fi);
      float dCrack = length(vec2(crX, cr.y - crY));
      crackLine = max(crackLine, (1.0 - smoothstep(0.012, mix(0.034, 0.026, S), dCrack)) * (0.62 + 0.38 * pulse));
    }
  }

  float leakAmt = clamp(seepGlow * 0.92 + crackLine * 0.90, 0.0, 1.0);
  vec3 finalTank = mix(shellRgb, c2, mix(leakAmt, step(0.30, leakAmt) * 0.94, S));

  float boxMask = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloA = (1.0 - S) * EDGE * 0.40 * halo(max(d, 0.0), 0.18) * boxMask * clamp(0.45 + 0.55 * seepGlow, 0.0, 1.0) * op;
  float cover = max(body, haloA);
  vec3 bodyInked = inked(finalTank, d);
  vec3 rgb = mix(c2, bodyInked, clamp(body / max(cover, 1e-4), 0.0, 1.0));
  return vec4(rgb, cover);
}`,
});

/**
 * Swelling glowing memory-leak beads clinging to the cistern's pinholes before snapping off.
 * Stays cleanly anchored at the pinhole lips so beads never clump in the falling drop zone below.
 * c0: glowing bead body (primary); c1: hot luminous core (core); c2: specular glint rim (accent).
 */
export const pinholeBeads = defineShape({
  name: 'pinhole-beads',
  about:
    'Swelling glowing droplets gathering and elongating on staggered cistern pinholes before release: c0 liquid, c1 hot core, c2 glint rim.',
  params: {
    /** Number of pinholes (1..4, rounded). */
    holes: 3,
    /** Integer drip cycles per period (1..4, rounded). */
    rate: 2,
    /** Bead size and glow intensity multiplier (0.35..1.8). */
    glow: 1,
    /** Constant per-play phase offset 0..1. */
    phase: 0,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft translucent glow. */
    solid: 0,
    /** Solid opening/closing scale (0..1). */
    open: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= mix(0.02, 0.18, S)) return vec4(0.0);

  float holes = clamp(floor(p_holes + 0.5), 1.0, 4.0);
  float rate = clamp(floor(p_rate + 0.5), 1.0, 4.0);
  float ph = fract(p_phase);
  float gAmt = clamp(p_glow, 0.35, 1.8);

  float dMin = 10.0;
  float bestCore = 0.0;
  float bestSpec = 0.0;
  float bestGlow = 0.0;

  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < holes) {
      // Matches leakCistern pinhole horizontal positions (fracX in -0.48..+0.48).
      float px = holes > 1.5 ? (fi / (holes - 1.0) - 0.5) * 0.96 : 0.0;
      float py = 0.20 + 0.28 * sin(fi * 2.4 + 0.9);
      float cyc = fract(U * rate + fi / holes + ph);

      // Phase 0..0.72: gather and swell on the pinhole lip; 0.72..0.90: pinch off and drop cleanly; 0.90..1: fresh seed.
      float swell = smoothstep(0.0, 0.70, cyc);
      float pinch = 1.0 - smoothstep(0.72, 0.92, cyc);
      float beadR = (0.048 + 0.056 * swell) * (0.72 + 0.30 * gAmt) * op * (0.45 + 0.55 * pinch);
      float sag = 0.24 * swell * swell + 0.18 * smoothstep(0.70, 0.92, cyc);

      // Clean teardrop SDF hanging directly beneath the pinhole lip.
      vec2 q = uv - vec2(px, py - sag);
      float stretchY = 1.0 + 0.65 * swell;
      vec2 qs = vec2(q.x * (1.0 + 0.42 * clamp(q.y / max(beadR, 0.025), 0.0, 1.0)), q.y / stretchY);
      float dk = length(qs) - beadR;

      // Persistent tiny luminous pinhole mouth dot so the leak source stays anchored.
      float lipR = 0.042 * (0.72 + 0.28 * gAmt) * op;
      float dLip = length(uv - vec2(px, py)) - lipR;
      float dComb = min(dk, dLip);

      if (dComb < dMin) {
        dMin = dComb;
        float rNorm = clamp(length(qs) / max(beadR, 0.02), 0.0, 1.0);
        bestCore = clamp(1.0 - rNorm * 1.12, 0.0, 1.0);
        bestSpec = clamp(1.0 - length(q - vec2(-beadR * 0.26, beadR * 0.32)) / max(beadR * 0.42, 0.02), 0.0, 1.0);
        bestGlow = (0.55 + 0.45 * swell) * gAmt;
      }
    }
  }

  float body = fill(dMin);
  vec3 col = mix(c0, c1, mix(bestCore * 0.88, step(0.40, bestCore) * 0.92, S));
  col = mix(col, c2, mix(bestSpec * 0.72, step(0.45, bestSpec) * 0.85, S));

  float boxMask = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloA = (1.0 - S) * EDGE * 0.68 * clamp(bestGlow, 0.3, 1.5) * halo(max(dMin, 0.0), 0.16) * boxMask * op;

  float cover = max(body, haloA);
  float inkD = dMin * 1.25;
  vec3 bodyInked = inked(col, inkD);
  vec3 finalRgb = mix(c0, bodyInked, clamp(body / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});

/**
 * Luminous glowing memory puddle on the floor below the cistern that flashes once bright on each drop impact
 * and sends crisp concentric ripple rings outward before dimming.
 * c0: puddle body (primary); c1: impact flash & inner ripple crests (core); c2: outer meniscus & ripple echo (accent).
 */
export const leakPuddle = defineShape({
  name: 'leak-puddle',
  about:
    'A glowing elliptical floor puddle that flashes bright and sends concentric ripple rings outward with each drop: c0 pool, c1 flash/crest, c2 outer rim.',
  params: {
    /** Integer flash/ripple cycles per period (1..4, rounded). */
    rate: 2,
    /** Number of drop impact points across the puddle (1..4, rounded). */
    holes: 3,
    /** Flash and glow brightness multiplier (0.35..1.8). */
    glow: 1,
    /** Constant per-play phase offset 0..1. */
    phase: 0,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft translucent glow. */
    solid: 0,
    /** Solid opening/closing scale (0..1). */
    open: 1,
    /** Calm mode (1 slows ripple flashing for reduced motion). */
    calm: 0,
  },
  glsl: `vec4 shape(vec2 uv) {
  const float TURN = 6.2831853;
  float S = clamp(p_solid, 0.0, 1.0);
  float op = clamp(p_open, 0.0, 1.0);
  if (op <= mix(0.02, 0.16, S)) return vec4(0.0);

  float rate = clamp(floor(p_rate + 0.5), 1.0, 4.0);
  float holes = clamp(floor(p_holes + 0.5), 1.0, 4.0);
  float ph = fract(p_phase);
  float gAmt = clamp(p_glow, 0.35, 1.8);
  float live = 1.0 - clamp(p_calm, 0.0, 1.0);

  vec2 p = uv / max(op, 0.05);
  float ang = atan(p.y, p.x);
  float wobble = 0.05 * sin(ang * 3.0 + ph * TURN) + 0.03 * cos(ang * 5.0 - 0.9);
  float rad = 0.80 + wobble;
  float r = length(p);
  float d = (r - rad) * op;
  float body = fill(d);

  // Brief impact flash + expanding ripple rings timed to each pinhole's drop landing spot.
  float flash = 0.0;
  float ringCrest = 0.0;
  float ringEcho = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < holes) {
      float ix = holes > 1.5 ? (fi / (holes - 1.0) - 0.5) * 0.84 : 0.0;
      float iy = 0.09 * sin(fi * 2.7 + 0.4);
      float cyc = fract(U * rate + fi / holes + ph + 0.12);
      float dist = length(p - vec2(ix, iy));

      // Sharp bright pool flash right as the droplet lands, dimming smoothly before the next drop.
      float fPulse = exp(-cyc * 5.5) * (0.45 + 0.55 * live) + (1.0 - live) * 0.35;
      flash += exp(-dist * dist * 6.5) * fPulse;

      float ringR = mix(0.07, 0.78, live > 0.5 ? cyc : 0.42 + 0.16 * fi / max(holes, 1.0));
      float dRing = abs(dist - ringR);
      float rFade = 1.0 - smoothstep(0.62, 0.98, cyc);
      ringCrest = max(ringCrest, (1.0 - smoothstep(0.025, mix(0.088, 0.068, S), dRing)) * rFade);

      float echoR = mix(0.05, 0.66, fract(cyc + 0.35));
      float dEcho = abs(dist - echoR);
      ringEcho = max(ringEcho, (1.0 - smoothstep(0.025, mix(0.08, 0.062, S), dEcho)) * 0.78);
    }
  }

  float rimMask = smoothstep(rad - 0.24, rad - 0.04, r);
  float rimStep = mix(rimMask, step(rad - 0.16, r), S);
  vec3 col = mix(c0, c2, clamp(rimStep * 0.76 + ringEcho * 0.68, 0.0, 1.0));
  float hot = clamp(flash * 0.82 * gAmt + ringCrest * 0.88, 0.0, 1.0);
  col = mix(col, c1, mix(hot, step(0.36, hot) * 0.92, S));

  float boxMask = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float haloA = (1.0 - S) * EDGE * 0.58 * clamp(0.5 + 0.6 * flash * gAmt, 0.3, 1.5) * halo(max(d, 0.0), 0.19) * boxMask * op;

  float cover = max(body, haloA);
  vec3 bodyInked = inked(col, d);
  vec3 finalRgb = mix(c0, bodyInked, clamp(body / max(cover, 1e-4), 0.0, 1.0));
  return vec4(finalRgb, cover);
}`,
});
