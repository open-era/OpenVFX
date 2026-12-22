// Wall hook cast: the hook-shaped cast shadow that pulls back into its mount, a shaded metal wall hook,
// the plastered masonry wall behind it, the wooden peg rail they hang from and the soft contact shadow on the floor.
import { defineShape } from '../core/define.ts';

/**
 * Shared hook geometry in hook-local units: x right, y (or z for the solid) up, mount at the origin.
 * The cast shadow, the hook face and the extruded hook solids all follow the same spine.
 */
export const HOOK_P = {
  p0: [0.02, 0] as const,
  p1: [0.02, -0.64] as const,
  p2: [0.72, -0.92] as const,
  p3: [0.74, -0.3] as const,
  bossX: 0.02, bossY: 0.01, bossR: 0.135,
  tipX: 0.74, tipY: -0.3, tipR: 0.105,
  // Quad mapping: q = uv * K + C turns the quad's -1..1 into hook-local units.
  k: 0.7, cx: 0.35, cy: -0.28,
};

const HOOK_GLSL = `
vec2 hookBez(float t) {
  float s = 1.0 - t;
  return s*s*s*vec2(0.02, 0.0) + 3.0*s*s*t*vec2(0.02, -0.64) + 3.0*s*t*t*vec2(0.72, -0.92) + t*t*t*vec2(0.74, -0.30);
}
float hookSeg(vec2 q, vec2 a, vec2 b) {
  vec2 e = b - a;
  float h = clamp(dot(q - a, e) / max(dot(e, e), 1e-6), 0.0, 1.0);
  return length(q - a - e * h);
}
float hookSpine(vec2 q) {
  vec2 prev = hookBez(0.0);
  float d = 1e3;
  for (int i = 1; i <= 8; i++) {
    vec2 pt = hookBez(float(i) / 8.0);
    d = min(d, hookSeg(q, prev, pt));
    prev = pt;
  }
  return d;
}
float hookBody(vec2 q, float thick) {
  float boss = max(0.135, thick * 1.45);
  float tip = max(0.105, thick * 1.22);
  float d = hookSpine(q) - thick;
  d = min(d, length(q - vec2(0.02, 0.01)) - boss);
  d = min(d, length(q - vec2(0.74, -0.30)) - tip);
  return d;
}
`;

/**
 * The hook-shaped cast shadow on the wall. `scale` pulls it back into its mount (0 gone), `lean` tilts it
 * about the mount, `len` stretches it away from the wall hook, and `soft`/`shade` set its penumbra and darkness.
 * c0 is the shadow's rim tone (secondary), c1 a tinted outer penumbra (primary), c2 the deep shadow (dark).
 */
export const hookShadow = defineShape({
  name: 'hook-shadow',
  about: 'A hook-shaped cast shadow lying on a wall, with a soft penumbra, that pulls back into its mount.',
  params: { scale: 1, lean: 0.1, len: 1.4, thick: 0.075, soft: 0.32, shade: 0.8 },
  glsl: `${HOOK_GLSL}
vec4 shape(vec2 uv) {
  vec2 q = uv * 0.70 + vec2(0.35, -0.28);
  q = rot2(-p_lean) * q;
  float k = max(p_scale, 0.004);
  q /= k;
  float d0 = hookBody(q, p_thick);
  float d = d0 * k / (0.70 * max(p_len, 0.3));
  float flatMode = step(EDGE, 0.2);
  float body = fillw(d, 0.16 + 0.42 * p_soft);
  float pen = halo(max(d + 0.008, 0.0), 0.025 + 0.105 * p_soft);
  float cover = clamp(body + 0.5 * pen * (1.0 - body), 0.0, 1.0);
  vec3 deep = mix(c2, c0, 0.24);
  vec3 rim = mix(c0, c1, 0.24);
  vec3 col = mix(rim, deep, fillw(d + 0.035, 0.22));
  col *= 0.7 + 0.3 * p_shade;
  col = inked(col, d);
  float a = mix(cover * (0.5 + 0.5 * p_shade), body, flatMode);
  return vec4(col, a);
}`,
});

/**
 * A wall hook seen face on: a rounded metal hook with a bright raised ridge, a darker lower edge,
 * a round mounting boss and a small glint on its curled tip. `thick` is the half-thickness of the arm.
 * c0 is the metal body (core), c1 the shaded edge (accent), c2 the ridge highlight (primary).
 */
export const hookPeg = defineShape({
  name: 'hook-peg',
  about: 'A shaded metal wall hook with a round mounting boss, a raised ridge highlight and a glint on the tip.',
  params: { thick: 0.075 },
  glsl: `${HOOK_GLSL}
vec4 shape(vec2 uv) {
  vec2 q = uv * 0.70 + vec2(0.35, -0.28);
  float ds = hookSpine(q);
  float db = length(q - vec2(0.02, 0.01));
  float dt = length(q - vec2(0.74, -0.30));
  float bossR = max(0.135, p_thick * 1.45);
  float tipR = max(0.105, p_thick * 1.22);
  float d = min(min(ds - p_thick, db - bossR), dt - tipR);
  vec3 col = mix(c1, c0, fillw(ds - p_thick * 0.05, 0.55));
  col = mix(col, c0 * 0.66, fillw(p_thick * 0.8 - ds, 0.35));
  col = mix(col, c2, fillw(abs(ds - p_thick * 0.35) - p_thick * 0.16, 0.12) * 0.9);
  float boss = fillw(db - bossR, 0.5);
  col = mix(col, mix(c1 * 0.72, c0, fillw(db - bossR * 0.48, 0.4)), boss);
  col = mix(col, c2, fillw(db - bossR * 0.3, 0.2) * 0.75);
  col = mix(col, c2, fillw(dt - tipR * 0.42, 0.2) * 0.65);
  // Distances in uv units so the theme's ink outline keeps its authored width against the arm.
  float duv = d * 1.4285714;
  return vec4(inked(col, duv), fill(duv));
}`,
});

/**
 * The sunlit plastered masonry wall: staggered stone courses with mortar joints, block-by-block tone
 * and soft plaster mottling, shaded toward the floor and the edges. `corner` is the rounding in wall-height
 * units, `courses` the number of rows and `seed` shifts the joints and mottling.
 * c0 is lit plaster (primary), c1 the shaded plaster (secondary), c2 the mortar lines (accent).
 */
export const plasterWall = defineShape({
  name: 'plaster-wall',
  about: 'A sunlit plastered masonry wall with staggered stone courses, mortar joints and soft plaster mottling.',
  params: { corner: 0.045, courses: 5, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float r = p_corner;
  vec2 hb = vec2(ASPECT * 0.988 - r, 0.988 - r);
  float d = length(max(abs(q) - hb, 0.0)) - r;
  float rowH = 1.976 / max(1.0, p_courses);
  float ry = (q.y + 0.988) / rowH;
  float row = floor(ry);
  float fy = fract(ry);
  float gy = min(fy, 1.0 - fy) * rowH;
  float cell = 0.58;
  float rx = q.x / cell + 0.5 * mod(row, 2.0) + p_seed * 7.13;
  float fx = fract(rx);
  float gx = min(fx, 1.0 - fx) * cell;
  float mortar = fillw(min(gy - 0.04, gx - 0.03), 0.07);
  float tone = hash21(vec2(floor(rx), row) + p_seed * 13.7);
  float mott = fbm(q * 2.4 + vec2(p_seed * 5.3, p_seed * 2.1));
  float plaster = clamp(0.5 + 0.26 * mott + (tone - 0.5) * 0.1, 0.0, 1.0);
  vec3 col = mix(c1, c0, plaster);
  col = mix(col, c2 * 0.72, mortar * 0.85);
  col *= 1.0 - 0.2 * smoothstep(0.35, 1.0, -uv.y);
  col *= 1.0 - 0.14 * smoothstep(0.86, 1.0, abs(uv.y));
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * A bevelled wooden peg rail: long grain streaks, a lit top edge and a darker lower lip.
 * `seed` shifts the grain. c0 is the wood body (accent), c1 the dark grain (secondary), c2 the top highlight (core).
 */
export const pegRail = defineShape({
  name: 'peg-rail',
  about: 'A bevelled wooden peg rail with long grain streaks, a lit top edge and a darker lower lip.',
  params: { seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * vec2(ASPECT, 1.0);
  float r = 0.36;
  vec2 hb = vec2(ASPECT * 0.992 - r, 0.992 - r);
  float d = length(max(abs(q) - hb, 0.0)) - r;
  float g1 = vnoise(vec2(q.x * 2.2 + p_seed * 3.0, q.y * 9.5));
  float g2 = vnoise(vec2(q.x * 5.5 - p_seed * 2.0, q.y * 21.0));
  float grain = clamp(0.5 * g1 + 0.5 * g2, 0.0, 1.0);
  vec3 col = mix(c0 * 0.94, c0 * 0.6, 0.25 + 0.5 * grain);
  col = mix(col, c2, fillw(uv.y - 0.55, 0.32) * 0.5);
  col = mix(col, c1, fillw(-uv.y - 0.55, 0.32) * 0.55);
  return vec4(inked(col, d), fill(d));
}`,
});

/**
 * The soft contact shadow on the floor at the foot of the wall: dense at the wall line and feathered toward
 * the room, with a little grit. c0 is the outer tone (secondary), c1 the deepest tone (dark).
 */
export const wallFoot = defineShape({
  name: 'wall-foot',
  about: 'A soft contact shadow spreading on the floor at the foot of the wall, dense at the wall and feathered outward.',
  params: { soft: 1, seed: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float edge = 1.0 - smoothstep(0.8, 0.97, abs(uv.x));
  float near = smoothstep(-0.9, 0.55, uv.y) * (1.0 - smoothstep(0.68, 0.94, uv.y));
  float grit = 0.72 + 0.28 * vnoise(vec2(uv.x * 11.0 + p_seed * 4.0, uv.y * 3.0));
  float a = edge * near * grit * p_soft;
  float flatMode = step(EDGE, 0.2);
  float cover = mix(a, step(0.22, edge * near), flatMode);
  vec3 col = mix(c1, c0, near * 0.8);
  return vec4(col, cover);
}`,
});
