// Shapes for vehicle.formation-lap-warmup: spinning racing rear slick tyre and warmed tarmac contact patch.
import { defineShape } from '../core/define.ts';

/** Side-view motorsport rear slick tyre with compound sidewall stripe, turning 5-spoke alloy rim and glowing brake rotor. */
export const raceTyre = defineShape({
  name: 'race-tyre',
  about: 'A spinning rear racing wheel: c0 alloy spokes and hub, c1 slick tyre carcass, c2 sidewall compound stripe and brake glow.',
  params: { radius: 0.72, spin: 0, brake: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float dOuter = r - p_radius;

  // Tyre sidewall zone (0.54..1.0 of radius) with crisp motorsport compound stripe ring
  float rimR = p_radius * 0.54;
  float stripeR = p_radius * 0.77;
  float stripeW = max(p_radius * 0.095, 1.2 * PIXEL);
  float dStripe = abs(r - stripeR) - stripeW * 0.5;
  float isStripe = 1.0 - smoothstep(-0.015, 0.015, dStripe);

  // Rotating tread/sidewall lugs around the outer rubber edge so slow wheel spin reads clearly even in pixel art
  float ang = atan(uv.y, uv.x) + p_spin;
  float treadTick = 0.5 + 0.5 * cos(ang * 10.0);
  float outerBand = smoothstep(p_radius * 0.82, p_radius * 0.99, r);

  // Bold 5-spoke alloy wheel rim inside rimR
  float spokeWave = abs(cos(ang * 2.5));
  float isSpoke = smoothstep(0.56, 0.78, spokeWave) * step(r, rimR * 0.95);
  float isRimLip = 1.0 - smoothstep(0.0, max(p_radius * 0.085, 1.15 * PIXEL), abs(r - rimR));
  float isHub = 1.0 - smoothstep(p_radius * 0.15, p_radius * 0.2, r);
  float isAlloy = clamp(max(max(isSpoke, isRimLip), isHub), 0.0, 1.0);

  // Warm glowing brake disc visible in the openings between spokes
  float inWheel = 1.0 - smoothstep(rimR - 0.02, rimR + 0.02, r);
  float rotorBand = smoothstep(p_radius * 0.18, p_radius * 0.28, r) * (1.0 - smoothstep(rimR * 0.8, rimR * 0.96, r));
  float brakeHeat = rotorBand * clamp(p_brake * 0.76, 0.18, 1.0);

  // Colour zones: c1 rubber carcass, c2 sidewall compound stripe & warm brake rotor, c0 alloy spokes & centre hub
  float wallShade = 0.82 + 0.18 * smoothstep(-p_radius, p_radius, uv.y);
  vec3 tyreCol = c1 * (wallShade + 0.16 * treadTick * outerBand);
  tyreCol = mix(tyreCol, c2, isStripe * 0.92);

  vec3 brakeCol = mix(c1 * 0.5, c2, brakeHeat);
  vec3 alloyCol = mix(c0, c0 * 1.16, isHub);
  vec3 innerCol = mix(brakeCol, alloyCol, isAlloy);

  vec3 col = mix(tyreCol, innerCol, inWheel);

  float a = max(fill(dOuter), EDGE * (0.26 + 0.22 * p_brake) * halo(max(dOuter, 0.0), 0.12));
  return vec4(inked(col, dOuter * 1.25), a);
}`,
});

/** Warmed asphalt contact strip beneath the spinning tyre with scrubbed rubber track trailing behind. */
export const tarmacStrip = defineShape({
  name: 'tarmac-strip',
  about: 'A warmed asphalt contact patch beneath the tyre: c0 tarmac base, c1 scrubbed rubber track, c2 hot contact footprint.',
  params: { w: 0.74, h: 0.24, hotX: 0.42, warm: 0.85 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv) - vec2(p_w, p_h);
  float d = length(max(q, vec2(0.0))) + min(max(q.x, q.y), 0.0) - 0.05;

  // Scrubbed rubber patch stretching behind the tyre footprint toward -x
  float trackMask = smoothstep(p_hotX + 0.24, p_hotX - 0.12, uv.x) * smoothstep(-p_w, -p_w * 0.24, uv.x);
  // Concentrated warm friction patch right under the rear tyre contact point
  float hotSpot = exp(-pow(abs((uv.x - p_hotX) / 0.22), 2.0)) * smoothstep(-p_h, p_h * 0.7, uv.y);

  vec3 col = mix(c0, c1, trackMask * 0.78);
  col = mix(col, c2, clamp(hotSpot * (0.5 + 0.42 * p_warm), 0.0, 1.0));

  float a = max(fillw(d, max(p_h, 0.12)), EDGE * 0.24 * p_warm * halo(max(d, 0.0), 0.1));
  return vec4(inked(col, d * 0.9), a);
}`,
});
