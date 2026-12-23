// Shapes for light.arena-lights-dip: an overhead arena lighting truss with integrated floodlight pods,
// downward stadium light cones, and an elliptical arena floor wash. All three are WGSL-portable.
import { defineShape } from '../core/define.ts';

/**
 * Overhead steel arena lighting truss gantry with 2 to 6 hanging floodlight pods drawn in one unified pass.
 * Uses c1 (secondary) for the steel frame and dimmed filaments, c0 (primary) for illuminated highlights and lenses,
 * and c2 (core) for blazing white-hot lamp centres and power status strip.
 */
export const arenaRig = defineShape({
  name: 'arena-rig',
  about: 'An overhead steel arena lighting truss gantry with 2 to 6 hanging floodlight pods that dim and recover.',
  params: {
    /** Current average arena power level 0..1.35. */
    power: 1,
    /** Number of hanging floodlight pods along the truss (2..6). */
    count: 4,
    /** Per-lamp directional power stagger tilt (-0.6..+0.6) so pods brighten in sequence along the bar. */
    tilt: 0,
    /** Overall scale 0..1 for clean shrink-out closing. */
    scale: 1,
  },
  thin: '',
  glsl: `float rigBox(vec2 p, vec2 c, vec2 b) {
  vec2 q = abs(p - c) - b;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0);
}

vec4 shape(vec2 uv) {
  float sc = max(p_scale, 0.001);
  float vis = step(0.14, p_scale);
  float softOn = smoothstep(0.15, 0.35, EDGE);
  float pw = clamp(p_power, 0.0, 1.35);
  float cnt = clamp(floor(p_count + 0.5), 2.0, 6.0);
  // Shrink smoothly in height/width toward the upper rail centre so the truss never pops or detaches.
  vec2 p = vec2(uv.x, (uv.y - 0.24) / sc + 0.24);
  if (p_scale < 0.999) {
    p.x = uv.x / mix(0.45, 1.0, sc);
  }

  // Main upper and lower horizontal truss girders spanning x in [-0.88, +0.88].
  float dTopRail = rigBox(p, vec2(0.0, 0.44), vec2(0.88, 0.065)) - 0.012;
  float dBotRail = rigBox(p, vec2(0.0, 0.10), vec2(0.88, 0.065)) - 0.012;
  float dEndCaps = rigBox(vec2(abs(p.x), p.y), vec2(0.84, 0.27), vec2(0.05, 0.21)) - 0.01;
  float dCables = rigBox(vec2(abs(p.x), p.y), vec2(0.62, 0.72), vec2(0.024, 0.22)) - 0.005;

  // Diagonal web struts between the upper and lower rails.
  float cellX = fract(p.x * 3.5 + 0.5) - 0.5;
  float inSpan = step(abs(p.x), 0.84) * step(0.10, p.y) * step(p.y, 0.44);
  float diag = abs(cellX * 0.72 - (p.y - 0.27) * 0.95);
  float strutD = max(diag - 0.048, max(abs(p.x) - 0.84, max(0.10 - p.y, p.y - 0.44)));

  // Centre power ballast box mounted on the truss.
  float dBallast = rigBox(p, vec2(0.0, 0.27), vec2(0.15, 0.18)) - 0.015;
  float dFrame = min(min(min(dTopRail, dBotRail), min(dEndCaps, dCables)), min(strutD, dBallast));

  // Up to 6 hanging floodlight housings evenly spaced across [-0.73077, +0.73077] to match beam origins exactly.
  float dPods = 10.0;
  float dLenses = 10.0;
  float haloSum = 0.0;
  float podPw = pw;
  float podHW = clamp(0.24 / sqrt(cnt * 0.5), 0.085, 0.145);
  float lensHW = podHW * 0.82;

  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < cnt) {
      float frac = fi / max(cnt - 1.0, 1.0);
      float cx = (frac - 0.5) * 1.46154;
      float localPw = clamp(pw + (frac - 0.5) * p_tilt, 0.06, 1.35);

      float dYoke = rigBox(p, vec2(cx, -0.02), vec2(podHW * 0.34, 0.09)) - 0.01;
      float dHood = rigBox(p, vec2(cx, -0.20), vec2(podHW, 0.13)) - 0.025;
      float dLens = rigBox(p, vec2(cx, -0.34), vec2(lensHW, 0.08)) - 0.018;
      float dOne = min(min(dYoke, dHood), dLens);
      if (dLens < dLenses) {
        dLenses = dLens;
        podPw = localPw;
      }
      dPods = min(dPods, dOne);

      float distLens = length(vec2((p.x - cx) * 1.5, (p.y + 0.34) * 1.2));
      float haloR = 0.18 + 0.24 * clamp(localPw, 0.0, 1.25);
      haloSum = max(haloSum, clamp(0.15 + 0.78 * localPw, 0.0, 0.95) * halo(max(distLens - 0.08, 0.0), haloR));
    }
  }

  float dAll = min(dFrame, dPods);
  float bodyA = fill(dAll) * vis;

  // Steel truss and pod hoods in c1 (secondary) catching c0 (primary) rim highlights proportional to arena power.
  float railHi = smoothstep(-0.25, 0.50, p.y) * (0.26 + 0.40 * clamp(pw, 0.0, 1.0));
  vec3 steelCol = mix(c1, c0, clamp(railHi + inSpan * 0.12, 0.0, 0.72));

  // Centre ballast power indicator strip.
  float dStrip = rigBox(p, vec2(0.0, 0.27), vec2(0.088, 0.042)) - 0.008;
  float stripMask = fillw(dStrip, 0.12);
  vec3 stripCol = mix(c1, mix(c0, c2, smoothstep(0.45, 1.05, pw)), smoothstep(0.08, 0.65, pw));
  vec3 col = mix(steelCol, stripCol, stripMask);

  // Glowing floodlight lenses shift dramatically from dim smoldering c1 -> vivid c0 -> blazing c2 at full power.
  float lensMask = fillw(dLenses, 0.14);
  vec3 dimLens = mix(c1, c0, smoothstep(0.08, 0.56, podPw));
  vec3 hotLens = mix(dimLens, c2, clamp(smoothstep(0.40, 0.96, podPw) * 0.92, 0.0, 1.0));
  col = mix(col, hotLens, lensMask);

  float edgeFade = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float frameHalo = 0.18 * clamp(pw, 0.12, 1.0) * halo(max(dAll, 0.0), 0.12);
  float haloA = softOn * max(frameHalo, haloSum) * edgeFade * vis;
  float alpha = max(bodyA, haloA);
  vec3 haloCol = mix(mix(c1, c0, smoothstep(0.1, 0.65, pw)), c2, smoothstep(0.55, 1.12, pw) * 0.52);
  vec3 rgb = mix(haloCol, inked(col, dAll), clamp(bodyA / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});

/**
 * A downward arena floodlight beam cone from the lamp lens (uv.y = +0.84) to the arena floor (uv.y = -0.84).
 * Narrows and shifts to dim c1/c0 during the brownout dip, then flares wide with a blazing c2 core on recovery.
 */
export const arenaBeam = defineShape({
  name: 'arena-beam',
  about: 'A downward stadium light cone that narrows and dims during a power dip, then surges bright on recovery.',
  params: {
    /** Current beam power 0..1.35. */
    power: 1,
    /** Half-width of the cone at the arena floor (0.25..0.82). */
    spread: 0.62,
    /** Horizontal aim offset of the beam foot (-0.3..0.3). */
    aim: 0,
    /** Overall closing scale 0..1. */
    scale: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_scale, 0.0, 1.0);
  float pw = clamp(p_power, 0.0, 1.35);
  float softOn = smoothstep(0.15, 0.35, EDGE);
  float vis = step(0.14, sc) * step(0.04, pw) * step(0.05, p_spread);

  // Normalized distance down the beam: 0 at overhead lamp (+0.84), 1 at arena floor (-0.84).
  float t = clamp((0.84 - uv.y) / 1.68, 0.0, 1.0);
  float centerX = p_aim * t;

  // Beams reach seamlessly into the arena floor pool (with a rounded base cap) while narrowing cleanly during a dip.
  float pwNorm = clamp(pw, 0.0, 1.25) / 1.25;
  float widthFactor = mix(0.24, 1.06, pow(pwNorm, 0.85)) * sc;
  float halfW = mix(0.09, p_spread, pow(t, 0.88)) * widthFactor * vis;
  float reach = mix(0.0, 1.0, smoothstep(0.05, 0.75, sc));
  float dx = abs(uv.x - centerX);

  float dSide = dx - halfW;
  float dTop = uv.y - 0.84;
  // Subtle curved bottom edge so the beam foot nests naturally inside the elliptical floor pool even in side-view.
  float xNorm = clamp(dx / max(halfW, 0.01), 0.0, 1.0);
  float curveLift = 0.08 * xNorm * xNorm;
  float dBot = (0.84 - 1.68 * reach + curveLift) - uv.y;
  float dCone = max(dSide, max(dTop, dBot));

  // Soft beams attenuate gently down the column during a dip so the light visibly dims from top to floor.
  float dipVertFade = mix(1.0 - 0.56 * t, 1.0 - 0.16 * t, smoothstep(0.12, 0.82, pw));
  float softFalloff = pow(1.0 - xNorm, 1.38) * smoothstep(0.0, 0.06, t) * dipVertFade * smoothstep(reach + 0.03, max(reach - 0.14, 0.0), t);
  float flatCone = fill(dCone);
  float coneA = mix(flatCone, clamp(softFalloff * (0.24 + 0.68 * clamp(pw, 0.0, 1.18)), 0.0, 0.94), softOn) * vis;

  // Colour staging: outer flanks c1 (secondary), mid beam c0 (primary), blazing inner shaft c2 (core) when power is high.
  float flankMix = mix(step(xNorm, 0.68), (1.0 - smoothstep(0.26, 0.84, xNorm)), softOn);
  float coreBand = mix(step(xNorm, 0.20 + 0.26 * clamp(pw, 0.0, 1.15)), pow(1.0 - xNorm, 2.5), softOn);
  vec3 edgeCol = mix(c1, c0, flankMix * (0.18 + 0.78 * smoothstep(0.14, 0.82, pw)));
  vec3 col = mix(edgeCol, c2, clamp(coreBand * smoothstep(0.44, 1.02, pw) * 0.90, 0.0, 1.0));

  float edgeFade = 1.0 - smoothstep(0.86, 0.99, max(abs(uv.x), abs(uv.y)));
  float alpha = coneA * edgeFade;
  float inkD = dCone * 2.4;
  vec3 rgb = mix(inked(col, inkD), col, softOn);
  return vec4(rgb, alpha);
}`,
});

/**
 * Wide elliptical arena floor light wash (ground space) with a court boundary ring and recovery surge sheen.
 * Contracts and dims into twilight c1 during the brownout, then blooms back across the floor in c0 (accent) and c2 (core).
 */
export const arenaPool = defineShape({
  name: 'arena-pool',
  about: 'An elliptical arena floor light pool that contracts during a brownout dip and blooms back with a recovery ring.',
  params: {
    /** Arena power level 0..1.35. */
    power: 1,
    /** Recovery surge wave progress 0..1 expanding from centre to rim. */
    surge: 0,
    /** Overall scale 0..1 for clean shrink-out closing. */
    scale: 1,
  },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float sc = max(p_scale, 0.001);
  float pw = clamp(p_power, 0.0, 1.35);
  float vis = step(0.14, p_scale) * step(0.04, pw);
  float softOn = smoothstep(0.15, 0.35, EDGE);
  vec2 p = uv / sc;

  // Pool radius shrinks visibly during the dip and blooms full width on recovery.
  float poolR = mix(0.46, 0.84, clamp(pw, 0.0, 1.15) / 1.15);
  float r = length(p);
  float dPool = r - poolR;
  float bodyA = fill(dPool) * vis;

  // Arena floor boundary ring and inner centre-ring markings illuminated by the overhead lamps.
  float rimRing = fillw(abs(r - poolR * 0.82) - 0.036, 0.14) * bodyA;
  float centerRing = fillw(abs(r - poolR * 0.32) - 0.028, 0.14) * bodyA;

  // Expanding surge ring sweeping outward across the arena floor as power locks back in.
  float sg = clamp(p_surge, 0.0, 1.0);
  float surgeVis = smoothstep(0.0, 0.12, sg) * (1.0 - smoothstep(0.75, 1.0, sg));
  float surgeR = mix(0.08, poolR * 0.94, sg);
  float surgeBand = exp(-pow(abs((r - surgeR) * 8.5), 2.0)) * surgeVis * bodyA;

  // Outer floor rim in c1 (secondary), broad illuminated arena floor in c0 (accent), blazing centre & surge in c2 (core).
  float rimN = clamp((poolR - r) / max(poolR, 0.01), 0.0, 1.0);
  float floorMix = mix(step(0.24, rimN), smoothstep(0.02, 0.56, rimN), softOn);
  vec3 baseCol = mix(c1, c0, floorMix * (0.36 + 0.64 * smoothstep(0.1, 0.78, pw)));
  float hotCenter = mix(step(0.68, rimN * clamp(pw, 0.0, 1.2)), smoothstep(0.32, 0.96, rimN) * smoothstep(0.38, 1.05, pw), softOn);
  vec3 col = mix(baseCol, c2, clamp(hotCenter * 0.68 + surgeBand * 0.78, 0.0, 1.0));
  col = mix(col, c0, rimRing * 0.65);
  col = mix(col, c2, centerRing * smoothstep(0.35, 1.0, pw) * 0.75);

  float edgeFade = 1.0 - smoothstep(0.84, 0.98, max(abs(uv.x), abs(uv.y)));
  float haloA = softOn * clamp(0.18 + 0.52 * pw, 0.0, 0.86) * halo(max(dPool, 0.0), 0.22) * edgeFade * vis;
  float alpha = max(bodyA, haloA);
  vec3 haloCol = mix(c1, c0, smoothstep(0.15, 0.8, pw) * 0.6);
  vec3 rgb = mix(haloCol, inked(col, dPool), clamp(bodyA / max(alpha, 1e-4), 0.0, 1.0));
  return vec4(rgb, alpha);
}`,
});
