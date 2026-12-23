// Shapes for light.stadium-sputter-on: the row of floodlight lenses and their floor light pools.
// Both take per-lamp power (e0..e4) so they sputter in step with the beams and the gantry.
// WGSL-portable: fixed loops, no textures, no discard.
import { defineShape } from '../core/define.ts';

const LEDGER = `float lampE(float fi) {
  return fi < 0.5 ? p_e0 : fi < 1.5 ? p_e1 : fi < 2.5 ? p_e2 : p_e3;
}
float softness() {
  return step(0.22, EDGE) * smoothstep(0.18, 0.34, EDGE);
}
float flatness() {
  return step(EDGE, 0.22);
}`;

/** Lens glass and glare of one floodlight bank: dim reflectors warming to white-hot discs with a star flare. */
export const stadiumSputterGlare = defineShape({
  name: 'stadium-sputter-glare',
  about: 'A row of floodlight lenses that warm from dim glass to blazing discs with soft halos and four-point flares.',
  params: {
    halfW: 1.8, halfH: 0.8, cols: 3, pitch: 1.08, lensR: 0.11, flare: 1, power: 1,
    e0: 1, e1: 1, e2: 0, e3: 0,
  },
  glsl: `${LEDGER}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_halfW, uv.y * p_halfH);
  float softOn = softness();
  float flatMode = flatness();
  vec3 bestCol = c2;
  float bestA = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < p_cols - 0.5) {
      float e = clamp(lampE(fi) * p_power, 0.0, 1.15);
      float cx = (fi - (p_cols - 1.0) * 0.5) * p_pitch;
      vec2 d = q - vec2(cx, 0.0);
      float r = length(d);
      float rl = p_lensR * (0.86 + 0.14 * min(e, 1.0)) * p_power;
      float dl = r - rl;
      float la = rl > 0.002 ? fill(dl) : 0.0;
      // Dim reflector glass heats from the deep role through the body role to the hot role.
      vec3 glass = mix(c2, c1, 0.16 + 0.56 * smoothstep(0.03, 0.55, e));
      glass = mix(glass, c0, smoothstep(0.45, 1.0, e));
      float hot = smoothstep(0.58, 1.05, e);
      glass = mix(glass, c0, hot * (1.0 - smoothstep(0.0, 0.62, r / max(rl, 0.002))) * 0.55);
      float haloA = softOn * p_power * smoothstep(0.02, 0.36, e)
        * halo(max(dl, 0.0), rl * (1.1 + 2.5 * p_flare * (0.35 + 0.65 * min(e, 1.0))) + 0.01) * 0.8;
      vec2 ad = abs(d);
      float rayLen = rl * (1.2 + 2.4 * p_flare * smoothstep(0.30, 1.0, e)) + 0.0001;
      float ray = min(ad.x, ad.y) - rl * 0.24 * pow(max(0.0, 1.0 - max(ad.x, ad.y) / rayLen), 2.0);
      float gate = mix(smoothstep(0.34, 0.82, e), step(0.42, e), flatMode) * p_power;
      float ra = gate * fill(ray);
      float cov = max(la, max(haloA, ra));
      vec3 rgb = inked(glass, dl);
      if (haloA > la && haloA >= ra) rgb = mix(c1, c0, 0.55 * min(e, 1.0));
      if (ra > la && ra > haloA) rgb = mix(c1, c0, 0.9);
      if (cov > bestA) { bestA = cov; bestCol = rgb; }
    }
  }
  return vec4(bestCol, clamp(bestA, 0.0, 1.0));
}`,
});

/** Elliptical floor light pools under the gantry, one per floodlight, growing and brightening with its lamp. */
export const stadiumSputterPool = defineShape({
  name: 'stadium-sputter-pool',
  about: 'Elliptical pools of light on the floor under a floodlight bank, one per lamp, swelling with its power.',
  params: {
    halfW: 2.1, halfH: 0.7, cols: 3, pitch: 1.3, poolW: 0.62, poolH: 0.42, power: 1,
    e0: 1, e1: 1, e2: 0, e3: 0,
  },
  glsl: `${LEDGER}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * p_halfW, uv.y * p_halfH);
  float softOn = softness();
  vec3 bestCol = c2;
  float bestA = 0.0;
  for (int i = 0; i < 4; i++) {
    float fi = float(i);
    if (fi < p_cols - 0.5) {
      float e = clamp(lampE(fi) * p_power, 0.0, 1.15);
      float cx = (fi - (p_cols - 1.0) * 0.5) * p_pitch;
      vec2 d = q - vec2(cx, 0.0);
      float grow = smoothstep(0.0, 0.42, e);
      float ew = p_poolW * (0.25 + 0.75 * grow) * grow * p_power;
      float eh = p_poolH * (0.25 + 0.75 * grow) * grow * p_power;
      float r = length(vec2(d.x / max(ew, 0.001), d.y / max(eh, 0.001)));
      float ok = step(0.002, ew);
      // Flat themes draw a solid pool patch; soft themes let the glow fall off instead of a hard plate.
      float isFlat = step(softOn, 0.5);
      float body = ok * fill(r - 0.92) * isFlat;
      float glow = softOn * ok * pow(clamp(1.0 - r, 0.0, 1.0), 1.55)
        * (0.42 + 0.52 * smoothstep(0.05, 0.75, e));
      float core = softOn * ok * (1.0 - smoothstep(0.0, 0.55, r)) * smoothstep(0.35, 1.0, e) * 0.6;
      float cov = clamp(max(body, max(glow, core)), 0.0, 1.0);
      vec3 rgb = mix(c2, c0, (1.0 - smoothstep(0.22, 0.78, r)));
      rgb = mix(rgb, c1, (1.0 - smoothstep(0.04, 0.45, r)) * smoothstep(0.25, 0.85, e));
      rgb = inked(rgb, r - 0.92);
      if (cov > bestA) { bestA = cov; bestCol = rgb; }
    }
  }
  return vec4(bestCol, bestA);
}`,
});
