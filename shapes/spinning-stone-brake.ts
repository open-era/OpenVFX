import { defineShape } from '../core/define.ts';

/** A carved millstone disc: chiselled wedges, radial grooves, a bright index wedge and a bolted hub. */
export const stoneWheel = defineShape({
  name: 'stone-wheel',
  about: 'A chiselled stone wheel with radial wedges, carved grooves, a bright index wedge and a bolted hub.',
  params: { reach: 1.5, turn: 0, seed: 0, facet: 0.7 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv) * p_reach;
  float a = atan(uv.y, uv.x);
  float wa = a + p_turn;
  float chip = vnoise(vec2(cos(a), sin(a)) * 2.6 + p_seed * 31.0);
  float edge = 0.985 + 0.03 * (chip - 0.5);
  float d = r - edge;
  float g1 = vnoise(uv * 7.0 + p_seed * 17.0);
  float g2 = vnoise(uv * 19.0 - p_seed * 9.0);
  vec3 stone = mix(c0, c1, 0.22 + 0.42 * g1 + 0.2 * g2);
  stone = mix(stone, c0 * 0.42, step(0.84, g2) * 0.55);
  stone = mix(stone, c1, step(0.88, g1) * 0.35);
  // Seven chiselled wedges turn with the wheel.
  float sa = (a + p_seed * 6.2831853) / 6.2831853 * 7.0;
  float sid = floor(sa);
  float f = fract(sa);
  float alt = mod(sid, 2.0);
  float contrast = 0.3 + 0.7 * p_facet;
  stone *= mix(1.0, alt > 0.5 ? 0.66 : 1.07, contrast);
  float arc = min(f, 1.0 - f) * (6.2831853 / 7.0) * r;
  float grv = fillw(arc - 0.03, 0.14) * smoothstep(0.26, 0.34, r) * (1.0 - smoothstep(0.89, 0.97, r));
  stone = mix(stone, c0 * 0.28, grv * 0.82);
  // Carved concentric rings.
  stone = mix(stone, c0 * 0.35, fillw(abs(r - 0.66) - 0.022, 0.1) * 0.7);
  stone = mix(stone, c1, fillw(abs(r - 0.915) - 0.014, 0.08) * 0.55);
  // One bright index wedge so the slowing spin always reads.
  float idx = 1.0 - step(0.5, sid);
  stone = mix(stone, mix(c2, c0, 0.18), idx * 0.78 * smoothstep(0.28, 0.36, r) * (1.0 - grv * 0.75));
  // Fixed upper-left key light on the turning stone.
  float key = 0.5 + 0.5 * cos(wa - 2.35);
  stone *= 0.62 + 0.55 * key;
  // Chipped notches near the rim.
  float notch = step(0.72, vnoise(vec2(cos(a), sin(a)) * 5.0 - p_seed * 23.0)) * smoothstep(0.84, 0.95, r);
  stone = mix(stone, c0 * 0.35, notch * 0.55);
  // Bolted hub.
  float hub = fillw(r - 0.26, 0.28);
  stone = mix(stone, mix(c0, c1, 0.16), hub);
  stone = mix(stone, c1, fillw(abs(r - 0.265) - 0.026, 0.12) * 0.85);
  stone = mix(stone, c2, fillw(r - 0.088, 0.1) * 0.85);
  float ba = (floor((a + p_seed * 6.2831853) / 6.2831853 * 6.0) + 0.5) * 6.2831853 / 6.0;
  vec2 q = uv * p_reach;
  float bolt = fillw(length(q - vec2(cos(ba), sin(ba)) * 0.37) - 0.04, 0.1);
  stone = mix(stone, c1, bolt * 0.9);
  return vec4(inked(stone, d * 1.6), fillw(d, 0.22));
}`,
});

/** A vented steel brake ring whose radial cooling slots glow white hot on the contact side. */
export const ventedRotor = defineShape({
  name: 'vented-rotor',
  about: 'A vented steel brake ring with radial cooling slots that glow incandescent where the brake bites.',
  params: { reach: 1.5, turn: 0, seed: 0, slots: 12, heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv) * p_reach;
  float a = atan(uv.y, uv.x);
  float wa = a + p_turn;
  float inner = 0.975;
  float outer = 1.205;
  float d = max(inner - r, r - outer);
  float key = 0.5 + 0.5 * cos(wa - 2.35);
  float brushed = 0.5 + 0.5 * sin(r * 92.0 + wa * 3.0 + p_seed * 13.0);
  vec3 steel = mix(c1, c0, 0.26 + 0.42 * key + 0.18 * brushed);
  steel = mix(steel, c0, fillw(abs(r - inner - 0.02) - 0.016, 0.08) * 0.85);
  steel = mix(steel, c0, fillw(abs(r - outer + 0.02) - 0.016, 0.08) * 0.85);
  // Radial cooling slots turn with the rotor.
  float n = max(2.0, floor(p_slots + 0.5));
  float sec = (a + p_seed * 0.6) / 6.2831853 * n;
  float da = (fract(sec) - 0.5) * (6.2831853 / n) * r;
  vec2 s = vec2(abs(r - 1.09) - 0.062, abs(da) - 0.08);
  float slotD = length(max(s, 0.0)) + min(max(s.x, s.y), 0.0) - 0.022;
  float slot = fillw(slotD, 0.14);
  // The hot zone stays on the fixed contact side in world space.
  float side = max(cos(wa), 0.0);
  float hotPos = side * side;
  float heat = clamp(p_heat * (0.05 + 1.15 * hotPos), 0.0, 1.6);
  steel = mix(steel, mix(c0, c2, clamp(0.2 + 0.8 * heat, 0.0, 1.0)), clamp((0.06 + 0.8 * hotPos) * p_heat * 0.72, 0.0, 0.9));
  vec3 recess = mix(c1 * 0.16, mix(c0, c2, 0.72), clamp(heat * 1.05, 0.0, 1.0));
  vec3 rgb = mix(steel, recess, slot);
  float lip = fillw(slotD + 0.035, 0.12) * (1.0 - slot);
  rgb = mix(rgb, c0, lip * 0.4);
  float rimHot = pow(side, 4.0) * fillw(abs(r - outer + 0.035) - 0.045, 0.1);
  rgb = mix(rgb, c2, clamp(rimHot * p_heat * 1.1, 0.0, 1.0));
  return vec4(inked(rgb, d * 1.5), fillw(d, 0.2));
}`,
});

/** A heavy vented caliper clamped over the rim, with a white-hot contact pad and glowing cooling slots. */
export const brakeCaliper = defineShape({
  name: 'brake-caliper',
  about: 'A vented steel brake caliper gripping the rim, its contact pad and cooling slots glowing hot.',
  params: { reach: 1.5, seed: 0, span: 0.5, slots: 12, heat: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv) * p_reach;
  float a = atan(uv.y, uv.x);
  float span = max(p_span, 0.12);
  float dRad = max(abs(r - 1.12) - 0.178, 0.0);
  float dAng = max(abs(a) - span, 0.0) * max(r, 0.3);
  float d = length(vec2(dRad, dAng)) - 0.036;
  float ac = clamp(abs(a) / span, 0.0, 1.0);
  float center = 1.0 - smoothstep(0.1, 0.85, ac);
  float heat = clamp(p_heat, 0.0, 2.0);
  float hot = clamp(heat * (0.32 + 0.68 * center), 0.0, 1.7);
  // Hot housing plate: c0 gold body, c1 dark steel shading.
  float key = 0.5 + 0.5 * cos(a * 4.4 - 0.6);
  vec3 rgb = mix(c1, c0, 0.34 + 0.46 * key);
  rgb = mix(rgb, c0, fillw(abs(r - 1.275) - 0.022, 0.1) * 0.9);
  rgb = mix(rgb, c1 * 0.55, fillw(abs(r - 1.065) - 0.02, 0.1) * 0.85);
  // Recessed vent slots cut through the housing.
  float ribs = max(2.0, floor(p_slots * 0.34 + 0.5));
  float sa = (a / (span * 1.9) + 0.5) * ribs;
  float da = abs(fract(sa) - 0.5) * (span * 1.9 / ribs) * r;
  float vent = fillw(max(abs(r - 1.18) - 0.058, da - 0.042), 0.12) * fillw(abs(a) - span * 0.8, 0.1);
  vec3 ventCol = mix(c1 * 0.22, c2, clamp(0.15 + 0.9 * hot, 0.0, 1.0));
  rgb = mix(rgb, ventCol, vent);
  // Dark seam between the housing and the inner pad.
  rgb = mix(rgb, c1 * 0.25, fillw(abs(r - 1.045) - 0.018, 0.08) * 0.9);
  // Inner pad pressed on the stone rim, hottest at the middle of the caliper.
  float pad = fillw(max(abs(r - 0.975) - 0.045, max(abs(a) - span * 0.86, 0.0) * r), 0.14);
  vec3 padCol = mix(c0, c2, clamp(0.2 + 0.85 * hot, 0.0, 1.0));
  rgb = mix(rgb, padCol, pad);
  float ends = fillw(abs(abs(a) - span * 0.88) * r - 0.015, 0.08) * fillw(abs(r - 0.985) - 0.055, 0.1);
  rgb = mix(rgb, c1 * 0.25, ends * 0.9);
  // White-hot contact seam along the rim.
  float seam = fillw(abs(r - 0.935) - 0.016, 0.08) * fillw(abs(a) - span * 0.72, 0.1);
  rgb = mix(rgb, c2, seam * clamp(0.25 + 0.9 * hot, 0.0, 1.0));
  // End bolts.
  vec2 q = uv * p_reach;
  float ea = span * 0.78;
  float bolt = min(length(q - vec2(cos(ea), sin(ea)) * 1.18), length(q - vec2(cos(-ea), sin(-ea)) * 1.18)) - 0.05;
  rgb = mix(rgb, c1 * 0.35, fillw(bolt, 0.1) * 0.9);
  rgb = mix(rgb, c0, fillw(bolt + 0.038, 0.08) * 0.6);
  return vec4(inked(rgb, d * 1.5), fillw(d, 0.2));
}`,
});
