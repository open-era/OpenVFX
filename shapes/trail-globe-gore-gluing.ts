// Custom shapes for trail.globe-gore-gluing: a brass globe-gore stencil plate, the revealed tapered
// paper gore with printed graticule parallels, and the drafting pencil nib that traces its curved edge.
import { defineShape } from '../core/define.ts';

const GORE_SDF = `
float goreDist(vec2 q, float rx, float ry, float taper) {
  float ay = abs(q.y);
  float ax = abs(q.x);
  float ny = min(ay / max(ry, 0.05), 1.0);
  float ang = ny * 1.5707963;
  float cs = max(cos(ang), 0.0);
  float edgeX = cs > 0.0005 ? rx * pow(cs, taper) : 0.0;
  float csSafe = max(cs, 0.015);
  float dxdy = (rx * taper * pow(csSafe, taper - 1.0) * sin(ang) * 1.5707963) / max(ry, 0.05);
  float slope = min(abs(dxdy), 3.2);
  float dSide = (ax - edgeX) * inversesqrt(1.0 + slope * slope);
  float dy = ay - ry;
  vec2 outV = vec2(max(dSide, 0.0), max(dy, 0.0));
  return length(outV) + min(max(dSide, dy), 0.0);
}
`;

/** The brass globe-gore stencil template with beveled rim, meridian ticks and central lift eyelet. */
export const goreTemplate = defineShape({
  name: 'gore-template',
  about: 'A tapered brass globe-gore stencil plate with engraved parallels, beveled rim and centre eyelet.',
  params: { rx: 0.72, ry: 0.84, taper: 1.35, rim: 0.055, grids: 5, sheen: 0, lift: 0 },
  thin: '',
  glsl: `${GORE_SDF}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float rx = p_rx * ASPECT;
  float ry = p_ry;
  float d = goreDist(q, rx, ry, p_taper);

  // Small central brass finger-lift eyelet cutout.
  float eyeR = min(rx * 0.24, ry * 0.12);
  float dEye = length(q) - eyeR;
  float dPlate = max(d, -dEye);

  float bodyCov = fill(dPlate);
  float rimW = PIXEL > 0.0 ? PIXEL * 0.55 : p_rim;
  float outerRim = stroke(d + rimW * 0.45, rimW * 0.55) * step(d, rimW * 0.4);
  float eyeRim = stroke(dEye, PIXEL > 0.0 ? PIXEL * 0.42 : rimW * 0.42) * fillw(d, 0.35);

  // Engraved central meridian spine and latitude tick notches inside the brass stencil.
  float innerMask = fillw(d + rimW * 1.15, 0.3) * fillw(-dEye + rimW * 0.75, 0.25);
  float lineW = PIXEL > 0.0 ? PIXEL * 0.42 : 0.022;
  float spine = stroke(q.x, lineW * 0.9) * innerMask;
  float nLines = max(floor(p_grids + 0.5), 2.0);
  float gCoord = (q.y / max(ry, 0.05) + 1.0) * 0.5 * (nLines + 1.0);
  float gFrac = abs(fract(gCoord + 0.5) - 0.5) * (2.0 * ry / (nLines + 1.0));
  float tickSpan = step(abs(q.x), rx * 0.58);
  float ticks = stroke(gFrac, lineW * 0.82) * tickSpan * innerMask;

  // Moving metallic sheen diagonally across the plate during settle and lift.
  float diag = (q.x * 0.65 + q.y * 0.75) / max(ry, 0.1);
  float sheenBand = (1.0 - smoothstep(0.0, 0.42, abs(diag - p_sheen))) * (0.48 + 0.38 * p_lift);

  vec3 col = mix(c1, c0, 0.14 + 0.20 * clamp(1.0 - abs(q.y) / max(ry, 0.1), 0.0, 1.0));
  col = mix(col, c0, clamp(outerRim * 0.95 + eyeRim * 0.90 + max(spine, ticks) * 0.78, 0.0, 1.0));
  col = mix(col, c2, clamp(sheenBand * (0.55 + 0.45 * outerRim) + outerRim * 0.28 * p_lift, 0.0, 1.0));

  float a = max(bodyCov, EDGE * 0.42 * halo(max(d, 0.0), 0.14));
  vec3 outCol = bodyCov > 0.05 ? inked(col, dPlate) : c0;
  return vec4(outCol, a);
}`,
});

/** The revealed tapered paper gore petal with printed latitude graticule lines and traced border. */
export const gorePetal = defineShape({
  name: 'gore-petal',
  about: 'A revealed tapered globe-gore petal with printed latitude parallels, meridian rib and traced border.',
  params: { rx: 0.72, ry: 0.84, taper: 1.35, border: 0.045, grids: 5, gleam: -1.4, fillAmt: 0.85 },
  thin: '',
  glsl: `${GORE_SDF}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x * ASPECT, uv.y);
  float rx = p_rx * ASPECT;
  float ry = p_ry;
  float d = goreDist(q, rx, ry, p_taper);

  float inside = fill(d);
  float bw = PIXEL > 0.0 ? PIXEL * 0.48 : p_border;
  float rim = stroke(d, bw);

  // Printed latitude parallels & central meridian inside the revealed paper gore.
  float nLines = max(floor(p_grids + 0.5), 2.0);
  float ny = q.y / max(ry, 0.05);
  float gSpacing = 2.0 * ry / (nLines + 1.0);
  // Slight spherical curve on the printed latitude parallels.
  float bow = (q.x * q.x / max(rx * rx, 0.02)) * 0.06 * ny;
  float gCoord = ((q.y - bow) / max(ry, 0.05) + 1.0) * 0.5 * (nLines + 1.0);
  float gDist = abs(fract(gCoord + 0.5) - 0.5) * gSpacing;
  float gridW = PIXEL > 0.0 ? PIXEL * 0.40 : 0.024;
  float parallels = stroke(gDist, gridW) * inside * step(abs(ny), 0.88);
  float meridian = stroke(q.x, PIXEL > 0.0 ? PIXEL * 0.40 : gridW * 0.92) * inside;
  float grid = max(parallels, meridian);

  // Pole-to-pole reveal gleam sweeping down the newly uncovered petal.
  float wave = (1.0 - smoothstep(0.0, 0.42, abs(ny - p_gleam)));

  // Flat themes need solid fill (no muddy semi-transparent sheet); soft themes get crisp luminous petal + vivid grid.
  float fillAlpha = EDGE < 0.2 ? inside : inside * p_fillAmt;
  float bodyA = max(fillAlpha, max(rim, grid));
  float a = max(bodyA, EDGE * 0.42 * halo(max(d, 0.0), 0.14));

  float gridMix = PIXEL > 0.0 ? 0.76 : 0.90;
  vec3 col = mix(c1, c0, clamp(grid * gridMix + rim * 0.92, 0.0, 1.0));
  col = mix(col, c2, clamp(wave * (0.48 + 0.5 * rim + 0.42 * grid) + grid * (PIXEL > 0.0 ? 0.08 : 0.18), 0.0, 1.0));
  vec3 outCol = inside > 0.05 || rim > 0.05 ? inked(col, d) : c0;
  return vec4(outCol, a);
}`,
});

/** The drafting pencil nib riding the brass template's curved edge. */
export const draftingNib = defineShape({
  name: 'drafting-nib',
  about: 'A tapered drafting pencil tip and ferrule with a contact glint right at its point.',
  params: { tipGlow: 0.18, weight: 0.22 },
  thin: '',
  glsl: `vec4 shape(vec2 uv) {
  // Contact point sits at (0, 0); pencil body extends along +x from 0 to 0.88.
  float tCone = clamp(uv.x / 0.36, 0.0, 1.0);
  float hw = mix(0.032, p_weight, tCone);
  float sideD = (abs(uv.y) - hw) * 0.9;
  float endD = max(-uv.x, uv.x - 0.88);
  vec2 outV = vec2(max(endD, 0.0), max(sideD, 0.0));
  float dBody = length(outV) + min(max(endD, sideD), 0.0);

  float bodyCov = fill(dBody);
  float leadZone = step(uv.x, 0.13);
  float coneZone = step(0.13, uv.x) * step(uv.x, 0.36);
  float ferrule = step(0.36, uv.x) * step(uv.x, 0.50);
  float ridge = smoothstep(hw * 0.65, 0.0, abs(uv.y - hw * 0.25));

  vec3 col = c2;
  col = mix(col, c1, ferrule + coneZone * 0.55);
  col = mix(col, c0, clamp(leadZone * 0.95 + ridge * 0.32, 0.0, 1.0));

  // Crisp contact gleam right at the graphite point (0, 0).
  float rTip = length(uv);
  float dSpark = rTip - p_tipGlow;
  float sparkCov = fillw(dSpark, 0.28);
  float sparkHalo = EDGE * 0.85 * halo(rTip, p_tipGlow * 2.6);

  vec3 finalCol = mix(c0, inked(col, dBody), clamp(bodyCov * (1.0 - sparkCov * 0.65), 0.0, 1.0));
  float a = max(max(bodyCov, sparkCov), sparkHalo);
  return vec4(finalCol, a);
}`,
});
