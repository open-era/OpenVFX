import { defineShape } from '../core/index.ts';

/** The dark focal node inlaid in the floor: a deep well, bright rings and ticks, and a pulse ring spreading out. */
export const darkNode = defineShape({
  name: 'reed-node-well',
  about: 'A dark floor node: a deep central well, a bright rim and inlaid ring with radial ticks, and a pulse ring.',
  params: { spokes: 12, pulse: 0.55, phase: 0, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float R = 0.83;
  float body = r - R;
  // Radial tick marks between the middle ring and the rim.
  float ang = atan(uv.y, uv.x);
  float seg = abs(fract(ang / 6.2831853 * p_spokes) - 0.5);
  float tickD = (0.5 - seg) * 6.2831853 / p_spokes * r;
  float ticks = (1.0 - smoothstep(0.014, 0.040, tickD)) * smoothstep(0.54, 0.62, r) * (1.0 - smoothstep(R - 0.17, R - 0.12, r));
  // The dark central well, the inlaid middle ring, the bright rim and the small core glint.
  float well = r - 0.36;
  float collar = max(r - 0.50, 0.36 - r);
  float lip = abs(r - 0.50) - 0.016;
  float rim = abs(r - (R - 0.035)) - 0.034;
  float core = r - 0.082;
  // A ring pulsing outward from the middle ring to the rim once per loop.
  float ph = fract(U + p_phase);
  float pr = mix(0.46, R - 0.12, ph);
  float pulseW = 0.060 * (1.0 - 0.70 * ph) * (0.35 + 0.65 * p_pulse);
  float pulseD = abs(r - pr) - pulseW;
  float pMask = p_pulse * (1.0 - ph) * (1.0 - 0.35 * p_calm);
  vec3 col = mix(c0 * 0.64, c0 * 0.38, smoothstep(0.0, R, r));
  col = mix(col, c0 * 0.12, fillw(well, 0.4));
  col = mix(col, c2 * 0.82, fillw(collar, 0.14));
  col = mix(col, c1, 0.9 * fillw(lip, 0.1));
  col = mix(col, c2, 0.72 * ticks);
  col = mix(col, c1, 0.95 * fillw(rim, 0.18));
  col = mix(col, c2, 0.95 * fillw(core, 0.2));
  col = mix(col, c2, 0.9 * fillw(pulseD, 0.16) * pMask);
  return vec4(inked(col, body), fill(body));
}`,
});

/** A fan of thin curved reed blade shadows, rooted off one side and swaying across the floor. */
export const reedShadows = defineShape({
  name: 'reed-shadow-fan',
  about: 'A fan of thin curved reed blade shadows on the floor, rooted at one side, bowing and swaying together in wind.',
  params: { len: 0.83, fan: 0.366, reeds: 7, width: 0.039, sway: 0.177, curl: 0.145, lean: 0.55, phase: 0, calm: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float cs = cos(p_lean), sn = sin(p_lean);
  float t = uv.x * cs + uv.y * sn;
  float s = -uv.x * sn + uv.y * cs;
  float halfLen = 0.5 * p_len;
  float ut = clamp((t + halfLen) / max(p_len, 1e-4), 0.0, 1.0);
  float motion = mix(1.0, 0.12, p_calm);
  float wind = (sin(6.2831853 * U + p_phase) + 0.22 * sin(12.56637 * U + 2.0 * p_phase + 1.1)) * motion;
  // Common bend: the whole fan bows downwind, tips moving far more than the rooted ends.
  float shift = p_sway * pow(ut, 1.75) * wind + p_curl * ut * ut;
  float P = 2.0 * p_fan / max(p_reeds, 1.0);
  float sk = (s - shift + p_fan) / P;
  float k = floor(sk);
  float f = fract(sk) - 0.5;
  float inCell = step(-0.5, k) * step(k, p_reeds - 0.5);
  float kk = mod(k, 32.0);
  float r1 = hash21(vec2(kk, 3.7));
  float r2 = hash21(vec2(kk, 9.1));
  float r3 = hash21(vec2(kk, 17.3));
  // Each blade is a long tapered leaf from its rooted end to its tip, with its own length and width.
  float t0 = -halfLen + (r2 - 0.5) * 0.28 * p_len;
  float t1 = halfLen + (r3 - 0.5) * 0.28 * p_len;
  float l = (t - t0) / max(t1 - t0, 1e-4);
  float lc = clamp(l, 0.0, 1.0);
  float taper = pow(max(sin(3.14159265 * lc), 0.0), 0.62);
  float halfW = min(0.5 * p_width * (0.62 + 0.72 * r1), 0.28 * P);
  float w = halfW * taper * (0.72 + 0.5 * lc);
  float across = (f - (r1 - 0.5) * 0.30) * P;
  float d = abs(across) - w;
  float cov = fillw(d, 0.05) * step(0.0, l) * step(l, 1.0) * inCell;
  float core = 1.0 - smoothstep(0.0, max(w, 1e-4), abs(across));
  vec3 col = mix(c1, c0, 0.84) * (0.25 + 0.23 * core) * (0.78 + 0.28 * lc);
  return vec4(col, cov);
}`,
});
