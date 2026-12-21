import { defineShape } from '../core/define.ts';

export const greasyFilm = defineShape({
  name: 'greasy-fingerprint-film',
  about: 'A pressed fingerprint whose looped ridges stretch into an oily dragged streak, with wet sheen highlights.',
  params: { pass: 0, press: 1, front: 1, evap: 0, ridges: 8, ratio: 0.38, bow: 0.16, oil: 0.85, phase: 0, dry: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float ratio = max(p_ratio, 0.06);
  float x = uv.x;
  float x0 = -0.66;
  float front = clamp(p_front, 0.0, 1.0);
  float xh = mix(x0, 0.64, front);
  float press = clamp(p_press, 0.0, 1.0);
  float dry = clamp(p_dry, 0.0, 1.0);
  float evap = clamp(p_evap, 0.0, 1.0);
  float oil = clamp(p_oil, 0.0, 1.6);
  float ridgeN = max(p_ridges, 3.0);

  // Centred drag path with a gentle bow across the pane.
  float yc = p_bow * (x * x - 0.12 * x);
  float py = uv.y - yc;

  float wob = vnoise(vec2(x * 2.7 + p_phase, uv.y * 4.1 + 1.3));
  float grain = vnoise(vec2(x * 7.5 + p_phase * 1.7, uv.y * 8.0));
  float grow = 0.55 + 0.45 * press;

  // Print and moving pad centres, on the drag path.
  float cxT = x0 + 0.02;
  float cxH = xh + 0.03;
  float cyT = p_bow * (cxT * cxT - 0.12 * cxT);
  float cyH = p_bow * (cxH * cxH - 0.12 * cxH);

  // Trail half-height: full pressed print at the tail, pinched dragged band, organic edge.
  float neck = clamp((x - (x0 + 0.42)) / max(0.035, 0.75 * (xh - x0)), 0.0, 1.0);
  float hy = mix(0.56, 0.40, clamp((x - (x0 + 0.08)) / 0.34, 0.0, 1.0));
  hy = mix(hy, 0.48, neck * neck * (3.0 - 2.0 * neck));
  hy += 0.032 * sin(x * 8.5 + p_phase) + 0.065 * (wob - 0.5) + 0.04 * (grain - 0.5);
  hy += 0.025 * sin(x * 17.0 + p_phase * 2.0) * smoothstep(x0 + 0.2, x0 + 0.5, x);

  // Pressed print at the tail and the leading fingertip pad, both oval on the drag path.
  vec2 qh = vec2((x - cxH) / (0.25 * grow), (uv.y - cyH) / (0.56 * grow));
  float padD = length(qh) - 1.0;
  vec2 qt = vec2((x - cxT) / (0.24 * grow), (uv.y - cyT) / (0.56 * grow));
  float tailD = length(qt) - 1.0;

  // Dragged band from the first press to the moving pad.
  float bandD = max(abs(py) - hy * (0.62 + 0.38 * grow), max(x0 - x, x - xh));
  float d = min(min(padD, tailD) * 0.58, bandD);
  d += 0.035 * (grain - 0.5) * smoothstep(-0.03, 0.14, d);

  // The greasy film recedes from tail to pad as it dries away.
  float cut = mix(x0 - 0.40, xh + 0.34 * grow + 0.15, evap);
  d = max(d, cut - x);

  float cov = fillw(d, 0.2);
  if (cov <= 0.001) return vec4(0.0);

  // Ridge fields: looped whorls at the pressed print and the moving pad, straight dragged ridges between.
  float streakPhase = py * ridgeN * 5.2 + 1.8 * wob + 1.1 * sin(x * 4.0 + p_phase);
  float streakR = 0.5 + 0.5 * sin(streakPhase);
  vec2 dH = vec2((x - cxH) / ratio, uv.y - cyH);
  float rH = length(dH) - 0.05 * sin(atan(dH.y, dH.x) * 2.0 + p_phase);
  float headR = 0.5 + 0.5 * sin(rH * ridgeN * 5.2 + 1.4 * wob);
  vec2 dT = vec2((x - cxT) / ratio, uv.y - cyT);
  float rT = length(dT) - 0.07 * sin(atan(dT.y, dT.x) * 3.0 + p_phase);
  float tailR = 0.5 + 0.5 * sin(rT * ridgeN * 5.2 + 1.4 * wob);

  float headW = 1.0 - smoothstep(0.19, 0.33, abs(x - cxH));
  float tailW = 1.0 - smoothstep(cxT + 0.20, cxT + 0.46, x);
  float ridge = mix(streakR, headR, headW);
  ridge = mix(ridge, tailR, tailW);
  ridge = smoothstep(0.14, 0.80, ridge);
  ridge *= 0.72 + 0.46 * wob;
  float midW = clamp(1.0 - headW - tailW, 0.0, 1.0);
  float breaks = smoothstep(0.22, 0.50, 0.55 * wob + 0.45 * vnoise(vec2(x * 1.6 + p_phase * 2.0, uv.y * 6.5 + 3.0)));
  ridge *= 1.0 - midW * (1.0 - breaks) * 0.72;

  float rim = smoothstep(-0.15, -0.01, d) * cov;

  if (p_pass < 0.5) {
    // Greasy film body: deeper valleys, bright ridge crests, soft meniscus at the rim.
    vec3 film = mix(c1, c0, smoothstep(0.12, 0.66, ridge));
    film = mix(film, c2, 0.72 * smoothstep(0.66, 1.0, ridge) * min(oil, 1.0));
    film = mix(film, c1, 0.26 * rim);
    float a = (0.18 + 0.48 * ridge + 0.16 * min(oil, 1.0)) * cov * (0.68 + 0.32 * press);
    a *= 1.0 - 0.5 * dry * smoothstep(0.30, 1.0, ridge);
    if (EDGE > 0.2) return vec4(inked(film, d * 1.9), clamp(a, 0.0, 0.94));
    return vec4(inked(film, d * 1.9), cov);
  }

  // Wet sheen along the the ridges and a soft crescent on the pad.
  float lanePos = py - 0.16 - 0.05 * sin(x * 3.1 + p_phase);
  float lane = exp(-(lanePos * lanePos) / 0.014);
  float broken = smoothstep(0.42, 0.78, vnoise(vec2(x * 2.3 - p_phase, uv.y * 5.0 + p_phase)));
  float crest = smoothstep(0.70, 0.95, ridge) * broken;
  float padGlint = (1.0 - smoothstep(0.10, 0.62, length(qh - vec2(-0.30, 0.34)))) * (0.35 + 0.65 * headR) * headW;
  float spark = smoothstep(0.84, 0.98, vnoise(vec2(x * 6.0 + p_phase * 2.0, uv.y * 9.0))) * crest;
  float hi = cov * (0.56 * crest + 0.42 * lane * (0.30 + 0.70 * broken) + 0.72 * padGlint + 0.55 * spark);
  hi *= (0.32 + 0.85 * oil) * (1.0 - 0.78 * dry) * (0.40 + 0.60 * press);
  hi = clamp(hi, 0.0, 1.0);
  vec3 hc = mix(c1, c0, smoothstep(0.12, 0.80, hi));
  hc = mix(hc, c2, 0.35 * smoothstep(0.70, 1.0, hi));
  if (EDGE > 0.2) return vec4(hc, hi * 0.92);
  return vec4(hc, smoothstep(0.22, 0.52, hi) * cov);
}`,
});
