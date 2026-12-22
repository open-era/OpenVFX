import { defineShape } from '../core/define.ts';

// The sink basin seen from above: a porcelain rim ring around a dished bowl that sinks to a drain eye.
// c0 is the lit ceramic, c1 the shaded slope and drain, c2 the bright rim crown and chrome eye.
export const sinkBasin = defineShape({
  name: 'cloudy-faucet-basin',
  about: 'A round sink basin with a raised porcelain rim, a dished bowl and a dark drain at the centre.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float dOut = r - 0.95;
  float lipIn = 0.785;
  // Dished bowl: lit at the rim, sinking into shade toward the drain.
  float sink = 1.0 - smoothstep(0.12, lipIn, r);
  vec3 col = mix(c0, c1, 0.34 + 0.58 * sink);
  // Turned concentric rings in the bowl.
  float rings = 0.5 + 0.5 * cos(r * 46.0);
  col = mix(col, c1, 0.14 * rings * (1.0 - smoothstep(0.20, lipIn, r)));
  // Lip shadow where the bowl meets the raised rim.
  float lipShadow = smoothstep(lipIn - 0.10, lipIn - 0.03, r) * (1.0 - smoothstep(lipIn - 0.045, lipIn, r));
  col = mix(col, c1, 0.55 * lipShadow);
  // Raised rim ring, lit from the upper left.
  float rim = smoothstep(lipIn - 0.006, lipIn + 0.02, r) * (1.0 - smoothstep(0.935, 0.955, r));
  float lit = 0.5 + 0.5 * cos(a - 2.3);
  col = mix(col, mix(c1, c0, 0.55 + 0.45 * lit), rim);
  // Bright crown on the rim and a darker outer wall.
  float crown = smoothstep(0.845, 0.885, r) * (1.0 - smoothstep(0.905, 0.935, r));
  col = mix(col, c2, crown * (0.45 + 0.5 * lit));
  col = mix(col, c1, smoothstep(0.93, 0.955, r) * 0.7);
  // The drain eye, its chrome rim and two dark slots.
  float eyeRim = smoothstep(0.075, 0.105, r) * (1.0 - smoothstep(0.105, 0.135, r));
  float drain = 1.0 - smoothstep(0.075, 0.105, r);
  col = mix(col, c2, eyeRim * 0.8);
  col = mix(col, c1 * 0.42, drain);
  float slotY = 1.0 - smoothstep(0.0, 0.026, abs(uv.y));
  float slotX = smoothstep(0.018, 0.034, abs(uv.x)) * (1.0 - smoothstep(0.065, 0.085, abs(uv.x) + abs(uv.y) * 0.4));
  col = mix(col, c2 * 0.55, slotY * slotX * drain);
  return vec4(inked(col, dOut), fillw(dOut, 0.45));
}`,
});

// Milky cloudy streaks running inward across the basin floor toward the drain. The lanes bend with the flow,
// the milky folds drift on a periodic noise so the loop closes, and the crests catch the bright core colour.
// c0 is the streak body, c1 the thin shading, c2 the bright milky crests.
export const cloudyStreaks = defineShape({
  name: 'cloudy-faucet-streaks',
  about: 'Milky cloudy streaks running inward across a basin floor toward the drain.',
  params: { count: 7, flow: 0, rate: 2, curl: 1, cloud: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  const float TAU = 6.2831853;
  float ph = p_flow * p_rate * TAU;
  float seed = PLAY * TAU;
  // Wavy radial lanes: every streak bends a little as it runs to the drain.
  float wob = p_curl * (0.15 * sin(r * 6.0 - ph * 2.0 + seed) + 0.09 * sin(a * 3.0 + r * 9.0 + ph + seed * 1.7));
  float lanes = cos((a + wob) * p_count + 0.55 * sin(r * 8.0 - ph * 2.0 + seed * 0.6));
  float pulse = 0.5 + 0.5 * sin(r * 13.0 - ph * 3.0 + seed * 2.1);
  // Streaks start at the lip and finish over the swirling pool at the drain.
  float radial = (1.0 - smoothstep(0.70, 0.80, r)) * smoothstep(0.06, 0.16, r);
  float edge = (0.78 - lanes) * 0.26 + (1.0 - radial) * 0.42;
  // Milky cloud texture drifting around the flow, periodic so the loop closes.
  float n1 = fbm(uv * 4.6 + vec2(0.36 * sin(ph + r * 5.0), 0.36 * cos(ph + a * 2.0)) + vec2(seed * 0.8, seed * 0.5)) - 0.5;
  float n2 = fbm(uv * 10.0 - vec2(0.28 * cos(ph * 2.0 + r * 4.0), 0.28 * sin(ph + a * 3.0)) + vec2(seed * 1.4, seed * 0.3)) - 0.5;
  float d = edge + 0.075 * n1 + 0.03 * n2;
  float milk = clamp(0.5 + (0.95 * n1 + 0.55 * n2) * p_cloud + 0.16 * pulse, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.12, 0.82, milk));
  col = mix(col, c2, smoothstep(0.50, 0.92, milk) * 0.85);
  col = mix(col, c2, smoothstep(0.45, 0.95, lanes) * (0.4 + 0.45 * milk) * radial);
  float body = EDGE > 0.2 ? 1.0 - smoothstep(-0.04, 0.06, d) : fillw(d, 0.5);
  return vec4(inked(col, d), body);
}`,
});

// A swirling milky cloud pool gathered around the drain: spiral cloud folds turning through whole turns over the
// loop, a billowing cloudy edge and a clear eye where the drain sits.
// c0 is the milky body, c1 the folded shade, c2 the bright soft highlights.
export const milkyPool = defineShape({
  name: 'cloudy-faucet-pool',
  about: 'A swirling milky cloud pool gathered around the drain, with bright soft folds.',
  params: { spin: 0, rate: 2, cloud: 1 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  const float TAU = 6.2831853;
  float ph = p_spin * p_rate * TAU;
  // Spiral the cloud sample coordinates and turn them through whole turns over the loop.
  float sw = a + 1.8 * (1.0 - r) - ph;
  vec2 q = r * vec2(cos(sw), sin(sw));
  float n1 = fbm(q * 4.2 + 0.42 * vec2(sin(ph + r * 4.0), cos(ph + a * 2.0)) + vec2(PLAY * 6.0, PLAY * 2.0)) - 0.5;
  float n2 = fbm(q * 9.0 + 0.3 * vec2(cos(ph * 2.0 + r * 6.0), sin(ph + a * 3.0)) + vec2(PLAY * 3.0, PLAY * 7.0)) - 0.5;
  float cloud = clamp(0.5 + (1.05 * n1 + 0.55 * n2) * p_cloud, 0.0, 1.0);
  float edge = r - (0.46 + 0.13 * n1 * p_cloud + 0.05 * sin(a * 3.0 + ph + PLAY * 4.0));
  float d = max(edge, 0.105 - r);
  vec3 col = mix(c1, c0, cloud);
  col = mix(col, c2, smoothstep(0.55, 0.95, cloud));
  float body = EDGE > 0.2 ? 1.0 - smoothstep(-0.06, 0.10, d) : fillw(d, 0.5);
  return vec4(inked(col, d), body);
}`,
});
