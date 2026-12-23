// Sky summon shapes: luminous clouds overhead, a gentle downward shaft of light,
// foreshortened horizontal rings that descend the shaft, and a radiant floor arrival bloom.
import { defineShape } from '../core/define.ts';

/**
 * Gathering sky clouds at the top of the summoning shaft.
 * One cohesive cumulus cloud bank swells open smoothly as `open` rises 0 -> 1,
 * with a bright radiant underside cleft where the light shaft breaks through.
 */
export const skyCloud = defineShape({
  name: 'sky-cloud',
  about: 'A luminous bank of gathering sky clouds: c0 body, c1 bright underside cleft, c2 outer billows.',
  params: { open: 1, drift: 1, cleft: 1 },
  thin: '',
  glsl: `float cloudSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float op = clamp(p_open, 0.0, 1.0);
  float isSoft = step(0.201, EDGE);
  float sy = clamp(SIZE.y / max(SIZE.x, 0.001), 0.38, 0.85);
  vec2 asp = vec2(1.0, sy);

  float sway = p_drift * 0.022 * op;
  float t1 = sin(T * 1.5 + SEED * 6.2831853) * sway;
  float t2 = cos(T * 1.2 + SEED * 4.1) * sway;
  float s = max(op, 0.001);

  // Cohesive cumulus base pill + 6 overlapping round domes scaling together so the cloud never breaks into beads.
  vec2 bp = vec2(max(abs(uv.x) - 0.36 * s, 0.0), (uv.y + 0.06 * s) * sy);
  float dBase = length(bp) - 0.14 * s;
  float d0 = length((uv - vec2(-0.14 * s, 0.16 * s + t1)) * asp) - 0.22 * s;
  float d1 = length((uv - vec2(0.16 * s, 0.21 * s - t2)) * asp) - 0.20 * s;
  float d2 = length((uv - vec2(-0.37 * s, 0.01 * s + t2)) * asp) - 0.18 * s;
  float d3 = length((uv - vec2(0.39 * s, 0.03 * s - t1)) * asp) - 0.17 * s;
  float d4 = length((uv - vec2(-0.56 * s, -0.09 * s + t1)) * asp) - 0.13 * s;
  float d5 = length((uv - vec2(0.57 * s, -0.08 * s - t2)) * asp) - 0.12 * s;

  float k = mix(0.03, 0.085, isSoft) * s;
  float d = cloudSmin(dBase, cloudSmin(d0, d1, k), k);
  d = cloudSmin(d, cloudSmin(d2, d3, k), k);
  d = cloudSmin(d, cloudSmin(d4, d5, k), k);

  // Soft wispy billow texture on soft themes; clean scalloped silhouette on flat themes.
  float n = fbm(uv * vec2(2.4, 1.9) + vec2(T * 0.12 * p_drift + fract(SEED * 7.3) * 4.0, 1.3));
  d += isSoft * (n - 0.5) * 0.08 * s;

  float edgeFade = (1.0 - smoothstep(0.80, 0.99, abs(uv.x))) * (1.0 - smoothstep(0.76, 0.99, abs(uv.y)));

  // Radiant underside cleft where the shaft breaks through.
  float cleftD = length((uv - vec2(0.0, -0.18 * s)) * vec2(1.15, 1.45));
  float under = (1.0 - smoothstep(0.02 * s, 0.44 * s, cleftD)) * p_cleft;

  // Soft-theme cloud: fillw keeps the whole cumulus interior plush and uniform (no bright lobe-center dots).
  float bodySoft = fillw(d, 0.30) * (0.86 + 0.14 * n);
  float haloSoft = EDGE * 0.50 * halo(max(d, 0.0), 0.18) * edgeFade * smoothstep(0.08, 0.28, op);
  float aSoft = clamp(max(bodySoft, haloSoft) * smoothstep(0.04, 0.16, op), 0.0, 1.0);
  float topShade = smoothstep(-0.22 * s, 0.32 * s, uv.y);
  vec3 colSoft = mix(c0, c2, clamp(topShade * 0.56 + smoothstep(-0.01 * s, 0.12 * s, d) * 0.44, 0.0, 1.0));
  colSoft = mix(colSoft, c1, clamp(under * 0.86, 0.0, 1.0));

  // Flat-theme cloud: crisp cohesive cel-shaded cumulus with inked outer rim, zero semi-transparency.
  float aFlat = fill(d) * step(0.12, op);
  float crownBand = step(-0.055 * s, d) * step(-0.14 * s, uv.y);
  vec3 colFlat = mix(c0, c2, crownBand);
  colFlat = mix(colFlat, c1, step(0.45, under) * step(uv.y, 0.04 * s));
  colFlat = inked(colFlat, d);

  return vec4(mix(colFlat, colSoft, isSoft), mix(aFlat, aSoft, isSoft));
}`,
});

/**
 * Wide, gentle vertical light shaft descending from sky clouds onto the floor.
 * Soft themes draw a broad, warm cathedral sunbeam with drifting god-ray striations;
 * flat themes draw crisp stylized light pillars with gently tapered bottom tips.
 */
export const skyShaft = defineShape({
  name: 'sky-shaft',
  about: 'A wide, gentle downward shaft of light: c0 main beam, c1 bright inner light, c2 outer sheath.',
  params: { reach: 1, width: 1, surge: 0, shimmer: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = step(0.201, EDGE);
  float rch = clamp(p_reach, 0.0, 1.0);
  float wid = clamp(p_width, 0.0, 1.0);
  float v = clamp((0.94 - uv.y) / 1.88, 0.0, 1.0);
  // Gentle cathedral flare: slightly narrower under the clouds, broad and welcoming at the floor.
  float flare = mix(0.74, 1.05, v);
  float hw = 0.74 * wid * flare;
  float ax = abs(uv.x);
  float edgeX = 1.0 - smoothstep(0.84, 0.99, ax);

  // Soft-theme broad volumetric sunbeam with soft god-ray striations.
  float nx = ax / max(hw, 0.001);
  float bodySoft = pow(clamp(1.0 - nx, 0.0, 1.0), 1.1);
  float coreSoft = pow(clamp(1.0 - nx * 1.15, 0.0, 1.0), 1.55);
  float auraSoft = 0.34 * pow(clamp(1.0 - ax / max(hw * 1.38, 0.001), 0.0, 1.0), 2.0) * edgeX;

  float rayA = 0.5 + 0.5 * sin(uv.x * 12.0 / max(flare, 0.5) + T * 1.0 * p_shimmer + fract(SEED * 5.7) * 6.2831853);
  float rayB = vnoise(vec2(uv.x * 4.8 + fract(SEED * 3.1) * 5.0, v * 1.3 - T * 0.38 * p_shimmer));
  float rays = 0.76 + 0.12 * rayA + 0.12 * rayB;

  float topSoft = smoothstep(0.0, 0.10, v);
  float botSoft = (1.0 - smoothstep(0.85, 1.0, v));
  float tipSoft = smoothstep(rch + 0.06, rch - 0.18, v);
  float aSoft = (bodySoft * rays * 0.82 + auraSoft) * topSoft * botSoft * tipSoft * (0.68 + 0.32 * p_surge) * smoothstep(0.01, 0.08, wid) * smoothstep(0.01, 0.08, rch);

  vec3 colSoft = mix(c2, c0, smoothstep(0.08, 0.58, bodySoft));
  colSoft = mix(colSoft, c1, clamp(coreSoft * (0.58 + 0.34 * p_surge), 0.0, 1.0));

  // Flat-theme crisp stylized cathedral rays with gently tapered light tips at the floor.
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float vTop = 0.04;
  float vBot = 0.04 + 0.90 * rch;
  float vMid = 0.5 * (vTop + vBot);
  float vHalf = max(0.0, 0.5 * (vBot - vTop));
  float dV = (abs(v - vMid) - vHalf) * 1.88;

  // Taper each ray softly near its lower tip so it reads as descending light rather than flat-cut planks.
  float tipC = 1.0 - 0.60 * smoothstep(vBot - 0.16, vBot, v);
  float tipM = 1.0 - 0.68 * smoothstep(vBot - 0.20, vBot - 0.03, v);
  float tipO = 1.0 - 0.72 * smoothstep(vBot - 0.24, vBot - 0.07, v);

  float wC = hw * (0.28 + 0.07 * p_surge) * tipC;
  float wM = hw * 0.17 * tipM;
  float wO = hw * 0.11 * tipO;

  float dC = max(ax - wC, dV);
  float dM = max(abs(ax - hw * 0.55) - wM, dV + 0.04);
  float dO = max(abs(ax - hw * 0.85) - wO, dV + 0.11);

  float aC = fill(dC) * step(0.75 * px, wC);
  float aM = fill(dM) * step(0.75 * px, wM);
  float aO = fill(dO) * step(0.75 * px, wO);
  float aFlat = max(aC, max(aM, aO)) * step(0.04, rch) * step(0.05, wid);

  vec3 colFlat = c2;
  colFlat = mix(colFlat, c0, aM);
  colFlat = mix(colFlat, c1, aC);
  float dMin = min(dC, min(dM, dO));
  colFlat = inked(colFlat, dMin * max(1.0, 0.11 / max(wO, 0.001)));

  return vec4(mix(colFlat, colSoft, isSoft), mix(aFlat, aSoft, isSoft));
}`,
});

/**
 * A horizontal ring of light (drawn on a foreshortened quad) descending down the summoning shaft.
 * Front arc glows brighter with subtle ornamental shimmer crests; flat themes draw a crisp bold band
 * that wraps cleanly around the shaft and thins to zero without pixel-dither dots.
 */
export const skyRing = defineShape({
  name: 'sky-ring',
  about: 'A descending halo ring of light: c0 main band, c1 bright front crest, c2 outer rim.',
  params: { radius: 0.74, width: 0.14, spin: 0, glint: 1 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = step(0.201, EDGE);
  float px = max(PIXEL, 0.7071 * length(fwidth(uv)));
  float r = length(uv);
  float w = p_width * 0.5;
  float dr = r - p_radius;
  float d = abs(dr) - w;
  float ang = atan(uv.y, uv.x);
  float front = (1.0 - smoothstep(-0.70, 0.60, uv.y));
  float crest = 0.5 + 0.5 * cos(ang * 4.0 + p_spin);
  float edgeFade = 1.0 - smoothstep(0.86, 0.99, r);

  // Soft-theme glowing halo ring.
  float bandSoft = fill(d);
  float haloSoft = EDGE * 0.65 * halo(max(d, 0.0), p_width * 1.6 + 0.04) * edgeFade;
  float aSoft = max(bandSoft, haloSoft) * smoothstep(0.005, 0.025, w);
  float innerHot = (1.0 - clamp(abs(dr) / max(w, 0.001), 0.0, 1.0)) * (0.45 + 0.55 * front);
  vec3 colSoft = mix(c2, c0, smoothstep(-w, w * 0.4, dr) * 0.50 + 0.50 * front);
  colSoft = mix(colSoft, c1, clamp(innerHot * (0.55 + 0.35 * crest * p_glint), 0.0, 1.0));

  // Flat-theme crisp solid ring with minimum pixel guard and bold front highlight.
  float aFlat = stroke(dr, max(w, 0.80 * PIXEL)) * step(0.75 * px, w);
  vec3 colFlat = mix(c2, c0, step(-0.20, -uv.y) * 0.6 + step(0.0, -dr) * 0.4);
  colFlat = mix(colFlat, c1, step(0.58, front) * step(abs(dr), w * 0.46));
  float inkD = d * max(1.0, 0.13 / max(w, 1e-4));
  colFlat = inked(colFlat, inkD);

  return vec4(mix(colFlat, colSoft, isSoft), mix(aFlat, aSoft, isSoft));
}`,
});

/**
 * Final arrival bloom on the floor (`space: 'ground'`) at 1.4 s:
 * a stately radiant lotus-sunburst blossom with a glowing heart and soft scalloped light rays.
 */
export const skyBloom = defineShape({
  name: 'sky-bloom',
  about: 'A radiant floor bloom marking arrival: c0 petals, c1 bright heart, c2 outer radiance.',
  params: { radius: 0.78, petals: 8, coreR: 0.32, spin: 0 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  float isSoft = step(0.201, EDGE);
  float r = length(uv);
  float ang = atan(uv.y, uv.x) + p_spin;
  float petWave = 0.5 + 0.5 * cos(ang * max(3.0, floor(p_petals + 0.5)));
  // Gentle celestial blossom lobes (fuller and softer than a spiky pinwheel).
  float petEdge = p_radius * (0.64 + 0.28 * pow(petWave, 1.35));
  float dPet = r - petEdge;
  float dCore = r - p_coreR;
  float edgeFade = 1.0 - smoothstep(0.84, 0.99, r);

  // Soft-theme radiant arrival bloom + soft outer halo.
  float petSoft = fill(dPet) * 0.78 * smoothstep(0.04, 0.16, p_radius);
  float coreSoft = fill(dCore) * smoothstep(0.02, 0.10, p_coreR);
  float glowSoft = EDGE * 0.56 * halo(max(dPet, 0.0), 0.18) * edgeFade * smoothstep(0.05, 0.20, p_radius);
  float aSoft = clamp(max(max(petSoft, glowSoft), coreSoft), 0.0, 1.0);

  vec3 colSoft = mix(c0, c2, smoothstep(p_radius * 0.42, p_radius * 0.90, r));
  colSoft = mix(colSoft, c1, clamp(coreSoft + smoothstep(p_coreR * 1.45, 0.0, r) * 0.55, 0.0, 1.0));

  // Flat-theme crisp blossom and bright heart, shrinking cleanly to zero.
  float petFlat = fill(dPet) * step(0.10, p_radius);
  float coreFlat = fill(dCore) * step(0.05, p_coreR);
  float aFlat = max(petFlat, coreFlat);

  vec3 colFlat = mix(c0, c2, step(p_radius * 0.62, r));
  colFlat = mix(colFlat, c1, coreFlat);
  colFlat = inked(colFlat, dPet);

  return vec4(mix(colFlat, colSoft, isSoft), mix(aFlat, aSoft, isSoft));
}`,
});
