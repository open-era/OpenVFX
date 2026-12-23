// Shapes for nature.chinese-gardens: a round gate cut through a thick garden wall, the bamboo grove seen through it
// and the frame round its edge. The three work in the same square quad (the wall stands in it, y up) so they stack.
//
// The hole is a circle of radius `r` centred at (dx, 0). The wall is thick, so the far end of the hole is the same
// circle moved by `sh` along x: the grove is seen through both (their overlap) and the inner face of the wall shows
// where only the near one is open. Every animated term reads U (layer time 0..1) and repeats a whole number of times
// per layer period; none reads T or SEED, so a looping effect shows no jump at the seam.
import { defineShape } from '../core/define.ts';

const HOLE = `float holeNear(vec2 uv) { return length(uv - vec2(p_dx, 0.0)) - p_r; }
float holeFar(vec2 uv) { return length(uv - vec2(p_dx + p_sh, 0.0)) - p_r; }
float slab(vec2 uv) {
  vec2 q = abs(uv - vec2(p_dx, 0.0)) - vec2(0.78, 0.9) + 0.06;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.06;
}`;

/** The wall: pale plaster with the round hole, its thick inner face on one side, darker on the far side as the view slides. */
export const moonWall = defineShape({
  name: 'moon-wall',
  about:
    'A wall slab with a round hole: c0 the plaster, darkened for the inner face of the hole and the far side. ' +
    'r the hole radius, dx where its centre is, sh how far the back of the hole is shifted (the wall\'s thickness seen at an angle), ' +
    'lean -1..1 which way the view has slid and shade how much darker the far side gets.',
  params: { r: 0.5, dx: 0, sh: 0, lean: 0, shade: 0.5 },
  glsl: `${HOLE}
vec4 shape(vec2 uv) {
  float ds = slab(uv);
  float dn = holeNear(uv);
  float df = holeFar(uv);
  float dWall = max(ds, -dn);
  // The inner face: inside the near rim but outside the far one.
  float dFace = max(dn, -df);
  float farSide = smoothstep(-0.5, 0.8, -sign(p_lean) * uv.x);
  float dark = clamp(p_shade * abs(p_lean) * farSide, 0.0, 0.9);
  float grain = 0.0;
  if (EDGE > 0.2) grain = (vnoise(uv * 9.0) - 0.5) * 0.12;
  vec3 plaster = mix(c0, vec3(1.0), 0.55) * (1.0 + grain);
  vec3 wallCol = plaster * (1.0 - 0.75 * dark);
  vec3 faceCol = plaster * mix(0.55, 0.3, clamp(abs(p_lean), 0.0, 1.0));
  float aWall = fillw(dWall, 0.12);
  float aFace = fillw(dFace, 0.12);
  float a = aWall + aFace * (1.0 - aWall);
  vec3 col = (wallCol * aWall + faceCol * aFace * (1.0 - aWall)) / max(a, 0.0001);
  return vec4(inked(col, min(dWall, dFace)), a);
}`,
});

/** The tile rim round the hole and the coping along the top of the wall. */
export const moonFrame = defineShape({
  name: 'moon-frame',
  about:
    'The raised rim round the round hole and the roof tiles along the top of the wall: c0 the rim, c1 its lit edge. ' +
    'r the hole radius, dx where its centre is, rim the band width.',
  params: { r: 0.5, dx: 0, sh: 0, rim: 0.07 },
  glsl: `${HOLE}
vec4 shape(vec2 uv) {
  float dn = holeNear(uv);
  float w = p_rim * 0.5;
  float dRing = abs(dn - w) - w;
  vec2 c = uv - vec2(p_dx, 0.9);
  vec2 qq = abs(c) - vec2(0.84, 0.05);
  float dTop = length(max(qq, 0.0)) + min(max(qq.x, qq.y), 0.0);
  float d = min(dRing, dTop);
  float lit = smoothstep(0.0, 1.0, 0.5 - 0.5 * normalize(uv - vec2(p_dx, 0.0) + 1e-4).y);
  vec3 col = mix(c0, c1, dTop < dRing ? 0.35 : lit * 0.6);
  float inkD = d * max(1.0, 0.1 / max(w, 1e-4));
  return vec4(inked(col, inkD), fillw(d, 0.12));
}`,
});

/** The grove seen through the gate: haze, a far row of thin bamboo and a near row of thick stalks, sliding as the view does. */
export const moonGrove = defineShape({
  name: 'moon-grove',
  about:
    'Bamboo seen through the gate, in the opening where the near and far holes overlap: c0 the stalks, c1 their joints and shade, ' +
    'c2 the haze behind. spacing the distance between stalks, thick their width, sway how far they sway, lean -1..1 the view\'s slide.',
  params: { r: 0.5, dx: 0, sh: 0, lean: 0, spacing: 0.3, thick: 0.035, sway: 0.02, drift: 0.12 },
  glsl: `${HOLE}
float stalk(vec2 q, float sp, float wmax, float seed, float sway) {
  float cell = floor(q.x / sp);
  float h = hash21(vec2(cell, seed));
  float h2 = hash21(vec2(cell + 3.0, seed * 1.7));
  float cx = (cell + 0.2 + 0.6 * h2) * sp + sway * sin(6.2831853 * 3.0 * U + q.y * 2.5 + h * 6.0);
  float w = max(wmax * (0.75 + 0.5 * h), PIXEL);
  float d = abs(q.x - cx) - w;
  return d + (h < 0.2 ? 1.0 : 0.0);
}
float joint(float y, float segs, float seed) {
  float t = fract(y * segs + seed * 7.0);
  return step(0.9, t);
}
vec4 shape(vec2 uv) {
  float d = max(holeNear(uv), holeFar(uv));
  // Haze: bright at the top, thickening toward the ground.
  vec3 haze = mix(c2, vec3(1.0), 0.45);
  vec3 col = mix(haze, mix(haze, c0, 0.3), (1.0 - smoothstep(-0.7, 0.1, uv.y)));
  // Far stalks: thin and pale, sliding with the frame; near stalks: thick, sliding against it.
  vec2 qf = vec2(uv.x - p_lean * p_drift * 0.4, uv.y);
  float df = stalk(qf, p_spacing * 0.8, p_thick * 0.55, 3.0, p_sway * 0.7);
  float jf = joint(uv.y, 3.2, 1.0);
  vec3 farCol = mix(c0, haze, 0.55);
  col = mix(col, mix(farCol, c1, jf * 0.5), fillw(df, 0.08));
  vec2 qn = vec2(uv.x + p_lean * p_drift, uv.y);
  float dn = stalk(qn, p_spacing * 1.35, p_thick, 11.0, p_sway);
  float jn = joint(uv.y, 2.2, 2.0);
  vec3 nearCol = mix(c0, c1, 0.15 + 0.7 * jn);
  float aN = fillw(dn, 0.08);
  col = mix(col, nearCol, aN);
  // Depth: the edge of the opening is in shade.
  col *= 0.78 + 0.22 * smoothstep(0.0, 0.25, -d);
  return vec4(col, fillw(d, 0.12));
}`,
});
