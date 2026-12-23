// Shapes for a spinning tin top seen from the side, and the floorboards it spins on.
// The top stands on its tip at uv (0, -0.85) and its axis leans by `lean` radians (positive: toward +x). The three
// top shapes share one profile, so a barrel, a cap and a glossy highlight laid on one another always fit.
import { defineShape } from '../core/define.ts';

// Axis coordinates: q.x is the distance from the leaning axis, q.y the height above the tip along it. The profile
// is a narrow foot, a belly that swells to its widest at the shoulder (0.62), a rounded cap that closes onto a thin
// stem, and a knob on top.
const PROFILE = `
const float TT_TIP = -0.85;
const float TT_SHOULDER = 0.62;
const float TT_STEM = 1.3;
float tt_r(float h) {
  float belly = 0.07 + 0.43 * pow(clamp(h / TT_SHOULDER, 0.0, 1.0), 0.78);
  float cap = 0.5 * sqrt(max(0.0, 1.0 - pow(abs((h - TT_SHOULDER) / 0.5), 2.0)));
  return h < TT_SHOULDER ? belly : max(cap, 0.085);
}
vec2 tt_axis(vec2 uv) {
  vec2 t = uv - vec2(0.0, TT_TIP);
  float c = cos(p_lean), s = sin(p_lean);
  return vec2(c * t.x - s * t.y, s * t.x + c * t.y);
}
`;

/** The striped belly of a tin top: painted stripes that blur into a pale belt as it spins faster. */
export const tinTopBarrel = defineShape({
  name: 'tin-top-barrel',
  about: 'The striped belly of a spinning tin top, seen from the side: c0 and c1 alternate as stripes (the lit side), c2 is the pale blur belt.',
  params: { lean: 0.2, phase: 0, cells: 6, blur: 0.5 },
  glsl: `${PROFILE}
vec4 shape(vec2 uv) {
  vec2 q = tt_axis(uv);
  float h = q.y;
  float r = tt_r(h);
  float d = max((abs(q.x) - r) * 0.86, max(-h, h - TT_SHOULDER));
  float a = clamp(q.x / max(r, 0.02), -1.0, 1.0);
  float facing = sqrt(1.0 - a * a);
  // Stripes wrap the barrel: the angle round the axis, in whole cells, plus the turn so far.
  float cu = asin(a) / 6.2831853 * p_cells + p_phase;
  float tri = abs(fract(cu * 0.5) * 2.0 - 1.0);
  float aa = fwidth(cu) * 0.7 + 0.012;
  float stripe = smoothstep(0.5 - aa, 0.5 + aa, tri);
  float fast = p_blur * 0.9;
  stripe = mix(stripe, 0.5, fast);
  vec3 col = mix(c0, c1, stripe);
  // The fast turn smears the paint into one pale belt round the belly.
  float belt = exp(-pow(abs((h - 0.36) / 0.16), 2.0));
  col = mix(col, c2, clamp(fast * belt * 0.92 + fast * 0.12, 0.0, 1.0));
  // Round-bodied shading: smooth in soft styles, two flat steps in the flat ones.
  float shade = mix(0.82 + 0.18 * step(0.5, facing), 0.64 + 0.36 * facing, EDGE);
  col *= shade;
  return vec4(inked(col, d), fill(d));
}`,
});

/** The cap, stem and knob of a tin top. */
export const tinTopCap = defineShape({
  name: 'tin-top-cap',
  about: 'The rounded cap, stem and knob of a spinning tin top: c0 the painted tin, c1 its lit side.',
  params: { lean: 0.2 },
  glsl: `${PROFILE}
vec4 shape(vec2 uv) {
  vec2 q = tt_axis(uv);
  float h = q.y;
  float r = tt_r(h);
  float dBody = max((abs(q.x) - r) * 0.86, max(TT_SHOULDER - h, h - TT_STEM));
  float dKnob = length(vec2(q.x, h - (TT_STEM + 0.07))) - 0.14;
  float d = min(dBody, dKnob);
  float a = clamp(q.x / max(r, 0.02), -1.0, 1.0);
  float facing = sqrt(1.0 - a * a);
  float lit = mix(step(0.78, facing) * step(0.0, -a + 0.35), pow(facing, 5.0) * (0.5 - 0.5 * a), EDGE);
  float knobLit = (1.0 - smoothstep(0.0, 0.1, length(vec2(q.x + 0.045, h - (TT_STEM + 0.1))))) * step(dKnob, dBody);
  vec3 col = mix(c0, c1, clamp(lit * 0.55 * step(TT_SHOULDER, h) + knobLit * 0.7, 0.0, 1.0));
  float shade = mix(0.82 + 0.18 * step(0.5, facing), 0.7 + 0.3 * facing, EDGE);
  return vec4(inked(col * shade, d), fill(d));
}`,
});

/** The highlight on a tin top: a long glint down the belly and a bright dot on the cap. */
export const tinTopGloss = defineShape({
  name: 'tin-top-gloss',
  about: 'Glint on a spinning tin top: a streak down the belly and a dot on the cap, in c0. gloss is how wide and strong.',
  params: { lean: 0.2, gloss: 1 },
  glsl: `${PROFILE}
vec4 shape(vec2 uv) {
  vec2 q = tt_axis(uv);
  float h = q.y;
  float r = tt_r(h);
  float dBody = max((abs(q.x) - r) * 0.86, max(-h, h - TT_STEM));
  float a = q.x / max(r, 0.02);
  // The streak runs down the lit side of the belly and narrows toward the foot.
  float w = 0.085 * p_gloss * (0.5 + 0.5 * smoothstep(0.05, 0.5, h));
  float dStreak = max((abs(a + 0.5) - w) * r, max(0.12 - h, h - 0.55));
  // A round glint on the cap's shoulder.
  float dDot = length(vec2(q.x + 0.17, h - 0.86)) - 0.045 * p_gloss;
  float d = max(min(dStreak, dDot), dBody);
  float strength = clamp(p_gloss, 0.0, 1.0);
  return vec4(c0, fillw(d, 0.25) * mix(1.0, 0.8, EDGE) * step(0.01, p_gloss) * mix(1.0, strength, EDGE));
}`,
});

/** A patch of floorboards: seams between planks, and short joints where boards meet end to end. */
export const toyBoards = defineShape({
  name: 'toy-boards',
  about: 'A round patch of floorboards lying along x: c0 the seams, c1 a faint wood tone in soft styles. planks is the number across the quad.',
  params: { planks: 6, width: 0.014, radius: 0.95, tone: 0.16 },
  glsl: `vec4 shape(vec2 uv) {
  float pitch = 2.0 / max(p_planks, 1.0);
  float y = uv.y + 1.0;
  float row = floor(y / pitch);
  float fy = fract(y / pitch);
  float dSeam = min(fy, 1.0 - fy) * pitch;
  float jx = (hash21(vec2(row, 4.3)) * 2.0 - 1.0) * 0.7;
  float dJoint = max(abs(uv.x - jx), (abs(fy - 0.5) - 0.5) * pitch);
  float line = stroke(min(dSeam, dJoint), max(p_width, 0.012));
  float rr = length(uv) / p_radius;
  float inside = fill(length(uv) - p_radius);
  float fade = mix(1.0, 1.0 - smoothstep(0.45, 1.0, rr), EDGE);
  float tone = p_tone * EDGE * inside * (1.0 - smoothstep(0.5, 1.0, rr)) * (0.6 + 0.4 * mod(row, 2.0));
  float a = max(line * inside * fade, tone);
  return vec4(mix(c1, c0, step(tone, line * inside * fade)), a);
}`,
});
