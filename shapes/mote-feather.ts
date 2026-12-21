// Radial rosette of white plume feathers sprouting from ice motes, in one batched shape: an outer ring
// and a smaller inner crown grow from their roots with staggered timing, sway, swirl and lift, then shrink away.
// c0 main white vane, c1 accent rim and tip, c2 shaded vane and shaft edge.
import { defineShape } from '../core/define.ts';

export const moteFeathers = defineShape({
  name: 'mote-feathers',
  about:
    'A radial rosette of white plume feathers that sprout, unfurl and lift: an outer ring and an inner crown, ' +
    'each feather with its own root, length, curl, birth delay, sway and swirl. c0 vane, c1 accent rim/tip, c2 shade.',
  params: {
    /** Number of feathers in the outer rosette, rounded and at least 2. */
    outer: 7,
    /** Number of feathers in the inner crown, rounded and at least 2. */
    inner: 4,
    /** Largest root radius of the outer ring, as a share of the quad half-size. */
    root: 0.25,
    /** Largest half-length of an outer feather, as a share of the quad half-size. */
    len: 0.35,
    /** Seconds each feather takes to extend and unfurl. */
    sprout: 0.55,
    /** Upward lift over the drift, as a share of the quad half-size. */
    riseUv: 0.27,
    /** Half horizontal wind acceleration, as a share of the quad half-size per second squared. */
    windA: 0,
    /** Half net lift-minus-gravity acceleration, as a share of the quad half-size per second squared. */
    liftA: 0,
    /** Angle offset of the outer rosette in radians. */
    phase: 0,
    /** Pinwheel curl direction: 1 or -1. */
    swirl: 1,
    /** Sway amplitude multiplier, 0..2. */
    waveAmp: 1,
    /** Sway rate in radians per second. */
    waveRate: 1.95,
    /** Seconds the birth delays of a tier span. */
    birthSpan: 0.53,
    /** 1 for the calm reduced-motion easing (no overshoot), 0 for the springy easing. */
    calm: 0,
    /** Vertical offset from the quad centre to the effect origin, as a share of the quad half-size. */
    shiftY: 0.1,
  },
  glsl: `
// One feather in its own uv: x along the quill from -0.93 to +0.95, y across the vane. Returns the
// signed distance in outer-uv units and the shaded colour.
void featherShape(vec2 fuv, float open, float curl, float unit, out float dOut, out vec3 face) {
  float t = clamp((fuv.x + 0.93) / 1.86, 0.0, 1.0);
  float yc = curl * (t * t - 0.32 * t);
  float v = fuv.y - yc;

  float s = clamp((t - 0.07) / 0.93, 0.0, 1.0);
  float prof = (s > 0.0 && s < 1.0) ? pow(s, 0.5) * pow(1.0 - s, 0.64) * 2.16 : 0.0;
  float asym = v > 0.0 ? 1.05 : 0.93;
  float w = 0.80 * open * prof * asym;

  float side = v > 0.0 ? 0.0 : 0.47;
  float sp = fract(t * 5.4 + side + 0.13);
  float slit = max(0.0, 1.0 - abs(sp - 0.5) * 18.0);
  float q = abs(v) / max(w, 1e-4);
  w *= 1.0 - slit * smoothstep(0.38, 0.86, q) * 0.62 * 0.85;

  float dVane = max(abs(v) - w, abs(fuv.x - 0.01) - 0.95);
  if (open < 0.01) dVane = 1.0;
  float shaftW = max(0.066 - 0.05 * t, 0.7 * PIXEL / max(unit, 1e-4));
  float dShaft = max(abs(v) - shaftW, abs(fuv.x + 0.005) - 0.955);
  float d = min(dVane, dShaft);

  float bc = t * 24.0 - abs(v) * 8.0 * (0.5 + 0.5 * t);
  float ridge = 0.5 + 0.5 * cos(bc * 3.14159265);

  float qc = clamp(v / max(w, 1e-4) * 0.5 + 0.5, 0.0, 1.0);
  face = mix(c2, c0, 0.46 + 0.54 * smoothstep(0.0, 1.0, qc));
  face *= 0.84 + 0.2 * ridge;
  float rim = smoothstep(0.72, 1.0, abs(v) / max(w, 1e-4));
  face = mix(face, c1, 0.3 * rim + 0.36 * smoothstep(0.78, 0.99, t));
  face = mix(face, mix(c2, c0, 0.82), fillw(dShaft * unit, 0.12));
  dOut = d * unit;
}

vec4 shape(vec2 uv) {
  const float TAU = 6.2831853;
  const float D = 2.6;
  const float DRIFT_START = 1.196;
  const float DRIFT_SPAN = 1.404;

  float bestD = 2.0;
  vec3 bestCol = c0;

  float remain = D - T;
  float vanish = smoothstep(0.0, 1.0, clamp(remain / 0.32, 0.0, 1.0));
  float dr = smoothstep(0.0, 1.0, clamp((T - DRIFT_START) / DRIFT_SPAN, 0.0, 1.0));
  float dt = max(0.0, T - DRIFT_START);
  vec2 forceOff = vec2(p_windA * dt * dt, p_riseUv * dr + p_liftA * dt * dt);

  // Effect-origin coordinates in quad-uv units (the quad is shifted down by shiftY around the bloom).
  vec2 po = uv + vec2(0.0, p_shiftY);
  float theta = atan(po.y, po.x);
  float inkScale = max(1.0, SIZE.x * 1.85);

  for (int tier = 0; tier < 2; tier++) {
    float nRaw = tier == 0 ? p_outer : p_inner;
    float n = max(2.0, floor(nRaw + 0.5));
    float angOff = p_phase + (tier == 0 ? 0.0 : 3.14159265 / max(2.0, floor(p_outer + 0.5)));
    float sector = TAU / n;
    float k0 = floor((theta - angOff) / sector + 0.5);
    float radiusScale = tier == 0 ? 1.0 : 0.5;
    float lenScale = tier == 0 ? 1.0 : 0.58;
    float birthBase = tier == 0 ? 0.08 : 0.18;
    float seedKey = SEED * 97.0 + float(tier) * 13.0;

    for (int o = -1; o <= 1; o++) {
      float k = k0 + float(o);
      float kWrap = mod(mod(k, n) + n, n);
      float h0 = hash21(vec2(kWrap + 1.7, seedKey + 3.1));
      float h1 = hash21(vec2(kWrap + 7.3, seedKey + 11.4));
      float h2 = hash21(vec2(kWrap + 13.9, seedKey + 5.2));
      float h3 = hash21(vec2(kWrap + 23.1, seedKey + 17.8));
      float h4 = hash21(vec2(kWrap + 31.7, seedKey + 29.3));
      float h5 = hash21(vec2(kWrap + 41.3, seedKey + 43.7));
      float h6 = hash21(vec2(kWrap + 53.9, seedKey + 61.1));

      float birth = birthBase + (kWrap / n) * p_birthSpan + 0.07 * h4;
      birth = min(birth, D - 0.55);
      float dur = D - birth;
      float t = T - birth;
      if (t > 0.0 && t < dur) {
        float sx = clamp(t / max(0.14, p_sprout), 0.0, 1.0);
        float grow = 1.0 - (1.0 - sx) * (1.0 - sx) * (1.0 - sx);
        if (p_calm <= 0.5) {
          float q = sx - 1.0;
          grow = 1.0 + q * q * (2.70158 * q + 1.70158);
        }
        float ox = clamp((t - p_sprout * 0.16) / max(0.12, p_sprout * 0.84), 0.0, 1.0);
        float open = 1.0 - (1.0 - ox) * (1.0 - ox) * (1.0 - ox);
        if (p_calm > 0.5) open = ox * ox * (3.0 - 2.0 * ox);
        float sc = max(0.0, grow) * vanish;
        if (sc > 0.004) {
          float halfLen = p_len * lenScale * (0.7167 + 0.2833 * h1);
          float breadth = 0.40 + 0.14 * h2;
          float rootR = p_root * radiusScale * (0.1923 + 0.8077 * sqrt(h0));
          float curl = (0.10 + 0.24 * h5) * p_swirl;
          float aC = angOff + k * sector + (h6 - 0.5) * 0.30;
          float wave = sin(h3 * TAU + t * p_waveRate * 2.0);
          float rotA = aC + 0.14 * p_waveAmp * wave + 0.28 * p_swirl * dr;
          vec2 dir = vec2(cos(aC), sin(aC));
          vec2 perp = vec2(-dir.y, dir.x);
          float along = 0.93 * halfLen * sc + 0.18 * halfLen * dr;
          float perpD = p_waveAmp * 0.10 * halfLen * wave;
          vec2 center = dir * (rootR + along) + perp * perpD + forceOff;
          vec2 c = rot2(rotA) * (po - center);
          float unit = halfLen * sc * breadth;
          vec2 fuv = vec2(c.x / max(halfLen * sc, 1e-4), c.y / max(unit, 1e-4));
          float dF;
          vec3 face;
          featherShape(fuv, open, curl, unit, dF, face);
          if (dF < bestD) {
            bestD = dF;
            bestCol = face;
          }
        }
      }
    }
  }

  if (bestD > 0.999) return vec4(0.0);
  float cov = fillw(bestD, 0.12);
  if (cov <= 0.001) return vec4(0.0);
  vec3 col = inked(bestCol, bestD * inkScale);
  return vec4(col, cov);
}`,
});
