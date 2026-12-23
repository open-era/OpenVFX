// Shapes for a flat floor portal: a sinking concentric-spiral abyss (`floorWell`), its glowing rim (`floorRim`),
// and the faint vertical column of light rising off the opening (`floorColumn`).
// All motion reads `U` (0..1 per loop period) with integer rates, never `T` or `SEED`, so loops close seamlessly.
import { defineShape } from '../core/define.ts';

const WELL_PARAMS = {
  /** Disc edge as a fraction of the quad half-size; leave margin outside for the soft halo. */
  radius: 0.78,
  /** Dark abyssal pit radius, as a share of the disc radius. */
  voidSize: 0.34,
  /** Number of spiral currents winding down into the pit. */
  arms: 4,
  /** Concentric sinking depth contours inside the pit. */
  depth: 3,
  /** Whole turns per layer period, read from U. */
  spin: 1,
  /** Whole inward contour steps per layer period, read from U. */
  sink: 2,
  /** Extra turn offset (in turns) for intro hand-off or closing spin-up. Keep 1 in the standing loop for close.p scaling. */
  turn: 0,
  /** Extra inward contour offset (in steps) for intro hand-off. */
  shift: 0,
  /** Per-play constant angle offset, in turns. */
  phase: 0,
};

const WELL_GLSL = `
struct FloorSpiral { float len; float r; float ang; float arms; float rot; float swirl; float rings; };
FloorSpiral floorSpiral(vec2 uv) {
  FloorSpiral s;
  s.len = length(uv);
  s.r = s.len / max(p_radius, 0.001);
  s.ang = atan(uv.y, uv.x);
  s.arms = max(2.0, floor(p_arms + 0.5));
  s.rot = 6.2831853 * (p_spin * U + p_turn + p_phase);
  // Perspective-foreshortened radial coordinate gives a strong sinking funnel illusion toward the centre.
  float funnel = pow(clamp(s.r, 0.01, 1.4), 0.70);
  s.swirl = 0.5 + 0.5 * cos(s.arms * (s.ang - s.rot) - 5.4 * log(max(s.r, 0.03)));
  s.rings = 0.5 + 0.5 * cos(6.2831853 * (max(1.0, floor(p_depth + 0.5)) * funnel + p_sink * U + p_shift));
  return s;
}`;

export const floorWell = defineShape({
  name: 'floor-well',
  about: 'The sinking interior of a floor portal: a spiral funnel with receding concentric depth contours darkening into a deep centre.',
  params: WELL_PARAMS,
  glsl: `${WELL_GLSL}
vec4 shape(vec2 uv) {
  FloorSpiral s = floorSpiral(uv);
  float d = s.len - p_radius;
  float outsideVoid = smoothstep(p_voidSize * 0.65, p_voidSize * 1.55, s.r);
  float wallFade = smoothstep(p_voidSize * 0.45, 0.96, s.r);

  // Receding depth contours and spiral bands inside the pit.
  float armBand = fillw((0.55 - s.swirl) * 0.34, 0.25) * outsideVoid;
  float contour = fillw((0.66 - s.rings) * 0.32, 0.20) * outsideVoid;

  // Deep recessed shadow gradient sinking down into the c2 pit, with stepped concentric darkening.
  float depthShade = 0.35 + 0.65 * wallFade;
  vec3 base = mix(c2, c1, wallFade * 0.82);
  vec3 col = mix(base, c0, clamp(armBand * 0.58 + contour * 0.42, 0.0, 1.0) * depthShade);

  // Subtle swirling depth texture turning with the funnel.
  float wind = s.rot + 2.4 * log(max(s.r, 0.04)) / s.arms;
  float tex = fbm(rot2(wind) * uv * 3.0 + 4.1);
  col *= 0.78 + 0.38 * tex * outsideVoid;

  // Subtle inner rim drop-shadow so the aperture reads as a hole cut into the floor.
  float lipShadow = 1.0 - 0.22 * smoothstep(0.84, 0.94, s.r) * (1.0 - smoothstep(0.94, 1.0, s.r));
  col *= lipShadow;

  // The centre drops into deep c2 darkness regardless of spiral crests.
  col = mix(c2, col, smoothstep(p_voidSize * 0.55, p_voidSize * 1.32, s.r));
  return vec4(inked(col, d), fill(d));
}`,
});

export const floorRim = defineShape({
  name: 'floor-rim',
  about: 'The glowing lip, outer halo and crisp inner spiral highlights of a floor portal.',
  params: {
    ...WELL_PARAMS,
    /** Lip band half-width in uv units. */
    rim: 0.055,
  },
  glsl: `${WELL_GLSL}
vec4 rimOver(vec4 top, vec4 under) {
  float a = top.a + under.a * (1.0 - top.a);
  vec3 c = (top.rgb * top.a + under.rgb * under.a * (1.0 - top.a)) / max(a, 1e-4);
  return vec4(c, a);
}
vec4 shape(vec2 uv) {
  FloorSpiral s = floorSpiral(uv);
  float d = s.len - p_radius;
  float rimW = max(p_rim, 0.0);
  float bound = 1.0 - smoothstep(0.88, 0.98, s.len);

  // Soft outer glow fading cleanly before the quad border.
  float haloA = EDGE * 0.56 * halo(max(d, 0.0), 0.16) * smoothstep(-0.04, 0.0, d) * bound;
  vec4 col = vec4(c0, haloA);

  // Receding bright spiral crests inside the funnel walls: crisp cel arcs on flat themes, silky glow on soft themes.
  float reach = smoothstep(p_voidSize * 0.85, p_voidSize * 1.48, s.r) * (1.0 - smoothstep(0.80, 0.92, s.r));
  float ridge = pow(s.swirl, 2.2) * (0.58 + 0.42 * s.rings);
  float flatCrest = fillw((0.76 - ridge) * 0.26, 0.16) * 0.88;
  float softCrest = EDGE * 0.78 * pow(s.swirl * (0.5 + 0.5 * s.rings), 3.6);
  float crestA = mix(flatCrest, softCrest, smoothstep(0.15, 0.35, EDGE)) * reach;
  col = rimOver(vec4(mix(c0, c1, clamp(0.72 + 0.28 * ridge, 0.0, 1.0)), clamp(crestA, 0.0, 1.0)), col);

  // The glowing portal lip where the floor opens up.
  float dRim = abs(d + rimW) - rimW;
  float meet = 0.5 + 0.5 * cos(s.arms * (s.ang - s.rot));
  float rimA = max(fill(dRim), EDGE * 0.88 * halo(max(dRim, 0.0), 0.09) * bound) * step(0.002, rimW);
  float hot = max(stroke(d + rimW * 1.08, max(rimW * 0.58, 0.004)), EDGE * halo(abs(d + rimW), rimW * 1.4));
  col = rimOver(vec4(mix(c0, c1, clamp(hot * (0.85 + 0.15 * meet), 0.0, 1.0)), rimA), col);

  return vec4(inked(col.rgb, d), col.a * bound);
}`,
});

export const floorColumn = defineShape({
  name: 'floor-column',
  about: 'A faint vertical column of light rising off a floor portal, with soft luminous curtains on glowing themes and sleek rising rays on flat themes.',
  params: {
    /** Horizontal half-width of the light column inside the quad, in uv units. */
    width: 0.72,
    /** Strength/visibility of the light column, 0..1. */
    strength: 0.72,
    /** Vertical reach of the column from its floor base, 0..1 (animate down to 0 on close so it collapses into the floor). */
    reach: 1,
    /** Rising shimmer cycles per period (whole integer for seamless looping). */
    rise: 2,
  },
  glsl: `vec4 shape(vec2 uv) {
  float w = max(p_width, 0.0);
  float str = clamp(p_strength, 0.0, 1.0);
  float reach = clamp(p_reach, 0.0, 1.0);
  float live = step(0.005, w) * step(0.005, str) * step(0.01, reach);

  // Vertical coordinate h: 0 near the floor rim (uv.y = -0.88), 1 at the top of the current reach.
  float hRaw = clamp((uv.y + 0.88) / 1.78, 0.0, 1.0);
  float h = hRaw / max(reach, 0.001);
  // Curved base settling onto the floor disc and smooth taper to zero before all four quad borders.
  float baseCurve = -0.94 + 0.14 * uv.x * uv.x;
  float baseFade = smoothstep(baseCurve, baseCurve + 0.22, uv.y);
  float topFade = (1.0 - smoothstep(0.32, 0.95, h)) * step(h, 1.0);
  float vMask = baseFade * topFade * (1.0 - smoothstep(0.86, 0.97, abs(uv.x))) * live;

  // Column narrows gently as it rises above the floor opening.
  float halfW = max(w * mix(1.0, 0.66, h), 0.001);
  float xNorm = abs(uv.x) / halfW;

  // Seamless upward-moving vertical shimmer ribbons (integer cycles of U).
  float risePhase = 6.2831853 * (p_rise * U);
  float waveA = 0.5 + 0.5 * sin(uv.x * 8.5 + 1.2 * sin(risePhase) - h * 2.2);
  float waveB = 0.5 + 0.5 * cos(uv.x * 14.0 - h * 6.2831853 + risePhase);
  float shimmer = 0.72 + 0.28 * (0.55 * waveA + 0.45 * waveB);

  // Soft-light themes: tall, clearly visible ethereal column of light with luminous rim curtains and core shaft.
  float body = pow(clamp(1.0 - xNorm, 0.0, 1.0), 1.35);
  float curtain = exp(-pow(abs((xNorm - 0.72) * 3.8), 2.0)) * 0.72;
  float softA = clamp((body * 0.75 + curtain) * shimmer * vMask * str * 0.92, 0.0, 1.0);
  vec3 softRgb = mix(c0, c1, clamp((1.0 - xNorm) * 0.62 * (1.0 - 0.35 * h) + curtain * 0.35, 0.0, 1.0));

  // Flat themes (toon & pixel): sleek, tapered rising light rays soaring cleanly above the floor portal.
  // Staggered heights read as a shimmering vertical light column instead of flat solid bars.
  float pxMin = max(PIXEL * 0.52, 0.0);
  float w0 = max(halfW * 0.135 * (1.0 - 0.68 * h), pxMin);
  float w1 = max(halfW * 0.092 * (1.0 - 0.72 * h), pxMin * 0.85);
  float w2 = max(halfW * 0.068 * (1.0 - 0.76 * h), pxMin * 0.75);
  float b0 = abs(uv.x) - w0;
  float b1 = abs(abs(uv.x) - halfW * 0.44) - w1;
  float b2 = abs(abs(uv.x) - halfW * 0.78) - w2;
  float breath0 = 0.88 + 0.08 * sin(risePhase);
  float breath1 = 0.72 + 0.12 * cos(risePhase);
  float breath2 = 0.56 + 0.12 * sin(risePhase + 1.8);
  float cut0 = step(h, breath0) * (1.0 - smoothstep(breath0 - 0.16, breath0, h));
  float cut1 = step(h, breath1) * (1.0 - smoothstep(breath1 - 0.16, breath1, h));
  float cut2 = step(h, breath2) * (1.0 - smoothstep(breath2 - 0.16, breath2, h));
  float flatBase = smoothstep(-0.62, -0.10, uv.y);
  float ray0 = fillw(b0, max(halfW * 0.15, 0.06)) * cut0 * flatBase * live;
  float ray1 = fillw(b1, max(halfW * 0.13, 0.05)) * cut1 * flatBase * live;
  float ray2 = fillw(b2, max(halfW * 0.11, 0.05)) * cut2 * flatBase * live;
  float rays = max(ray0, max(ray1, ray2));
  // Keep pixel alpha solid where rays exist so pixel art never dithers into a checkerboard.
  float flatA = PIXEL > 0.0 ? step(0.42, rays) * step(0.15, str) * live : rays * str * 0.86;
  vec3 flatRgb = mix(c0, c1, clamp(0.55 + ray0 * 0.45 + ray1 * 0.25 + (1.0 - h) * 0.15, 0.0, 1.0));

  float isSoft = step(0.2, EDGE);
  return vec4(mix(flatRgb, softRgb, isSoft), mix(flatA, softA, isSoft));
}`,
});
