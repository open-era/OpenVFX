// Custom WGSL-portable shapes for ambient.snowy-steps-twilight:
// 1. snowyDuskSky: twilight sky gradient deepening from warm afterglow into cold blue hour.
// 2. snowyStepsFlight: a 3D flight of snow-covered stone steps cast by perspective rays, camera framed in JS.
// 3. snowyStepsDrift: foreground snowbanks piled along the sides and foot of the stair.
import { defineShape } from '../core/define.ts';

/** Twilight sky behind the staircase: a horizon afterglow band that cools and drains as blue hour settles. */
export const snowyDuskSky = defineShape({
  name: 'snowy-dusk-sky',
  about: 'A broad twilight sky whose warm horizon afterglow drains into deepening blue above a snow-lined stair.',
  thin: '',
  params: {
    /** Dusk progress 0..1 (0 = warm afterglow, 1 = deep blue twilight). */
    night: 0.3,
    /** How deep and dark the blue hour becomes. */
    depth: 1,
    /** How much warm afterglow lingers on the horizon. */
    warmth: 0.55,
    /** 1 for reduced-motion calm sky, 0 for gently drifting cloud banks. */
    calm: 0,
    /** Opening/closing reveal envelope 0..1. */
    open: 1,
    /** 1 for flat/opaque styles (fx.look.solid > 0), 0 for soft styles. */
    solid: 0,
    /** Per-play random seed for cloud and glow variation. */
    seed: 0.25,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.015) return vec4(0.0);
  float S = clamp(p_solid, 0.0, 1.0);
  float night = clamp(p_night, 0.0, 1.0);
  float depth = clamp(p_depth, 0.4, 1.8);
  float warm = clamp(p_warmth, 0.0, 1.0);
  float calm = clamp(p_calm, 0.0, 1.0);
  float drift = (1.0 - calm) * U * 1.1;

  float sc = mix(0.14, 1.0, open);
  vec2 q = uv / sc;
  float dBox = max(abs(uv.x), abs(uv.y)) - sc;
  float maskSoft = 1.0 - smoothstep(0.0, 0.10, dBox);
  float maskFlat = 1.0 - step(0.015, dBox);
  float env = smoothstep(0.015, 0.11, open);

  float hy = 0.10;
  float y = q.y - hy;
  float h = clamp(y / 0.92, 0.0, 1.0);

  float wave = sin(q.x * 3.1 - drift + p_seed * 6.28318) * 0.035
             + cos(q.x * 5.6 - drift * 1.3 - p_seed * 4.1) * 0.018;
  float yy = y - wave * 0.7;

  // Soft twilight rendering.
  float glowW = (0.30 + 0.34 * warm) * mix(1.0, 0.52, night);
  float glowBand = exp(-max(yy, 0.0) / max(glowW, 0.12));
  float glowCore = exp(-max(yy - 0.01, 0.0) / 0.14);
  float horizonShare = clamp(glowBand * (0.34 + 0.56 * warm) * mix(1.0, 0.26, night)
                           + glowCore * (0.30 + 0.45 * warm) * (1.0 - 0.72 * night), 0.0, 0.95);
  float zenithMix = clamp(pow(h, 0.72) * (0.58 + 0.40 * night * depth), 0.0, 1.0);
  vec3 skyRgb = mix(c0, c1, zenithMix);
  skyRgb = mix(skyRgb, c2, horizonShare);
  // A high cold cloud bank drifting across the upper sky.
  float cloud = exp(-pow(abs((h - 0.58 - wave * 2.4) * 5.5), 2.0)) * (1.0 - smoothstep(0.25, 1.05, abs(q.x)));
  skyRgb = mix(skyRgb, c1, cloud * (0.22 + 0.22 * night));
  // Slight darkening of the whole sky as blue hour deepens.
  skyRgb *= mix(1.0, 0.58, clamp(night * depth * 0.85, 0.0, 1.0));
  float softAlpha = maskSoft * env;

  // Flat / cel-shaded twilight: crisp horizontal colour shelves.
  float shelfGlow = 0.10 + 0.12 * warm * (1.0 - 0.72 * night);
  float shelfMid = mix(0.40, 0.22, night) - wave * 0.3;
  vec3 flatRgb = mix(c2, c2 * 0.72, 0.55 * night);
  flatRgb = mix(flatRgb, mix(mix(c0, c2, 0.35 * (1.0 - warm)), c1, 0.55 * night), step(shelfGlow, yy));
  flatRgb = mix(flatRgb, mix(c0, c1, 0.35 + 0.35 * night), step(shelfGlow + 0.14, yy));
  flatRgb = mix(flatRgb, mix(c0, c1, 0.75), step(shelfMid, yy));
  flatRgb = mix(flatRgb, c2 * 0.72, step(shelfMid + 0.30, yy));
  flatRgb = mix(flatRgb, c1, cloud * 0.7);
  float flatAlpha = maskFlat * env;

  vec3 rgb = mix(skyRgb, flatRgb, S);
  float a = mix(softAlpha, flatAlpha, S);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}
`,
});

/** A 3D flight of snow-covered stone steps, cast by perspective rays from a camera framed in the effect. */
export const snowyStepsFlight = defineShape({
  name: 'snowy-steps-flight',
  about: 'A stone staircase under thick snow caps, seen in 3D perspective as its treads and drifts turn twilight blue.',
  thin: '',
  params: {
    /** Number of steps in the flight (1..8). */
    steps: 7,
    /** Half-width of the staircase in world units. */
    width: 1.35,
    /** Height of each stone riser in world units. */
    rise: 0.42,
    /** Tread depth in world units. */
    run: 0.42,
    /** Thickness of the snow blanket on each tread in world units. */
    snow: 0.26,
    /** Camera eye height in world units. */
    camY: 3.95,
    /** Camera distance in front of the first riser in world units. */
    camZ: 3.14,
    /** sin of camera downward pitch. */
    sinP: 0.303,
    /** cos of camera downward pitch. */
    cosP: 0.953,
    /** Horizontal projection scale. */
    Fx: 0.63,
    /** Vertical projection scale. */
    Fy: 0.78,
    /** Dusk progress 0..1. */
    night: 0.3,
    /** Twilight depth contrast. */
    depth: 1,
    /** Opening/closing envelope 0..1. */
    open: 1,
    /** 1 for flat styles, 0 for soft styles. */
    solid: 0,
    /** Per-play random seed for snow lumps. */
    seed: 0.25,
  },
  glsl: `
float boxHit(vec3 ro, vec3 rd, vec3 bmin, vec3 bmax, out vec3 n) {
  vec3 srd = vec3(
    rd.x + (rd.x >= 0.0 ? 1e-5 : -1e-5),
    rd.y + (rd.y >= 0.0 ? 1e-5 : -1e-5),
    rd.z + 1e-5);
  vec3 inv = 1.0 / srd;
  vec3 t0 = (bmin - ro) * inv;
  vec3 t1 = (bmax - ro) * inv;
  vec3 tmin = min(t0, t1);
  vec3 tmax = max(t0, t1);
  float tn = max(max(tmin.x, tmin.y), tmin.z);
  float tf = min(min(tmax.x, tmax.y), tmax.z);
  n = vec3(0.0, 2.0, 0.0) * 0.5;
  if (tf < max(tn, 0.0) || tf <= 0.0) return -1.0;
  float t = tn > 0.0 ? tn : tf;
  if (tn == tmin.x) n = vec3(rd.x > 0.0 ? -1.0 : 1.0, 0.0, 0.0);
  else if (tn == tmin.y) n = vec3(0.0, rd.y > 0.0 ? -1.0 : 1.0, 0.0);
  else n = vec3(0.0, 0.0, rd.z > 0.0 ? -1.0 : 1.0);
  return t;
}

vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.015) return vec4(0.0);
  float S = clamp(p_solid, 0.0, 1.0);
  float night = clamp(p_night, 0.0, 1.0);
  float depth = clamp(p_depth, 0.4, 1.8);

  float sc = mix(0.16, 1.0, open);
  vec2 q = uv / sc;
  float dBox = max(abs(uv.x), abs(uv.y)) - sc;
  if (dBox > 0.12) return vec4(0.0);
  if (q.y > 0.66) return vec4(0.0);
  float maskSoft = 1.0 - smoothstep(0.0, 0.09, dBox);
  float maskFlat = 1.0 - step(0.015, dBox);
  float env = smoothstep(0.015, 0.11, open);

  float stepsN = clamp(p_steps, 1.0, 8.0);
  float W = float(p_width);
  float H = p_rise;
  float D = p_run;
  float SN = p_snow;
  float sinP = p_sinP;
  float cosP = p_cosP;

  vec3 ro = vec3(0.0, p_camY, -p_camZ);
  vec3 fwd = vec3(0.0, -sinP, cosP);
  vec3 upv = vec3(0.0, cosP, sinP);
  vec3 rd = normalize(fwd + q.x * p_Fx * vec3(2.0, 0.0, 0.0) * 0.5 + q.y * p_Fy * upv);

  float bestT = 1e9;
  vec3 bestN = vec3(0.0, 2.0, 0.0) * 0.5;
  float bestMat = 0.0;
  float bestStep = 0.0;

  for (int i = 0; i < 8; i++) {
    float fi = float(i);
    float used = step(fi, stepsN - 0.5);
    vec3 n;
    // Stone step block (solid from the ground up).
    vec3 bmin = vec3(-W, 0.0, fi * D);
    vec3 bmax = vec3(W, (fi + 1.0) * H, (fi + 1.0) * D);
    float t = boxHit(ro, rd, bmin, bmax, n);
    if (used > 0.5 && t > 0.0 && t < bestT) {
      bestT = t; bestN = n; bestMat = 1.0; bestStep = fi;
    }
    // Snow blanket resting on the tread, overhanging the front lip and wrapping the sides.
    vec3 smin = vec3(-W - SN * 0.34, (fi + 1.0) * H - 0.015, fi * D - SN * 0.62);
    vec3 smax = vec3(W + SN * 0.34, (fi + 1.0) * H + SN, (fi + 1.0) * D);
    float ts = boxHit(ro, rd, smin, smax, n);
    if (used > 0.5 && SN > 0.01 && ts > 0.0 && ts < bestT) {
      bestT = ts; bestN = n; bestMat = 2.0; bestStep = fi;
    }
  }

  // Snowy apron at the foot of the flight only (so the stair silhouette rises against the sky).
  if (rd.y < -1e-4) {
    float tg = (0.0 - ro.y) / rd.y;
    vec3 pg = ro + rd * tg;
    if (tg > 0.0 && tg < bestT && pg.z < 0.22 && pg.z > -p_camZ + 0.35 && abs(pg.x) < W * 1.45 && abs(q.x) < 0.72 && q.y > -0.78) {
      bestT = tg; bestN = vec3(0.0, 2.0, 0.0) * 0.5; bestMat = 3.0; bestStep = 0.0;
    }
  }

  if (bestMat < 0.5) return vec4(0.0);

  vec3 P = ro + rd * bestT;
  vec3 N = normalize(bestN);
  float diff = clamp(dot(N, normalize(vec3(-0.42, 0.78, -0.46))), 0.0, 1.0);
  float nd = clamp(night * (0.62 + 0.38 * depth), 0.0, 1.15);
  float lump = vnoise(vec2(P.x * 2.4 + p_seed * 7.0, P.z * 2.4 - bestStep * 1.7));
  float lump2 = vnoise(vec2(P.x * 5.1 - p_seed * 3.0, P.z * 5.1 + bestStep * 2.3));

  // ---- Soft style shading (role colours: c0 snow light, c1 stone, c2 snow twilight blue / glint)
  float nq = clamp(nd, 0.0, 1.0);
  vec3 snowLit = mix(mix(c0, c1, 0.28), mix(c1, c2, 0.46), nq);
  vec3 snowShade = mix(mix(c1, c2, 0.30), c2 * 0.72, nq);
  vec3 stoneLit = mix(mix(c2, c1, 0.40), mix(c1, c2, 0.72), nq);
  vec3 stoneShade = c2 * mix(0.55, 0.44, nq);
  vec3 rgb;
  if (bestMat > 2.5) {
    rgb = mix(snowShade, snowLit, clamp(diff * 0.55 + 0.16 + lump * 0.26, 0.0, 1.0));
  } else if (bestMat > 1.5) {
    float shade = clamp(diff * 0.78 + (N.y > 0.5 ? 0.24 : 0.0) + (lump - 0.5) * 0.14, 0.0, 1.0);
    rgb = mix(snowShade, snowLit, clamp(shade * 0.9 + 0.05, 0.0, 1.0));
    // Frosty rim catching the last sky light along the snow lip.
    float rim = smoothstep(0.55, 0.95, N.y) * (0.25 + 0.35 * lump2);
    rgb = mix(rgb, c0, rim * (1.0 - 0.45 * nd));
  } else {
    rgb = mix(stoneShade, stoneLit, clamp(diff * 0.85 + (lump2 - 0.5) * 0.16, 0.0, 1.0));
    // Frost dusting along the top edge of the riser under each snow lip.
    float frost = smoothstep(0.72, 0.98, P.y / max((bestStep + 1.0) * H, 0.001)) * 0.35;
    rgb = mix(rgb, mix(c0, c1, 0.4), frost);
  }
  rgb *= mix(1.0, 0.62, clamp(night * depth * 0.85, 0.0, 1.0));

  // ---- Flat / cel-shaded stair tones with crisp face lights.
  float litQ = step(0.24, N.y + diff * 0.52 + (lump - 0.5) * 0.10);
  float nf = clamp(nd, 0.0, 1.0);
  vec3 flatSnowLit = mix(mix(c0, c1, 0.26), mix(c1, c2, 0.50), nf);
  vec3 flatSnowShade = mix(mix(c1, c2, 0.42), c2 * 0.80, nf);
  vec3 flatStoneLit = mix(mix(c2, c1, 0.38), mix(c1, c2, 0.70), nf);
  vec3 flatStoneShade = c2 * mix(0.68, 0.52, nf);
  vec3 flatRgb;
  if (bestMat > 2.5) {
    flatRgb = mix(flatSnowShade, flatSnowLit, step(0.55, lump * 0.4 + 0.45 + diff * 0.5));
  } else if (bestMat > 1.5) {
    flatRgb = mix(flatSnowShade, flatSnowLit, litQ);
    flatRgb = mix(flatRgb, mix(c0, c1, 0.1), step(0.78, N.y) * 0.55);
  } else {
    flatRgb = mix(flatStoneShade, flatStoneLit, litQ);
  }
  flatRgb *= mix(1.0, 0.68, clamp(night * depth * 0.85, 0.0, 1.0));

  vec3 outc = mix(rgb, flatRgb, S);
  float qm = max(abs(q.x), abs(q.y));
  float borderSoft = 1.0 - smoothstep(0.88, 0.97, qm);
  float borderFlat = 1.0 - step(0.94, qm);
  float a = mix(maskSoft * borderSoft, maskFlat * borderFlat, S) * env;
  return vec4(outc, clamp(a, 0.0, 1.0));
}
`,
});

/** Foreground snowbanks piled along the sides and foot of the staircase, shaded in soft twilight blue. */
export const snowyStepsDrift = defineShape({
  name: 'snowy-steps-drift',
  about: 'Rounded foreground snowbanks piled at the foot and sides of the stair, turning blue in the dusk.',
  thin: '',
  params: {
    /** Height of the snowbanks 0..1.5. */
    drift: 0.85,
    /** Dusk progress 0..1. */
    night: 0.3,
    /** Opening/closing envelope 0..1. */
    open: 1,
    /** 1 for flat styles, 0 for soft styles. */
    solid: 0,
    /** Per-play random seed for snowbank lumps. */
    seed: 0.25,
  },
  glsl: `
vec4 shape(vec2 uv) {
  float open = clamp(p_open, 0.0, 1.0);
  if (open <= 0.015) return vec4(0.0);
  float S = clamp(p_solid, 0.0, 1.0);
  float night = clamp(p_night, 0.0, 1.0);
  float driftP = clamp(p_drift, 0.0, 1.6);

  float sc = mix(0.16, 1.0, open);
  vec2 q = uv / sc;
  float dBox = max(abs(uv.x), abs(uv.y)) - sc;
  if (dBox > 0.12) return vec4(0.0);
  float maskSoft = 1.0 - smoothstep(0.0, 0.09, dBox);
  float maskFlat = 1.0 - step(0.015, dBox);
  float env = smoothstep(0.015, 0.11, open);

  float lumpA = sin(q.x * 5.2 + p_seed * 6.28318) * 0.035;
  float lumpB = sin(q.x * 11.7 - p_seed * 4.2) * 0.016;
  float top = -0.60 + 0.04 * (1.0 - night) + driftP * (0.15 + 0.24 * pow(abs(q.x), 1.55) + lumpA + lumpB);
  float edgeX = abs(q.x) - 0.90;
  float edgeB = -0.90 - q.y;
  float dBank = max(max(q.y - top, edgeX), edgeB);
  if (dBank > 0.2) return vec4(0.0);

  float depthIn = clamp((top - q.y) / 0.60, 0.0, 1.0);
  float n1 = vnoise(vec2(q.x * 3.3 + p_seed * 9.0, q.y * 3.1 - 0.5));
  float n2 = vnoise(vec2(q.x * 6.8 - p_seed * 4.0, q.y * 6.2));
  float topRim = (1.0 - smoothstep(0.06, 0.55, depthIn));

  // Soft style: core snow crest, primary mid, secondary blue depth.
  vec3 softRgb = mix(c0, c1, clamp(depthIn * 1.15 + (n1 - 0.5) * 0.35 + 0.35 * night, 0.0, 1.0));
  softRgb = mix(softRgb, c2, clamp(depthIn * 0.85 + (n2 - 0.5) * 0.22 + 0.30 * night, 0.0, 0.95) * (0.60 + 0.35 * night));
  softRgb = mix(softRgb, mix(c0, c1, 0.65 * night), topRim * 0.50 * (1.0 - 0.35 * night));
  softRgb *= mix(1.0, 0.66, night);
  float covSoft = (1.0 - smoothstep(0.0, 0.07, dBank)) * maskSoft * env;

  // Flat style: two-tone snowbank with ink outline.
  float band = clamp(depthIn + (n1 - 0.5) * 0.25, 0.0, 1.0);
  vec3 flatRgb = mix(c0, c1, step(0.32, band));
  flatRgb = mix(flatRgb, c2, step(0.68, band) * (0.6 + 0.4 * night));
  flatRgb = mix(flatRgb, mix(c0, c1, 0.6 * night), step(band, 0.14));
  flatRgb *= mix(1.0, 0.74, night);
  flatRgb = inked(flatRgb, dBank);
  float covFlat = fillw(dBank, 0.5) * maskFlat * env;

  vec3 rgb = mix(softRgb, flatRgb, S);
  float a = mix(covSoft, covFlat, S);
  return vec4(rgb, clamp(a, 0.0, 1.0));
}
`,
});
