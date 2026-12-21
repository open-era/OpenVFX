// Shapes for shadow.shoe-shadow-jumps-on-tile: a square-tiled ceramic floor in ground space, the cast boot
// shadow that crouches, leaps and slams down on a tile, and a rounded-square ripple ring that spreads from it.
import { defineShape } from '../core/define.ts';

/**
 * A 3x3 grid of square ceramic floor tiles in ground space. Tiles alternate tone, carry a bevel band and a
 * top-left glint, sit in a grout bed with a bright outer rim, and the landing tile presses in / flashes while the
 * takeoff tile springs up (p_jolt at p_jx,p_jy; p_take at p_tx,p_ty; tile grid positions in uv -1..1).
 */
export const tileFloor = defineShape({
  name: 'shoe-shadow-tile-floor',
  about: 'A 3x3 patch of bevelled square floor tiles with grout seams; the landing tile presses in and the takeoff tile springs up.',
  params: {
    seam: 0.055,
    round: 0.16,
    bevel: 0.65,
    tone: 1,
    jolt: 0,
    take: 0,
    jx: 0,
    jy: 0,
    tx: -0.6667,
    ty: 0,
  },
  glsl: `float sdFloorBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float seam = clamp(p_seam, 0.015, 0.17);
  float rnd = clamp(p_round, 0.02, 0.36);
  float bev = clamp(p_bevel, 0.0, 1.0);
  float tone = clamp(p_tone, 0.0, 1.0);
  float jolt = clamp(p_jolt, 0.0, 1.0);
  float take = clamp(p_take, 0.0, 1.0);

  float dFloor = sdFloorBox(uv, vec2(0.975), 0.06);

  // 3 x 3 grid in uv units: local tile coords in [-1/3, 1/3].
  vec2 g = uv * 1.5 + 1.5;
  vec2 id = floor(g);
  vec2 loc = (fract(g) - 0.5) * 0.6666667;
  vec2 jid = floor(vec2(p_jx, p_jy) * 1.5 + 1.5);
  vec2 tid = floor(vec2(p_tx, p_ty) * 1.5 + 1.5);
  float jf = step(abs(id.x - jid.x), 0.5) * step(abs(id.y - jid.y), 0.5);
  float tf = step(abs(id.x - tid.x), 0.5) * step(abs(id.y - tid.y), 0.5);

  // Landing tile presses in toward its centre; takeoff tile springs slightly up and swells.
  loc *= 1.0 - 0.09 * jolt * jf + 0.05 * take * tf;

  float hb = (0.5 - seam) * 0.6666667;
  float dTile = sdFloorBox(loc, vec2(hb), rnd * 0.6666667);
  dTile = max(dTile, dFloor);

  // Light from the upper left: the top-left tile edge is bright, the lower-right edge sits in shade.
  vec2 nl = loc / max(hb, 0.02);
  float sideLight = clamp((-nl.x + nl.y) * 0.5 + 0.5, 0.0, 1.0);
  float checker = mod(id.x + id.y, 2.0);

  // Primary tiles with a secondary tint; the alternating cross tiles are clean accent tiles.
  vec3 face = mix(c0, c2, checker * tone);
  face = mix(face, c1, 0.12 + 0.12 * (1.0 - checker));
  face *= 0.93 + 0.14 * clamp(0.5 + 0.5 * nl.y, 0.0, 1.0);

  // Grout bed under the tiles.
  vec3 grout = mix(c1 * 0.74, c1, 0.5) * mix(0.84, 1.0, sideLight);

  float tileCov = fillw(dTile, 0.28);
  float rimBand = fillw(abs(dTile + 0.042) - 0.02, 0.09) * tileCov;
  vec3 rimTint = mix(c2, c0, checker * tone);
  vec3 rimCol = mix(c1, rimTint, clamp(sideLight * 1.2, 0.0, 1.0));
  float glint = fillw(abs(dTile + 0.08) - 0.011, 0.05) * smoothstep(0.3, 0.85, sideLight);

  vec3 col = mix(grout, face, tileCov);
  col = mix(col, rimCol, clamp(rimBand * mix(0.3, 0.85, bev), 0.0, 0.85));
  col = mix(col, rimTint, clamp(glint * bev, 0.0, 0.9));

  // Pressed landing tile: a bright kick around its rim and a darker inner collar.
  float jEdge = fillw(abs(dTile + 0.04) - 0.028, 0.1) * jf * jolt;
  col = mix(col, mix(c2, c0, 0.25), clamp(jEdge, 0.0, 0.88));
  col = mix(col, mix(c0, c2, 0.5), clamp(jEdge * 0.25, 0.0, 0.22));
  float jDark = fillw(dTile + 0.09, 0.2) * jf * jolt;
  col *= 1.0 - 0.2 * clamp(jDark, 0.0, 1.0);

  // Takeoff tile: a light wash as it springs.
  col = mix(col, mix(c0, c2, 0.35), 0.16 * tf * take);

  // Bright outer rim of the whole floor patch.
  float outerRim = fillw(abs(dFloor + 0.035) - 0.018, 0.07);
  col = mix(col, mix(c1, c2, 0.5), clamp(outerRim * 0.55, 0.0, 0.75));

  float a = fill(dFloor);
  return vec4(inked(col, dFloor), a);
}`,
});

/**
 * The hovering cast shadow of a boot: a sole silhouette with a toe, ball, waist, heel and the cuff/ankle shadow
 * trailing behind, shaded as a deep umbra with a soft penumbra fringe and a thin bounce-light rim. p_lift feathers
 * and fades it as it leaves the floor; p_squash flattens and widens it on touchdown; p_crouch hunches it small
 * and dense; p_solid draws it as crisp flat paint (ink outline, hard edge) in flat themes.
 */
export const bootShadow = defineShape({
  name: 'shoe-shadow-boot',
  about: 'A boot cast shadow silhouette: rounded toe and heel with an ankle cuff, deep umbra, feathered penumbra and a bounce rim.',
  params: {
    lift: 0,
    squash: 0,
    crouch: 0,
    soft: 0.55,
    solid: 0,
  },
  glsl: `float sdBootEll(vec2 p, vec2 r) {
  float k = length(p / r);
  return (k - 1.0) * min(r.x, r.y);
}
float sdRipBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
float bootUnion(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / k, 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float lift = clamp(p_lift, 0.0, 1.35);
  float sq = clamp(p_squash, 0.0, 1.0);
  float cr = clamp(p_crouch, 0.0, 1.0);
  float sf = clamp(p_soft, 0.0, 1.0);
  float solidK = clamp(p_solid, 0.0, 1.0);

  // Land squash widens and flattens the silhouette; a crouch hunches it a little smaller. The 1.24 keeps the
  // silhouette and its feathered edge well inside the quad so the quad edge never cuts it.
  vec2 q = uv * 1.24 * vec2(1.0 - 0.12 * sq + 0.04 * cr, 1.0 + 0.16 * sq - 0.04 * cr);

  // Side-profile boot lying on the floor: a flat rounded sole with a bulbous toe at the right, a heel at the
  // left, a thick ankle shaft rising behind the heel and an instep sloping from shaft to toe.
  float dSole = sdRipBox(q - vec2(0.04, -0.4), vec2(0.66, 0.16), 0.15);
  float dToe = sdBootEll(q - vec2(0.52, -0.3), vec2(0.36, 0.28));
  float dHeel = sdBootEll(q - vec2(-0.5, -0.3), vec2(0.22, 0.25));
  float dMid = sdBootEll(q - vec2(0.1, -0.16), vec2(0.44, 0.24));
  vec2 sp = q - vec2(-0.36, 0.08);
  vec2 rsp = vec2(0.995 * sp.x + 0.1 * sp.y, -0.1 * sp.x + 0.995 * sp.y);
  float dShaft = sdRipBox(rsp, vec2(0.28, 0.36), 0.16);
  float dCuff = sdBootEll(q - vec2(-0.38, 0.4), vec2(0.29, 0.14));
  float d = bootUnion(bootUnion(bootUnion(dSole, dToe, 0.14), dHeel, 0.12), bootUnion(bootUnion(dMid, dShaft, 0.16), dCuff, 0.12), 0.14);

  float lv = clamp(lift, 0.0, 1.0);
  float pen = mix(0.05, 0.19, sf) * (0.72 + 0.62 * lift) * (1.0 - 0.6 * solidK);
  float um = mix(0.13, 0.05, lv) * mix(1.1, 0.72, sf);

  // Coverage: crisp body, feathered penumbra only in soft themes, hard solid blocks in flat themes.
  float body = fillw(d, 0.72);
  float feather = halo(max(d, 0.0), pen) * EDGE * (1.0 - solidK) * mix(0.8, 0.42, lv);
  float softA = clamp(max(body * mix(0.94, 0.78, lv) * mix(0.86, 1.0, cr), feather), 0.0, 0.96);
  float a = mix(softA, body, solidK);

  // Colour: umbra in c0, penumbra fringe mixing toward c1, bounce-light rim toward c2.
  vec3 deep = c0 * mix(0.62, 0.86, solidK) * mix(1.0, mix(0.9, 0.74, sf), lv);
  vec3 fringe = mix(c0, c1, 0.55);
  float core = fillw(d + um, 0.4);
  float t = clamp(-d / max(pen + um, 1e-3), 0.0, 1.0);
  vec3 col = mix(fringe, deep, clamp(smoothstep(0.0, 1.0, t) * 0.7 + core * 0.5, 0.0, 1.0));
  float rimW = mix(0.05, 0.085, sf);
  float rim = fillw(abs(d + rimW) - 0.015, 0.16) * mix(0.3, 0.75, lv);
  col = mix(col, c2, clamp(rim * 0.6, 0.0, 0.8));
  col *= mix(0.94, 1.0, cr);
  return vec4(inked(col, d), a);
}`,
});

/**
 * A rounded-square ripple ring on the floor, matching the tile geometry. radius is the ring's reach in uv
 * units, width its band thickness in uv units, round its corner radius share and bloom the soft halo amount.
 */
export const tileRipple = defineShape({
  name: 'shoe-shadow-tile-ripple',
  about: 'A rounded-square ring spreading over the tiles from an impact point, with a soft halo around its band.',
  params: {
    radius: 0.7,
    width: 0.12,
    round: 0.22,
    bloom: 1,
  },
  glsl: `float sdRipBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + vec2(r);
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}
vec4 shape(vec2 uv) {
  float rad = clamp(p_radius, 0.05, 1.0);
  float w = clamp(p_width, 0.004, 0.45);
  float rnd = clamp(p_round, 0.02, 0.5);
  float d = abs(sdRipBox(uv, vec2(rad * 0.8), rnd * rad)) - w * 0.5;
  float a = max(fillw(d, 0.35), EDGE * 0.5 * clamp(p_bloom, 0.0, 1.0) * halo(max(d, 0.0), w * 1.6 + 0.02));
  // Keep the ink outline to a sliver of the band as the ring thins.
  float inkD = d * max(1.0, 0.1 / max(w, 1e-4));
  vec3 col = mix(c0, c1, smoothstep(0.15, 0.5, d / max(w, 0.001)));
  col = mix(col, c2, clamp(0.4 * (1.0 - length(uv)), 0.0, 0.4));
  return vec4(inked(col, inkD), a);
}`,
});
