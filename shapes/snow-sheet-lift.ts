import { defineShape } from '../core/define.ts';

// One ridgeline profile shared by the rock and the snow draped over it, in the quad's own -1..1 coordinates.
const RIDGE = `
float ridgeProfile(float x) {
  float main = 0.96 - 1.52 * abs(x + 0.12) - 0.24 * (x + 0.12) * (x + 0.12);
  float right = 0.70 - 1.28 * abs(x - 0.44) - 0.18 * (x - 0.44) * (x - 0.44);
  float left = 0.62 - 1.46 * abs(x + 0.52);
  float spurR = 0.36 - 1.55 * abs(x - 0.74);
  float spurL = 0.30 - 1.62 * abs(x + 0.78);
  float h = max(max(main, right), max(left, max(spurR, spurL)));
  h += 0.040 * sin(x * 21.0 + 1.3 + PLAY * 2.6) + 0.026 * sin(x * 39.0 - 0.6 + PLAY * 1.9)
     + 0.015 * sin(x * 67.0 + 2.1 + PLAY * 4.3);
  return clamp(h, 0.0, 1.0);
}
`;

/** A jagged mountain ridgeline with lit faces, strata seams and a frosted crest. */
export const ridgeRock = defineShape({
  name: 'ridge-rock',
  about: 'A jagged mountain ridgeline with lit faces, strata seams and a frosted crest.',
  params: { base: -0.78, peak: 0.72 },
  glsl: `${RIDGE}
vec4 shape(vec2 uv) {
  vec2 q = uv * 1.16;
  float x = q.x;
  float r = ridgeProfile(x);
  float yR = p_base + (p_peak - p_base) * r;
  float d = max(max(q.y - yR, p_base - q.y), abs(x) - 0.94);
  float dx = (ridgeProfile(x + 0.035) - ridgeProfile(x - 0.035)) / 0.07;
  float lit = clamp(0.5 + 0.30 * dx, 0.0, 1.0);
  vec3 rock = mix(c1, c0, 0.14 + 0.78 * lit);
  float band = vnoise(vec2(x * 3.4 + yR * 2.0 + PLAY * 5.0, q.y * 11.0 + x * 2.0));
  float seam = smoothstep(0.52, 0.72, band) * (0.35 + 0.65 * lit);
  rock = mix(rock, c2, 0.34 * seam);
  float crack = smoothstep(0.66, 0.90, vnoise(vec2(x * 8.5 + q.y * 3.0 + PLAY * 3.0, q.y * 7.0 - x)));
  rock = mix(rock, c1, 0.42 * crack);
  float crest = (1.0 - smoothstep(0.015, 0.10, yR - q.y));
  rock = mix(rock, c2, 0.78 * crest);
  float snow = smoothstep(0.68, 0.82, vnoise(vec2(x * 6.5 + PLAY * 4.0, q.y * 7.5))) * smoothstep(0.35, 0.8, r);
  rock = mix(rock, c2, 0.5 * snow * (0.4 + 0.6 * lit));
  return vec4(inked(rock, d), fill(d));
}`,
});

/** A broad blanket of snow draped over the ridge, peeling up from one shoulder as a curling sheet. */
export const snowBlanket = defineShape({
  name: 'snow-blanket',
  about: 'A broad blanket of snow draped over a ridge, peeling up from one shoulder as a curling sheet.',
  params: { base: -0.78, peak: 0.72, lift: 0.45, curl: 1, front: 0, depth: 0.52, sway: 1, phase: 0 },
  glsl: `${RIDGE}
vec4 shape(vec2 uv) {
  vec2 q = uv * 1.16;
  float x = q.x;
  float r = ridgeProfile(x);
  float span = max(p_peak - p_base, 0.001);
  float yR = p_base + span * r;
  // The peel front sweeps from the right shoulder to the left as p_front runs 0..1.
  float lead = 1.25 - 3.0 * p_front;
  float width = max(0.22, p_curl * 0.9);
  float t = clamp((x - lead) / width, 0.0, 1.0);
  float rise = 1.0 - (1.0 - t) * (1.0 - t) * (1.0 - t);
  float fold = smoothstep(0.58, 1.0, t);
  float arch = rise * (1.0 - 0.34 * fold * fold);
  float blendLift = smoothstep(0.0, 0.78, t);
  float wave = p_sway * 0.045 * sin(x * 3.4 + p_phase) * (0.3 + 0.7 * t);
  float droop = smoothstep(0.15, 0.95, x) * (0.10 + 0.16 * t);
  // Once free of the slope the sheet floats as a broad curved band, unaffected by each local dip.
  float yLiftTop = p_base + span * (0.64 - droop * 0.5) + p_lift * arch + span * wave;
  float yLiftLow = yLiftTop - span * p_depth * 0.92;
  float yTopDraped = yR + span * 0.05;
  float yLowDraped = yR - span * p_depth * (0.45 + 0.55 * r);
  float yTop = mix(yTopDraped, yLiftTop, blendLift);
  float yLow = mix(yLowDraped, yLiftLow, blendLift);
  yLow += 0.016 * (vnoise(vec2(x * 15.0 + PLAY * 5.0, 4.3)) - 0.5) * (0.5 + 0.5 * t) * (1.0 - 0.5 * blendLift);
  // Rounded ends: the band turns over into a rolled lip at either side of the ridge.
  float halfT = max(0.5 * (yTop - yLow), 0.001);
  float yMid = 0.5 * (yTop + yLow);
  float exR = 0.94 - halfT;
  float exL = -0.94 + halfT;
  float rightD = length(vec2(max(x - exR, 0.0), q.y - yMid)) - halfT;
  float leftD = length(vec2(max(exL - x, 0.0), q.y - yMid)) - halfT;
  float d = max(rightD, leftD);
  float thick = max(yTop - yLow, 0.0001);
  float v = clamp((q.y - yLow) / thick, 0.0, 1.0);
  vec3 snow = mix(c1, c0, 0.34 + 0.56 * smoothstep(0.0, 0.55, v));
  snow = mix(snow, c2, 0.22 + 0.62 * smoothstep(0.62, 1.0, v));
  float glint = smoothstep(0.74, 0.92, vnoise(vec2(x * 27.0 + yR * 9.0 + PLAY * 6.0, q.y * 24.0)));
  snow = mix(snow, c2, 0.55 * glint * v);
  float streak = smoothstep(0.60, 0.86, vnoise(vec2(x * 5.5 + p_phase * 0.15 + PLAY * 3.0, q.y * 26.0)));
  snow = mix(snow, c1, 0.30 * streak * (1.0 - v));
  // A lifted sheet shows its shaded underside along the lower band and under the curl.
  float under = clamp(blendLift * (1.0 - smoothstep(0.05, 0.55, v)) + 0.5 * fold * (0.4 + 0.6 * v), 0.0, 1.0);
  snow = mix(snow, c1, 0.68 * under);
  float rim = (1.0 - smoothstep(0.018, 0.09, yTop - q.y)) * (0.35 + 0.65 * t);
  snow = mix(snow, c2, 0.7 * rim);
  return vec4(inked(snow, d), fill(d));
}`,
});

/** A luminous dome shell with a bright rim and a soft inner membrane over a ridge. */
export const glowShell = defineShape({
  name: 'glow-shell',
  about: 'A luminous dome shell with a bright rim and a soft inner membrane over a ridge.',
  params: { base: -0.78, apex: 0.74, thick: 0.03, power: 0 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_power <= 0.001) return vec4(0.0);
  float xe = clamp(uv.x / 0.78, -1.0, 1.0);
  float el = max(1.0 - xe * xe, 0.0);
  float domeY = p_base + (p_apex - p_base) * sqrt(el);
  float slope = (p_apex - p_base) * (-xe / 0.78) / max(sqrt(max(el, 0.02)), 0.22);
  float curveD = abs(uv.y - domeY) / sqrt(1.0 + slope * slope);
  float thick = p_thick * (0.3 + 0.7 * p_power);
  float band = stroke(curveD, thick);
  float innerD = max(max(uv.y - domeY, p_base - 0.02 - uv.y), abs(uv.x) - 0.78);
  float film = fill(innerD);
  float rib = stroke(curveD - thick * 2.9, thick * 0.32) * film;
  float arc = atan(xe, max(uv.y - p_base, 0.001));
  float meridian = stroke(sin(arc * 7.0 + PLAY * 2.0) * 0.16, 0.035) * film * smoothstep(0.08, 0.4, uv.y - p_base);
  vec3 paint = mix(c1, c0, smoothstep(0.0, 0.8, el + 0.25 * (uv.y - p_base)));
  paint = mix(paint, c2, clamp(smoothstep(thick * 2.6, 0.0, curveD) + 0.35 * rib + 0.28 * meridian, 0.0, 1.0));
  float glow = EDGE > 0.2 ? halo(max(curveD - thick, 0.0), 0.13) * 0.62 : 0.0;
  float filmA = EDGE > 0.2 ? film * (0.08 + 0.30 * p_power) : (p_power > 0.55 ? film : 0.0);
  float cut = 1.0 - smoothstep(0.73, 0.78, abs(uv.x));
  float cover = max(band, max(filmA, glow)) * cut;
  return vec4(paint, cover);
}`,
});
