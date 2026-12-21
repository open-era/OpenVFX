// Shapes for screen.mirage-sweep: a wall of dry, wavering mirage air that sweeps across the whole view.
// The warp bends the picture behind the band, the ripples are the drawn refraction where no picture is handed over,
// the shimmer draws the bright leading crest and its trailing filaments in every host, and the glints are the
// sun caught in the band. All four read the same sweep, so the picture, the fallback and the highlights stay locked.
import { defineShape } from '../core/define.ts';

/** Scene warp: a vertical band of hot air sweeping sideways bends the picture in wavering folds and lifts it like a mirage horizon. */
export const mirageWarp = defineShape({
  name: 'mirage-sweep-warp',
  about: 'A sweeping wall of hot air that bends the picture behind it in wavy, wavering folds.',
  params: { band: 0.46, bend: 1, folds: 9, lift: 1, tilt: 0, adv: 0, drift: 1, seed: 0 },
  warp: true,
  channels: [1.06, 1, 0.94],
  glsl: `vec2 warp(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  float ca = cos(p_tilt);
  float sa = sin(p_tilt);
  float s = p.x * ca + p.y * sa;
  float r = -p.x * sa + p.y * ca;
  float reach = ASPECT + p_band * 1.9;
  float c = mix(-reach, reach, p_adv);
  float x = (s - c) / max(p_band, 0.08);
  float front = x > 0.0 ? exp(-x * x * 2.0) : exp(-x * x * 0.78);
  if (front < 0.003) return vec2(0.0);
  float t = T * p_drift;
  float ph = PLAY * 31.0 + p_seed * 11.0;
  float n1 = fbm(vec2(r * p_folds * 0.42 + ph, s * 1.15 - t * 0.95));
  float n2 = fbm(vec2(r * p_folds * 0.85 - ph * 1.7, s * 0.8 + t * 0.7));
  float wave = sin(r * p_folds * 1.5708 + n1 * 5.5 + t * 2.3 + ph * 0.3);
  float crease = sin(r * p_folds * 0.7854 - t * 1.6 + n2 * 4.0);
  float liftOff = (0.62 * wave + 0.22 * crease + 0.55 * (n2 - 0.5)) * p_lift;
  float sideOff = 0.34 * sin(r * p_folds * 1.1 - t * 1.25 + n1 * 5.0) + 0.5 * (n1 - 0.5);
  vec2 along = vec2(ca, sa);
  vec2 across = vec2(-sa, ca);
  vec2 d = along * (x * 0.28 + sideOff * 0.7) + across * liftOff;
  return d * front * p_bend * 0.072;
}`,
});

/** Drawn refraction: wavy horizontal strips inside the sweeping band, with crisp solid lines for flat themes. */
export const mirageRipples = defineShape({
  name: 'mirage-sweep-ripples',
  about: 'Wavy strips of refracted light rippling inside a sweeping band of hot air.',
  params: { band: 0.46, folds: 9, thick: 0.019, tilt: 0, adv: 0, drift: 1, seed: 0, solid: 0, swirl: 1, lift: 1 },
  thin: 'thick',
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  float ca = cos(p_tilt);
  float sa = sin(p_tilt);
  float s = p.x * ca + p.y * sa;
  float r = -p.x * sa + p.y * ca;
  float reach = ASPECT + p_band * 1.9;
  float c = mix(-reach, reach, p_adv);
  float x = (s - c) / max(p_band, 0.08);
  float front = x > 0.0 ? exp(-x * x * 2.0) : exp(-x * x * 0.78);
  if (front < 0.004) return vec4(0.0);
  float t = T * p_drift;
  float ph = PLAY * 27.0 + p_seed * 13.0;
  float boil = fbm(vec2(r * p_folds * 0.3 + ph, x * 0.85 - t * 0.9));
  float coord = r * p_folds * 0.5 + (boil - 0.5) * 2.4 * p_swirl * (0.55 + 0.45 * p_lift)
    + 0.42 * p_swirl * p_lift * sin(x * 2.6 - t * 1.9 + r * 2.4 + ph);
  float idx = floor(coord + 0.5);
  float dist = abs(coord - idx) / max(0.5 * p_folds, 0.1);
  float h1 = hash21(vec2(idx * 1.7 + 3.0, p_seed * 5.3 + 0.7));
  float halfW = p_thick * (0.6 + 0.85 * h1) * (0.4 + 0.6 * front);
  float bright = 0.32 + 0.68 * smoothstep(0.24, 0.76, vnoise(vec2(x * 1.5 + idx * 0.73 - t * 1.1, idx * 0.55 + ph)));
  float softA = clamp((stroke(dist, halfW) * 0.94 + halo(dist, halfW * 4.2 + 0.014) * 0.46 * bright) * front * bright, 0.0, 1.0);
  float hardW = max(halfW * 0.84, 0.62 * PIXEL);
  float hardA = stroke(dist, hardW) * step(0.28, front * bright) * step(0.004, halfW);
  float slot = mod(idx + 300.0, 3.0);
  vec3 col = slot < 0.5 ? c0 : (slot < 1.5 ? c1 : c2);
  vec3 hcol = inked(col, (dist - hardW) * max(1.0, 0.13 / max(hardW, 0.0001)));
  float edgeFade = 1.0 - smoothstep(0.9, 1.0, max(abs(uv.x), abs(uv.y)));
  float isHard = step(0.5, p_solid);
  // A faint sheet of hot air fills the whole band in soft themes, so the wall reads as air, not only lines.
  float bodyA = (1.0 - isHard) * front * 0.14 * (0.55 + 0.45 * bright);
  vec3 bodyCol = mix(c1, c0, 0.4 + 0.35 * boil);
  float aAll = softA + bodyA * (1.0 - softA);
  vec3 colSoft = aAll > 0.0001 ? (col * softA + bodyCol * bodyA * (1.0 - softA)) / aAll : col;
  return vec4(mix(colSoft, hcol, isHard), clamp(mix(aAll, hardA, isHard) * edgeFade, 0.0, 1.0));
}`,
});

/** The visible crest: a writhing bright front line with shorter trailing filaments curling off behind it. */
export const mirageShimmer = defineShape({
  name: 'mirage-sweep-shimmer',
  about: 'A bright writhing crest leading a band of hot air, with trailing shimmer filaments behind it.',
  params: { band: 0.46, ridges: 5, tilt: 0, adv: 0, drift: 1, seed: 0, solid: 0, thick: 0.024, lift: 1 },
  thin: 'thick',
  glsl: `vec4 shape(vec2 uv) {
  vec2 p = uv * vec2(ASPECT, 1.0);
  float ca = cos(p_tilt);
  float sa = sin(p_tilt);
  float s = p.x * ca + p.y * sa;
  float r = -p.x * sa + p.y * ca;
  float reach = ASPECT + p_band * 1.9;
  float c = mix(-reach, reach, p_adv);
  float x = (s - c) / max(p_band, 0.08);
  float front = x > 0.0 ? exp(-x * x * 2.0) : exp(-x * x * 0.78);
  if (front < 0.004) return vec4(0.0);
  float t = T * p_drift;
  float ph = PLAY * 19.0 + p_seed * 7.0;
  float bo = fbm(vec2(r * 1.7 + ph, t * 0.55));
  float amp = 0.55 + 0.45 * p_lift;
  float cx = 0.36 + (0.15 * sin(r * 3.4 + t * 2.1 + ph) + 0.07 * sin(r * 7.3 - t * 1.6 + ph * 1.7) + (bo - 0.5) * 0.24) * amp;
  float dc = abs(x - cx) * p_band;
  float crestW = p_thick * (0.85 + 0.5 * front);
  float cCore = stroke(dc, crestW);
  float cHalo = halo(dc, crestW * 4.5 + 0.05);
  float fx = cx - x;
  float fwob = 0.085 * p_lift * sin(r * 3.9 + t * 1.9 + ph);
  float fc = (fx + fwob) * p_ridges / 1.15;
  float k = floor(fc + 0.5);
  float fdist = abs(fc - k) * (1.15 / max(p_ridges, 1.0)) * p_band;
  float hk = hash21(vec2(k * 1.9 + 2.0, p_seed * 7.1 + 1.3));
  float fseg = smoothstep(0.32, 0.72, vnoise(vec2(r * 1.15 + k * 2.3 - t * 0.55, k * 1.7 + ph)));
  float fadeK = k >= 1.0 ? exp(-0.36 * k) : 0.0;
  float fw = p_thick * 0.72 * (0.65 + 0.6 * hk);
  float fCore = stroke(fdist, fw) * fseg * fadeK;
  float fHalo = halo(fdist, fw * 3.6 + 0.022) * fseg * fadeK;
  vec3 fcol = mod(k, 2.0) < 0.5 ? c1 : c2;
  float aFil = clamp((fCore * 0.88 + fHalo * 0.44) * front, 0.0, 1.0);
  float aCrest = clamp((cCore * 0.95 + cHalo * 0.5) * 0.92, 0.0, 1.0);
  float aOut = aCrest + aFil * (1.0 - aCrest);
  vec3 colOut = aOut > 0.0001 ? (c0 * aCrest + fcol * aFil * (1.0 - aCrest)) / aOut : c0;
  float hardCrestW = max(crestW * 0.82, 0.62 * PIXEL);
  float hardCrest = stroke(dc, hardCrestW) * step(0.04, front);
  float hardFilW = max(fw * 0.95, 0.6 * PIXEL);
  float hardFil = stroke(fdist, hardFilW) * step(0.34, fseg) * step(1.0, k) * step(k, p_ridges + 1.0) * step(0.25, front);
  float aHard = max(hardCrest, hardFil);
  vec3 hCrest = inked(c0, (dc - hardCrestW) * max(1.0, 0.13 / max(hardCrestW, 0.0001)));
  vec3 hFil = inked(fcol, (fdist - hardFilW) * max(1.0, 0.13 / max(hardFilW, 0.0001)));
  vec3 colHard = hardCrest > 0.5 ? hCrest : hFil;
  float isHard = step(0.5, p_solid);
  float edgeFade = 1.0 - smoothstep(0.92, 1.0, max(abs(uv.x), abs(uv.y)));
  vec3 outCol = mix(colOut, colHard, isHard);
  float outA = clamp(mix(aOut, aHard, isHard) * edgeFade, 0.0, 1.0);
  return vec4(outCol, outA);
}`,
});

/** Sparkling sun glints caught inside the band, four-point stars twinkling as the front passes. */
export const mirageGlints = defineShape({
  name: 'mirage-sweep-glints',
  about: 'Tiny four-point sun glints twinkling inside the passing mirage band.',
  params: { band: 0.46, count: 14, twinkle: 1.5, tilt: 0, adv: 0, drift: 1, seed: 0, solid: 0, size: 0.045 },
  glsl: `vec4 shape(vec2 uv) {
  if (p_count < 0.5) return vec4(0.0);
  vec2 p = uv * vec2(ASPECT, 1.0);
  float ca = cos(p_tilt);
  float sa = sin(p_tilt);
  float s = p.x * ca + p.y * sa;
  float r = -p.x * sa + p.y * ca;
  float reach = ASPECT + p_band * 1.9;
  float c = mix(-reach, reach, p_adv);
  float x = (s - c) / max(p_band, 0.08);
  float front = x > 0.0 ? exp(-x * x * 1.7) : exp(-x * x * 0.8);
  if (front < 0.02) return vec4(0.0);
  float t = T * p_drift;
  float n = floor(p_count + 0.5);
  float cols = 3.0;
  float rows = max(1.0, ceil(n / cols));
  vec2 cuv = vec2((x + 1.15) / 2.3 * cols, (r + 1.05) / 2.1 * rows);
  vec2 cell = floor(cuv);
  float inside = step(cell.x, cols - 0.5) * step(cell.y, rows - 0.5) * step(-0.5, cell.x) * step(-0.5, cell.y);
  vec2 seed2 = vec2(p_seed * 11.0 + 3.0, p_seed * 7.0 + 5.0);
  float h0 = hash21(cell + seed2);
  float h1 = hash21(cell * 1.7 + seed2 + 9.1);
  float keep = step(0.18, h0);
  vec2 cellW = vec2(2.3 / cols * p_band, 2.1 / rows);
  vec2 gp = vec2(0.28 + 0.44 * h0, 0.26 + 0.48 * h1);
  vec2 q = ((cuv - cell) - gp) * cellW;
  float sz = p_size * (0.6 + 0.75 * fract(h0 * 5.7 + h1 * 2.3));
  sz = max(sz, 0.75 * PIXEL);
  float phase = fract(h1 * 3.7 + t * p_twinkle * 0.62);
  float pulse = pow(max(0.0, sin(3.14159 * phase)), 4.0);
  vec2 v = q / max(sz, 0.0001);
  float rad = length(v);
  float core = exp(-rad * rad * 1.9);
  float rays = exp(-abs(v.x) * 7.0) * exp(-abs(v.y) * 1.0) + exp(-abs(v.y) * 7.0) * exp(-abs(v.x) * 1.0);
  float star = clamp(core + 0.62 * rays, 0.0, 1.0) * pulse;
  float aSoft = star * keep * inside * front;
  float aHard = fillw(abs(v.x) * 0.7 + abs(v.y) * 0.7 - 0.62, 0.37) * step(0.3, pulse) * keep * inside * front;
  vec3 col = mix(c0, c1, smoothstep(0.1, 1.3, rad));
  col = mix(col, c2, smoothstep(1.0, 2.4, rad));
  float isHard = step(0.5, p_solid);
  return vec4(col, clamp(mix(aSoft, aHard, isHard) * 0.95, 0.0, 1.0));
}`,
});
