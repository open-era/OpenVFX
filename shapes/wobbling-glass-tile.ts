import { defineShape } from '../core/define.ts';

// A rounded box signed distance in the plane's own units: negative inside.
const roundBox = `
float roundBox(vec2 q, vec2 hh, float rad) {
  float r = min(rad, min(hh.x, hh.y));
  vec2 d = abs(q) - (hh - vec2(r));
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}`;

/**
 * The translucent tile itself, built in space: a slab with thickness seen from a raised camera, lying on a floor
 * and rocking on its near edge and about its centre. The fragment screen point is cast onto the slab's top and
 * bottom planes, so the tilt, the side wall and the window light reflected and transmitted through the glass all
 * come from the same 3D model. Several tiles stack with a small seeded skew.
 */
export const glassTile = defineShape({
  name: 'glass-tile',
  about: 'A translucent rounded glass slab seen from above at a tilt, rocking and catching a sliding window light.',
  params: { corner: 0.16, thick: 0.1, tiles: 1, tiltX: 0, tiltY: 0, sweep: 0, open: 1, beam: 0.7, slant: 0.3, gloss: 0.34, reach: 2.2 },
  glsl: roundBox + `
const float TL = 0.5;
const float TAY = 0.66;
const float TAZ = -0.75;
const float TNY = 0.75;
const float TNZ = 0.66;
const float CAMD = 6.5;

vec4 tileOne(vec2 uv, float fj) {
  float th = max(p_thick, 0.02) * TL;
  float rad = clamp(p_corner, 0.0, 0.42) * TL;
  float z_b = th * (0.12 + fj * 1.08);
  float sd = fj * 1.37 + PLAY * 11.0;
  float hx = hash21(vec2(sd, 2.7)) - 0.5;
  float hy = hash21(vec2(sd, 5.1)) - 0.5;
  float hw = hash21(vec2(sd, 8.3)) - 0.5;
  vec2 off = vec2(hx, hy) * (0.11 * TL * fj);
  float lean = hw * 0.05 * fj;
  float theta = p_tiltX * (1.0 + 0.09 * fj) + lean;
  float beta = p_tiltY * (1.0 + 0.07 * fj) - lean * 0.7;
  float ct = cos(theta), st = sin(theta), cb = cos(beta), sb = sin(beta);
  vec3 U0 = vec3(1.0, TAY - TAY, TAZ - TAZ);
  vec3 A1 = vec3(0.0, TAY * ct + TNY * st, TAZ * ct + TNZ * st);
  vec3 N1 = vec3(0.0, TNY * ct - TAY * st, TNZ * ct - TAZ * st);
  vec3 Rt = cb * U0 - sb * N1;
  vec3 At = A1;
  vec3 Nt = sb * U0 + cb * N1;
  vec3 Piv = vec3(off.x, (off.y - TL) * TAY + z_b * TNY, (off.y - TL) * TAZ + z_b * TNZ);
  vec3 O = Piv + TL * At + th * Nt;
  float den = uv.x * Nt.x + uv.y * Nt.y - CAMD * Nt.z;
  float safe = sign(den) * max(abs(den), 1e-4);
  float tTop = (dot(O, Nt) - CAMD * Nt.z) / safe;
  float tBot = tTop - th / safe;
  vec3 PT = vec3(tTop * uv.x, tTop * uv.y, CAMD * (1.0 - tTop));
  vec3 PB = vec3(tBot * uv.x, tBot * uv.y, CAMD * (1.0 - tBot));
  vec2 lT = vec2(dot(PT - O, Rt), dot(PT - O, At));
  vec2 lB = vec2(dot(PB - O, Rt), dot(PB - O, At));
  float rTop = roundBox(lT, vec2(TL), rad);
  float rBot = roundBox(lB, vec2(TL), rad);
  float topCov = fillw(rTop, 0.22);
  float sideCov = fillw(-rTop, 0.22) * fillw(rBot, 0.22);
  if (topCov + sideCov < 0.001) return vec4(0.0);
  // Where the ray enters the slab through its side wall: a few fixed bisection steps, no break.
  float tA = tTop;
  float tB = tBot;
  for (int k = 0; k < 3; k++) {
    float tm = 0.5 * (tA + tB);
    float w = clamp((tm - tTop) / (tBot - tTop + 1e-5), 0.0, 1.0);
    vec2 lm = lT + w * (lB - lT);
    float rm = roundBox(lm, vec2(TL), rad);
    if (rm > 0.0) { tA = tm; } else { tB = tm; }
  }
  float tW = 0.5 * (tA + tB);
  float hf = clamp((tW - tTop) / (tBot - tTop + 1e-5), 0.0, 1.0);

  // The window light in the same effect-unit coordinates as the floor beam.
  vec2 q = uv * SIZE;
  float ca = cos(p_slant), sa = sin(p_slant);
  float bx = q.x * ca + q.y * sa - p_sweep;
  float by = -q.x * sa + q.y * ca;
  float openK = clamp(p_open, 0.0, 1.0);
  float halfX = max(p_beam, 0.05) * openK;
  float halfY = max(p_reach, 0.1) * 0.40 * openK;
  float radP = min(0.2, halfX * 0.35);
  float dPatch = roundBox(vec2(bx, by), vec2(halfX, halfY), radP) + 0.004;
  float barX = 0.09 * halfX;
  float barY = 0.085 * halfX;
  float yOff = 0.28 * halfY;
  float trans = fillw(dPatch, 0.35) * (1.0 - max(fillw(abs(bx) - barX, 0.18), fillw(abs(by - yOff) - barY, 0.18)));
  float spill = EDGE > 0.2 ? halo(max(dPatch, 0.0), max(halfX * 0.7, 0.14)) * openK : 0.0;

  // The window's panes reflected on the glass, gliding across it as the tile rocks.
  float lx = lT.x / TL;
  float ly = lT.y / TL;
  float glossCentre = (p_sweep / max(p_reach, 0.1)) * 2.6 + p_tiltX * 1.9 - p_tiltY * 0.9;
  float rx = lx * ca + ly * sa - glossCentre;
  float ry = -lx * sa + ly * ca;
  float rg = max(p_gloss, 0.06);
  float rBand = fillw(abs(rx) - rg, 0.2);
  float rBar = max(fillw(abs(rx) - 0.11 * rg, 0.12), fillw(abs(ry - 0.18) - 0.09, 0.12));
  float gloss = rBand * (1.0 - rBar);

  vec3 V = normalize(vec3(0.0, 0.0, CAMD) - PT);
  float ndv = clamp(dot(V, Nt), 0.0, 1.0);
  float fres = pow(1.0 - ndv, 2.4);
  float bevel = stroke(rTop + 0.055, 0.018);
  float inner = stroke(rTop + 0.11, 0.016);
  float band = clamp(trans + spill * 0.55, 0.0, 1.0);
  float lit = clamp(band * 0.8 + gloss * 0.5, 0.0, 1.0);
  float rimW = clamp(0.85 * fres + 0.6 * bevel + 0.45 * inner, 0.0, 1.0);
  float sheen = pow(clamp(1.0 - abs(lx * 0.82 + ly * 0.57 - 0.18 + p_tiltY * 0.9 - p_tiltX * 0.5) / 0.18, 0.0, 1.0), 1.6);

  vec3 glass = mix(c1 * (0.85 + 0.1 * band), c0, clamp(0.42 + 0.48 * band, 0.0, 1.0));
  glass = mix(glass, c2, clamp(0.82 * gloss, 0.0, 1.0));
  glass = mix(glass, c2, clamp(0.34 * sheen + rimW, 0.0, 1.0));
  vec3 wall = mix(c1 * 0.72, c0, clamp(0.35 + 0.45 * lit, 0.0, 1.0));
  wall = mix(wall, c2, clamp(0.35 + 0.4 * (1.0 - hf), 0.0, 0.9));

  float softT = step(0.2, EDGE);
  float aFace = mix(1.0, clamp(0.34 + 0.32 * band + 0.24 * gloss + 0.34 * fres + 0.2 * bevel, 0.0, 0.94), softT);
  float aSide = mix(1.0, 0.9, softT);
  float aT = topCov * aFace;
  float aS = sideCov * aSide;
  float a = clamp(aT + aS, 0.0, 1.0);
  vec3 col = mix(wall, glass, aT / max(aT + aS, 1e-4));
  float dSil = rTop <= 0.0 ? max(rTop, rBot) : rBot;
  col = inked(col, dSil);
  return vec4(col * a, a);
}

vec4 shape(vec2 uv) {
  vec4 acc = vec4(0.0);
  for (int j = 0; j < 4; j++) {
    float fj = float(j);
    float on = step(fj, p_tiles - 0.5);
    vec4 tj = tileOne(uv, fj) * on;
    acc.rgb = tj.rgb + acc.rgb * (1.0 - tj.a);
    acc.a = tj.a + acc.a * (1.0 - tj.a);
  }
  vec3 rgb = acc.a > 1e-4 ? acc.rgb / acc.a : vec3(0.0);
  return vec4(rgb, acc.a);
}`,
});

/** The sliding window light on the floor: a slanted rounded patch split into four panes by a mullion cross. */
export const windowBeam = defineShape({
  name: 'window-beam',
  about: 'A sliding patch of window light on the floor, split into panes by a mullion cross.',
  params: { slant: 0.3, sweep: 0, open: 1, beam: 0.7, reach: 2.2 },
  glsl: roundBox + `
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float ca = cos(p_slant), sa = sin(p_slant);
  float x = q.x * ca + q.y * sa - p_sweep;
  float y = -q.x * sa + q.y * ca;
  float openK = clamp(p_open, 0.0, 1.0);
  float halfX = max(p_beam, 0.05) * openK;
  float halfY = max(p_reach, 0.1) * 0.40 * openK;
  float d = roundBox(vec2(x, y), vec2(halfX, halfY), min(0.2, halfX * 0.35)) + 0.004;
  float barX = 0.09 * halfX;
  float barY = 0.085 * halfX;
  float yOff = 0.28 * halfY;
  float panes = fillw(d, 0.35) * (1.0 - max(fillw(abs(x) - barX, 0.18), fillw(abs(y - yOff) - barY, 0.18)));
  float glowOut = EDGE > 0.2 ? halo(max(d, 0.0), max(halfX * 0.7, 0.14)) * openK : 0.0;
  float across = clamp(abs(x) / max(halfX, 1e-3), 0.0, 1.0);
  float hot = pow(1.0 - across, 1.8);
  float edge = smoothstep(0.45, 1.0, across);
  vec3 col = mix(c1, c0, 0.25 + 0.65 * hot);
  col = mix(col, c2, 0.8 * edge);
  float softT = step(0.2, EDGE);
  float a = mix(panes, clamp(panes * 0.55 + glowOut * 0.34 * (1.0 - 0.5 * panes), 0.0, 1.0), softT);
  return vec4(col, a);
}`,
});

/** The refracted light a glass tile throws on the floor: a bright wavering patch that grows with the light on it. */
export const tileCaustic = defineShape({
  name: 'tile-caustic',
  about: 'A bright wavering caustic patch cast on the floor by the glass tile.',
  params: { half: 0.6, corner: 0.16, lit: 1, dx: 0, dy: 0, stretch: 1 },
  glsl: roundBox + `
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE;
  float l = clamp(p_lit, 0.0, 1.0);
  float e = max(p_half, 0.02) * l;
  vec2 r = q - vec2(p_dx, p_dy);
  r.x = r.x / max(p_stretch, 0.3);
  vec2 e2 = vec2(e, e * 0.66);
  float rad = clamp(p_corner, 0.0, 0.42) * e2.y;
  float d = roundBox(r, e2, rad) + 0.008;
  vec2 n = r / max(e2, vec2(0.02));
  float wob = vnoise(n * 2.1 + vec2(PLAY * 9.0, l * 0.8)) - 0.5;
  float fil = 1.0 - smoothstep(0.0, 0.16, abs(vnoise(n * 3.4 + vec2(PLAY * 5.0, 1.3)) + wob * 0.45 - 0.5));
  float inner = clamp(1.0 - length(n), 0.0, 1.0);
  float hot = clamp(fil * 0.85 + inner * inner * 0.55, 0.0, 1.0);
  vec3 col = mix(c2, c1, clamp(0.35 + 0.65 * inner, 0.0, 1.0));
  col = mix(col, c0, hot);
  col = mix(col, c2, 0.4 * smoothstep(-0.09, 0.0, d));
  float softT = step(0.2, EDGE);
  float cov = fillw(d, 0.3);
  float a = mix(cov, cov * clamp(0.3 + 0.7 * hot, 0.0, 1.0) * 0.7 * l, softT);
  return vec4(col, a);
}`,
});

/** The tile's shade on the floor, shifting as the tile rocks. */
export const tileShadow = defineShape({
  name: 'tile-shadow',
  about: 'A rounded ellipse of shade under the tile that slides with the rocking.',
  params: { halfX: 0.66, halfY: 0.46, corner: 0.16, dx: 0, dy: 0, soft: 0.28 },
  glsl: roundBox + `
vec4 shape(vec2 uv) {
  vec2 q = uv * SIZE - vec2(p_dx, p_dy);
  vec2 e = vec2(max(p_halfX, 0.05), max(p_halfY, 0.05));
  float rad = clamp(p_corner, 0.0, 0.42) * e.y;
  float d = roundBox(q, e, rad);
  float softT = step(0.2, EDGE);
  float cov = mix(fillw(d, 0.35), halo(max(d, 0.0), max(p_soft, 0.06)), softT);
  vec3 col = mix(c0, c1, 0.15) * mix(0.5, 0.42, softT);
  float a = mix(cov, cov * 0.5, softT);
  return vec4(col, a);
}`,
});
