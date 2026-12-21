import { defineShape } from '../core/index.ts';

/**
 * A travelling sound wave front: a bold crescent crest bulging along +x with trailing echo arcs nested behind it,
 * lightly fluttering. radius is the leading arc's radius around a centre to the left of the quad; cut hides the
 * part below a uv height (the floor). Drawn both upright in the air and flat on the ground.
 */
export const sonicWardCrest = defineShape({
  name: 'sonic-ward-break-crest',
  about: 'A travelling sound front: bright leading crescent in the core colour, main band in primary, trailing echo arcs in the third colour.',
  params: { radius: 1.15, curve: 0.9, gap: 0.24, width: 0.16, echoes: 2, cut: -0.4, flutter: 3.4 },
  // A flat theme thins the band as the layer fades.
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv - vec2(-p_curve, 0.0);
  float r = length(q);
  float cosA = q.x / max(r, 1e-4);
  float crescent = smoothstep(0.08, 0.42, cosA);
  float topMask = 1.0 - smoothstep(0.68, 1.0, abs(uv.y));
  float sideMask = 1.0 - smoothstep(0.84, 1.0, abs(uv.x));
  float lowCut = smoothstep(p_cut - 0.10, p_cut + 0.04, uv.y);
  float mask = crescent * topMask * sideMask * lowCut;
  if (mask <= 0.001) return vec4(0.0);
  float w = max(p_width * 0.5, 0.55 * PIXEL);
  float gap = max(0.12, p_gap);
  float fl = (vnoise(vec2(uv.y * p_flutter + SEED * 17.0, T * 2.2 + SEED * 5.0)) - 0.5) * 0.04;
  float rw = r + fl;
  float lead = rw - p_radius;
  float body = stroke(lead, w * 1.25);
  float hot = stroke(lead - w * 0.12, w * 0.50);
  float eN = floor(p_echoes + 0.5);
  float r1 = p_radius - gap;
  float r2 = p_radius - 2.0 * gap;
  float r3 = p_radius - 3.0 * gap;
  float e1 = stroke(rw - r1, w * 0.85) * step(0.5, eN) * step(0.10, r1);
  float e2 = stroke(rw - r2, w * 0.68) * step(1.5, eN) * step(0.10, r2);
  float e3 = stroke(rw - r3, w * 0.52) * step(2.5, eN) * step(0.10, r3);
  float cov = max(max(body, hot), max(e1, max(e2, e3)));
  float glow = EDGE * 0.5 * (halo(abs(lead), w * 4.5 + 0.02) + 0.45 * halo(abs(rw - r1), w * 3.5 + 0.02) * step(0.5, eN));
  vec3 rgb = c0;
  float hotW = clamp(hot, 0.0, 1.0);
  rgb = mix(rgb, c1, hotW);
  rgb = mix(rgb, c2, clamp(max(e2, e3), 0.0, 1.0) * (1.0 - hotW));
  float alpha = clamp(max(cov, glow) * mask, 0.0, 1.0);
  return vec4(rgb, alpha);
}`,
});

/**
 * The ward's ground seal: a magic circle lying under the dome, with an outer ring, a dashed rune band, an inner ring
 * and a turning square. pulse brightens and widens the rings when a sound front strikes; turn spins the runes.
 */
export const sonicWardSigil = defineShape({
  name: 'sonic-ward-break-sigil',
  about: 'A magic circle on the ground: bright outer ring, accent rune ticks and a primary inner ring and turning square.',
  params: { width: 0.09, runes: 12, turn: 0, pulse: 0 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float w = max(p_width * 0.5, 0.55 * PIXEL);
  float soft = smoothstep(0.10, 0.30, EDGE);
  float dOut = abs(r - 0.86) - w * (1.0 + 0.35 * p_pulse);
  float dIn = abs(r - 0.60) - w * 0.75;
  float tap = (a / 6.2831853) * p_runes + p_turn;
  float dashS = 1.0 - smoothstep(0.38, 0.46, abs(fract(tap) - 0.5));
  float dash = mix(step(0.5, dashS), dashS, soft);
  float dTk = abs(r - 0.735) - 0.048;
  float ang = p_turn * 6.2831853 + 0.7853982;
  float cs = cos(ang);
  float sn = sin(ang);
  vec2 q = vec2(uv.x * cs - uv.y * sn, uv.x * sn + uv.y * cs);
  float dSq = abs((abs(q.x) + abs(q.y) - 0.30) / 1.4142136) - w * 0.8;
  float covOut = fillw(dOut, 0.12);
  float covIn = fillw(dIn, 0.12);
  float covSq = fillw(dSq, 0.12);
  float covTk = fillw(dTk, 0.10) * dash;
  float dCore = r - (0.075 + 0.07 * p_pulse);
  float covCore = fillw(dCore, 0.10);
  float aa = max(max(covOut, covIn), max(max(covSq, covTk), covCore));
  vec3 rgb = c0;
  rgb = mix(rgb, c1, clamp(covTk + 0.35 * covIn, 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(covOut + covCore + 0.35 * covSq * (0.4 + 0.6 * p_pulse), 0.0, 1.0));
  float ringGlow = EDGE * 0.42 * (0.3 + 0.7 * p_pulse) * halo(abs(r - 0.86), 0.18 + 0.10 * p_pulse);
  rgb = mix(rgb, c2, clamp(ringGlow, 0.0, 1.0));
  float alpha = clamp(max(aa, ringGlow), 0.0, 1.0);
  return vec4(rgb, alpha);
}`,
});

/**
 * Fracture cracks spreading from the impact point on the ward's face: jagged radial lines that grow with each hit
 * and flash hot at the knot and along their length. grow is the reach of the cracks (0 to 1), flash the heat.
 */
export const sonicWardCracks = defineShape({
  name: 'sonic-ward-break-cracks',
  about: 'Jagged fracture cracks radiating from the impact point, growing with each hit and flashing hot at the knot.',
  params: { cracks: 7, grow: 0.5, flash: 0.3, width: 0.06 },
  thin: 'width',
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float turn = atan(uv.y, uv.x) / 6.2831853 + SEED;
  float jag = (vnoise(vec2(r * 8.0 + SEED * 23.0, turn * 9.0)) - 0.5) * 0.16;
  float pc = max(3.0, floor(p_cracks + 0.5));
  float tf = fract(turn * pc + jag);
  float cell = floor(turn * pc + jag);
  float s = abs(tf - 0.5) * 2.0;
  float len = 0.40 + 0.60 * hash21(vec2(cell, floor(SEED * 91.0) + 5.0));
  float reach = max(0.04, len * clamp(p_grow, 0.0, 1.0));
  float w = max(p_width * 0.5, 0.55 * PIXEL) * (0.42 + 0.58 * (1.0 - clamp(r / max(reach, 1e-3), 0.0, 1.0)));
  float across = r * sin(min(0.9, s * 3.14159265 / pc));
  float d = max(across - w, r - reach);
  float dKnot = r - max(w * 2.4, 0.028);
  float cov = max(fillw(d, 0.18), fillw(dKnot, 0.2));
  float hotK = clamp(1.0 - r / max(reach, 1e-3), 0.0, 1.0);
  float flash = clamp(p_flash, 0.0, 1.0);
  vec3 rgb = mix(c0, c1, clamp(0.20 + 0.80 * flash * (0.35 + 0.65 * hotK), 0.0, 1.0));
  rgb = mix(rgb, c2, clamp(flash * 0.55 * hotK, 0.0, 1.0));
  float glow = EDGE * 0.5 * flash * halo(r, reach * 1.15) * (1.0 - cov);
  float alpha = clamp(max(cov, glow), 0.0, 1.0);
  return vec4(rgb, alpha);
}`,
});
