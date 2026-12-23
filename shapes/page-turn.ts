// Book page-turn transition shapes (transition.page-turn): a scene warp that bends the picture onto a curling
// cylinder, plus four screen-space layers (front sheet, cast & crease shadow, curled paper back, and border edge)
// sharing one exact cylindrical page-curl model so every part aligns pixel-for-pixel in every theme.
import { defineShape } from '../core/define.ts';

const CURL_PARAMS = {
  /** Turn progress 0..1: 0 untouched before lifting, 1 completely off the far corner. */
  prog: 0,
  /** Lifting corner: 0 bottom-right, 1 bottom-left, 2 top-right, 3 top-left. */
  corner: 0,
  /** Cylinder curl radius in half-screen-height units. */
  curl: 0.28,
  /** Diagonal angle factor of the fold axis. */
  tilt: 0.72,
  /** Cast shadow strength/reach multiplier. */
  shadow: 0.85,
  /** Theme art pixel size (fx.look.theme.pixel). */
  px: 0,
};

// Shared analytic cylindrical page-curl geometry. Canonical space `mp` places the lifting corner at (+ASPECT, -1)
// and the destination corner at (-ASPECT, +1). `ax` is the unit turn axis pointing from lifting to far corner.
// `s = dot(mp, ax) - (crease + rad)`:
//   - s < -rad: revealed scene behind the outer curl silhouette
//   - -rad <= s <= 0: curved cylinder roll (front on lower half, back on upper half)
//   - s > 0: flat folded-over back flap on top of the un-turned front sheet
const CURL_GLSL = `
struct PageGeo {
  vec2 mp;
  vec2 ax;
  float rad;
  float d;
  float s;
  float backDist;
  float frontDist;
  float rollX;
  float rollNz;
  float shadowW;
  float overFlap;
};

float pageBoxDist(vec2 pt) {
  vec2 q = abs(pt) - vec2(ASPECT, 1.0);
  return max(q.x, q.y);
}

PageGeo pageGeo(vec2 uv, float prog, float corner, float curl, float tilt, float sh) {
  PageGeo g;
  float ci = floor(clamp(corner, 0.0, 3.0) + 0.5);
  float sx = (ci < 0.5 || (ci > 1.5 && ci < 2.5)) ? 1.0 : -1.0;
  float sy = ci < 1.5 ? -1.0 : 1.0;
  g.mp = vec2(uv.x * ASPECT * sx, uv.y * (-sy));
  g.ax = normalize(vec2(-1.0, max(0.1, tilt)));

  float p = clamp(prog, 0.0, 1.0);
  // Curl tightens at the very first lift so the corner peels up right away, then swells to full roll radius.
  float fullRad = max(0.06, curl);
  g.rad = fullRad * mix(0.24, 1.0, smoothstep(0.0, 0.18, p));
  // Taper the cast shadow cleanly as the page exits the far corner so the page stays visible across the full turn.
  float exitFade = 1.0 - smoothstep(0.76, 0.98, p);
  g.shadowW = (0.14 + 0.54 * g.rad) * max(0.0, sh) * exitFade;

  float spanHalf = ASPECT * (-g.ax.x) + g.ax.y;
  float uMin = -spanHalf;
  float uMax = spanHalf;
  float cStart = uMin - g.rad * 0.45;
  float cEnd = uMax + 0.08;
  float crease = mix(cStart, cEnd, p);

  float along = dot(g.mp, g.ax);
  g.d = along - crease;
  g.s = g.d - g.rad;

  float rx = clamp(-g.s / g.rad, 0.0, 1.0);
  g.rollX = rx;
  g.rollNz = sqrt(max(0.0, 1.0 - rx * rx));

  float pi = 3.14159265;
  // Original flat-page coordinates mapped to this screen pixel on the curled back and the curving front.
  float backShift = g.s <= 0.0 ? (g.s + g.rad * (pi - asin(rx))) : (2.0 * g.s + pi * g.rad);
  vec2 origBack = g.mp - g.ax * backShift;
  float rawBackD = pageBoxDist(origBack);
  g.backDist = max(rawBackD, -g.d);

  float frontShift = g.s < 0.0 ? (g.s + g.rad * asin(rx)) : 0.0;
  vec2 origFront = g.mp - g.ax * frontShift;
  float rawFrontD = pageBoxDist(origFront);
  g.frontDist = max(rawFrontD, -g.d);

  g.overFlap = rawBackD;
  return g;
}

float pageEdgeAA(float dist, float px) {
  float hard = step(0.5, px);
  float aa = max(0.003, 0.85 * length(fwidth(vec2(dist, 0.0))));
  return mix(1.0 - smoothstep(-aa, aa, dist), step(dist, 0.0), hard);
}
`;

/** Scene warp: curves the scene image onto the lifting roll of the turning page. */
export const pageWarp = defineShape({
  name: 'page-warp',
  about: 'Bends the scene picture onto the curling cylinder of a turning book page.',
  params: { ...CURL_PARAMS, bend: 1 },
  warp: true,
  glsl: `${CURL_GLSL}
vec2 warp(vec2 uv) {
  if (p_prog <= 0.002 || p_prog >= 0.992) return vec2(0.0);
  PageGeo g = pageGeo(uv, p_prog, p_corner, p_curl, p_tilt, p_shadow);
  float ci = floor(clamp(p_corner, 0.0, 3.0) + 0.5);
  float sx = (ci < 0.5 || (ci > 1.5 && ci < 2.5)) ? 1.0 : -1.0;
  float sy = ci < 1.5 ? -1.0 : 1.0;
  // Tight cylindrical distortion hugging the rolling crease so the revealed scene stays crisp and flat.
  float band = exp(-pow(abs((g.d - g.rad * 0.28) / max(g.rad * 0.58, 0.06)), 2.0));
  float gate = smoothstep(0.0, 0.05, p_prog) * (1.0 - smoothstep(0.92, 0.99, p_prog));
  float push = band * gate * 0.14 * p_bend * (0.65 + 0.35 * sin(g.rollX * 3.14159265));
  vec2 worldAx = vec2(g.ax.x * sx, g.ax.y * (-sy));
  return worldAx * push;
}`,
});

/** Un-turned front face of the page: shades toward the book spine with subtle paper grain and flap shadow. */
export const pageSheet = defineShape({
  name: 'page-sheet',
  about: 'The un-turned front face of a turning page, shading from c0 to c1 toward the spine with subtle paper grain and flap shadow.',
  params: { ...CURL_PARAMS, grain: 0.5, whole: 0, calm: 0 },
  glsl: `${CURL_GLSL}
vec4 shape(vec2 uv) {
  if (p_calm > 0.5) {
    float g = vnoise(uv * vec2(ASPECT, 1.0) * 6.0 + PLAY * 13.0) - 0.5;
    float spine = (1.0 - smoothstep(-1.0, 0.6, uv.x));
    vec3 tintCol = mix(c0, c1, 0.4 + 0.5 * spine);
    vec3 base = p_whole > 0.5 ? (tintCol * 0.46) : mix(INK, tintCol, 0.32);
    vec3 col = base * (0.92 + 0.1 * p_grain * g);
    return vec4(col, 1.0);
  }
  if (p_prog <= 0.001 || p_prog >= 0.999) return vec4(c0, 0.0);
  PageGeo g = pageGeo(uv, p_prog, p_corner, p_curl, p_tilt, p_shadow);
  float frontMask = pageEdgeAA(g.frontDist, p_px);
  float backMask = pageEdgeAA(g.backDist, p_px);
  float mask = frontMask * (1.0 - backMask);
  if (mask <= 0.001) return vec4(c0, 0.0);

  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  // Subtle paper grain and faint book-page horizontal ruling.
  float n1 = vnoise(g.mp * 7.5 + PLAY * 19.0) - 0.5;
  float n2 = vnoise(g.mp * 19.0 + PLAY * 7.0) - 0.5;
  float lines = sin(g.mp.y * 26.0) * 0.5 + 0.5;
  float inMargin = step(abs(g.mp.x), ASPECT * 0.84) * step(abs(g.mp.y), 0.82);
  float ruling = (1.0 - smoothstep(0.0, 0.12, abs(lines - 0.5))) * inMargin * 0.08 * p_grain;
  float tex = (n1 * 0.7 + n2 * 0.3) * p_grain;

  // Book-spine gutter shading on the far side (mp.x -> -ASPECT), smooth in soft themes and subtle band in flat themes.
  float spineT = clamp((-g.mp.x / max(ASPECT, 0.1)) * 0.5 + 0.5, 0.0, 1.0);
  float spineGrad = mix(smoothstep(0.1, 0.98, spineT), step(0.68, spineT) * 0.55 + step(0.86, spineT) * 0.35, cel);

  // Shading as the front lifts into the lower half of the cylinder.
  float liftShade = g.s < 0.0 ? mix(0.62, 1.0, g.rollNz) : 1.0;
  // Soft shadow cast onto the front sheet just past the folded-over back flap, smoothly feathered across s = 0.
  float flapZone = smoothstep(-0.02, g.rad * 0.25 + 0.02, g.s) * step(0.0, g.overFlap);
  float flapSh = 1.0 - 0.42 * p_shadow * flapZone * (1.0 - smoothstep(0.0, g.rad * 0.58 + 0.05, max(0.0, g.overFlap)));

  vec3 raw = mix(c0, c1, 0.22 + 0.68 * spineGrad);
  vec3 base = p_whole > 0.5 ? (raw * 0.9) : mix(INK, raw, 0.46);
  vec3 col = base * liftShade * flapSh * (1.0 + 0.16 * tex - ruling);
  float inGate = smoothstep(0.0, 0.022, p_prog);
  return vec4(col, mask * inGate);
}`,
});

/** Soft shadow cast onto what lies beneath the curling page, plus crease occlusion. */
export const pageShadow = defineShape({
  name: 'page-shadow',
  about: 'Cast drop shadow beneath the lifted page and soft shading tucked into the curling crease.',
  params: { ...CURL_PARAMS, whole: 0 },
  glsl: `${CURL_GLSL}
vec4 shape(vec2 uv) {
  if (p_prog <= 0.001 || p_prog >= 0.999 || p_shadow <= 0.001) return vec4(c0, 0.0);
  PageGeo g = pageGeo(uv, p_prog, p_corner, p_curl, p_tilt, p_shadow);
  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float inGate = smoothstep(0.0, 0.04, p_prog) * (1.0 - smoothstep(0.96, 1.0, p_prog));

  // Shadow cast onto the revealed scene behind the outer silhouette (d < 0).
  float hasCast = step(0.002, g.shadowW) * step(g.d, 0.0);
  float behind = clamp(-g.d / max(g.shadowW, 0.001), 0.0, 1.0);
  float castSoft = pow(1.0 - behind, 1.85) * hasCast;
  float castCel = (step(behind, 0.52) * 0.72 + step(behind, 0.9) * 0.28) * hasCast;
  float castA = mix(castSoft, castCel, cel) * 0.55 * min(1.3, p_shadow);

  // Crease shadow tucked along the inner fold of the curled back (near s = 0, on the flap).
  float backMask = pageEdgeAA(g.backDist, p_px);
  float valley = exp(-pow(abs(g.s / max(g.rad * 0.36, 0.04)), 2.0)) * backMask;
  float valleyA = mix(valley, step(abs(g.s), g.rad * 0.2) * backMask, cel) * 0.28 * min(1.3, p_shadow);

  float a = clamp(max(castA, valleyA) * inGate, 0.0, 0.8);
  vec3 col = p_whole > 0.5 ? (c0 * 0.45) : mix(INK, c0 * 0.4, 0.35);
  return vec4(col, a);
}`,
});

/** Curled-over back of the turning page: cylindrical highlight, paper grain, and light/accent shading. */
export const pageCurl = defineShape({
  name: 'page-curl',
  about: 'The curled-over back of the page in c0 with cylindrical roll lighting toward c2 and subtle c1 tint.',
  params: { ...CURL_PARAMS, grain: 0.5, whole: 0 },
  glsl: `${CURL_GLSL}
vec4 shape(vec2 uv) {
  if (p_prog <= 0.001 || p_prog >= 0.999) return vec4(c0, 0.0);
  PageGeo g = pageGeo(uv, p_prog, p_corner, p_curl, p_tilt, p_shadow);
  float mask = pageEdgeAA(g.backDist, p_px);
  if (mask <= 0.001) return vec4(c0, 0.0);

  float cel = max(step(0.5, p_px), 1.0 - smoothstep(0.1, 0.4, EDGE));
  float n1 = vnoise(g.mp * 8.5 + PLAY * 23.0) - 0.5;
  float tex = n1 * 0.11 * p_grain;

  // Cylindrical lighting on the curved roll (-rad <= s <= 0) vs flat folded corner (s > 0).
  float onRoll = step(g.s, 0.0);
  float specSoft = exp(-pow(abs((g.rollX - 0.42) / 0.24), 2.0)) * onRoll;
  float specCel = step(abs(g.rollX - 0.42), 0.16) * onRoll;
  float spec = mix(specSoft, specCel, cel);

  // Darken gently toward the grazing outer lip (rollX -> 1) and across the flat flap away from the roll.
  float rimDark = onRoll * (0.3 * pow(g.rollX, 1.8));
  float flapGrad = (1.0 - onRoll) * clamp(g.s / max(ASPECT + 0.6, 1.0), 0.0, 1.0);
  float shade = clamp(0.92 - rimDark - 0.18 * flapGrad + tex, 0.56, 0.96);

  vec3 paper = mix(c0, c1, p_whole > 0.5 ? (0.15 + 0.25 * flapGrad) : (0.14 + 0.22 * flapGrad));
  vec3 col = mix(paper * shade, mix(c0, c2, 0.45) * 0.94, spec * 0.5);
  float gate = smoothstep(0.0, 0.025, p_prog) * (1.0 - smoothstep(0.985, 1.0, p_prog));
  return vec4(col, mask * gate);
}`,
});

/** Crisp highlight & border trim strictly along the curled paper flap edge and cylinder roll lip. */
export const pageEdge = defineShape({
  name: 'page-edge',
  about: 'The crisp paper-cut border and crease rim along a turning book page, in c0 with c1 highlight.',
  params: { ...CURL_PARAMS, edgeW: 0.022 },
  glsl: `${CURL_GLSL}
vec4 shape(vec2 uv) {
  if (p_prog <= 0.001 || p_prog >= 0.999 || p_edgeW <= 0.0005) return vec4(c0, 0.0);
  PageGeo g = pageGeo(uv, p_prog, p_corner, p_curl, p_tilt, p_shadow);
  float hard = step(0.5, p_px);
  float cel = max(hard, 1.0 - smoothstep(0.1, 0.4, EDGE));
  float w = p_edgeW * (UNIT > 0.0 ? UNIT * 4.32 : 1.0);
  float wPix = max(w, hard * p_px * 0.007);

  // Border around the curled back flap (both its folded rectangular edges and the outer roll silhouette).
  float border = mix(stroke(g.backDist, w), step(abs(g.backDist), wPix), hard);
  // Lifting lip only along the curved front roll (never on flat stationary screen borders).
  float onCurlLip = step(g.s, 0.015) * step(g.frontDist, w * 2.5);
  float frontLip = mix(stroke(g.frontDist, w * 0.7), step(abs(g.frontDist), wPix * 0.8), hard)
    * onCurlLip * (1.0 - step(g.backDist, 0.0));
  float a = max(border, frontLip * 0.85);
  float gate = smoothstep(0.0, 0.03, p_prog) * (1.0 - smoothstep(0.975, 1.0, p_prog));
  float hot = 1.0 - smoothstep(0.0, w * 0.6, abs(g.backDist));
  vec3 col = mix(c0, c1, mix(hot * 0.55, 0.25, cel));
  return vec4(col, a * gate);
}`,
});
