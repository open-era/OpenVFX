import { defineShape } from '../core/define.ts';

// The hill crest shared by the hillside and the village standing on it, so houses always sit on the ridge.
const ridge = `float ridgeY(float x) {
  float a = abs(x);
  float end = smoothstep(0.72, 0.99, a);
  return -0.36 + 0.52 * exp(-1.25 * x * x) + 0.03 * sin(3.0 * x + 0.5) - 0.05 * x * x - 1.5 * end;
}`;

/** Rolling valley mist bank: rounded billows along the crest, body thins down into the valley floor. */
export const mistBank = defineShape({
  name: 'white-village-mist-bank',
  about: 'A rolling bank of mist with rounded billowing crests, a lit rim and a soft shaded underside.',
  params: { level: 0.2, billow: 1, density: 1, drift: 0, phase: 0, order: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = uv.x;
  float ar = SIZE.x / max(SIZE.y, 0.001);
  float u = x * ar;
  float ph = p_phase;
  float sc = p_drift * ar;
  float edge = smoothstep(0.58, 0.98, abs(x));
  float n0 = vnoise(vec2(u * 2.05 + sc * 0.55 + ph, 1.3 + ph * 0.37));
  float n1 = vnoise(vec2(u * 4.40 - sc * 0.40 - ph, 5.7 + ph));
  float hump = 0.68 * n0 + 0.32 * n1;
  float crest = p_level + 0.15 * (p_density - 1.0) - 1.9 * edge
    + (1.0 - edge) * p_billow * (0.80 * (hump - 0.46));
  float bottom = -0.82 + 0.06 * sin(u * 1.9 + ph * 1.7) - 0.12 * edge;
  float below = crest - uv.y;
  float above = uv.y - bottom;
  float n2 = fbm(vec2(u * 1.4 + sc * 0.60 + ph * 0.7, uv.y * 1.7 - ph * 0.5));
  float n3 = vnoise(vec2(u * 3.2 - sc * 0.50 + ph * 1.3, uv.y * 2.8 + ph * 0.9));
  float d = max(-below, -above) + 0.075 * (n2 - 0.5) + 0.032 * (n3 - 0.5);
  float span = max(crest - bottom, 0.25);
  float tdep = clamp((crest - uv.y) / span, 0.0, 1.0);
  float light = clamp(1.12 - 1.42 * tdep + 0.50 * (n2 - 0.5) + 0.20 * (n3 - 0.5), 0.0, 1.0);
  vec3 shade = mix(c0, c2, p_order);
  vec3 body = c1;
  vec3 rim = mix(c2, c0, p_order);
  if (EDGE <= 0.2) {
    float hi = 0.70 - 0.07 * (p_density - 1.0);
    float lo = 0.32 - 0.05 * (p_density - 1.0);
    vec3 col = light > hi ? rim : (light > lo ? body : shade);
    return vec4(inked(col, d * 2.6), fillw(d, 1.0));
  }
  vec3 col = mix(shade, body, smoothstep(0.12, 0.44, light));
  col = mix(col, rim, smoothstep(0.70, 0.92, light));
  float a = fillw(d, 1.0);
  float feather = smoothstep(0.0, 0.22, below + 0.16 * (n2 - 0.5));
  a *= mix(0.45, 1.0, feather) * mix(0.20, 1.0, smoothstep(-0.82, -0.45, uv.y));
  a *= clamp(0.62 + 0.30 * p_density, 0.0, 1.20);
  return vec4(inked(col, d * 2.6), clamp(a, 0.0, 1.0));
}`,
});

/** The hill terrace the village stands on: a rounded islet mound with a lit crest and shaded flanks. */
export const hillside = defineShape({
  name: 'white-village-hillside',
  about: 'A rounded hill mound with a lit crest, shaded folds and a soft base that meets the mist.',
  params: { grain: 0, tone: 1 },
  glsl: `${ridge}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float ar = SIZE.x / max(SIZE.y, 0.001);
  float u = x * ar;
  float top = ridgeY(x);
  float bot = -0.56 + 0.18 * smoothstep(0.35, 0.90, abs(x));
  float below = top - uv.y;
  float above = uv.y - bot;
  float n = fbm(vec2(u * 2.4 + p_grain * 5.0, uv.y * 2.6 + p_grain * 3.1));
  float d = max(-below, -above) + 0.014 * (n - 0.5);
  float depth = clamp(below, 0.0, 1.4);
  float strata = 0.5 + 0.5 * sin((uv.y + 0.16 * n) * 26.0 + p_grain * 4.0);
  if (EDGE <= 0.2) {
    float band = below - 0.07 * (n - 0.5);
    vec3 col = band < 0.07 ? c0 * 1.22 : (band < 0.34 ? c0 : c0 * 0.72);
    col *= p_tone;
    return vec4(inked(col, d * 1.2), fillw(d, 1.0));
  }
  float light = 1.0 - smoothstep(0.0, 0.55, depth);
  light = clamp(light + 0.18 * (n - 0.5) + 0.06 * (strata - 0.5), 0.0, 1.0);
  vec3 col = c0 * mix(0.70, 1.02, smoothstep(0.12, 0.55, light));
  col = mix(col, c0 * 1.22, smoothstep(0.80, 0.98, light) * 0.8);
  col *= p_tone * (0.95 + 0.08 * strata);
  return vec4(inked(col, d * 1.2), fillw(d, 0.6));
}`,
});

/** A whitewashed village row on the ridge: gabled houses, a chapel tower and spire, lit windows. */
export const whiteVillage = defineShape({
  name: 'white-village-row',
  about: 'A row of white houses with pitched roofs, a chapel tower and spire, and little lit windows that rise out of the hill.',
  params: { count: 6, pitch: 0.55, spire: 1, lit: 0.55, emerge: 1 },
  glsl: `${ridge}
vec4 shape(vec2 uv) {
  float x = uv.x;
  float n = max(3.0, floor(p_count + 0.5));
  float rowHalf = 0.78;
  float cw = 2.0 * rowHalf / n;
  float t = (x + rowHalf) / cw;
  float idx = floor(t);
  float em = clamp(p_emerge, 0.0, 1.0);
  if (idx < 0.0 || idx >= n || em <= 0.001) return vec4(c0, 0.0);
  float drop = (1.0 - em) * 0.98;
  float y = uv.y + drop;
  float seed = floor(SEED * 61.0) + 1.0;
  float h1 = hash21(vec2(idx * 1.73 + 3.0, seed + 1.0));
  float h2 = hash21(vec2(idx * 2.31 + 9.0, seed + 2.0));
  float cx = -rowHalf + (idx + 0.5) * cw;
  float ridge = ridgeY(cx);
  float isTower = step(abs(idx - floor(n * 0.5)), 0.5);
  float hw = cw * 0.44;
  float hwWall = hw * 0.90;
  float wallH = 0.17 + 0.10 * h1;
  float eaveHouse = ridge + wallH;
  float roofHouse = hw * (1.4 + 2.2 * p_pitch) * (0.80 + 0.35 * h2);
  float sp = max(p_spire, 0.0);
  float towerRise = 0.26 + 0.13 * min(sp, 1.25);
  float spH = max(sp * 0.32, 0.0001);
  float eave = mix(eaveHouse, ridge + towerRise, isTower);
  float hwLocal = mix(hwWall, hw * 0.62, isTower);
  float roofH = mix(roofHouse, spH, isTower);
  float roofW = mix(hw * 1.14, hw * 0.78, isTower);
  float lx = abs(x - cx);
  float baseY = ridge - 0.02;
  float dWall = max(lx - hwLocal, max(y - eave, baseY - y));
  float py = y - eave;
  float L = sqrt(roofH * roofH + roofW * roofW);
  float dRoof = max(-py, (lx * roofH + (py - roofH) * roofW) / L);
  if (isTower > 0.5 && p_spire <= 0.012) dRoof = 1.0;
  float isRoof = step(dRoof, dWall);
  float d = min(dWall, dRoof);
  float soft = 1.0 - step(EDGE, 0.2);
  float side = clamp((x - cx) / max(hwLocal, 0.001), -1.0, 1.0);
  float upper = 0.5 - 0.5 * side;
  vec3 wallCol = c0 * (0.93 + 0.07 * upper);
  float eaveBand = eave - y;
  wallCol *= 1.0 - 0.15 * mix(step(0.05, eaveBand), 1.0 - smoothstep(0.0, 0.06, eaveBand), soft);
  vec3 roofCol = c1 * mix(0.84 + 0.22 * upper, 0.86 + 0.20 * step(0.5, upper), 1.0 - soft);
  vec3 col = mix(wallCol, roofCol, isRoof);
  // Lit windows on the whitewashed walls and the tower belfry.
  float colx = mix(hwLocal * 0.46, 0.0, isTower);
  float ww = mix(min(hwLocal * 0.26, 0.042), 0.036, isTower);
  float wh = ww * 1.30;
  float wcy0 = eave - mix(0.075, 0.13, isTower);
  float row2 = (1.0 - isTower) * step(0.215, wallH);
  float litFrac = clamp(p_lit, 0.0, 1.0);
  float wm = 0.0;
  float onWin = 0.0;
  float wg = 0.0;
  float inWall = step(dWall, 0.0);
  for (int s = 0; s < 2; s++) {
    float sx = (s == 0) ? -1.0 : 1.0;
    float liveS = (s == 1) ? (1.0 - isTower) : 1.0;
    for (int r = 0; r < 2; r++) {
      float wy = (r == 0) ? wcy0 : wcy0 - 0.095;
      float live = liveS * ((r == 0) ? 1.0 : row2) * inWall;
      float wd = max(abs(x - (cx + sx * colx)) - ww, abs(y - wy) - wh);
      float id = idx * 13.0 + float(s) * 3.0 + float(r) * 7.0 + 1.0;
      float on = step(hash21(vec2(id, seed + 5.0)), litFrac);
      float m = fillw(wd, 0.05) * live;
      wm = max(wm, m);
      onWin = max(onWin, m * on);
      if (EDGE > 0.2) wg = max(wg, halo(max(wd, 0.0), ww * 2.6) * on * live);
    }
  }
  vec3 darkWin = wallCol * 0.60;
  vec3 litWin = mix(c2, c0, soft * 0.35);
  vec3 winCol = mix(darkWin, litWin, onWin);
  col = mix(col, winCol, wm);
  if (EDGE > 0.2) col = mix(col, c2, clamp(wg * 0.55, 0.0, 0.6) * (1.0 - wm));
  return vec4(inked(col, d * 1.5), fillw(d, 0.16));
}`,
});

/** Low dawn glow behind the mist: soft halo in painted styles, crisp sun disc and ring in flat ones. */
export const dawnGlow = defineShape({
  name: 'white-village-dawn-glow',
  about: 'A low dawn glow beside the ridge, with a bright centre and a wide soft halo.',
  params: { radius: 0.62 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  if (EDGE <= 0.2) {
    float outer = fillw(r - p_radius * 0.86, 1.0);
    float inner = fillw(r - p_radius * 0.64, 1.0);
    vec3 col = mix(c0, c1, inner);
    return vec4(inked(col, (r - p_radius * 0.86) * 1.5), outer);
  }
  float core = clamp(1.0 - r / max(p_radius, 0.001), 0.0, 1.0);
  float haloA = halo(max(r - p_radius * 0.50, 0.0), p_radius * 0.42 + 0.34);
  vec3 col = mix(c0, c1, smoothstep(0.0, 0.7, core));
  float a = clamp(haloA * 0.85 + fillw(r - p_radius * 0.5, 1.0) * 0.4, 0.0, 1.0);
  return vec4(col, a);
}`,
});
