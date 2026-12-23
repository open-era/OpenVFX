import { defineShape } from '../core/define.ts';

// One fan of kelp blades drawn from a fixed set of seed-driven slots. The frond shape and the strand shape share
// this frame, so every fiber stays inside the blade that carries it while the fan sways in the current.
const bladeFrame = `
float bladeRnd(float k, float n) {
  return hash21(vec2(k * 1.37 + n * 5.11 + 0.5, p_seed * 3.71 + n * 2.53));
}
float bladeSide(float k) {
  return p_blades > 1.5 ? (2.0 * k / (p_blades - 1.0) - 1.0) : (bladeRnd(k, 1.0) * 2.0 - 1.0) * 0.8;
}
float bladeZ(float k) { return bladeRnd(k, 2.0) * 2.0 - 1.0; }
float bladePhase(float k) {
  return p_seed * 6.2831853 + bladeSide(k) * 2.5 + bladeRnd(k, 7.0) * 1.4;
}
float bladeTurn(float k) { return bladeRnd(k, 8.0) * 6.2831853; }
float bladeScale(float k) {
  float len = 0.8 + 0.2 * bladeRnd(k, 3.0) - 0.1 * abs(bladeSide(k));
  return len * (0.82 + 0.09 * (bladeZ(k) + 1.0));
}
float bladeRootX(float k) {
  return bladeSide(k) * p_spread * 0.24 + bladeZ(k) * 0.16;
}
float bladeAxis(float k, float s) {
  float side = bladeSide(k);
  float ds = 0.82 + 0.09 * (bladeZ(k) + 1.0);
  float len = 0.8 + 0.2 * bladeRnd(k, 3.0) - 0.1 * abs(side);
  float lean = (side * p_spread * 0.54 * len + (bladeRnd(k, 4.0) - 0.5) * 0.16 * p_spread) * ds;
  float bend = p_sway * (0.72 + 0.28 * len) * ds * 0.9;
  float curl = (0.28 + 0.32 * bladeRnd(k, 5.0)) * p_sway * len * ds;
  float phase = bladePhase(k);
  float cur = sin(p_tide - 3.1 * s + 0.35 * phase);
  float wave = sin(phase + 8.5 * s - 2.0 * p_tide);
  return bladeRootX(k)
       + lean * s * (1.55 - 0.55 * s)
       + bend * s * s * cur
       + curl * wave * s * (1.7 - 0.7 * s);
}
float bladeHalfWidth(float k, float s) {
  float ds = 0.82 + 0.09 * (bladeZ(k) + 1.0);
  float bw = p_width * (0.86 + 0.24 * bladeRnd(k, 6.0)) * ds;
  float profile = pow(max(0.0, sin(3.141593 * s)), 0.52) * (0.45 + 0.75 * s);
  float flutter = 0.92 + 0.08 * sin(13.0 * s + bladePhase(k) + bladeTurn(k) - p_tide);
  return bw * profile * flutter;
}
`;

/** A fan of kelp fronds rooted at the seabed, drawn far to near with folded faces, lit midribs and bright rims. */
export const kelpBlade = defineShape({
  name: 'kelp-blade',
  about: 'A fan of tall kelp fronds rooted at the seabed, each with a folded face, midrib and bright rim.',
  params: { span: 2.2, height: 2.8, width: 0.24, spread: 1.05, sway: 0.3, seed: 0.3, tide: 0, blades: 7 },
  glsl: `${bladeFrame}vec4 shape(vec2 uv) {
  float Y = ((uv.y * 0.5 + 0.5) * 1.12 - 0.06) * p_height;
  float X = uv.x * p_span;
  float ref = max(p_height * 0.5, 0.001);
  vec3 acc = vec3(0.0);
  float accA = 0.0;
  float bestZ = -10.0;
  for (int k = 0; k < 8; k++) {
    float fk = float(k);
    float live = step(fk + 0.5, p_blades);
    float fh = bladeScale(fk);
    float s = Y / max(p_height * fh, 0.001);
    float inY = step(0.0, s) * step(s, 1.0);
    float sc = clamp(s, 0.0, 1.0);
    float ax = bladeAxis(fk, sc);
    float w = bladeHalfWidth(fk, sc);
    float x = X - ax;
    float d = (abs(x) - w) / ref;
    float cov = fillw(d, 0.22) * inY * live;
    if (cov > 0.002) {
      float across = clamp(x / max(w, 0.001), -1.0, 1.0);
      float phase = bladePhase(fk);
      float turn = bladeTurn(fk);
      float z = bladeZ(fk);
      float foldP = sin(phase + 2.1 * turn + 5.5 * sc - p_tide);
      float fold = smoothstep(-0.24, 0.14, across - 0.34 * foldP);
      float depthTone = smoothstep(-1.0, 1.0, z);
      vec3 face = mix(c1, c0, 0.36 + 0.46 * fold + 0.18 * depthTone);
      face = mix(face, c2, 0.06 * (1.0 - fold));
      float rib = fillw(abs(x - 0.24 * foldP * w) / ref - 0.020, 0.05);
      float rim = smoothstep(-0.18, -0.02, d) * step(d, 0.0);
      float shine = pow(max(0.0, cos(9.0 * sc - 2.0 * p_tide + across * 0.8 + phase)), 8.0);
      vec3 paint = mix(face, c2, clamp(0.6 * rib + 0.42 * rim + 0.22 * shine, 0.0, 1.0));
      vec3 col = inked(paint, d);
      if (z > bestZ) {
        acc = mix(acc, col, cov);
        accA = cov + accA * (1.0 - cov);
        bestZ = z;
      } else {
        acc = mix(acc, col, cov * (1.0 - accA));
        accA = accA + cov * (1.0 - accA);
      }
    }
  }
  return vec4(acc, accA);
}`,
});

/** Dark fiber strands shifting and sliding independently inside each kelp frond, clipped to its silhouette. */
export const kelpFibers = defineShape({
  name: 'kelp-fibers',
  about: 'Dark fiber strands shifting and sliding independently inside each kelp frond.',
  params: {
    span: 2.2, height: 2.8, width: 0.24, spread: 1.05, sway: 0.3, seed: 0.3, tide: 0, blades: 7,
    fibers: 3, shift: 0.26, fiberWidth: 0.04, fiberSeed: 0.5, fiberTide: 0,
  },
  glsl: `${bladeFrame}vec4 shape(vec2 uv) {
  float Y = ((uv.y * 0.5 + 0.5) * 1.12 - 0.06) * p_height;
  float X = uv.x * p_span;
  float ref = max(p_height * 0.5, 0.001);
  // The nearest frond at this point veils the strands of every frond behind it.
  float topZ = -10.0;
  for (int k = 0; k < 8; k++) {
    float fk = float(k);
    if (step(fk + 0.5, p_blades) > 0.5) {
      float s = Y / max(p_height * bladeScale(fk), 0.001);
      float inY = step(0.0, s) * step(s, 1.0);
      float sc = clamp(s, 0.0, 1.0);
      float x = X - bladeAxis(fk, sc);
      float d = (abs(x) - bladeHalfWidth(fk, sc)) / ref;
      if (fillw(d, 0.22) * inY > 0.02) topZ = max(topZ, bladeZ(fk));
    }
  }
  vec3 acc = vec3(0.0);
  float accA = 0.0;
  for (int k = 0; k < 8; k++) {
    float fk = float(k);
    float live = step(fk + 0.5, p_blades);
    float z = bladeZ(fk);
    float isTop = step(abs(z - topZ), 0.001) * live;
    if (isTop > 0.5) {
      float s = Y / max(p_height * bladeScale(fk), 0.001);
      float inY = step(0.0, s) * step(s, 1.0);
      float sc = clamp(s, 0.0, 1.0);
      float ax = bladeAxis(fk, sc);
      float w = bladeHalfWidth(fk, sc);
      float x = X - ax;
      float blade = fillw((abs(x) - w) / ref, 0.22) * inY;
      if (blade > 0.02) {
        float fw = max(p_fiberWidth, 0.001);
        float dMin = 100.0;
        float tone = 0.0;
        float glint = 0.0;
        float phase = bladePhase(fk);
        float fs = fract(p_fiberSeed * 0.159 + fk * 0.137);
        for (int j = 0; j < 5; j++) {
          float fj = float(j);
          float on = step(fj + 0.5, p_fibers);
          float base = ((fj + 0.5) / max(p_fibers, 1.0)) * 2.0 - 1.0;
          float wobble = sin(p_fiberSeed * 6.2831853 + 1.37 * fj + 4.4 * sc - p_fiberTide + 0.66 * fj * p_fiberSeed * 6.2831853 + fk * 1.9);
          float across = clamp(base * 0.52 + p_shift * wobble, -0.9, 0.9);
          float center = ax + across * w;
          float taper = 0.55 + 0.45 * sin(3.141593 * sc);
          float segA = 0.10 + 0.15 * hash21(vec2(fj + 1.0, fs + fk * 0.31)) + 0.05 * sin(p_fiberTide + fj + fk);
          float segB = 0.74 + 0.20 * hash21(vec2(fj + 7.0, fs + 0.37 + fk * 0.17)) + 0.05 * cos(p_fiberTide + 1.3 * fj + fk);
          float dj = max((abs(x - center) - fw * taper) / ref, max(2.0 * (segA - sc), 2.0 * (sc - segB)));
          dj = mix(100.0, dj, on);
          float pick = step(dj, dMin);
          dMin = mix(dMin, dj, pick);
          float band = clamp((x - center) / max(fw * taper, 0.001), -1.0, 1.0);
          tone = mix(tone, 0.5 + 0.5 * band, pick);
          float lamp = pow(max(0.0, sin(10.0 * sc - 1.5 * p_fiberTide + 1.9 * fj + phase + fk * 2.3)), 6.0);
          glint = mix(glint, lamp, pick);
        }
        vec3 body = mix(c0, c1, 0.14 + 0.30 * tone * tone);
        body *= 0.46;
        body = mix(body, c2, 0.45 * glint);
        float cov = fillw(dMin, 0.06) * blade;
        acc = mix(acc, body, cov);
        accA = max(accA, cov);
      }
    }
  }
  return vec4(acc, accA);
}`,
});

/** A knotted root holdfast with finger lobes gripping the seabed. */
export const holdfastCrown = defineShape({
  name: 'holdfast-crown',
  about: 'A knotted root holdfast with finger lobes gripping the seabed.',
  params: { lobes: 6, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.y, uv.x);
  float lobes = max(3.0, floor(p_lobes + 0.5));
  float edge = 0.58 + 0.07 * cos(a * lobes + p_phase) + 0.05 * sin(a * (lobes * 1.5 + 1.0) - p_phase * 0.7);
  float d = r - edge;
  float knot = r - 0.15 * (1.0 + 0.16 * sin(a * 3.0 + p_phase));
  vec3 paint = mix(c0, c1, 0.55 * (1.0 - smoothstep(0.16, 0.68, r)));
  paint = mix(paint, c2, 0.55 * fillw(knot, 0.4));
  return vec4(inked(paint, d), fillw(d, 0.75));
}`,
});
