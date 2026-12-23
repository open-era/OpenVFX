// Custom SDF shapes for ambient.salvage-yard-magnet-crane: a round industrial electromagnet drum
// with tightly wound copper coils, a breathing magnetic rim halo, harmonic hum ripples, and corona arcs.
import { defineShape } from '../core/define.ts';

/**
 * Round hanging electromagnet drum with bolted outer casing, three bold crane-chain lugs,
 * concentric tightly wound copper coil rings, and a central steel pole hub.
 * c0: drum housing & pole plate (secondary), c1: glowing wound copper coils (accent), c2: hot coil highlights (core).
 */
export const magnetDrum = defineShape({
  name: 'magnet-drum',
  about: 'A round lifting electromagnet drum with concentric wound copper coils, mounting lugs and a pulsing coil glow.',
  params: { radius: 0.62, windings: 5, glow: 1, beat: 0.5, lugTurn: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-6);
  float rad = max(p_radius, 0.05);

  // Main circular drum casing + three proud radial crane-chain lifting lugs spaced 120 degrees apart.
  float lugAng = mod(ang - p_lugTurn + 1.0471975, 2.0943951) - 1.0471975;
  vec2 lugP = vec2(r * cos(lugAng) - rad * 1.01, r * sin(lugAng));
  float dLug = length(max(abs(lugP) - vec2(rad * 0.14, rad * 0.095), 0.0)) - rad * 0.035;
  float dBody = min(r - rad, dLug);
  // Subtle circular eyelet pins on the three lugs.
  float lugEye = 1.0 - smoothstep(rad * 0.035, rad * 0.055, length(lugP - vec2(rad * 0.05, 0.0)));

  // Concentric wound copper coil channel between inner steel pole hub (0.26*rad) and outer steel collar (0.82*rad).
  float innerPole = rad * 0.26;
  float outerCollar = rad * 0.82;
  float inCoil = step(innerPole, r) * step(r, outerCollar);
  float coilT = clamp((r - innerPole) / max(outerCollar - innerPole, 0.001), 0.0, 1.0);
  float windCount = max(floor(p_windings + 0.5), 2.0);
  float groove = 0.5 + 0.5 * cos(coilT * windCount * 6.2831853);
  float grooveSharp = smoothstep(0.16, 0.84, groove);

  // Six recessed rivets around the outer steel collar + central hub cap highlight.
  float rivAng = mod(ang - p_lugTurn + 0.5235988, 1.0471975) - 0.5235988;
  vec2 rivP = vec2(r * cos(rivAng) - rad * 0.91, r * sin(rivAng));
  float rivet = 1.0 - smoothstep(rad * 0.025, rad * 0.045, length(rivP));
  float rimBevel = 1.0 - smoothstep(0.0, rad * 0.065, abs(r - rad * 0.85));
  float hubRing = 1.0 - smoothstep(0.0, rad * 0.05, abs(r - innerPole * 0.72));

  float soft = step(0.2, EDGE);
  float cov = fillw(dBody, max(rad * 1.4, 0.12));

  // Colour mix: steel housing in c0, glowing wound copper coils in c1, energized crest & rivet glints in c2.
  float coilHeat = clamp((0.48 + 0.36 * p_glow) * (0.72 + 0.35 * p_beat), 0.22, 1.0);
  vec3 housingCol = mix(c0, c2, clamp(rimBevel * 0.22 + hubRing * 0.3 + rivet * 0.4 + lugEye * 0.45, 0.0, 0.75));
  vec3 coilCol = mix(mix(c0, c1, 0.72), mix(c1, c2, clamp(0.24 + 0.38 * p_glow * (0.65 + 0.45 * p_beat), 0.0, 0.92)), grooveSharp);

  // Flat themes keep crisp quantized coil rings and bold hub/lug accents.
  vec3 flatCoil = mix(c0, mix(c1, c2, step(0.66, groove) * clamp(0.35 + 0.38 * p_beat, 0.0, 0.85)), step(0.34, groove));
  vec3 baseCol = mix(mix(housingCol, flatCoil, inCoil), mix(housingCol, coilCol, inCoil * coilHeat), soft);

  // Subtle soft-theme energized coil bloom right around the drum rim (strictly decaying inside quad).
  float quadFade = 1.0 - smoothstep(0.7, 0.98, r);
  float rimGlow = EDGE * halo(max(dBody, 0.0), rad * (0.14 + 0.09 * p_glow)) * (0.42 + 0.25 * p_beat) * quadFade * step(0.05, rad);
  float a = mix(cov, max(cov, rimGlow), soft);

  vec3 solidInked = inked(baseCol, dBody * max(1.0, 0.11 / max(rad, 0.01)));
  vec3 finalCol = mix(c1, solidInked, clamp(cov / max(a, 0.001), 0.0, 1.0));
  return vec4(finalCol, a);
}`,
});

/**
 * Breathing luminous magnetic rim halo with slowly turning dipole flux brackets around the electromagnet.
 * c0: magnetic halo & flux arcs (primary), c1: bright rim discharge line (core), c2: outer harmonic glow (secondary).
 */
export const magnetHalo = defineShape({
  name: 'magnet-halo',
  about: 'A breathing luminous magnetic rim halo with slowly turning flux arcs around an electromagnet.',
  params: { radius: 0.62, width: 0.08, glow: 0.22, arcs: 4, spin: 1, beat: 0.5, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-6) / 6.2831853 + 1.0;
  float hw = p_width * 0.5;
  float on = step(0.0015, hw);
  float drawHw = max(hw, 0.72 * PIXEL);

  // Standing luminous ring hugging just outside the outer rim of the magnet drum.
  float sdRim = r - p_radius;
  float dRim = abs(sdRim) - drawHw;

  // Slowly orbiting dipole flux bracket segments slightly outside the rim (integer spin guarantees seamless wrap).
  float cnt = max(floor(p_arcs + 0.5), 2.0);
  float seg = fract(ang * cnt - U * p_spin * cnt + p_phase);
  float segMask = smoothstep(0.08, 0.18, seg) * (1.0 - smoothstep(0.64, 0.74, seg));
  float arcR = p_radius + drawHw * 2.4 + 0.032 * p_beat;
  float arcHw = drawHw * (0.55 + 0.35 * p_beat) * segMask;
  float dArc = abs(r - arcR) - max(arcHw, 0.65 * PIXEL);
  float arcOn = step(max(0.002, 0.75 * px), arcHw) * on;

  float soft = step(0.2, EDGE);
  float edgeFade = 1.0 - smoothstep(0.72, 0.98, r);

  // Soft themes: glowing magnetic rim + outer halo bloom + luminous flux arcs.
  float rimSoft = fillw(dRim, max(drawHw * 2.4, 0.07)) * on;
  float arcSoft = fillw(dArc, max(drawHw * 2.2, 0.06)) * smoothstep(0.05, 0.2, segMask) * on;
  float bloom = EDGE * halo(max(dRim, 0.0), max(p_glow, 0.03)) * (0.58 + 0.3 * p_beat) * edgeFade * on;
  float aSoft = max(max(rimSoft, arcSoft * 0.88), bloom);
  float hotRim = (1.0 - smoothstep(0.0, max(drawHw * 0.75, 0.005), abs(sdRim))) * rimSoft;
  vec3 softCol = mix(c2, c0, smoothstep(0.0, 0.6, max(rimSoft, arcSoft) + bloom * 0.35));
  softCol = mix(softCol, c1, hotRim * (0.55 + 0.35 * p_beat));

  // Flat themes: crisp solid rim band and rotating solid flux arcs (zero translucent ghosting).
  float rimFlat = fillw(dRim, max(drawHw * 2.0, 0.06)) * on;
  float arcFlat = fillw(dArc, max(drawHw * 1.8, 0.06)) * arcOn;
  float aFlat = max(rimFlat, arcFlat);
  vec3 flatCol = mix(c0, c1, step(abs(sdRim), drawHw * 0.32) * rimFlat);
  float dUnion = arcOn > 0.5 ? min(dRim, dArc) : dRim;
  flatCol = inked(flatCol, dUnion * max(1.0, 0.15 / max(drawHw, 0.0001)));

  return vec4(mix(flatCol, softCol, soft), mix(aFlat, aSoft, soft));
}`,
});

/**
 * Expanding round electromagnetic hum ripple ring with subtle harmonic field shimmer.
 * c0: primary magnetic wave (primary), c1: inner bright crest (core).
 */
export const magnetRipple = defineShape({
  name: 'magnet-ripple',
  about: 'An expanding round magnetic hum wave with gentle harmonic shimmer that thins away cleanly.',
  params: { radius: 0.7, width: 0.065, bloom: 0.1, lobes: 8, shimmer: 0.25, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-6);

  // Pure round wave radius with gentle harmonic brightness/width shimmer around the circumference.
  float harm = 0.5 + 0.5 * sin(ang * floor(p_lobes + 0.5) + p_phase * 6.2831853);
  float sd = r - p_radius;
  float hw = p_width * 0.5 * (1.0 - p_shimmer * 0.3 + p_shimmer * 0.3 * harm);
  float on = step(max(0.004, 1.35 * px), hw);
  float drawHw = max(hw, 0.72 * PIXEL);
  float d = abs(sd) - drawHw;

  float soft = step(0.2, EDGE);
  float edgeFade = 1.0 - smoothstep(0.78, 0.98, r);

  float bodySoft = fillw(d, max(drawHw * 2.4, 0.06));
  float haloSoft = EDGE * halo(max(d, 0.0), max(p_bloom, 0.02)) * (0.48 + 0.2 * harm) * edgeFade;
  float aSoft = max(bodySoft, haloSoft) * step(0.0015, hw);
  float inner = 1.0 - smoothstep(-drawHw, drawHw, sd);
  vec3 softCol = mix(c0, c1, inner * (0.38 + 0.25 * harm) * bodySoft);

  // Flat themes: crisp solid round magnetic wave band thinning cleanly to zero with no hairline residue.
  float aFlat = stroke(sd, max(hw, 0.72 * PIXEL)) * on;
  vec3 flatCol = mix(c1, c0, step(-hw * 0.32, sd));
  flatCol = inked(flatCol, d * max(1.0, 0.16 / max(drawHw, 0.0001)));

  return vec4(mix(flatCol, softCol, soft), mix(aFlat, aSoft, soft));
}`,
});

/**
 * Crisp inductive corona discharge arcs crackling cleanly around the magnet drum perimeter.
 * c0: arc bolt body (accent), c1: hot discharge core (core).
 */
export const magnetArcs = defineShape({
  name: 'magnet-arcs',
  about: 'Short crackling inductive corona arcs pulsing around the outer rim of an electromagnet.',
  params: { radius: 0.65, reach: 0.16, width: 0.036, count: 6, beat: 0.5, laps: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float ang = atan(uv.y, uv.x + 1e-6) / 6.2831853 + 1.0;

  float cnt = max(floor(p_count + 0.5), 3.0);
  // Smooth periodic phase around U (integer laps) so the loop wraps with zero discontinuity at U=0 and U=1.
  float tPhase = U * 6.2831853 * max(floor(p_laps + 0.5), 1.0);
  float sector = floor(fract(ang + p_phase) * cnt);
  float localA = (fract(fract(ang + p_phase) * cnt) - 0.5) * 6.2831853 / cnt;

  float pulseA = 0.5 + 0.5 * sin(tPhase + sector * 2.39996 + p_phase * 6.2831853);
  float zig = 0.55 * sin(localA * 22.0 + tPhase * 2.0 + sector * 4.1)
            + 0.45 * cos(localA * 37.0 - tPhase + sector * 2.7);
  float arcCenter = p_radius + p_reach * (0.32 + 0.55 * pulseA) * (0.65 + 0.45 * p_beat) + zig * p_reach * 0.28;

  // Angular span of each crackling arc: tapers cleanly to 0 at sector ends.
  float span = 0.4 / cnt * 6.2831853;
  float angEnv = (1.0 - smoothstep(span * 0.35, span, abs(localA))) * smoothstep(0.12, 0.55, pulseA);
  float hw = p_width * 0.5 * angEnv * (0.7 + 0.45 * p_beat);
  float on = step(max(0.002, 0.85 * px), hw) * step(0.005, p_reach);
  float drawHw = max(hw, 0.68 * PIXEL);

  float dArc = abs(r - arcCenter) - drawHw;
  float soft = step(0.2, EDGE);
  float edgeFade = 1.0 - smoothstep(0.76, 0.98, r);

  float bodySoft = fillw(dArc, max(drawHw * 2.4, 0.05)) * angEnv * step(0.005, p_reach);
  float glowSoft = EDGE * halo(max(dArc, 0.0), max(p_width * 2.2, 0.03)) * angEnv * 0.65 * edgeFade * step(0.005, p_reach);
  float aSoft = max(bodySoft, glowSoft) * step(0.001, p_width);
  vec3 softCol = mix(c0, c1, bodySoft * 0.65);

  float aFlat = fillw(dArc, max(drawHw * 1.8, 0.05)) * on;
  vec3 flatCol = mix(c0, c1, step(abs(r - arcCenter), drawHw * 0.35));
  flatCol = inked(flatCol, dArc * max(1.0, 0.16 / max(drawHw, 0.0001)));

  return vec4(mix(flatCol, softCol, soft), mix(aFlat, aSoft, soft));
}`,
});
