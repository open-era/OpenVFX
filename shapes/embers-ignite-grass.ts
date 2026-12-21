// Ground burn bed for fire.embers-ignite-grass: a scorched strip of dry grass ground with a glowing fire front
// creeping outward from a seed point and ember cracks cooling out. Paints strictly with c0, c1, c2.
import { defineShape } from '../core/define.ts';

/**
 * A scorched, ember-veined strip of ground (use with space: 'ground').
 * `grow` runs the fire front from the seed point across the patch, `heat` cools embers and rim and finally erodes
 * the charred bed away. c0 is the hot burning front, c1 the cooling embers and c2 the char.
 */
export const grassBurnBed = defineShape({
  name: 'grass-burn-bed',
  about: 'A scorched strip of ground with a glowing fire front creeping outward from a seed and cooling ember cracks.',
  params: {
    /** Fire-front progress across the patch, 0 to 1. */
    grow: 0.6,
    /** Ember and front heat, 1 hot down to 0 for a cold, gone bed. */
    heat: 1,
    /** Seed of ignition in quad uv. */
    seedX: 0,
    seedY: 0,
    /** Half-length and half-depth of the strip inside the quad, in uv units. */
    halfLen: 0.84,
    halfDep: 0.25,
    /** Flicker and scroll multiplier (0 for reduced motion). */
    motion: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float grow = clamp(p_grow, 0.0, 1.0);
  float heat = clamp(p_heat, 0.0, 1.0);
  if (grow < 0.01 || heat < 0.01) return vec4(c0, 0.0);
  float mo = clamp(p_motion, 0.0, 1.0);
  float ph = PLAY * 6.2831853;
  vec2 q = uv - vec2(p_seedX, p_seedY);
  float hl = max(p_halfLen, 0.05);
  float hd = max(p_halfDep, 0.03);
  vec2 e = q / vec2(hl, hd);
  float ang = atan(e.y, e.x);
  float nEdge = fbm(e * 2.1 + vec2(ph, -ph * 0.7));
  float wob = 0.08 * sin(ang * 3.0 + ph) + 0.05 * sin(ang * 5.0 - ph * 1.6) + 0.03 * sin(ang * 8.0 + ph * 2.3);
  float dn = length(e) * (1.0 + wob) + (nEdge - 0.5) * 0.32;
  float frontR = grow * 1.03;
  float rimW = 0.1 + 0.1 * heat;
  float dBurnt = dn - frontR;
  // The burning rim hugs the patch: it never runs out along the patch border.
  float dRim = max(abs(dn - (frontR - rimW * 0.45)) - rimW * 0.5, dn - 1.02);
  // The char erodes away with rolling noise as the bed cools out.
  float er = clamp((0.55 - heat) / 0.5, 0.0, 1.0);
  float erN = fbm(e * 2.7 + vec2(-ph, ph * 1.3) + 3.7);
  float dChar = max(dBurnt, (er * 1.16 - erN) * 0.42);
  float dBody = max(dChar, dn - 1.02);

  // Cooling ember coals and glowing cracks inside the burned ground.
  float nCoal = fbm(q * vec2(4.6, 6.2) + vec2(ph * 2.0, -ph + T * 0.32 * mo));
  float coal = smoothstep(0.52, 0.8, nCoal);
  vec2 wq = q * vec2(6.2, 8.4) + (vec2(fbm(q * 5.4 + ph), fbm(q * 5.4 - ph + 4.1)) - 0.5) * 1.05;
  float cr = 1.0 - abs(vnoise(wq) * 2.0 - 1.0);
  float fiss = pow(clamp(cr, 0.0, 1.0), 8.0);
  float hh = heat * heat;
  float ember = clamp(max(coal * 0.85, fiss * 0.85), 0.0, 1.0) * hh;
  // Broken, flickering leading edge rather than a clean ring.
  float rimBreak = 0.5 + 0.5 * vnoise(vec2(ang * 3.3 + T * 2.4 * mo, ph * 3.1 + T * 0.8 * mo));
  float rim = clamp(1.0 - abs(dn - (frontR - rimW * 0.45)) / max(rimW * 0.72, 0.02), 0.0, 1.0);
  float hot = clamp((heat - 0.3) / 0.45, 0.0, 1.0);
  rim = rim * rim * rimBreak * hot * step(dn, 1.02);

  vec3 charCol = c2 * 0.24;
  vec3 emberCol = mix(c1, c0, 0.3);
  vec3 rimCol = mix(c0, c1, 0.25);

  if (EDGE > 0.2) {
    float inside = 1.0 - smoothstep(-0.05, 0.06, dBody);
    float ashA = inside * (0.74 + 0.16 * nEdge);
    float emA = inside * ember * 0.85;
    float rimA = rim * 0.9;
    float a = clamp(max(max(ashA, emA), rimA), 0.0, 0.93);
    if (a < 0.01) return vec4(c0, 0.0);
    vec3 col = mix(charCol, emberCol, clamp(ember * 1.15, 0.0, 1.0));
    col = mix(col, rimCol, clamp(rim * 1.25, 0.0, 1.0));
    return vec4(col, a);
  }

  // Flat themes: hard coverage from fill(), ink along the charred edge, no half-transparent paint.
  float hasBody = fill(dBody);
  float hasRim = fill(dRim) * step(0.02, hot);
  float cov = max(hasBody, hasRim);
  if (cov < 0.01) return vec4(c0, 0.0);
  vec3 col = mix(charCol, emberCol, clamp(ember * 1.3, 0.0, 1.0));
  col = mix(col, rimCol, step(0.5, hasRim) * hot * step(0.34, rimBreak));
  float dInk = hasBody > 0.5 ? dBody : dRim;
  return vec4(inked(col, dInk), cov);
}`,
});

/**
 * An upright licking flame tongue with a hot foot and a ragged tip, sized to sit well inside its quad so no soft
 * glow or outline is cut by the quad edge (used as the volume fallback for the grass fire).
 * c0 is the hot heart, c1 the body and c2 the cooling outer tongue.
 */
export const grassFlame = defineShape({
  name: 'grass-flame',
  about: 'An upright licking flame tongue with a hot foot and ragged tip, drawn with margin inside its quad.',
  params: { width: 0.46, sway: 1, speed: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float seed = PLAY * 6.2831853;
  float ph = T * p_speed * 5.4 + seed;
  float h = (uv.y + 0.74) / 1.46;
  if (h < -0.05 || h > 1.08) return vec4(c0, 0.0);
  float hc = clamp(h, 0.0, 1.0);
  float sway = p_sway * 0.22 * hc * (sin(ph - 5.0 * hc) + 0.35 * sin(2.0 * ph - 8.4 * hc + 1.2));
  float n = fbm(vec2(uv.x * 3.6 + 12.0 * PLAY, h * 3.4 - T * p_speed * 1.7));
  float taper = pow(max(1.0 - hc, 0.0), 0.62);
  float body = p_width * (1.25 * sqrt(max(hc, 0.0)) * taper + 0.07);
  body *= 1.0 + (n - 0.55) * 0.7 + 0.05 * sin(T * p_speed * 9.0 + seed);
  float dx = abs(uv.x - sway) - body;
  float dTop = uv.y - (0.6 + (n - 0.5) * 0.34 + 0.06 * sin(T * p_speed * 7.0 + seed));
  float dFoot = -0.74 - uv.y;
  float d = max(dx, max(dTop, dFoot));
  float cx = abs(uv.x - sway) / max(body + 0.04, 0.06);
  float heat = clamp(0.36 + 0.44 * (1.0 - hc) - 0.3 * cx + (n - 0.5) * 0.45, 0.0, 1.0);
  float s = 0.03 + 0.16 * EDGE;
  vec3 rgb = mix(c2, c1, smoothstep(0.15 - s, 0.45 + s, heat));
  rgb = mix(rgb, c0 * 1.25 + c1 * 0.24, smoothstep(0.72 - s, 0.95 + s, heat));
  float a = max(fillw(d, 0.5), EDGE * 0.22 * halo(max(d, 0.0), 0.14));
  return vec4(inked(rgb, d), a);
}`,
});
