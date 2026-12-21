import { defineShape } from '../core/index.ts';

/** A living cell seen from above: a wobbly membrane rim, shaded cytoplasm, a nucleus with nucleolus and a few vesicles. */
export const inkCell = defineShape({
  name: 'ink-cell',
  about: 'A rounded organic cell with a wobbly membrane rim, shaded cytoplasm, nucleus and small drifting vesicles.',
  params: { radius: 0.8, wobble: 0.06, nucleus: 0.34, detail: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float theta = atan(uv.y, uv.x);
  float ph = p_phase * 6.2831853;
  float ph2 = ph * 0.61 + 1.7;
  float lobes = 0.55 * sin(3.0 * theta + ph) + 0.30 * sin(5.0 * theta - ph2) + 0.15 * sin(8.0 * theta + ph * 1.7);
  float R = p_radius * (1.0 + p_wobble * lobes);
  float d = r - R;
  if (d > 0.02) return vec4(c0, 0.0);
  float rimW = max(0.105 * p_radius, 0.8 * PIXEL);
  float rimD = abs(d + rimW * 0.5) - rimW * 0.5;
  // Cytoplasm: mostly the deeper shade, lighter toward the membrane, with a faint mottled grain.
  float shade = smoothstep(R * 0.15, R, r);
  vec3 col = mix(c1, c0, 0.06 + 0.17 * shade);
  float grain = vnoise(uv * 9.0 + vec2(ph, ph2));
  col = mix(col, c0, 0.09 * (grain - 0.5));
  // Nucleus, slightly off centre, with a rim and a brighter nucleolus.
  vec2 nAt = vec2(cos(ph2), sin(ph2)) * R * 0.14;
  float nAng = atan(uv.y - nAt.y, uv.x - nAt.x);
  float nR = p_radius * p_nucleus * (1.0 + 0.07 * sin(3.0 * nAng + ph));
  float nd = length(uv - nAt) - nR;
  if (nd < 0.01) {
    float nMask = fillw(nd, 0.28);
    vec3 nuc = mix(c2, c1, 0.10 + 0.24 * smoothstep(nR * 0.18, nR, length(uv - nAt)));
    float nr = smoothstep(-0.065, -0.028, nd);
    nuc = mix(nuc, c0, 0.72 * nr);
    col = mix(col, nuc, nMask);
    vec2 oAt = nAt + vec2(cos(ph + 2.3), sin(ph + 2.3)) * nR * 0.34;
    float od = length(uv - oAt) - nR * 0.27;
    col = mix(col, mix(c0, c2, 0.18), fillw(od, 0.12));
  }
  // Small vesicles in the cytoplasm; their size follows the detail parameter.
  if (p_detail > 0.01) {
    for (int i = 0; i < 4; i++) {
      float fi = float(i);
      float h1 = hash21(vec2(fi + 2.1, p_phase * 13.0 + 4.0));
      float h2 = hash21(vec2(fi + 6.4, p_phase * 7.0 + 9.0));
      float a = h1 * 6.2831853 + ph;
      float rr = R * (0.44 + 0.32 * h2);
      vec2 vp = vec2(cos(a), sin(a)) * rr;
      float vr = p_radius * (0.045 + 0.040 * h2) * p_detail;
      float vd = length(uv - vp) - vr;
      float vMask = fillw(vd, 0.09);
      col = mix(col, mix(c1, c2, 0.62), vMask * 0.95);
      float hd = length(uv - vp + vec2(0.32, -0.32) * vr) - vr * 0.34;
      col = mix(col, c0, fillw(hd, 0.045) * 0.85 * p_detail);
    }
  }
  // Membrane band on top, mostly primary with a bright wet highlight near its outer edge.
  float memMask = fillw(rimD, 0.22);
  vec3 mem = mix(c0, c2, 0.10 + 0.12 * sin(2.0 * theta + ph));
  float wet = 1.0 - smoothstep(0.0, rimW * 0.38, -d);
  mem = mix(mem, c2, 0.5 * wet);
  col = mix(col, mem, memMask);
  // Slim ink outline on the silhouette for outlined flat themes.
  col = inked(col, d * 2.4);
  return vec4(col, fillw(d, 0.9));
}`,
});

/** Open spiral ink strands winding around a centre: tapered brushy coils with a wet edge and optional bright glint pass. */
export const inkCoil = defineShape({
  name: 'ink-coil',
  about: 'Open spiral ink strands coiling outward around a centre, tapered like brush strokes with ragged wet edges.',
  params: { inner: 0.38, outer: 0.94, turns: 1, arms: 3, width: 0.05, spin: 0, reveal: 1, ragged: 1, phase: 0, glint: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float theta = atan(uv.y, uv.x);
  float tw = p_spin * 6.2831853;
  float bestD = 1e4;
  float bestW = 1e-3;
  float bestS = 0.0;
  float bestArm = 0.0;
  for (int i = 0; i < 6; i++) {
    float fi = float(i);
    if (fi < p_arms - 0.5) {
      float h1 = hash21(vec2(fi + 1.3, p_phase * 17.0));
      float h2 = hash21(vec2(fi + 5.7, p_phase * 11.0 + 3.0));
      float h3 = hash21(vec2(fi + 9.1, p_phase * 5.0 + 7.0));
      float rIn = p_inner * (0.86 + 0.26 * h2);
      float rOut = p_outer * (0.80 + 0.24 * h3);
      float span = max(rOut - rIn, 1e-3);
      float tn = p_turns * (0.72 + 0.52 * h1);
      float omega = 6.2831853 * tn / span;
      float a0 = (fi / max(p_arms, 1.0)) * 6.2831853 + (h2 - 0.5) * 1.8 + (h3 - 0.5) * 0.6 + tw;
      float sRaw = (r - rIn) / span;
      float s = clamp(sRaw, 0.0, 1.0);
      float tc = a0 + omega * (r - rIn);
      float wob = 0.045 * p_ragged * sin(s * 14.0 + h2 * 6.2831853 + p_phase * 9.0);
      float delta = theta - tc + wob;
      delta = delta - 6.2831853 * floor(delta / 6.2831853 + 0.5);
      float grad = sqrt(omega * omega + 1.0 / max(r * r, 1e-4));
      float dist = abs(delta) / max(grad, 1e-3);
      float prof = pow(max(sin(3.1415926 * s), 0.0), 0.5) * (1.05 - 0.35 * s);
      float spacing = span / max(1.0, tn * p_arms);
      float n1 = vnoise(vec2(s * 9.0 + fi * 7.3, p_phase * 13.0 + fi * 2.0));
      float n2 = vnoise(vec2(s * 23.0 + fi * 3.1, p_phase * 29.0 + 5.0));
      float w = p_width * prof * (0.62 + 0.76 * n1) * (0.86 + 0.36 * p_ragged * (n2 - 0.5));
      // Keep neighbouring coils from merging when many turns or arms are asked for.
      w = min(w, spacing * 0.46);
      if (PIXEL > 0.0) {
        float endS = smoothstep(0.0, 0.16, min(s, 1.0 - s));
        w = max(w, 1.1 * PIXEL * endS);
      }
      float rev = 1.0 - smoothstep(p_reveal - 0.025, p_reveal + 0.025, sRaw);
      rev *= smoothstep(0.0, 0.05, p_reveal);
      float gate = step(0.0, sRaw) * (1.0 - step(1.0, sRaw)) * rev;
      float dArm = dist - w;
      if (gate > 0.5 && dArm < bestD) {
        bestD = dArm;
        bestW = max(w, 1e-4);
        bestS = s;
        bestArm = fi;
      }
    }
  }
  if (bestD > 0.25) return vec4(c0, 0.0);
  // Ragged wet ink edge.
  float ragN = vnoise(vec2(bestS * 27.0 + bestArm * 9.0, p_phase * 41.0));
  bestD += p_ragged * 0.35 * bestW * (ragN - 0.5) * 2.0;
  float mask = fillw(bestD, 0.12);
  if (mask < 0.003) return vec4(c0, 0.0);
  float s = bestS;
  float rim = clamp((bestD + bestW) / bestW, 0.0, 1.0);
  if (p_glint > 0.5) {
    vec3 gcol = mix(c0, c1, smoothstep(0.16, 0.72, s));
    gcol = mix(gcol, c2, 0.15 * (1.0 - rim));
    return vec4(gcol, mask);
  }
  vec3 coreCol = mix(c0, c2, smoothstep(0.3, 0.92, s));
  vec3 edgeCol = mix(c1, c2, 0.3 * smoothstep(0.45, 1.0, s));
  vec3 col = mix(edgeCol, coreCol, 1.0 - smoothstep(0.4, 0.88, rim));
  float ink = vnoise(vec2(s * 17.0 + bestArm * 3.3, p_phase * 23.0 + 6.0));
  col = mix(col, c1, 0.20 * (ink - 0.5));
  col = mix(col, c0, 0.14 * (1.0 - rim) * (1.0 - s));
  return vec4(col, mask);
}`,
});
