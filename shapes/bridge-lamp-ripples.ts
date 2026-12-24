import { defineShape } from '../core/define.ts';

export const riverMirror = defineShape({
  name: 'bridge-river-mirror',
  about: 'A moving river band with wavelet crests, broken columns of reflected lamplight, expanding ripple rings and surface sparkles.',
  params: {
    span: 2.55, lampSpan: 2, count: 5, wobble: 0.55, waves: 9, ripple: 0.78, rippleRate: 0.5,
    rippleW: 0.05, glowW: 1, phase: 0, pace: 1, half: 0.95, base: 0.96, width: 2.83, sparkle: 0.4,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float x = q.x;
  float H = p_half;
  float d = p_base - q.y;
  float t = T * p_pace;
  float v = clamp(d / (2.0 * H), 0.0, 1.0);

  // Deep night water with slow wavelet rows running across the current.
  float row = d * p_waves * 0.9 + 0.42 * sin(x * 0.85 + t * 0.55 + p_phase)
            + 0.22 * sin(x * 1.9 - d * 1.2 + t * 0.8);
  float wv = sin(row * 6.283185 - t * 1.4);
  float crest = smoothstep(0.55, 0.95, wv);
  float trough = smoothstep(0.55, 0.95, -wv);
  float n = vnoise(vec2(x * 0.8 + t * 0.11, d * 1.6 - t * 0.06));
  vec3 col = mix(c0, c1, clamp(0.08 + 0.16 * n + 0.16 * crest, 0.0, 0.5));
  col *= 0.60 - 0.14 * v + 0.10 * crest;
  col = mix(col, c1, 0.22 * trough * (0.3 + 0.7 * v) * (0.55 + 0.45 * n));

  // One reflected light column and two expanding ripple rings per lamp.
  float shafts = 0.0;
  float rings = 0.0;
  float mid = H * 0.98;
  for (int i = 0; i < 6; i++) {
    if (float(i) < p_count - 0.5) {
      float ti = float(i) / max(p_count - 1.0, 1.0);
      float lx = (2.0 * ti - 1.0) * p_lampSpan;
      float wob = p_wobble * (0.03 + 0.30 * v) * (sin(d * 5.0 + t * 1.5 + ti * 2.6 + p_phase)
                + 0.45 * sin(d * 10.5 - t * 1.9 + ti * 4.1));
      float dx = abs(x - lx + wob);
      float w = p_glowW * (0.13 + 0.34 * v + 0.05 * p_wobble) * (0.88 + 0.12 * sin(d * 7.5 - t * 1.2 + ti * 3.1));
      float dash = smoothstep(-0.35, 0.75, sin(d * p_waves * 1.35 + t * 1.8 + ti * 2.0 + p_phase));
      float fall = 1.0 - smoothstep(0.5, 1.0, v);
      float core = halo(dx, w * 0.44);
      float glow = halo(dx, w * 1.5);
      shafts += (core * 1.05 + glow * 0.5) * mix(0.28, 1.0, dash) * fall;
      for (int k = 0; k < 2; k++) {
        float age = fract(t * p_rippleRate + ti * 0.41 + float(k) * 0.5 + p_phase * 0.13);
        float r = p_ripple * age + 0.02;
        float rr = length(vec2(x - lx, (d - mid) * 1.06));
        float rw = max(p_rippleW * (1.25 - 0.55 * age), 0.01);
        float lip = stroke(rr - r, rw);
        rings = max(rings, lip * (1.0 - age * 0.92) * (1.0 - age * 0.92) * smoothstep(0.0, 0.1, age));
      }
    }
  }
  float s = clamp(shafts, 0.0, 1.0);
  col = mix(col, c2, s * 0.94);
  col = mix(col, c1, smoothstep(0.5, 1.0, s) * 0.42);
  col = mix(col, mix(c1, c2, 0.5), clamp(rings, 0.0, 1.0) * 1.05);
  // Deep shadow under the bridge near the far bank.
  col *= 0.66 + 0.34 * smoothstep(0.0, 0.13, v);

  // Surface sparkles: tiny flashes drifting on the current.
  vec2 sc = vec2(x + 0.35 * sin(d * 2.1 + t * 0.5), d) * vec2(3.2, 3.8);
  vec2 cell = floor(sc);
  vec2 fc = fract(sc) - 0.5;
  float sh1 = hash21(cell + vec2(3.1, 7.7));
  float sh2 = hash21(cell + vec2(11.4, 2.3));
  float sh3 = hash21(cell + vec2(5.9, 13.1));
  float tw = fract(t * (0.42 + 0.5 * sh2) + sh3);
  float flash = smoothstep(0.0, 0.12, tw) * (1.0 - smoothstep(0.12, 0.34, tw));
  vec2 cc = (vec2(sh1, sh2) - 0.5) * 0.62;
  float spR = max(0.24, 0.7 * PIXEL * SIZE.x * 3.2);
  float sp = halo(length((fc - cc) * vec2(1.0, 1.9)), spR) * flash * step(sh1, p_sparkle);
  col = mix(col, mix(c1, c2, 0.45), clamp(sp, 0.0, 1.0) * 0.9);

  // Wavy near bank and soft edges, kept clear of the quad border.
  float bank = 2.0 * H - 0.07 - 0.05 * sin(x * 1.7 + t * 0.35 + p_phase) - 0.03 * sin(x * 4.1 - t * 0.5);
  float shore = 1.0 - smoothstep(bank - 0.14, bank, d);
  float inRiver = fillw(abs(x) - p_width + 0.03, 0.08) * fillw(-d - 0.015, 0.05);
  float alpha = shore * inRiver * (EDGE > 0.2 ? 0.92 : 1.0);
  return vec4(col, alpha);
}`,
});

export const lampGlow = defineShape({
  name: 'bridge-lamp-glow',
  about: 'Warm star halos around every lantern head, soft light in shaded themes and inked discs in flat ones.',
  params: {
    span: 2.55, lampSpan: 2, count: 5, deck: 0.42, arch: 0.42, lampHeight: 0.72,
    glowR: 0.24, yc: 1.05, phase: 0, pace: 1, k: 0.88,
  },
  glsl: `vec4 shape(vec2 uv) {
  vec2 g = uv * SIZE;
  float t = T * p_pace;
  float glow = 0.0;
  float core = 0.0;
  float flare = 0.0;
  float dStar = 1e3;
  float dCore = 1e3;
  for (int i = 0; i < 6; i++) {
    if (float(i) < p_count - 0.5) {
      float ti = float(i) / max(p_count - 1.0, 1.0);
      float lx = (2.0 * ti - 1.0) * p_lampSpan;
      float lxr = lx / max(p_span, 0.01);
      float head = p_deck + p_arch * max(0.0, 1.0 - lxr * lxr) + 0.67 * p_lampHeight;
      float cy = head * p_k - p_yc;
      vec2 q = g - vec2(lx, cy);
      float d = length(q);
      float breathe = 0.80 + 0.14 * sin(t * 1.5 + ti * 2.3 + p_phase) + 0.06 * sin(t * 4.1 + ti * 5.1 + p_phase * 1.7);
      float rad = p_glowR * breathe;
      glow += halo(d, rad * 1.7);
      core += halo(d, rad * 0.55);
      float sx = halo(abs(q.x), rad * 1.5) * halo(abs(q.y), rad * 0.17);
      float sy = halo(abs(q.y), rad * 1.15) * halo(abs(q.x), rad * 0.17);
      flare += sx + sy;
      dStar = min(dStar, d - rad * 0.80);
      dCore = min(dCore, d - rad * 0.40);
    }
  }
  float flatM = step(EDGE, 0.2);
  glow = clamp(glow, 0.0, 1.0);
  core = clamp(core, 0.0, 1.0);
  flare = clamp(flare, 0.0, 1.0);
  float softA = clamp(glow * 0.72 + core * 0.9 + flare * 0.5, 0.0, 1.0);
  float aBody = 1.0 - smoothstep(-0.015, 0.015, dStar);
  float aCore = 1.0 - smoothstep(-0.012, 0.012, dCore);
  float flatA = max(aBody * 0.88, aCore);
  float alpha = mix(softA, flatA, flatM);
  vec3 softCol = mix(c0, c1, clamp(core * 0.95 + flare * 0.25, 0.0, 1.0));
  softCol = mix(softCol, c2, clamp(flare * 0.4, 0.0, 1.0));
  vec3 flatCol = mix(c0, c1, aCore);
  vec3 col = mix(softCol, flatCol, flatM);
  col = inked(col, dStar);
  return vec4(col, alpha);
}`,
});
