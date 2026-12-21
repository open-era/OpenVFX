import { defineShape } from '../core/index.ts';

// The marbled layer of pigment beneath the glass: slow domain-warped currents fold through
// each other, a set of ripples travels out from the middle once a loop, and the whole pool
// breathes brighter when the pulse passes. Flat styles harden the folds into solid patches.
export const pigmentSwirl = defineShape({
  name: 'pigment-swirl',
  about: 'Marbled pigment curling beneath glass, breathing brighter from the middle.',
  params: { phase: 0.37, curl: 0.65, bands: 2.8, beat: 0.5, motion: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float pulse = 0.5 + 0.5 * sin(6.2831853 * U);
  float churn = 0.46 * p_motion * sin(6.2831853 * (U + p_phase));
  vec2 q = rot2(churn + 0.55 * p_curl * r) * uv;
  q *= 1.0 - 0.07 * p_beat * pulse;
  vec2 drift = vec2(cos(6.2831853 * U), sin(6.2831853 * U)) * 0.16 * p_motion;
  vec2 w = vec2(
    vnoise(q * 2.1 + vec2(1.7, 4.3) + drift + p_phase * 6.0),
    vnoise(q.yx * 2.4 + vec2(7.1, 2.9) - drift + p_phase * 3.0)
  ) - 0.5;
  vec2 f = q + w * p_curl * 0.76;
  float marble = fbm(f * 1.75 + vec2(2.3, 9.1) + p_phase * 4.0);
  float fine = vnoise(f * 4.8 - w * 1.9 + vec2(5.7, 0.9));
  float rw = r + 0.12 * w.x + 0.08 * w.y;
  float fold = 0.5 + 0.5 * sin(6.2831853 * (p_bands * rw - U) + marble * 5.2 + p_phase * 6.2831853);
  float dens = marble * 0.68 + fold * 0.34 + fine * 0.18 - 0.08;
  float vein = fine * 0.55 + fold * 0.5 + marble * 0.16;
  float edgeShade = smoothstep(0.55, 0.92, r);
  vec3 dye;
  if (EDGE <= 0.2) {
    float blob = marble * 0.68 + fine * 0.26 + fold * 0.14 - 0.04;
    dye = mix(c1, c0, step(0.44, blob));
    dye = mix(dye, c2, 0.85 * step(0.62, blob + 0.08 * (fold - 0.5)));
    dye = mix(dye, c2, 0.42 * step(0.45, p_beat * pulse) * (1.0 - smoothstep(0.0, 0.9, r)));
    dye = mix(dye, c1, 0.34 * edgeShade);
  } else {
    dye = mix(c1, c0, smoothstep(0.27, 0.70, dens));
    dye = mix(dye, c2, 0.90 * smoothstep(0.62, 0.90, vein));
    float glowC = p_beat * (0.35 + 0.65 * pulse);
    dye = mix(dye, c2, 0.30 * glowC * (1.0 - smoothstep(0.0, 0.9, r)));
    dye = mix(dye, c1, 0.32 * edgeShade);
  }
  float d = r - 0.90;
  return vec4(dye, fillw(d, 0.45));
}`,
});

// Bright pulse rings emitted from the middle of the pool and travelling out to the glass wall.
// They travel once per loop; in the calm build they rest as stationary rings that breathe in width.
export const pulseRings = defineShape({
  name: 'pulse-rings',
  about: 'Bright rings of pigment light pulsing outward from the middle of the pool.',
  params: { phase: 0.2, count: 2, width: 0.038, depth: 0.8, reach: 0.86, travel: 1, wobble: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float ang = atan(uv.y, uv.x);
  float wob = 1.0 + 0.03 * p_wobble * (sin(ang * 3.0 + 6.2831853 * (U + p_phase)) + 2.0 * (vnoise(uv * 3.4 + p_phase * 5.0) - 0.5));
  float r = length(uv) / wob;
  float Rm = p_reach;
  float reachN = clamp(r / Rm, 0.0, 1.0);
  float s = reachN * p_count - U * p_count * p_travel + p_phase * p_count;
  float dint = abs(fract(s + 0.5) - 0.5);
  float dr = dint * (Rm / max(p_count, 1.0));
  float beat = 0.5 + 0.5 * sin(6.2831853 * (U + p_phase));
  float wBase = p_width * (0.65 + 0.65 * reachN) * (0.55 + 0.45 * p_depth) * (0.75 + 0.25 * beat);
  float w = wBase;
  float aBody;
  if (EDGE > 0.2) {
    float fade = smoothstep(0.0, 0.10, reachN) * (1.0 - smoothstep(0.72, 0.97, reachN));
    float ring = fillw(dr - w, max(w * 1.8, 0.05));
    float wash = EDGE * 0.9 * p_depth * halo(max(dr - w, 0.0), w * 2.6);
    float calmMix = mix(1.0, 0.35 + 0.65 * beat, 1.0 - p_travel);
    aBody = max(ring, wash) * fade * (0.5 + 0.5 * p_depth) * calmMix;
  } else {
    w = wBase * 1.35 * smoothstep(0.0, 0.09, reachN) * (1.0 - smoothstep(0.74, 0.99, reachN));
    aBody = fillw(dr - w, max(w * 1.8, 0.04));
  }
  float prof = 1.0 - clamp(dr / max(w, 1e-4), 0.0, 1.0);
  vec3 rgb = mix(c1, c0, prof * (0.6 + 0.4 * p_depth));
  rgb = mix(rgb, c2, 0.28 * (1.0 - prof) + 0.20 * reachN * reachN);
  return vec4(rgb, clamp(aBody, 0.0, 1.0));
}`,
});

// The glass slab on top: a thick rim lit from the upper left, a bevel line, two crescent
// highlights, a small oval glint and a soft sheen band that slides across once a loop.
export const glassDisc = defineShape({
  name: 'glass-disc',
  about: 'A thick round glass rim with crescent highlights and a sliding sheen band.',
  params: { phase: 0.31, rim: 0.085, sheen: 0.8, sweep: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float ang = atan(uv.y, uv.x);
  float outer = 0.90;
  float inner = outer - p_rim;
  float dSil = r - outer;
  float dRim = max(r - outer, inner - r);
  float lit = 0.5 + 0.5 * cos(ang - 2.25);
  vec3 rimC = mix(c2, c1, smoothstep(0.05, 0.52, lit));
  rimC = mix(rimC, c0, smoothstep(0.48, 0.95, lit));
  float wall = smoothstep(inner, outer, r);
  rimC = mix(mix(c2, rimC, 0.42), rimC, wall);
  float bevel = smoothstep(outer - 0.024, outer - 0.004, r) * (0.25 + 0.75 * lit);
  rimC = mix(rimC, c0, 0.72 * bevel);
  float rimA = fillw(dRim, max(p_rim * 1.7, 0.1));
  float inside = fillw(r - (inner - 0.006), 0.5);
  float sheen = clamp(p_sheen, 0.0, 1.0);
  // upper-left crescent highlight along the inside of the glass
  float a1 = ang - 2.28;
  float cr1 = 1.0 - smoothstep(0.40, 0.80, abs(a1));
  float th1 = 0.050 * cr1 * (0.45 + 0.55 * sheen);
  float arc1A = fillw(abs(r - 0.66) - th1, 0.06) * inside;
  // short lower-right reflected crescent
  float a2 = ang + 0.78;
  float cr2 = 1.0 - smoothstep(0.26, 0.62, abs(a2));
  float th2 = 0.030 * cr2 * (0.45 + 0.55 * sheen);
  float arc2A = fillw(abs(r - 0.72) - th2, 0.05) * inside;
  // small oval glint near the upper-left
  vec2 gp = rot2(-0.65) * (uv - vec2(-0.40, 0.44));
  vec2 gr = vec2(0.13 + 0.05 * sheen, 0.055 + 0.025 * sheen);
  float glA = fillw((length(gp / gr) - 1.0) * gr.y, 0.07) * inside;
  // sliding sheen band, once per loop and outside the glass when it wraps
  float x0 = mix(-1.18, 1.18, fract(U + p_phase));
  vec2 ruv = rot2(-0.55) * uv;
  float sbD = abs(ruv.x - x0);
  float bandA;
  if (EDGE > 0.2) {
    float band = 1.0 - smoothstep(0.0, 0.24, sbD);
    float lenMask = 1.0 - smoothstep(0.36, 0.58, abs(ruv.y));
    bandA = band * band * lenMask * 0.55 * sheen * inside * clamp(p_sweep, 0.0, 1.0);
    arc1A *= 0.5 + 0.5 * sheen;
    arc2A *= 0.4 + 0.5 * sheen;
  } else {
    float bw = 0.03 + 0.04 * sheen;
    float bd = max(sbD - bw, abs(ruv.y) - 0.44);
    bandA = fillw(bd, 0.05) * inside * step(0.5, p_sweep);
  }
  float bloom = EDGE * 0.42 * halo(max(r - outer, 0.0), 0.09) * smoothstep(outer - 0.02, outer + 0.005, r);
  float sum = 0.0;
  vec3 acc = vec3(0.0);
  acc += c0 * bandA; sum += bandA;
  acc += c0 * arc1A; sum += arc1A;
  acc += mix(c1, c0, 0.55) * arc2A; sum += arc2A;
  acc += c0 * glA; sum += glA;
  acc += rimC * rimA; sum += rimA;
  vec3 col = sum > 1e-4 ? acc / sum : rimC;
  float a = max(max(max(bandA, arc1A), max(arc2A, glA)), rimA);
  if (bloom > 0.0) {
    col = mix(col, c0, clamp(bloom / max(a + bloom, 1e-4), 0.0, 1.0));
    a = max(a, bloom);
  }
  col = inked(col, dSil);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

// The pulsing pool of light around the slab. Soft themes draw a smooth glow ring that swells
// with the beat; flat styles draw a solid coloured aura band that thickens as the pulse peaks.
export const pulseHalo = defineShape({
  name: 'pulse-halo',
  about: 'A soft pulsing pool of light around the glass; a solid breathing aura band in flat styles.',
  params: { radius: 0.86, beat: 0.5, glass: 0.627 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float span = max(p_radius - p_glass, 1e-4);
  float t = clamp((r - p_glass) / span, 0.0, 1.0);
  if (EDGE > 0.2) {
    float r0 = max(r - p_glass, 0.0);
    float g = halo(r0, span) * (0.52 + 0.48 * p_beat);
    g *= smoothstep(p_glass - 0.02, p_glass + 0.03, r);
    vec3 col = mix(mix(c0, c2, 0.45), c1, t);
    col = mix(col, c0, (1.0 - t) * 0.35);
    return vec4(col, g);
  }
  float rr = p_radius * (0.84 + 0.16 * p_beat);
  float d = max(r - rr, p_glass - r);
  vec3 col = mix(mix(c0, c2, 0.45), c1, t);
  return vec4(col, fillw(d, 0.35));
}`,
});
