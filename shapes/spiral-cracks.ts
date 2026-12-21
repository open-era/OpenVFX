// Shapes for a spiral fracture in a dark glass pane: the spiral crack web that winds around the strike point, and
// the glass slab it sits in. Everything here reads its shape from PLAY, p_turn and p_salt, so one play always draws
// the same pattern (even after a restyle).
import { defineShape } from '../core/define.ts';

/**
 * Spiral fractures winding around the centre of the quad: a few arms that curve round the impact point, kinked at
 * random, each throwing off short forked cracks, plus a crushed impact star at the middle. c0 is the main arm, c1
 * the hot centre and racing tips, c2 the forked branches. `front` 0..1 is how far the cracks have raced outward.
 */
export const spiralCracks = defineShape({
  name: 'spiral-cracks',
  about:
    'Spiral cracks winding around the centre: c0 the main spiral arms, c1 the hot core and racing tips, c2 the ' +
    'forked offshoots. front races the fracture outward from the impact star.',
  params: {
    radius: 0.84,
    arms: 4,
    twist: 1.15,
    front: 1,
    width: 0.02,
    jag: 1,
    forks: 2,
    peel: 0.85,
    star: 0.075,
    hot: 0.5,
    turn: 0,
    salt: 5,
    solid: 0,
  },
  glsl: `
const float SP_TAU = 6.28318530718;
// Sideways kink of one spiral arm at radius share s, in quad uv units, piecewise straight between random corners.
float spKinkOff(float s, float k, float salt, float jag) {
  float seg = s * 6.0;
  float i0 = floor(seg);
  float f = fract(seg);
  float a = hash21(vec2(mod(i0, 16.0), k * 7.31 + salt));
  float b = hash21(vec2(mod(i0 + 1.0, 16.0), k * 7.31 + salt));
  return (mix(a, b, f) - 0.5) * jag * 0.052 * smoothstep(0.02, 0.16, s);
}
// Line coverage of half-width w at centreline distance d, solid in flat styles and softly lit in soft ones.
float spCover(float d, float w, float solidMode) {
  float hard = stroke(d, w);
  float soft = max(stroke(d, w), EDGE * 0.32 * halo(max(d - w, 0.0), w * 2.7 + 0.022));
  return mix(soft, hard, solidMode) * step(0.0005, w);
}
vec4 shape(vec2 uv) {
  float solidMode = clamp(p_solid, 0.0, 1.0);
  float nArms = max(3.0, floor(p_arms + 0.5));
  float sec = SP_TAU / nArms;
  float R = max(p_radius, 0.01);
  float rr = length(uv);
  float ang = atan(uv.y, uv.x);
  float s = clamp(rr / R, 0.0, 1.0);
  float front = clamp(p_front, 0.0, 1.0);
  float grow = smoothstep(0.0, 0.14, front);
  float slope = SP_TAU * floor(p_twist * 100.0 + 0.5) / 100.0 * s;
  float metric = rr / sqrt(1.0 + slope * slope);
  float theta0 = p_turn + slope;
  float nearest = floor((ang - theta0) / sec + 0.5);
  float wBase = p_width * (0.35 + 1.05 * pow(max(1.0 - s, 0.0), 0.9));
  float nFork = clamp(floor(p_forks + 0.5), 0.0, 4.0);

  float hitMain = 0.0;
  float hitFork = 0.0;
  float coreMain = 0.0;
  float heat = 0.0;
  float tipHot = 0.0;

  for (int di = -1; di <= 1; di++) {
    float k = mod(nearest + float(di), nArms);
    float hLen = 0.80 + 0.20 * hash21(vec2(k, p_salt + 11.0));
    float sEff = s / hLen;
    float vis = 1.0 - smoothstep(front - 0.05, front + 0.01, sEff);
    float kink = spKinkOff(s, k, p_salt, p_jag);
    float thetaK = theta0 + k * sec;
    float delta = mod(ang - thetaK + 3.14159265, SP_TAU) - 3.14159265;
    float tang0 = delta * metric;
    float dM = abs(tang0 - kink);
    float hM = spCover(dM, wBase, solidMode) * vis;
    hitMain = max(hitMain, hM);
    coreMain = max(coreMain, spCover(dM, wBase * 0.36, solidMode) * vis);
    heat = max(heat, (1.0 - solidMode) * EDGE * halo(max(dM - wBase, 0.0), wBase * 5.0 + 0.085) * vis);

    for (int fj = 0; fj < 4; fj++) {
      float on = step(float(fj) + 0.5, nFork);
      float h1 = hash21(vec2(k * 3.7 + float(fj) * 19.1, p_salt + 4.0));
      float h2 = hash21(vec2(k * 5.3 + float(fj) * 31.7, p_salt + 9.0));
      float h3 = hash21(vec2(k * 7.9 + float(fj) * 13.3, p_salt + 2.0));
      float s0 = 0.12 + 0.62 * h1;
      float len = 0.13 + 0.20 * h2;
      float s1 = min(s0 + len, 0.98);
      float side = h3 > 0.5 ? 1.0 : -1.0;
      float peelT = side * (0.05 + 0.075 * h2) * p_peel;
      float sc = clamp(s, s0, s1);
      float ft = clamp((sc - s0) / max(s1 - s0, 1e-4), 0.0, 1.0);
      float tang = tang0 - kink - peelT * ft;
      float rad = (s - sc) * R;
      float dF = length(vec2(rad, tang));
      float wF = wBase * (0.64 + 0.20 * (1.0 - ft)) * on;
      float hF = spCover(dF, wF, solidMode) * vis;
      hitFork = max(hitFork, hF);
      tipHot = max(tipHot, max(hM, hF * 0.75) * smoothstep(front - 0.13, front, sEff) * (1.0 - smoothstep(0.94, 1.0, front)));
    }
  }

  // Crushed impact star at the middle, jagged with 2 x arms points.
  float starR = p_star * grow;
  float lobes = 0.5 + 0.5 * cos((ang - p_turn) * nArms * 2.0);
  float sector = floor((ang - p_turn + 3.14159265) / SP_TAU * nArms * 2.0 + 0.5);
  float stJ = hash21(vec2(mod(sector, nArms * 2.0), p_salt + 6.0));
  float stR = starR * (0.30 + 0.70 * pow(lobes, 2.2)) * (0.82 + 0.36 * stJ);
  float dStar = rr - stR;
  float starA = fillw(dStar, 0.3) * grow * step(0.001, p_star);

  float drawn = max(hitMain, max(hitFork, starA));
  float forkShare = hitFork / max(hitMain + hitFork, 1e-4);
  float core = clamp(max(coreMain * (0.34 + 0.55 * p_hot), tipHot * (0.55 + 0.45 * p_hot)), 0.0, 1.0);
  vec3 col = mix(c0, c2, clamp(forkShare * 0.32, 0.0, 1.0));
  col = mix(col, c1, core);
  col = mix(col, c1, clamp(starA * (0.55 + 0.4 * p_hot), 0.0, 1.0));
  float haloA = heat * (0.35 + 0.9 * p_hot);
  float bound = 1.0 - smoothstep(0.90, 0.99, rr);
  float softA = clamp(max(drawn, haloA), 0.0, 1.0);
  float flatA = step(0.45, drawn);
  return vec4(col, mix(softA, flatA, solidMode) * bound);
}`,
});

/**
 * A dark glass slab with rounded corners, a diagonal sheen sliding across it and a thin bright bevel rim. c0 is the
 * deep glass body, c1 the lit glass toward the corners, c2 the sheen, rim and impact flash. `flash` 0..1 adds a hot
 * light at the centre where the strike lands.
 */
export const glassSlab = defineShape({
  name: 'glass-slab',
  about: 'A dark glass slab with rounded corners, a sliding diagonal sheen and a bright bevel rim.',
  params: { sheen: 0.35, flash: 0, round: 0.2, rim: 0.7, solid: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float solidMode = clamp(p_solid, 0.0, 1.0);
  float slabHalf = 0.88;
  float rad = min(p_round, 0.42);
  vec2 q = abs(uv) - vec2(slabHalf - rad, slabHalf - rad);
  float d = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - rad;
  float rr = length(uv);
  float g = smoothstep(0.12, 1.06, length(uv * vec2(0.92, 1.0)));
  vec3 col = mix(c0, c1, g * 0.32) * 0.54;
  float diag = dot(uv, vec2(0.60, 0.80));
  float pos = p_sheen * 2.4 - 1.2;
  float band = pow(clamp(1.0 - abs(diag - pos) / 0.34, 0.0, 1.0), 2.0);
  float band2 = pow(clamp(1.0 - abs(diag - pos + 0.5) / 0.075, 0.0, 1.0), 2.0);
  float sheen = clamp(band * 0.5 + band2 * 0.55, 0.0, 1.0);
  col = mix(col, c2, sheen * 0.58);
  float hit = exp(-rr * rr * 6.0) * clamp(p_flash, 0.0, 1.0);
  col = mix(col, c2, hit * 0.85);
  float rimA = stroke(d + 0.055, 0.013) * clamp(p_rim, 0.0, 1.0);
  col = mix(col, c2, rimA * 0.9);
  vec3 outc = mix(col, inked(col, d), solidMode);
  return vec4(outc, fill(d));
}`,
});
