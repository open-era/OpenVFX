import { defineShape } from '../core/define.ts';

/** A round truck gauge: chrome bezel, arc of tick marks, counter hub, odometer strip and a glass sheen. */
export const truckDialFace = defineShape({
  name: 'truck-dial-face',
  about: 'A round truck dashboard gauge with a chrome bezel, graduated arc, odometer strip and a sweeping glass sheen.',
  params: { lit: 0, divisions: 6, shine: -1.6 },
  glsl: `vec4 shape(vec2 uv) {
  float r = length(uv);
  float a = atan(uv.x, uv.y + 0.00001);
  float L = clamp(p_lit, 0.0, 1.6);
  float Lc = clamp(L, 0.0, 1.0);

  // Face: dark instrument panel before dawn, warmed by its backlight as the sun rises.
  vec3 unlit = mix(c1 * 0.50, c0 * 0.30, 0.35);
  float bloom = (1.0 - smoothstep(0.06, 0.62, r));
  vec3 litFace = mix(c1 * 0.58, c0 * 0.86, bloom);
  float ringBand = (1.0 - smoothstep(0.50, 0.58, r)) * smoothstep(0.28, 0.45, r);
  litFace = mix(litFace, c2, 0.26 * ringBand);
  vec3 face = mix(unlit, litFace, Lc);
  face = mix(face, c2, 0.22 * clamp(L - 1.0, 0.0, 0.5));

  // Tick marks around the upper arc, every other one longer.
  float span = 1.98;
  float stepA = span / max(p_divisions, 1.0);
  float cell = floor(a / stepA + 0.5);
  float major = 1.0 - step(0.5, mod(abs(cell), 2.0));
  float within = step(abs(a), span + stepA * 0.14);
  float along = abs(a - cell * stepA) * r;
  float rIn = 0.430 - 0.072 * major;
  float tickD = max(along - (0.023 + 0.021 * major), max(rIn - r, r - 0.585));
  float tick = fillw(tickD, 0.1) * within;
  vec3 tickCol = mix(mix(c0, c1, 0.22) * 0.85, c2, Lc);
  face = mix(face, tickCol, tick);

  // Hub ring around the needle pivot.
  float hubD = abs(r - 0.102) - 0.015;
  face = mix(face, mix(c1 * 0.35, c2, Lc), fillw(hubD, 0.06));

  // Odometer strip low in the face with five glowing digit bars.
  vec2 op = vec2(uv.x, uv.y + 0.335);
  float odoD = max(abs(op.x) - 0.22, abs(op.y) - 0.062);
  float win = fillw(odoD, 0.16);
  float cellW = 0.088;
  float cx = mod(op.x + 0.22, cellW) - cellW * 0.5;
  float bar = fillw(max(abs(cx) - 0.026, abs(op.y) - 0.033), 0.08);
  vec3 winCol = mix(c1 * 0.24, c1 * 0.42 + c2 * 0.12, Lc);
  vec3 barCol = mix(mix(c0, c1, 0.3) * 0.78, c2, Lc);
  face = mix(face, winCol, win);
  face = mix(face, barCol, bar * win);

  // Glass sheen: a diagonal band of reflected dawn light crossing the face.
  float s = dot(uv, vec2(0.82, 0.57)) - p_shine;
  float sheen = (1.0 - smoothstep(0.0, 0.15, abs(s)));
  face = mix(face, c2, sheen * (0.14 + 0.28 * clamp(L, 0.0, 1.4)));

  // Bezel rim: brushed metal, catching the dawn light.
  float sheen2 = 0.5 + 0.5 * cos(2.0 * a - 0.9 + p_shine * 0.35);
  vec3 metal = mix(c0 * 0.58, c1, 0.20 + 0.36 * sheen2);
  float rimHi = smoothstep(0.635, 0.685, r) * Lc;
  metal = mix(metal, c2, rimHi * 0.5);
  float innerLip = fillw(abs(r - 0.613) - 0.007, 0.04);
  face = mix(face, c1 * 0.12, innerLip * (1.0 - 0.5 * Lc));

  float faceCover = fillw(r - 0.62, 0.25);
  float bezelD = max(0.62 - r, r - 0.72);
  float bezelCover = fillw(bezelD, 0.12);
  vec3 col = mix(face, inked(metal, r - 0.72), bezelCover);
  float cover = max(faceCover, bezelCover);

  // Soft outer glow in soft themes only (EDGE is near zero in flat ones), kept off the quad border.
  float rim = halo(max(r - 0.72, 0.0), 0.09) * (1.0 - smoothstep(0.76, 0.82, r));
  float haloA = EDGE * 0.42 * clamp(0.3 + 0.7 * L, 0.0, 1.0) * rim;
  vec3 haloC = mix(c2, c0, 0.45);
  col = mix(haloC, col, step(0.5, cover));
  return vec4(col, max(cover, haloA));
}`,
});

/** A tapered gauge needle with a counterweight and a round hub cap; drawn along +y in its quad. */
export const truckDialNeedle = defineShape({
  name: 'truck-dial-needle',
  about: 'A tapered analog needle with a counterweight and a round hub cap, pointing along +y before rotation.',
  params: { reach: 0.58, lit: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float L = clamp(p_lit, 0.0, 1.0);
  float reach = max(p_reach, 0.16);
  float yT = clamp(uv.y / reach, 0.0, 1.0);
  float hw = mix(0.062, 0.018, yT * 0.5 + yT * yT * 0.5);
  float bladeD = max(abs(uv.x) - hw, max(uv.y - reach, -0.05 - uv.y));
  float cwD = length(vec2(uv.x, uv.y + 0.14)) - 0.055;
  float hubD = length(uv) - 0.085;
  float d = min(min(bladeD, cwD), hubD);

  vec3 body = mix(c2 * 0.8, c0, 0.3 + 0.7 * L);
  body = mix(body, c1, 0.5 * smoothstep(0.15, 0.85, uv.y / reach) * (0.35 + 0.65 * L));
  vec3 col = mix(c2 * 0.6 + c0 * 0.15, body, 0.35 + 0.65 * L);
  col = mix(col, mix(c1, c0, 0.35), fillw(hubD, 0.1) * (0.45 + 0.55 * L));
  // Keep the ink outline a sliver of the thin needle instead of swallowing it.
  return vec4(inked(col, d * 1.5), fillw(d, 0.16));
}`,
});

/** The dawn: a sun climbing behind the cluster and a fan of rays above it. */
export const truckSunrise = defineShape({
  name: 'truck-dial-sunrise',
  about: 'A rising sun with a fan of rays above the cluster, brightening as it climbs.',
  params: { climb: 0, lift: 1, reach: 1, beams: 9 },
  glsl: `vec4 shape(vec2 uv) {
  float climb = clamp(p_climb, 0.0, 1.0);
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float sunX = mix(-0.62, -0.56, climb);
  float sunY = mix(-0.17, -0.17 + 0.43 * clamp(p_lift, 0.2, 1.25), climb);
  float sr = 0.115 + 0.02 * climb;
  vec2 sp = q - vec2(sunX, sunY);
  float dist = length(sp);
  float dSun = dist - sr;

  // Fan of dawn rays across the upper half, tapered to points at their tips.
  float ang = atan(sp.y, sp.x);
  float n = max(p_beams, 1.0);
  float cellF = ang / 3.14159265 * n;
  float cell = floor(cellF);
  float da = abs(fract(cellF) - 0.5) * (3.14159265 / n);
  float cellKey = mod(cell, n);
  float halfA = mix(0.034, 0.082, hash21(vec2(cellKey, 3.0)));
  float rReach = (0.16 + 0.62 * p_reach) * (0.72 + 0.28 * hash21(vec2(cellKey + 5.0, 9.0)));
  float edge = (1.0 - smoothstep(0.74, 0.93, length(q)));
  float taper = 1.0 - smoothstep(rReach * 0.5, rReach, dist);
  float wA = halfA * edge * taper;
  float rayD = max((da - wA) * dist, max(sr * 0.9 - dist, dist - rReach));
  rayD = max(rayD, -(sp.y + 0.02));
  rayD = max(rayD, length(q) - 0.93);
  float ray = fillw(rayD, 0.1);
  float sun = fillw(dSun, 0.4);

  float dim = 0.55 + 0.45 * climb;
  vec3 rayCol = mix(c0, c1, 0.25 + 0.25 * climb) * dim;
  vec3 sunCol = mix(c1, c0, smoothstep(0.0, sr, dist)) * dim;

  vec3 col = rayCol;
  float body = ray;
  col = mix(col, sunCol, sun);
  body = max(body, sun);

  // Soft outer halo in soft themes only (EDGE is near zero in flat ones), kept off the quad border.
  float guard = 1.0 - smoothstep(0.80, 0.92, length(q));
  float haloA = EDGE * (0.25 + 0.75 * climb) * 0.7 * halo(max(dSun, 0.0), 0.13) * guard;
  vec3 haloCol = mix(c1, c0, 0.25) * dim;
  vec3 colF = mix(haloCol, col, body);
  return vec4(colF, max(body, haloA));
}`,
});
