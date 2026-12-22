import { defineShape } from '../core/define.ts';

// Shapes for light.dawn-ruler-glint: the painted steel face of a standing ruler, the travelling dawn
// glint band that runs up it, the four-point flare that rides the band, the low dawn wash behind it,
// and the flat-safe light pool and contact shadow that lie on the floor.
// Every soft gradient is only painted in soft themes; flat themes (p_flat = 1) get crisp solid shapes so
// pixel art never dithers them into a checkerboard.

/** The ticked steel face: brushed metal, comb-notched right edge, engraved tick lines, cap band and hanging hole. */
export const rulerFace = defineShape({
  name: 'dawn-ruler-face',
  about: 'A brushed steel ruler face with comb-notched ticks, an end cap band and a hanging hole.',
  params: { panelx: 0.80, panely: 0.86, ticks: 14, seed: 1, edge: 0.055, dawn: 0.8, ratio: 0.214 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pan = vec2(p_panelx, p_panely);
  vec2 q = uv / pan;
  float n = max(p_ticks, 2.0);
  // tick rows run along the face from q.y = -0.84 to 0.84
  float gy = (q.y + 0.84) / 1.68 * (n - 1.0);
  float idx = clamp(floor(gy + 0.5), 0.0, n - 1.0);
  float sy = (q.y + 0.84) - idx * (1.68 / (n - 1.0));
  float major = 1.0 - step(0.5, mod(idx, 5.0));
  float notchDepth = mix(0.34, 0.62, major);
  float chamfer = 0.05;
  vec2 a = abs(uv) - pan;
  float rect = max(max(a.x, a.y), (a.x + a.y + chamfer) * 0.7071);
  // comb notches cut into the right edge; the solid bar behind uses the same outline
  float dNotch = max(((1.0 - notchDepth) * pan.x) - uv.x, (abs(sy) - 0.016) * pan.y);
  float dPanel = max(rect, -dNotch);
  float xr = q.x;
  float yr = q.y;
  float seed = p_seed;
  // brushed steel streaks running along the length
  float brush = vnoise(vec2(xr * 34.0 + seed * 3.1, yr * 2.4 + seed * 0.7));
  float fine = vnoise(vec2(xr * 82.0 + seed * 1.7, yr * 1.3));
  float mott = fbm(vec2(xr * 4.0 + seed * 0.6, yr * 3.2 + seed * 1.1));
  // dawn light comes from the lower left and warms the left and bottom of the steel
  float lit = clamp(0.50 - 0.40 * xr + 0.20 * (0.5 - yr), 0.0, 1.0);
  // flat themes get a stepped cel-shaded steel tone
  if (EDGE < 0.2) {
    lit = floor(lit * 4.0 + 0.5) / 4.0;
    brush = floor(brush * 3.0 + 0.5) / 3.0;
  }
  vec3 metal = mix(c1 * 0.54, c0, lit);
  metal = mix(metal, c1, 0.16 + 0.18 * brush + 0.10 * mott);
  // a static polished streak of dawn reflection runs down the face
  float streakC = -0.40 + 0.06 * sin(yr * 2.6 + seed * 1.3);
  float streak = 1.0 - smoothstep(0.0, 0.26, abs(xr - streakC));
  metal = mix(metal, c2, (0.24 + 0.26 * fine) * p_dawn * streak * (0.55 + 0.45 * lit));
  // bevel strips: lit left rim, shadowed right rim, top and bottom chamfers
  float e = max(p_edge, 0.012);
  float rimL = 1.0 - smoothstep(0.0, e, xr + 1.0);
  float rimR = smoothstep(1.0 - e * 0.65, 1.0, xr);
  float rimY = 1.0 - smoothstep(0.0, e * 1.6, 1.0 - abs(yr));
  metal = mix(metal, c2, 0.55 * rimL + 0.30 * rimY);
  metal = mix(metal, c1 * 0.42, 0.60 * rimR);
  float inner = stroke(max(abs(xr) - 0.92, abs(yr) - 0.955), 0.012);
  metal = mix(metal, c1 * 0.5, 0.40 * inner);
  // end cap band across the top
  float capBand = smoothstep(0.885, 0.905, yr);
  metal = mix(metal, mix(c1, c0, 0.35 + 0.35 * lit), 0.72 * capBand);
  metal = mix(metal, c1 * 0.32, 0.55 * stroke(yr - 0.885, 0.010));
  // engraved tick lines reaching in from the comb notches
  float tickLen = mix(0.16, 0.42, major);
  float dLine = max(max((1.0 - notchDepth - tickLen) - xr, xr - 0.985), abs(sy) - mix(0.007, 0.011, major));
  float line = 1.0 - smoothstep(0.0, 0.014, dLine);
  float lip = (1.0 - smoothstep(0.0, 0.014, dLine - 0.020)) * (1.0 - line);
  metal = mix(metal, c1 * 0.20, 0.72 * line);
  metal = mix(metal, c2, 0.42 * lip);
  // hanging hole in the cap band, kept round in real units with the ruler's width-to-height ratio
  vec2 hq = vec2(xr / 0.196, (yr - 0.94) / max(0.196 * p_ratio, 0.005));
  float hr = length(hq) - 1.0;
  float holeIn = 1.0 - smoothstep(-0.05, 0.05, hr);
  float holeRim = (1.0 - smoothstep(0.04, 0.13, abs(hr))) * (1.0 - holeIn);
  metal = mix(metal, c1 * 0.16, 0.86 * holeIn);
  metal = mix(metal, c2, 0.55 * holeRim);
  return vec4(inked(metal, dPanel * 1.5), fillw(dPanel, 0.20));
}`,
});

/** The travelling dawn glint: a slanted bright band sliding along the ticked face with a hot centre line. */
export const rulerGlint = defineShape({
  name: 'dawn-ruler-glint',
  about: 'A slanted sheen band sliding up a notched steel face with a hot line, faint echo and brushed streaks.',
  params: { panelx: 0.80, panely: 0.86, ticks: 14, travel: 0, width: 0.17, slant: 0.2, seed: 1, hot: 0, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 pan = vec2(p_panelx, p_panely);
  vec2 q = uv / pan;
  float n = max(p_ticks, 2.0);
  float gy = (q.y + 0.84) / 1.68 * (n - 1.0);
  float idx = clamp(floor(gy + 0.5), 0.0, n - 1.0);
  float sy = (q.y + 0.84) - idx * (1.68 / (n - 1.0));
  float major = 1.0 - step(0.5, mod(idx, 5.0));
  float notchDepth = mix(0.34, 0.62, major);
  vec2 a = abs(uv) - pan;
  float rect = max(max(a.x, a.y), (a.x + a.y + 0.05) * 0.7071);
  float dNotch = max(((1.0 - notchDepth) * pan.x) - uv.x, (abs(sy) - 0.016) * pan.y);
  float dPanel = max(rect, -dNotch);
  // the slanted band sliding along the face
  float b = q.y + p_slant * q.x - p_travel;
  float w = max(p_width, 0.025);
  float wob = 0.025 * (vnoise(vec2(q.x * 4.5 + p_seed * 1.3, q.y * 2.5 + p_seed)) - 0.5);
  float off = abs(b + wob);
  float core = 1.0 - smoothstep(0.0, w * 0.34, off);
  float band = 1.0 - smoothstep(0.0, w, off);
  float echo = 1.0 - smoothstep(0.0, w * 0.5, abs(b - w * 2.2));
  float streak = vnoise(vec2(q.x * 28.0 + p_seed * 2.1, q.y * 1.6 + p_seed * 0.5));
  float focus = 1.0 - smoothstep(0.0, 0.7, abs(q.x + 0.40));
  // flat themes: a crisp two-tone band, a solid core line and a thin echo, with no soft alpha
  if (p_flat > 0.5) {
    float bandD = max(off - w, dPanel);
    float coreD = max(off - w * 0.42, dPanel);
    float echoD = max(abs(b - w * 2.3) - w * 0.30, dPanel);
    float cov = max(fillw(bandD, 0.14), fillw(echoD, 0.10));
    float coreCov = fillw(coreD, 0.10);
    vec3 fcol = mix(c1, c0, coreCov);
    fcol = mix(fcol, c2, 0.30 * (1.0 - coreCov) * streak);
    return vec4(fcol, cov);
  }
  float heat = clamp(core * (0.62 + 0.50 * p_hot) + band * 0.30 * streak + core * focus * 0.35, 0.0, 1.0);
  vec3 col = mix(c1, c0, heat);
  col = mix(col, c2, 0.28 * band * (1.0 - heat));
  float inside = fillw(dPanel, 0.14);
  float edgeRoom = smoothstep(0.0, 0.12, min(1.0 - abs(uv.x), 1.0 - abs(uv.y)));
  float bloom = EDGE * 0.32 * halo(max(dPanel, 0.0), 0.26) * (band + echo * 0.4) * edgeRoom;
  float alpha = clamp(max(band * (0.72 + 0.28 * p_hot), echo * 0.30) * inside + bloom, 0.0, 1.0);
  return vec4(col, alpha);
}`,
});

/** The four-point flare riding the glint band where it crosses the polished streak. */
export const rulerFlare = defineShape({
  name: 'dawn-ruler-flare',
  about: 'A four-point glint star with a hot centre and long tapered rays.',
  params: { radius: 1, turn: 0.35, waist: 0.2 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_radius <= 0.001) return vec4(c0, 0.0);
  vec2 axis = vec2(cos(p_turn), sin(p_turn));
  vec2 q = abs(vec2(dot(uv, axis), dot(uv, vec2(-axis.y, axis.x)))) / max(0.0001, p_radius);
  float r = length(q);
  float d = min(q.x, q.y) - 0.024 - p_waist * pow(max(0.0, 1.0 - max(q.x, q.y)), 3.0);
  d = max(d, r - 0.92);
  float fog = EDGE * 0.6 * halo(r, 0.62);
  vec3 rays = mix(c1, c0, smoothstep(0.05, 0.6, r));
  rays = mix(rays, c2, 0.5 * smoothstep(0.5, 0.9, r));
  return vec4(rays, max(fillw(d, 0.16), fog));
}`,
});

/** The low dawn wash behind the ruler: a rising sun glow, a fan of rays and a horizon band. */
export const dawnWash = defineShape({
  name: 'dawn-wash',
  about: 'A low rising sun glow with a fan of soft rays and a warm horizon band behind the subject.',
  params: { sunx: 0, open: 1, rays: 7, seed: 1, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 c = vec2(p_sunx, -0.40);
  vec2 d = uv - c;
  float r = length(d * vec2(1.0, 0.92));
  float df = length(d);
  // flat themes: a comic dawn, crisp sun disc, solid tapered rays and a flat horizon bar
  if (p_flat > 0.5) {
    float covSun = fillw(df - 0.16, 0.24);
    float ang = atan(d.x, max(d.y, 0.001));
    float turn = (ang * p_rays + p_seed * 5.0) / 6.2831853;
    float f = abs(fract(turn + 0.5) - 0.5);
    float lenF = 0.88;
    float dRay = (f * 6.2831853 / p_rays) * df - 0.052 * max(0.0, 1.0 - df / lenF);
    float covRay = fillw(max(dRay, df - lenF), 0.16) * fillw(-d.y, 0.22);
    float hd = max(abs(uv.y + 0.40) - 0.030, abs(uv.x) - 0.80);
    float covHor = fillw(hd, 0.22);
    float cov = max(covSun, max(covRay, covHor));
    vec3 colF = mix(c0, c1, covSun);
    colF = mix(colF, c2, 0.85 * covHor * (1.0 - covSun));
    return vec4(colF, cov);
  }
  float disc = 1.0 - smoothstep(0.085, 0.16, df);
  float halo = pow(clamp(1.0 - r / 0.96, 0.0, 1.0), 2.1);
  float ang = atan(d.x, max(d.y, 0.001));
  float wedge = pow(0.5 + 0.5 * cos(ang * p_rays + p_seed * 5.0), 2.4);
  float up = smoothstep(-0.05, 0.30, d.y);
  float fan = wedge * up * pow(clamp(1.0 - r / 1.04, 0.0, 1.0), 1.25);
  float hy = (uv.y + 0.40) / 0.085;
  float horizon = exp(-hy * hy) * (1.0 - smoothstep(0.30, 0.95, abs(uv.x)));
  float bright = clamp(halo * 0.55 + fan * 0.85 + horizon * 0.30 + disc * 0.55, 0.0, 1.0) * p_open;
  vec3 col = mix(c0, c1, clamp(halo * 0.75 + disc * 0.6 + horizon * 0.4, 0.0, 1.0));
  col = mix(col, c2, clamp(fan * 0.55, 0.0, 1.0));
  return vec4(col, clamp(bright * 0.9, 0.0, 1.0));
}`,
});

/** The warm pool of dawn light lying on the floor around the ruler's foot. */
export const dawnPool = defineShape({
  name: 'dawn-pool',
  about: 'A soft warm light pool on the floor, crisp and two-tone in flat themes.',
  params: { radius: 1, power: 2.2, flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (p_flat > 0.5) {
    float cov = fillw(r - 0.88, 0.30);
    float inner = fillw(r - 0.46, 0.25);
    return vec4(mix(c0, c1, inner), cov);
  }
  float x = clamp(1.0 - r / max(p_radius, 0.001), 0.0, 1.0);
  return vec4(mix(c0, c1, x * x), pow(x, p_power));
}`,
});

/** The soft contact shadow under the ruler's foot; crisp and flat in flat themes. */
export const rulerShadow = defineShape({
  name: 'dawn-ruler-shadow',
  about: 'A soft contact shadow under a standing prop, full and crisp in flat themes.',
  params: { flat: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (p_flat > 0.5) return vec4(c0, fillw(r - 0.86, 0.30));
  float x = clamp(1.0 - r, 0.0, 1.0);
  return vec4(c0, pow(x, 1.7));
}`,
});
