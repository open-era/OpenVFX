// A sword hung on two hooks above a tea counter, side on: the blade with its dull edge and a small notch, the hilt, the
// hooks and rail that hold it, the counter plank and a teacup. A second layer draws only the morning light: a slanted
// stripe that slides along the blade and flares a star where it catches the notch.
//
// Everything is worked out in units (1 unit is about one character); `q` is the half-size of the square a layer covers,
// so a layer drawn smaller by its `size` draws the whole scene smaller. The sword's middle is at (0, 0), its hilt to the
// left and its tip to the right. Nothing reads SEED or T: the stripe's place is a parameter the effect animates.
import { defineShape } from '../core/define.ts';

const PARAMS = {
  /** Half-size of the square the layer covers, in units. */
  q: 2.2,
  /** Where the middle of that square is, in units. */
  ox: 0,
  oy: -0.05,
  /** Length of the sword from pommel to tip. */
  len: 3.2,
  /** How bright and clean the steel is, 0 dull to 1 polished. */
  polish: 0.5,
  /** Slant of the light stripe from upright, in radians. */
  angle: 0.45,
  /** Half-width of the stripe of light, in units. */
  stripe: 0.2,
  /** Where the stripe is, 0 before the hilt to 1 past the tip. */
  at: 0,
  /** Depth of the notch in the cutting edge, 0 for none. */
  nick: 0.7,
  /** Where along the blade the notch is, 0 at the guard to 1 at the tip. */
  nickAt: 0.6,
  /** The theme's mark weight (fx.look.chunk): thickness of drawn lines. */
  mark: 1,
  /** Where the cup stands on the plank, in units from the middle. */
  cup: 0.5,
};

const COMMON = `
const float HALF = 0.14;
const float PLANK = -0.95;
float sdBox(vec2 p, vec2 h) {
  vec2 d = abs(p) - h;
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0);
}
// Edges of a scene this small are softened over a small share of the quad, or the theme's own softness would blur it away.
float crisp(float d) { return fillw(d, 0.08); }
vec2 scenePoint(vec2 uv) { return uv * p_q + vec2(p_ox, p_oy); }
// Straight-alpha "top over under".
vec4 over(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = a > 0.0001 ? (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / a : top.rgb;
  return vec4(c, a);
}
float guardX() { return -0.5 * p_len + 0.45; }
float tipX() { return 0.5 * p_len; }
float nickX() { return guardX() + 0.15 + p_nickAt * (tipX() - guardX() - 0.75); }
// Half the blade's height at x: constant, then tapering to the tip, with the notch cut from the lower edge.
float bladeHalf(float x) {
  float tip = tipX();
  return HALF * clamp((tip - x) / 0.45, 0.0, 1.0);
}
float nickCut(float x) { return p_nick * 0.1 * clamp(1.0 - abs(x - nickX()) / 0.13, 0.0, 1.0); }
// Signed distance in units to the blade: negative inside.
float bladeDist(vec2 P) {
  float h = bladeHalf(P.x);
  float top = P.y - h;
  float low = (-h + nickCut(P.x)) - P.y;
  return max(max(top, low), max(guardX() - P.x, P.x - tipX()));
}
`;

const scene = (name: string, about: string, body: string) =>
  defineShape({ name, about, params: PARAMS, thin: '', glsl: COMMON + body });

/**
 * The sword itself. c0 the steel, c1 the hilt wrap and crossguard. It has a dull cutting edge along the bottom and a
 * groove down its middle; polish brightens both.
 */
export const swordBlade = scene(
  'sword-blade',
  'A hung sword, side on, hilt left and tip right: c0 steel with a dull lower edge, c1 hilt and crossguard. nick cuts a notch in the edge.',
  `
vec4 shape(vec2 uv) {
  vec2 P = scenePoint(uv);
  float lw = 0.012 * p_mark;
  float dB = bladeDist(P) / p_q;
  float sheen = mix(0.62, 1.0, p_polish);
  vec3 steel = c0 * sheen;
  // The cutting edge is a dull band along the bottom; polish brings it up towards the rest of the blade.
  float edgeBand = (1.0 - smoothstep(-0.085, -0.04, P.y));
  steel = mix(steel, steel * mix(0.5, 0.9, p_polish), edgeBand);
  float groove = stroke((P.y - 0.03) / p_q, lw * 1.2) * step(guardX() + 0.12, P.x) * step(P.x, tipX() - 0.5);
  steel = mix(steel, steel * 0.7, groove);
  vec4 blade = vec4(inked(steel, dB), crisp(dB));
  // Crossguard, grip and pommel.
  float dG = sdBox(P - vec2(guardX() - 0.02, 0.0), vec2(0.05, 0.24)) / p_q;
  float dGrip = sdBox(P - vec2(0.5 * (guardX() - 0.5 * p_len + 0.1), 0.0), vec2(0.5 * (guardX() + 0.5 * p_len - 0.1) - 0.045, 0.07)) / p_q;
  float dPom = (length(P - vec2(-0.5 * p_len + 0.07, 0.0)) - 0.09) / p_q;
  float wrap = stroke((abs(fract(P.x / 0.09) - 0.5) * 0.09) / p_q, lw);
  vec3 grip = mix(c1 * 0.8, c1 * 0.5, wrap);
  vec4 hilt = over(vec4(c1, crisp(dG)), over(vec4(grip, crisp(dGrip)), vec4(c1, crisp(dPom))));
  return over(blade, hilt);
}
`,
);

/**
 * The morning light on the blade: a slanted stripe at `at`, strongest on the dull edge, and a four-point star where it
 * crosses the notch. c0 the light, c1 the star's hot centre.
 */
export const swordLight = scene(
  'sword-light',
  'The sun on a hung sword: a slanted stripe of c0 light along the blade at `at`, and a c1-centred star where it catches the notch.',
  `
vec4 shape(vec2 uv) {
  vec2 P = scenePoint(uv);
  float dB = bladeDist(P) / p_q;
  float inside = crisp(dB);
  float sx = guardX() - 0.5 + p_at * (p_len + 0.7);
  float band = (P.x - sx) * cos(p_angle) + P.y * sin(p_angle);
  float k = 1.0 - smoothstep(0.35 * p_stripe, p_stripe, abs(band));
  // The edge takes the light most: a dull edge brightens in the stripe, the flat of the blade only a little.
  float edgeBand = (1.0 - smoothstep(-0.09, -0.03, P.y));
  float strength = mix(0.55, 1.0, p_polish) * mix(0.45, 1.0, edgeBand);
  float cover = k * strength * inside;
  // Flat themes have no see-through paint: a stripe is solid where it is strong enough and absent elsewhere.
  float soft = clamp(cover, 0.0, 1.0);
  float solid = fillw(0.45 - soft, 0.05);
  float stripeA = mix(soft, solid, step(0.5, 1.0 - EDGE * 1.1));
  // The notch: where the stripe crosses it the cut edge flares into a star.
  vec2 np = vec2(nickX(), -HALF + 0.5 * p_nick * 0.1);
  float near = 1.0 - smoothstep(0.0, 1.6 * p_stripe, abs(sx - np.x));
  vec2 d = abs(P - np);
  float arm = max((1.0 - smoothstep(0.0, 0.42, d.x)) * (1.0 - smoothstep(0.0, 0.045, d.y)), (1.0 - smoothstep(0.0, 0.42, d.y)) * (1.0 - smoothstep(0.0, 0.045, d.x)));
  float core = (1.0 - smoothstep(0.0, 0.13, length(P - np)));
  float star = clamp(max(arm, core), 0.0, 1.0) * near * step(0.02, p_nick);
  float starA = fillw(0.3 - star, 0.06);
  starA = mix(star, starA, step(0.5, 1.0 - EDGE * 1.1));
  vec3 rgb = mix(c0, c1, clamp(star * 1.4, 0.0, 1.0));
  return vec4(rgb, max(stripeA, starA));
}`,
);

/** The hooks and rail that hold the sword, the counter plank and the teacup. c0 the wood, c1 the cup, c2 the lit edge. */
export const swordShelf = scene(
  'sword-shelf',
  'The wooden hooks and rail the sword hangs from, the counter plank below it and a teacup on the plank: c0 wood, c1 the cup, c2 the lit edges.',
  `
vec4 shape(vec2 uv) {
  vec2 P = scenePoint(uv);
  float lw = 0.012 * p_mark;
  float rail = -0.36;
  float x1 = guardX() + 0.55;
  float x2 = tipX() - 0.75;
  // Two hooks under the blade, joined by a rail on the wall.
  float dRail = sdBox(P - vec2(0.5 * (x1 + x2), rail), vec2(0.5 * (x2 - x1) + 0.07, 0.035)) / p_q;
  float dH1 = sdBox(P - vec2(x1, 0.5 * (rail - HALF)), vec2(0.04, 0.5 * (-HALF - rail))) / p_q;
  float dH2 = sdBox(P - vec2(x2, 0.5 * (rail - HALF)), vec2(0.04, 0.5 * (-HALF - rail))) / p_q;
  float dC1 = sdBox(P - vec2(x1, -HALF - 0.03), vec2(0.1, 0.03)) / p_q;
  float dC2 = sdBox(P - vec2(x2, -HALF - 0.03), vec2(0.1, 0.03)) / p_q;
  float dHook = min(min(dH1, dH2), min(dC1, dC2));
  vec3 wood = c0;
  vec4 res = vec4(wood * 0.85, crisp(dRail));
  res = over(vec4(wood, crisp(dHook)), res);
  // The counter plank, with a lit top edge.
  float pw = 0.5 * p_len + 0.45;
  float dPlank = sdBox(P - vec2(0.0, PLANK), vec2(pw, 0.09)) / p_q;
  float grain = stroke((abs(fract(P.x / 0.55 + 0.3) - 0.5) * 0.55) / p_q, lw * 0.8) * step(P.y, PLANK + 0.07);
  vec3 plank = mix(wood, wood * 0.65, 0.5 * grain);
  float lit = stroke((P.y - (PLANK + 0.075)) / p_q, lw * 1.2);
  plank = mix(plank, c2, 0.8 * lit);
  res = over(vec4(inked(plank, dPlank), crisp(dPlank)), res);
  // The teacup: a bowl, a handle and a saucer.
  vec2 cc = vec2(p_cup, PLANK + 0.09 + 0.2);
  float dBowl = (max(length(P - cc) - 0.2, P.y - (cc.y + 0.04))) / p_q;
  float dHandle = max(abs(length(P - (cc + vec2(0.22, 0.02))) - 0.075) - 0.025, -(P.x - (cc.x + 0.17))) / p_q;
  float dSaucer = sdBox(P - vec2(p_cup, PLANK + 0.1175), vec2(0.27, 0.0275)) / p_q;
  vec3 cup = mix(c1, c2, 0.25 * smoothstep(0.0, 0.2, cc.y + 0.04 - P.y));
  res = over(vec4(c1 * 0.8, crisp(dSaucer)), res);
  res = over(vec4(c1, crisp(dHandle)), res);
  res = over(vec4(inked(cup, dBowl), crisp(dBowl)), res);
  return res;
}
`,
);
