import { defineShape } from '../core/define.ts';

/** A plank floor seen from above: long individual boards with grain, knots, seams and butt joints,
 *  lit by the warm pool of a hanging lamp. */
export const boardFloor = defineShape({
  name: 'lamp-board-floor',
  about: 'Wooden floorboards with grain, knots, seams and butt joints, lit by the pool of a hanging lamp.',
  params: { boards: 6, grain: 0.55, poolX: 0, poolR: 0.7, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float B = max(p_boards, 1.0);
  float v = (uv.y + 1.0) * 0.5 * B;
  float row = floor(v);
  float fv = fract(v);
  float rnd = hash21(vec2(row * 2.71 + 1.0, 5.3 + floor(PLAY * 11.0)));
  // A slightly different tone on each board.
  vec3 col = mix(c0, c1, 0.04 + 0.34 * rnd);
  // Grain streaks running along the length of every board.
  float warp = vnoise(vec2(q.x * 0.5 + rnd * 6.0 + p_seed * 3.0, q.y * 2.4 + rnd * 4.0));
  float gl = (q.y * 24.0 + warp * 2.4 + rnd * 6.0) * (0.6 + 0.5 * p_grain);
  float line = abs(fract(gl) - 0.5) * 2.0;
  float grainMask = smoothstep(0.52, 0.95, 1.0 - line);
  col = mix(col, c1, grainMask * (0.28 + 0.52 * p_grain));
  float fibre = smoothstep(0.68, 0.96, vnoise(vec2(q.x * 2.4 + rnd * 3.0 + p_seed, q.y * 46.0)));
  col = mix(col, c1, fibre * 0.30 * p_grain);
  // A knot on some boards.
  float kx = (hash21(vec2(row + 4.0, 3.1 + floor(PLAY * 7.0))) * 1.7 - 0.85) * ASPECT;
  float ky = (rnd - 0.5) * 0.22;
  float kr = length(vec2(q.x - kx, (q.y - ky) * 2.4));
  float kR = 0.10 + 0.12 * rnd;
  float knot = (1.0 - smoothstep(0.02, kR, kr)) * step(0.55, rnd);
  float rings = 0.5 + 0.5 * sin(kr * 46.0 / max(kR, 0.05));
  col = mix(col, c1, knot * (0.4 + 0.35 * rings));
  // A staggered butt joint on some boards.
  float jx = (hash21(vec2(row * 1.9 + 4.0, 1.3 + floor(PLAY * 9.0))) * 1.5 - 0.75) * ASPECT;
  float joint = (1.0 - smoothstep(0.006, 0.020, abs(q.x - jx))) * step(0.45, rnd);
  col = mix(col, c1, joint * 0.8);
  // Dark seams between boards, with a pale bevelled lip beside them.
  float dy = min(fv, 1.0 - fv) * (2.0 / B);
  float seam = 1.0 - smoothstep(0.006, 0.026, dy);
  float lip = smoothstep(0.022, 0.036, dy) * (1.0 - smoothstep(0.036, 0.056, dy));
  col = mix(col, c2, lip * 0.22);
  col = mix(col, c1, seam * 0.85);
  // Warm light pool of the hanging lamp on the wood, fading toward the rim.
  vec2 lp = vec2(p_poolX, 0.0);
  float pr = length((q - lp) * vec2(0.85, 1.25)) / max(p_poolR, 0.15);
  float pool = exp(-pr * pr * 1.5);
  col = mix(col, c1, (1.0 - clamp(pool * 1.5, 0.0, 1.0)) * 0.30);
  col = mix(col, c2, clamp(pool * 1.15, 0.0, 1.0) * 0.50);
  // Rounded floor patch: a soft fading pool of boards in soft styles, a crisp deck in flat ones.
  vec2 bd = abs(uv) - vec2(0.91, 0.89);
  float d = length(max(bd, 0.0)) + min(max(bd.x, bd.y), 0.0) - 0.055;
  float hard = step(EDGE, 0.2001);
  float mask = mix(fillw(d, 0.16), smoothstep(0.015, 0.24, -d), 1.0 - hard);
  col = mix(col, c1, smoothstep(-0.075, 0.0, d) * 0.5 * hard);
  return vec4(inked(col, d), mask);
}`,
});

/** The long parallel cast shadows of the boards: one band per seam, sliding opposite the swinging lamp
 *  and stretching as it swings. */
export const boardShadows = defineShape({
  name: 'board-shadows',
  about: 'Long parallel cast shadows of floorboards that slide away from a swinging lamp and stretch with its swing.',
  params: { boards: 6, swing: 0, stretch: 0.9 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float hard = step(EDGE, 0.2001);
  float B = max(p_boards, 1.0);
  float v = (uv.y + 1.0) * 0.5 * B;
  float fv = fract(v);
  float srow = floor(v + 0.5);
  float rnd = hash21(vec2(srow * 2.71 + 1.0, 5.3 + floor(PLAY * 11.0)));
  // Distance to the nearest board seam in uv units.
  float dy = min(fv, 1.0 - fv) * (2.0 / B);
  float s = clamp(p_swing, -1.0, 1.0);
  float mag = abs(s);
  // Each board's shadow band: anchored on its seam, sliding opposite the lamp and growing with the swing.
  float L = p_stretch * (0.30 + 0.70 * mag) * (0.86 + 0.14 * rnd);
  float xc = -s * 0.44 + (rnd - 0.5) * 0.06 * s;
  float skew = s * 0.16 * q.y;
  float xd = abs(uv.x - xc - skew);
  float along = clamp(xd / max(L, 0.05), 0.0, 1.0);
  float halfW = (0.055 + 0.085 * mag) * (0.62 + 0.55 * along) * (0.85 + 0.30 * rnd);
  float d = max(xd - L, dy - halfW);
  // Rounded floor boundary matching the floor's own soft or crisp edge.
  vec2 bd = abs(uv) - vec2(0.91, 0.89);
  float fd = length(max(bd, 0.0)) + min(max(bd.x, bd.y), 0.0) - 0.055;
  float mask = mix(fillw(fd, 0.14), smoothstep(0.015, 0.24, -fd), 1.0 - hard);
  // Crisp bands in flat styles, feathered penumbra that thins toward the far end in soft ones.
  float hardA = fillw(d, 0.32);
  float softA = (1.0 - smoothstep(-0.050 - 0.065 * along, 0.0, d)) * (1.0 - 0.30 * smoothstep(0.60, 1.0, along));
  float a = mix(softA, hardA, hard) * mask;
  vec3 col = c0;
  col = mix(col, c1, clamp(1.0 - abs(dy - 0.01) / max(halfW * 0.8, 0.01), 0.0, 1.0) * 0.3);
  col = inked(col, max(d, fd) * 0.7);
  return vec4(col, a);
}`,
});

/** The warm pool of lamplight on the floor beneath the swinging lantern. */
export const lampPool = defineShape({
  name: 'lamp-pool',
  about: 'An elliptical pool of warm lamplight with a hot core and a softly breathing edge.',
  params: { radius: 0.96, flicker: 0.6 },
  glsl: `vec4 shape(vec2 uv) {
  float hard = step(EDGE, 0.2001);
  float ph = U * 6.2831853;
  float wob = 1.0 + p_flicker * (0.10 * sin(ph * 13.0 + PLAY * 7.0) + 0.07 * sin(ph * 22.0 + PLAY * 3.0));
  float r = length(uv) / max(p_radius * wob, 0.1);
  float core = clamp(1.0 - r, 0.0, 1.0);
  vec3 col = mix(c0, c1, smoothstep(0.05, 0.62, core));
  col = mix(col, c2, pow(core, 2.4));
  float softA = pow(core, 1.7) * 0.62;
  float hardA = 1.0 - step(0.97, r);
  return vec4(col, mix(softA, hardA, hard));
}`,
});

/** The twisted cord that suspends the lantern from its ceiling hook. */
export const lampCord = defineShape({
  name: 'lamp-cord',
  about: 'A twisted hanging cord, two-tone along its twist.',
  params: { thick: 0.20 },
  glsl: `vec4 shape(vec2 uv) {
  float d = max(abs(uv.x) - p_thick, abs(uv.y) - 0.97);
  vec3 col = mix(c0, c1, 0.5 + 0.35 * sin(uv.y * 22.0 + uv.x * 5.0));
  return vec4(inked(col, d), fillw(d, 0.6));
}`,
});

/** An upright hanging lantern: bail handle, cap, ribbed glass chamber, base tray and a flickering flame. */
export const hangingLamp = defineShape({
  name: 'hanging-lamp',
  about: 'A hanging lantern with a bail handle, cap, ribbed glass chamber, base tray and flickering flame.',
  params: { flame: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float hard = step(EDGE, 0.2001);
  // Roof cap.
  float capT = clamp((uv.y - 0.10) / 0.20, 0.0, 1.0);
  float dCap = max(abs(uv.x) - mix(0.34, 0.12, capT), max(uv.y - 0.30, 0.10 - uv.y));
  // Bail handle above the cap.
  float dBail = max(abs(length(vec2(uv.x, uv.y - 0.30)) - 0.22) - 0.032, 0.30 - uv.y);
  // Collar under the cap.
  float dCollar = max(abs(uv.x) - 0.36, abs(uv.y - 0.085) - 0.032);
  // Glass chamber.
  float bw = mix(0.23, 0.30, smoothstep(-0.34, 0.06, uv.y));
  float dGlass = max(abs(uv.x) - bw, max(uv.y - 0.06, -0.34 - uv.y));
  // Base tray.
  float bw2 = mix(0.20, 0.31, smoothstep(-0.46, -0.34, uv.y));
  float dBase = max(abs(uv.x) - bw2, max(uv.y + 0.34, -0.46 - uv.y));
  // Frame ribs standing over the glass.
  float dRib = min(max(abs(uv.x + 0.165) - 0.026, abs(uv.y + 0.14) - 0.20),
                   max(abs(uv.x - 0.165) - 0.026, abs(uv.y + 0.14) - 0.20));
  float dFrame = min(min(dCap, dBail), min(dCollar, dBase));
  float d = min(dFrame, dGlass);
  // Warm glass, brightening toward the flame.
  float glow = (1.0 - smoothstep(0.02, 0.30, length((uv - vec2(0.0, -0.12)) * vec2(1.15, 1.0))));
  vec3 glassCol = mix(c0, c2, glow * 0.72);
  vec3 col = c1;
  float aGlass = fillw(dGlass, 0.45);
  col = mix(col, glassCol, aGlass);
  float aRib = fillw(dRib, 0.3);
  col = mix(col, c1, aRib);
  // Flickering flame.
  float ph = U * 6.2831853;
  vec2 fq = uv - vec2(0.0, -0.115);
  fq.x -= fq.y * (0.12 * sin(ph * 7.0 + PLAY * 6.0) + 0.05 * sin(ph * 11.0 + PLAY * 9.0));
  float fy = clamp(fq.y / 0.16, -0.9, 1.0);
  float fwid = 0.105 * (1.0 - 0.55 * max(fy, 0.0)) * p_flame;
  float dFlame = length(vec2(fq.x / max(fwid, 0.01), fq.y / 0.17)) - 1.0;
  float aFlame = fillw(dFlame, 0.3);
  vec3 fcol = mix(c2, c0, smoothstep(0.0, 0.95, dFlame));
  col = mix(col, fcol, aFlame);
  // Silhouette coverage and ink outline.
  float aBody = fillw(d, 0.45);
  col = inked(col, d);
  // Soft halo around the lantern in soft styles only.
  float r = length(uv - vec2(0.0, -0.05));
  float haloA = (1.0 - hard) * 0.30 * pow(clamp(1.0 - r / 0.98, 0.0, 1.0), 2.4);
  vec3 outCol = mix(col, c2, clamp(haloA * 1.5, 0.0, 1.0));
  return vec4(outCol, max(max(aBody, aFlame), haloA));
}`,
});
