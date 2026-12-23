// Shapes for light.approach-light-bar-rush: an open perspective saltpan approach corridor framed by converging runway
// curbs and threshold markings, a rising ladder of segmented approach lamp bars, and rolling saltpan reflection pools.
import { defineShape } from '../core/define.ts';

/**
 * Open perspective saltpan approach corridor: converging left/right runway shoulder curbs with verge distance posts,
 * a grounded near-threshold crosswalk bar at the bottom, and a subtle far horizon line — leaving the corridor interior
 * open so the illuminated lamp bars and their ground light pools stand out with crisp contrast.
 * c0 paints the perspective threshold stripes & inner curb edges, c1 the sturdy shoulder curbs, verge posts and
 * horizon rail, and c2 the passing wave of reflected lamp light running along the curbs.
 */
export const approachSaltpan = defineShape({
  name: 'approach-saltpan',
  about: 'Converging perspective runway shoulder curbs, verge marker posts and near threshold apron framing the approach.',
  params: { sweeps: 2, phase: 0, glow: 1, open: 1 },
  thin: '',
  glsl: `float aspBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - max(b - r, vec2(0.001));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.05) return vec4(0.0);

  vec2 p = uv / op;
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float flatW = mix(1.45, 1.0, smoothstep(0.05, 0.3, EDGE));

  // Perspective depth coordinate: 0 at far horizon (y = +0.64), 1 at near threshold (y = -0.66).
  float yT = clamp((0.64 - p.y) / 1.30, 0.0, 1.0);
  float halfW = mix(0.20, 0.78, yT);
  float dySpan = max(p.y - 0.64, -0.66 - p.y);

  // Converging left and right runway shoulder curbs (open center!).
  float curbW = max(mix(0.022, 0.054, yT) * flatW, 0.76 * px / max(op, 0.1));
  float dCurb = max(abs(abs(p.x) - halfW) - curbW * 0.5, dySpan);

  // Near-threshold runway piano-key apron bar at bottom (y = -0.66) and thin distant horizon bar at top (y = +0.64).
  float threshH = max(0.058 * flatW, 0.8 * px / max(op, 0.1));
  float dThresh = aspBox(vec2(p.x, p.y + 0.66), vec2(0.80, threshH), 0.018);
  float horizH = max(0.018 * flatW, 0.65 * px / max(op, 0.1));
  float dHoriz = aspBox(vec2(p.x, p.y - 0.64), vec2(0.26, horizH), 0.008);

  // Subtle perspective verge distance ticks along both shoulders, kept strictly between horizon and threshold.
  float dCoord = pow(yT, 0.74);
  float postSlot = abs(fract(dCoord * 7.0) - 0.5) / 7.0;
  float postDx = abs(abs(p.x) - (halfW + mix(0.028, 0.068, yT))) - mix(0.018, 0.044, yT);
  float postDy = postSlot * 1.1 - max(0.016 * flatW, 0.55 * px / max(op, 0.1));
  float postClipY = max(p.y - 0.56, -0.54 - p.y);
  float dPosts = max(max(postDx, postDy), postClipY);

  float d = min(min(dCurb, min(dThresh, dHoriz)), dPosts) * op;

  // Calm sweep wave lighting the shoulder curbs as the lamp ladder rolls toward the camera.
  float sweepPos = fract(U * p_sweeps + p_phase);
  float behind = fract(sweepPos - dCoord * 0.80);
  float waveLit = clamp(smoothstep(0.0, 0.06, behind) * (1.0 - smoothstep(0.05, 0.34, behind)), 0.0, 1.0);
  float spill = waveLit * clamp(p_glow * 0.7, 0.3, 1.0);

  // Painted piano-key threshold stripes on the bottom bar.
  float onThresh = step(dThresh, min(dCurb, dHoriz));
  float stripe = step(0.45, fract(p.x * 6.5 + 0.5)) * onThresh;
  float onCurb = step(dCurb, dPosts);

  vec3 baseCol = mix(c1, c0, clamp(max(stripe * 0.9, onCurb * 0.32), 0.0, 1.0));
  vec3 col = mix(baseCol, c2, spill * 0.85);

  float keep = PIXEL > 1e-4 ? step(0.65 * px, curbW * op) : smoothstep(0.35 * px, 1.05 * px, curbW * op);
  float cov = fillw(d, 0.35) * keep;
  float inkD = d * max(1.0, 0.16 / max(curbW * op, 1e-3));
  vec3 bodyRgb = inked(col, inkD);
  float glowA = EDGE * (0.28 + 0.48 * spill) * halo(max(d, 0.0), 0.075) * keep;
  float a = max(cov, glowA);
  return vec4(mix(col, bodyRgb, smoothstep(0.0, 0.35, cov)), a);
}`,
});

/**
 * Perspective ladder of N segmented horizontal approach lamp bars standing across the open saltpan corridor
 * (evaluated in O(1) with zero loops). Each bar widens toward the camera, sits on twin low stakes, shows five
 * distinct frosted lamp cells, and brightens smoothly in turn from horizon to threshold.
 * c0 paints the resting frosted lamp bars, c1 their dark metal housings & twin stakes, and c2 the bright lit surge.
 */
export const approachLampBars = defineShape({
  name: 'approach-lamp-bars',
  about: 'A rising perspective ladder of segmented horizontal approach lamp bars brightening in turn toward the camera.',
  params: { bars: 7, sweeps: 2, phase: 0, glow: 1, barW: 1, open: 1 },
  thin: '',
  glsl: `float albBox(vec2 q, vec2 b, float r) {
  vec2 d = abs(q) - max(b - r, vec2(0.001));
  return length(max(d, 0.0)) + min(max(d.x, d.y), 0.0) - r;
}

vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.05) return vec4(0.0);

  vec2 p = uv / op;
  if (p.y > 0.72 || p.y < -0.74 || abs(p.x) > 0.86) return vec4(0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float flatW = mix(1.45, 1.0, smoothstep(0.05, 0.3, EDGE));
  float n = clamp(floor(p_bars + 0.5), 4.0, 10.0);

  // Analytical perspective slot mapping: 0 at far horizon (y = +0.58), 1 at near threshold (y = -0.56).
  float yT = clamp((0.58 - p.y) / 1.14, 0.0, 1.0);
  float dCoord = pow(yT, 0.74);
  float idx = clamp(floor(dCoord * n), 0.0, n - 1.0);
  float dCenter = (idx + 0.5) / n;
  float barY = 0.58 - 1.14 * pow(dCenter, 1.0 / 0.74);

  // Perspective-scaled bar width, thickness, and twin mounting stakes beneath each bar.
  float halfW = mix(0.14, 0.62, dCenter) * clamp(p_barW, 0.5, 1.55);
  float halfH = max(mix(0.017, 0.040, dCenter) * flatW, 0.72 * px / max(op, 0.1));

  // Calm sweeping sequence: bar 0 (horizon) -> bar n-1 (near threshold), holding softly on the last bar before reset.
  float barFrac = idx / max(n - 1.0, 1.0);
  float sweepPos = fract(U * p_sweeps + p_phase);
  float behind = fract(sweepPos - barFrac * 0.78);
  float lit = clamp(smoothstep(0.0, 0.06, behind) * (1.0 - smoothstep(0.04, 0.32, behind)), 0.0, 1.0);
  float swell = 1.0 + (0.18 + 0.24 * clamp(p_glow, 0.3, 1.9)) * lit;

  float dBar = albBox(vec2(p.x, p.y - barY), vec2(halfW * (1.0 + 0.08 * lit), halfH * swell), min(0.018, halfH * 0.6));

  // Twin low lamp housing stakes under the left and right ends of each bar.
  float stakeX = abs(p.x) - halfW * 0.70;
  float stakeH = mix(0.020, 0.050, dCenter);
  float dStake = albBox(vec2(stakeX, p.y - (barY - halfH * swell - stakeH * 0.45)), vec2(max(0.017 * mix(0.6, 1.25, dCenter), 0.62 * px), stakeH), 0.006);

  float d = min(dBar, dStake) * op;

  // Five distinct segmented frosted lamp bulbs along each crossbar.
  float xCell = abs(fract((p.x / max(halfW, 0.05)) * 2.5 + 0.5) - 0.5);
  float bulbCore = EDGE < 0.2 ? step(xCell, 0.34) : (1.0 - smoothstep(0.14, 0.42, xCell));
  float isStake = step(dStake, dBar);

  vec3 restBar = mix(c1, c0, 0.35 + 0.65 * bulbCore);
  vec3 litBar = mix(c0, c2, 0.45 + 0.55 * bulbCore);
  vec3 barCol = mix(restBar, litBar, lit);
  vec3 col = mix(barCol, c1, isStake * 0.90);

  float keep = PIXEL > 1e-4 ? step(0.65 * px, halfH * op) : smoothstep(0.35 * px, 1.05 * px, halfH * op);
  float cov = fillw(d, 0.30) * keep;
  float inkD = d * max(1.0, 0.15 / max(halfH * op, 1e-3));
  vec3 bodyRgb = inked(col, inkD);

  float haloR = mix(0.036, 0.095, dCenter) * (0.55 + 0.68 * p_glow) * (0.30 + 0.70 * lit);
  float glowA = EDGE * (0.24 + 0.76 * lit) * halo(max(dBar * op, 0.0), haloR) * keep;
  float a = max(cov, glowA);
  return vec4(mix(col, bodyRgb, smoothstep(0.0, 0.35, cov)), a);
}`,
});

/**
 * Luminous ground reflection pools cast across the dark saltpan beneath each currently illuminated approach bar.
 * Soft themes draw velvety perspective light pools; flat themes draw crisp solid reflection ovals under active bars.
 */
export const approachLampPools = defineShape({
  name: 'approach-lamp-pools',
  about: 'Perspective ground reflection pools lighting up on the saltpan beneath the active approach lamp bars.',
  params: { bars: 7, sweeps: 2, phase: 0, glow: 1, barW: 1, open: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  if (op < 0.05 || p_glow < 0.04) return vec4(0.0);

  vec2 p = uv / op;
  if (p.y > 0.68 || p.y < -0.72 || abs(p.x) > 0.86) return vec4(0.0);

  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float n = clamp(floor(p_bars + 0.5), 4.0, 10.0);

  float yT = clamp((0.58 - p.y) / 1.14, 0.0, 1.0);
  float dCoord = pow(yT, 0.74);
  float idx = clamp(floor(dCoord * n), 0.0, n - 1.0);
  float dCenter = (idx + 0.5) / n;
  float barY = 0.58 - 1.14 * pow(dCenter, 1.0 / 0.74) - mix(0.015, 0.045, dCenter);

  float barFrac = idx / max(n - 1.0, 1.0);
  float sweepPos = fract(U * p_sweeps + p_phase);
  float behind = fract(sweepPos - barFrac * 0.78);
  float lit = clamp(smoothstep(0.0, 0.06, behind) * (1.0 - smoothstep(0.04, 0.32, behind)), 0.0, 1.0);

  float poolRx = mix(0.18, 0.70, dCenter) * clamp(p_barW, 0.5, 1.55) * (0.72 + 0.36 * lit);
  float poolRy = mix(0.032, 0.088, dCenter) * (0.65 + 0.45 * clamp(p_glow, 0.35, 1.9));
  vec2 q = vec2(p.x / max(poolRx, 0.02), (p.y - barY) / max(poolRy, 0.01));
  float r = length(q);

  vec3 col = mix(c1, c0, (1.0 - smoothstep(0.25, 1.0, r)));
  col = mix(col, c2, (1.0 - smoothstep(0.05, 0.65, r)) * lit);

  if (EDGE < 0.2) {
    // Flat themes: crisp solid reflection oval beneath only the actively lit bars (zero alpha dither).
    float activeR = mix(0.0, 0.84, smoothstep(0.34, 0.68, lit));
    if (activeR < 0.1) return vec4(0.0);
    float dPool = (r - activeR) * poolRy * op;
    float keep = PIXEL > 1e-4 ? step(0.7 * px, poolRy * op) : smoothstep(0.35 * px, 1.0 * px, poolRy * op);
    return vec4(col, fillw(dPool, 0.3) * keep);
  }

  float softPool = pow(clamp(1.0 - r, 0.0, 1.0), 1.8) * lit * clamp(0.4 + 0.55 * p_glow, 0.25, 1.0);
  return vec4(col, softPool * 0.78);
}`,
});
