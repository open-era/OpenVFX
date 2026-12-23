import { defineShape } from '../core/define.ts';

// A slanted shaft of daylight falling from a high window down to the floor, widening as it descends. Its rays are
// drifting streaks of light with a hot core and a cool rim. It is painted as light, never inked, and the floor cuts
// the foot flat. The quad is placed so the beam's apex is at uv (1.08, 1.133) and it lands at uv (-0.12, -0.88).
export const sunShaft = defineShape({
  name: 'sun-candle-shaft',
  about: 'A slanted widening shaft of daylight with streaked rays, a hot core and a soft halo.',
  params: { reach: 1, width: 0.59, top: 0.16, rays: 0.55, streak: 6.5, power: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 apex = vec2(1.08, 1.133);
  vec2 foot = vec2(-0.12, -0.88);
  vec2 d = foot - apex;
  float L = length(d);
  vec2 dir = d / L;
  vec2 nrm = vec2(-dir.y, dir.x);
  vec2 q = uv - apex;
  float along = dot(q, dir);
  float across = dot(q, nrm);
  float len = L * clamp(p_reach, 0.02, 1.0);
  float s = clamp(along / max(len, 0.001), 0.0, 1.0);
  float halfW = mix(p_top, p_width, pow(s, 0.75));
  float lateral = abs(across) - halfW;
  float centre = clamp(1.0 - abs(across) / max(halfW, 0.01), 0.0, 1.0);
  float headFade = smoothstep(0.10, 0.60, along);
  float footFade = 1.0 - smoothstep(0.86, 1.0, along / max(len, 0.001));
  float floorCut = fill(-0.90 - uv.y);
  float seed = p_phase * 6.2831853;
  float r1 = vnoise(vec2(across * p_streak + seed + along * 0.8, along * 1.7 - seed));
  float r2 = vnoise(vec2(across * p_streak * 2.3 - seed, along * 0.9 + seed * 0.5));
  float ray = mix(1.0, 0.38 + 0.76 * r1, p_rays) * mix(1.0, 0.76 + 0.44 * r2, p_rays);
  float grain = 0.84 + 0.28 * vnoise(uv * 7.0 + seed);
  float soft = step(0.2, EDGE);
  float flatM = 1.0 - soft;
  float body = fill(lateral);
  float bloom = EDGE * 0.42 * halo(max(lateral, 0.0), 0.14);
  float cov = max(body, bloom) * headFade * footFade * floorCut;
  float a = cov * mix(0.50, 1.0, pow(centre, 0.85)) * ray * grain * p_power;
  // Flat themes draw a solid shaft with hard light bands, never see-through paint.
  float cornerSoft = 1.0 - smoothstep(0.84, 1.0, max(uv.x, uv.y));
  float cornerHard = step(max(uv.x, uv.y), 0.90);
  float flatA = step(lateral, 0.0) * step(0.42, along) * step(along / max(len, 0.001), 0.965) * step(-0.90 - uv.y, 0.0) * cornerHard;
  a = mix(a * cornerSoft, flatA, flatM);
  // Flat themes keep whole bands of colour instead of a smooth falloff.
  float centreSm = smoothstep(0.08, 0.92, centre);
  float centreM = mix(centreSm, floor(centreSm * 3.0 + 0.5) / 3.0, flatM);
  float tone = clamp((ray - 0.78) * p_rays * 1.1, 0.0, 1.0);
  tone = mix(tone, step(0.45, tone), flatM);
  float rimM = mix((1.0 - smoothstep(0.05, 0.58, centre)) * 0.78, (1.0 - step(0.26, centre)) * 0.55, flatM);
  vec3 col = mix(mix(c1, c0, centreM), c0, tone * 0.65);
  col = mix(col, c2, rimM);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});

// The window-shaped patch of daylight the shaft throws on the floor: a rounded, sheared rectangle crossed by the
// shadows of two uprights and a crossbar, mottled with dust. It lies flat on the ground (space: 'ground').
export const sunPatch = defineShape({
  name: 'sun-candle-floor-patch',
  about: 'A window-shaped patch of daylight on the floor with mullion shadows and dusty mottling.',
  params: { bars: 1, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv;
  p.x += 0.09 * uv.y;
  vec2 q = abs(p) - vec2(0.82, 0.64) + 0.13;
  float dBox = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.13;
  // Thin shadows of two uprights and a crossbar in the window.
  float barX = min(abs(abs(p.x) - 0.30) - 0.030, abs(abs(p.x) - 0.62) - 0.026);
  float barY = abs(p.y - 0.02) - 0.028;
  float bar = min(barX, barY);
  float soft = step(0.2, EDGE);
  float seed = p_phase * 6.2831853;
  float mott = 0.82 + 0.34 * vnoise(p * vec2(5.0, 4.0) + seed) * (0.55 + 0.45 * vnoise(p * vec2(11.0, 9.0) - seed));
  mott = mix(mott, 0.94, 1.0 - soft);
  float barMask = p_bars * fill(bar);
  float inside = fill(dBox);
  float bloom = EDGE * 0.45 * halo(max(dBox, 0.0), 0.24);
  float cov = max(inside * (1.0 - 0.5 * barMask), bloom) * mott;
  cov = mix(cov, inside, 1.0 - soft);
  float core = clamp(1.0 - length(p * vec2(0.86, 1.0)) / 1.02, 0.0, 1.0);
  float mixC = mix(smoothstep(0.0, 0.78, core), step(0.35, core), 1.0 - soft);
  vec3 col = mix(c1, c0, mixC * 0.85);
  col = mix(col, mix(c1, c2, 0.75), barMask * 0.65);
  return vec4(col, clamp(cov, 0.0, 1.0));
}`,
});

// The candle: a pillar of wax with a melted rim, wax runs down its sunlit side and a short charred wick. This is the
// object, not the light; the wax is lit from the window side (upper right), painted in the effect's roles.
export const candleWax = defineShape({
  name: 'sun-candle-wax',
  about: 'A pillar candle with a melted rim, wax runs and a short wick, shaded from the sunlit side.',
  params: { wax: 0.55, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float seed = p_phase * 6.2831853;
  float soft = step(0.2, EDGE);
  // Pillar body with rounded bottom corners and a slightly narrower foot.
  float taper = 0.025 * (1.0 - smoothstep(-0.70, 0.10, uv.y));
  float bodyW = 0.70 - taper;
  vec2 q = abs(uv - vec2(0.0, -0.07)) - vec2(bodyW - 0.09, 0.63 - 0.09);
  float dB = length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - 0.09;
  // Three wax runs hanging from the top rim, bulging the sides a little.
  float dWax = 10.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float xr = i == 0 ? -0.63 : (i == 1 ? 0.04 : 0.62);
    xr += 0.045 * sin(seed + fi * 2.3);
    float runL = 0.14 + 0.30 * hash21(vec2(fi + 3.0, seed * 3.1));
    float rad = 0.070 + 0.045 * hash21(vec2(fi + 7.0, seed));
    float cy = clamp(uv.y, 0.56 - runL * p_wax, 0.56);
    float dd = length(vec2(uv.x - xr, uv.y - cy)) - rad * (0.78 + 0.36 * p_wax);
    dWax = min(dWax, dd);
  }
  float dBody = min(dB, dWax);
  // The wick above the wax top.
  float dWick = max(abs(uv.x - 0.01) - 0.045, abs(uv.y - 0.62) - 0.085);
  // Lit from the high window at upper right; wax streaks run down the pillar.
  float lit = clamp(0.48 + 0.66 * uv.x / 0.72 + 0.12 * uv.y, 0.0, 1.0);
  float streak = vnoise(vec2(uv.x * 6.0 + seed, uv.y * 1.5 + seed * 0.7));
  float shade = mix(smoothstep(0.06, 0.60, lit), step(0.46, lit), 1.0 - soft);
  vec3 body = mix(c2, c1, shade);
  float hi = mix(smoothstep(0.66, 0.98, lit + 0.10 * (streak - 0.5)), step(0.83, lit), 1.0 - soft);
  body = mix(body, c0, hi * 0.85);
  // Melted rim lip around the top.
  float rimD = length(vec2(uv.x / 0.70, (uv.y - 0.535) / 0.145)) - 1.0;
  float rimBand = 1.0 - smoothstep(0.0, 0.45, abs(rimD + 0.25));
  body = mix(body, c0, mix(rimBand * 0.55, step(0.55, rimBand) * 0.7, 1.0 - soft));
  // Each wax run catches a highlight down its middle.
  float dripHi = smoothstep(0.0, 0.03, -dWax) * (0.40 + 0.60 * streak);
  body = mix(body, c0, mix(dripHi * 0.35, step(0.42, dripHi) * 0.45, 1.0 - soft));
  vec3 wickCol = c2 * 0.42 + c0 * 0.04;
  float isWick = step(dWick, dBody);
  vec3 col = mix(body, wickCol, isWick);
  float d = min(dBody, dWick);
  return vec4(inked(col, d), fill(d));
}`,
});

// The candle flame fallback: an upright teardrop with a hot inner core, a cooler foot and a soft halo around it.
export const candleFlame = defineShape({
  name: 'sun-candle-flame',
  about: 'An upright teardrop candle flame with a hot inner core, a cool foot and a soft halo.',
  params: { sway: 0.05, wobble: 0.6, width: 0.68, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float seed = p_phase * 6.2831853;
  float soft = step(0.2, EDGE);
  float t = clamp((uv.y + 0.68) / 1.40, 0.0, 1.0);
  float prof = pow(max(sin(3.14159265 * pow(t, 0.62)), 0.0), 1.15) * (1.0 - 0.16 * t);
  float bend = p_sway * 0.6 * t * t + p_wobble * 0.085 * sin(t * 5.2 + seed + T * 10.0) * t;
  float halfW = p_width * prof * (0.87 + 0.13 * sin(t * 8.0 - T * 12.0 + seed * 2.0));
  float d = abs(uv.x - bend) - halfW;
  d = max(d, max(-0.68 - uv.y, uv.y - 0.72));
  float tc = clamp((uv.y + 0.66) / 0.96, 0.0, 1.0);
  float coreW = p_width * 0.50 * pow(max(sin(3.14159265 * pow(tc, 0.58)), 0.0), 1.2) * (1.0 - 0.28 * tc);
  float dc = abs(uv.x - bend * 0.7) - coreW;
  dc = max(dc, max(-0.64 - uv.y, uv.y - 0.30));
  float core = fill(dc);
  float foot = (1.0 - smoothstep(0.0, 0.20, t));
  float coreQ = mix(smoothstep(0.0, 0.70, core), step(0.35, core), 1.0 - soft);
  float footQ = mix(max(foot * 0.55, (1.0 - smoothstep(0.0, 0.28, prof)) * 0.40), step(0.45, foot), 1.0 - soft);
  vec3 col = mix(mix(c1, c0, coreQ), c2, footQ);
  float cov = max(fill(d), EDGE * 0.35 * halo(max(d, 0.0), 0.16));
  return vec4(col, clamp(cov, 0.0, 1.0));
}`,
});

// A few wax runs hanging from the melted rim, drawn over the pillar candle's column mesh so the drips read in 2D
// and 3D hosts alike.
export const candleDrips = defineShape({
  name: 'sun-candle-drips',
  about: 'A few wax runs hanging from a melted rim down a pillar candle, lit from the sunlit side.',
  params: { wax: 0.55, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float seed = p_phase * 6.2831853;
  float soft = step(0.2, EDGE);
  float d = 10.0;
  float hl = 0.0;
  for (int i = 0; i < 3; i++) {
    float fi = float(i);
    float xr = -0.42 + 0.42 * fi + 0.08 * sin(seed + fi * 2.1);
    float runL = 0.24 + 0.42 * hash21(vec2(fi + 3.0, seed * 3.1));
    float rad = 0.085 + 0.040 * hash21(vec2(fi + 7.0, seed));
    float top = 0.56;
    float bot = top - runL * p_wax;
    float cy = clamp(uv.y, bot, top);
    float dd = length(vec2(uv.x - xr, uv.y - cy)) - rad * (0.86 + 0.24 * p_wax);
    if (dd < d) {
      d = dd;
      hl = 1.0 - smoothstep(0.0, rad * 0.85, abs(uv.x - xr - rad * 0.22));
    }
  }
  d = max(d, abs(uv.x) - 0.72);
  float lit = clamp(0.50 + 0.62 * uv.x / 0.72, 0.0, 1.0);
  float shade = mix(smoothstep(0.05, 0.60, lit), step(0.46, lit), 1.0 - soft);
  vec3 col = mix(c2, c1, shade);
  float hi = mix(smoothstep(0.55, 0.95, hl) * (0.5 + 0.5 * lit), step(0.62, hl + 0.15 * lit), 1.0 - soft);
  col = mix(col, c0, hi * 0.85);
  return vec4(inked(col, d), fillw(d, 0.22));
}`,
});

// The wick: a short charred curved stub with a faint ember at its tip.
export const candleWick = defineShape({
  name: 'sun-candle-wick',
  about: 'A short curved charred candle wick with a faint ember at the tip.',
  params: { lean: 0.14 },
  glsl: `vec4 shape(vec2 uv) {
  float soft = step(0.2, EDGE);
  float t = clamp((uv.y + 0.9) / 1.68, 0.0, 1.0);
  float x = p_lean * t * t;
  float hw = mix(0.42, 0.26, t);
  float d = abs(uv.x - x) - hw;
  d = max(d, max(-0.9 - uv.y, uv.y - 0.78));
  vec3 col = mix(c1, c2 * 0.42, smoothstep(0.0, 0.55, t));
  col = mix(col, c0, mix(0.35 * smoothstep(0.78, 0.96, t), step(0.88, t) * 0.5, 1.0 - soft));
  return vec4(inked(col, d), fillw(d, 0.35));
}`,
});

// The wick smoke fallback: a thin meandering thread of smoke rising, widening and thinning out at the top.
export const wickSmoke = defineShape({
  name: 'sun-candle-wisp',
  about: 'A thin curling thread of smoke rising from a just-extinguished wick and thinning out.',
  params: { curl: 0.62, turns: 1.15, width: 0.46, phase: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float seed = p_phase * 6.2831853;
  float soft = step(0.2, EDGE);
  float t = clamp((uv.y + 0.92) / 1.84, 0.0, 1.0);
  float centre = p_curl * (0.30 + 0.70 * t) * sin(t * p_turns * 6.2831853 + seed + T * 1.1);
  float halfW = p_width * (0.22 + 0.95 * t) * (1.0 - 0.40 * smoothstep(0.72, 1.0, t));
  float d = abs(uv.x - centre) - halfW;
  d = max(d, max(-0.92 - uv.y, uv.y - 0.92));
  float wisp = vnoise(vec2(uv.x * 3.0 + seed, uv.y * 2.4 - T * 1.3 + seed));
  float m = mix(0.55 + 0.55 * wisp, 0.9, 1.0 - soft);
  float a = fill(d) * m;
  a = max(a, EDGE * 0.5 * halo(max(d, 0.0), 0.30) * 0.75);
  float band = smoothstep(0.0, 0.08, t) * (1.0 - smoothstep(0.74, 1.0, t));
  band = mix(band, step(0.05, t) * (1.0 - step(0.86, t)), 1.0 - soft);
  float mC = mix(smoothstep(0.10, 0.62, t), step(0.45, t), 1.0 - soft);
  vec3 col = mix(c0, c1, mC);
  col = mix(col, c2, mix(smoothstep(0.55, 1.0, t) * 0.45 * wisp, step(0.86, t), 1.0 - soft));
  return vec4(col, clamp(a * band, 0.0, 1.0));
}`,
});
