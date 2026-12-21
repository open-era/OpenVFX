import { defineShape } from '../core/define.ts';

// Shapes for the coach window that looks out over passing farmland: the framed pane, the scrolling fields,
// the roadside hedge and fence posts, the gliding glass reflections and the twinkling sunlit glints.
// All scrolling coordinates are periodic in the layer's time `U` (whole cycles, or a whole number of cells shifted
// each loop), so every layer repeats cleanly at the period boundary.

const BOX = `float coachBox(vec2 p, vec2 b, float r) {
  vec2 d = abs(p) - b + r;
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - r;
}`;

const WAVE = `float wave(float x, float s) {
  float a = 6.2831853 * x;
  return 0.5 + 0.5 * (0.55 * sin(a * 2.0 + s) + 0.30 * sin(a * 5.0 + 1.7 * s) + 0.15 * sin(a * 9.0 + 2.3 * s));
}`;

/** The rounded coach-window frame: rubber gasket, trim and a tinted glass base inside the opening. */
export const windowFrame = defineShape({
  name: 'bus-window-frame',
  about: 'A rounded coach window: tinted glass inside a rubber gasket and trim frame with corner bolts.',
  params: { ratio: 0.62 },
  glsl: `${BOX}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * p_ratio);
  float outer = coachBox(q, vec2(0.985, 0.985 * p_ratio), 0.16);
  float sealOuter = coachBox(q, vec2(0.93, 0.93 * p_ratio), 0.14);
  float inner = coachBox(q, vec2(0.885, 0.885 * p_ratio), 0.115);
  // Frame body: c0, warming toward c1 along the lower sill.
  float low = 1.0 - smoothstep(-0.9, 0.9, uv.y);
  vec3 col = mix(c0, c1, 0.42 * low);
  // Raised rubber seal around the glass: c1.
  float sealD = max(sealOuter, -inner);
  col = mix(col, c1, fillw(sealD, 0.06));
  // Tinted glass base inside the opening: c0/c1 with a hint of c2.
  float sheen = 0.5 + 0.5 * sin(uv.x * 2.4 + uv.y * 1.6);
  vec3 glass = mix(mix(c0, c1, 0.4 + 0.22 * uv.y), c2, 0.2 + 0.16 * sheen);
  col = mix(col, glass, fillw(inner + 0.008, 0.05));
  // Thin accent trim line just outside the seal, brightest on the top edge.
  float lineD = abs(sealOuter + 0.004) - 0.011;
  float top = smoothstep(-0.2, 0.95, uv.y);
  col = mix(col, c2, fillw(lineD, 0.04) * (0.45 + 0.55 * top));
  // Four corner bolts on the frame.
  vec2 bq = abs(q) - vec2(0.94, 0.94 * p_ratio);
  float bolt = length(bq) - 0.02;
  col = mix(col, c2, fillw(bolt, 0.03));
  return vec4(col, fill(outer));
}`,
});

/** The passing farmland: a pale sky over perspective strips of field, furrows and a far treeline. */
export const passingFields = defineShape({
  name: 'passing-fields',
  about: 'Rolling farmland seen through the pane: sky, perspective strips of field and furrows scrolling left.',
  params: { ratio: 0.62, strips: 5, scroll: 2, phase: 0 },
  glsl: `${BOX}
${WAVE}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * p_ratio);
  float pane = coachBox(q, vec2(0.885, 0.885 * p_ratio), 0.115);
  float mask = fillw(pane + 0.004, 0.03);
  float horizon = 0.22;
  float y = uv.y;
  float turns = max(1.0, floor(p_scroll + 0.5));
  float rows = max(1.0, floor(p_strips + 0.5));
  float travel = U * turns + p_phase;
  // Sky: c2 with soft c0 cloud wisps and a c1 band near the horizon.
  float cloud = vnoise(vec2(uv.x * 2.1 + p_phase * 3.0, uv.y * 3.4 + 0.7)) * 0.65
    + vnoise(vec2(uv.x * 4.3 - p_phase * 2.0, uv.y * 5.1 + 2.3)) * 0.35;
  float cloudSoft = smoothstep(0.3, 0.85, cloud);
  vec3 sky = mix(c1, c2, 0.30 + 0.28 * cloudSoft);
  sky = mix(sky, c0, 0.0);
  float haze = 1.0 - smoothstep(horizon - 0.02, horizon + 0.32, y);
  sky = mix(sky, c1, 0.42 * haze);
  // Ground: depth t from 0 at the horizon to 1 at the bottom of the pane.
  float t = clamp((horizon - y) / (horizon + 1.0), 0.0, 1.0);
  float persp = 1.0 / (0.24 + 0.76 * t);
  float gx = uv.x * persp * 0.85 + travel;
  float rowPos = pow(t, 0.68) * rows;
  float row = floor(rowPos);
  float rf = fract(rowPos);
  float alt = fract(row * 0.5) * 2.0;
  // Field patches scroll with the ground, periodic in gx so the loop closes exactly.
  float tone = 0.5 + 0.30 * sin(6.2831853 * (gx + p_phase) + row * 1.3)
    + 0.20 * sin(6.2831853 * (2.0 * gx + 2.0 * p_phase) + row * 2.1);
  float pick = clamp(alt + (tone - 0.5) * 0.7, 0.0, 1.0);
  vec3 band = mix(c0, c1, pick);
  float rh = hash21(vec2(row, floor(p_phase * 11.0) + 3.0));
  // Furrows: thin ridges within each strip.
  float furrow = 0.5 + 0.5 * sin(rowPos * 18.849556 + p_phase * 6.2831853 + rh * 4.0);
  band = mix(band, c2, 0.16 * smoothstep(0.55, 0.95, furrow));
  band *= 1.0 - 0.18 * smoothstep(0.78, 1.0, rf);
  // Sunlit top seam of every strip.
  band = mix(band, c2, 0.55 * (1.0 - smoothstep(0.0, 0.085, rf)));
  // Haze near the horizon.
  band = mix(band, c2, 0.48 * (1.0 - smoothstep(0.0, 0.15, t)));
  // A low far treeline hugging the horizon.
  float treeN = 0.5 + 0.30 * sin(6.2831853 * (1.2 * uv.x + 2.0 * travel))
    + 0.20 * sin(6.2831853 * (2.7 * uv.x + 3.0 * travel + p_phase));
  float farTop = horizon - 0.014 - 0.06 * treeN;
  float far = EDGE > 0.2
    ? smoothstep(farTop - 0.004, farTop + 0.004, y) * (1.0 - smoothstep(horizon - 0.004, horizon + 0.004, y))
    : step(y, horizon) - step(y, farTop);
  band = mix(band, mix(c1, c0, 0.35 * treeN), 0.9 * far);
  // Verge strip at the very bottom of the window.
  float verge = smoothstep(0.9, 1.0, t);
  band = mix(band, mix(c1, c2, 0.35), 0.5 * verge);
  float below = EDGE > 0.2 ? 1.0 - smoothstep(horizon - 0.006, horizon + 0.006, y) : step(y, horizon);
  vec3 col = mix(sky, band, below);
  return vec4(col, mask);
}`,
});

/** The roadside: a hedgerow silhouette and near fence posts sweeping past faster than the fields. */
export const roadside = defineShape({
  name: 'roadside-passing',
  about: 'A hedgerow silhouette with sunlit leaves and a row of near fence posts passing left across the glass, faster than the fields.',
  params: { ratio: 0.62, posts: 8, scroll: 2, phase: 0 },
  glsl: `${BOX}
${WAVE}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * p_ratio);
  float pane = coachBox(q, vec2(0.885, 0.885 * p_ratio), 0.115);
  float mask = fillw(pane + 0.004, 0.03);
  float turns = max(1.0, floor(p_scroll + 0.5));
  float travel = U * turns + p_phase;
  // Hedgerow: a low band of rolling crowns below the horizon.
  float bumps = wave(uv.x * 0.85 + travel, 3.4);
  float tall = pow(bumps, 1.4);
  float top = -0.38 + 0.24 * tall;
  float base = top - 0.15;
  float hedgeD = max(uv.y - top, base - uv.y);
  float leaf = wave(uv.x * 2.6 + travel * 2.0, 5.1);
  float leaf2 = wave(uv.x * 5.2 + travel * 3.0, 1.9);
  vec3 hedge = mix(c0, c1, 0.55 * smoothstep(0.25, 0.75, leaf));
  hedge = mix(hedge, c2, 0.48 * smoothstep(0.55, 0.9, leaf2));
  float rim = 1.0 - smoothstep(0.0, 0.07, top - uv.y);
  hedge = mix(hedge, c2, 0.72 * rim);
  hedge *= 1.0 - 0.18 * smoothstep(0.55, 0.95, (uv.y - base) / 0.15);
  // Fence posts: near foreground cells scrolling two widths per field width.
  float cells = max(1.0, floor(p_posts + 0.5));
  float shift = cells * turns * 2.0;
  float px = (uv.x + 1.0) * 0.5 * cells + U * shift + p_phase * cells;
  float id = mod(floor(px), cells);
  float loc = fract(px);
  float hgt = hash21(vec2(id, 9.0 + floor(p_phase * 13.0)));
  float cellUv = 2.0 / cells;
  float xlocal = (loc - 0.5) * cellUv;
  float halfW = min(0.026, 0.14 * cellUv);
  float ptop = -0.68 + 0.06 * hgt;
  float dx = abs(xlocal) - halfW;
  float dy = max(uv.y - ptop, -1.04 - uv.y);
  float postD = max(dx, dy);
  vec3 postCol = mix(c0, c2, 0.35 + 0.55 * smoothstep(-halfW, halfW, xlocal));
  float hCov = fillw(hedgeD, 0.05);
  float pCov = fillw(postD, 0.04);
  vec3 col = mix(hedge, postCol, pCov);
  return vec4(col, max(hCov, pCov) * mask);
}`,
});

/** The gliding glass reflections: slanted bands of sky light with a slim bright accent line, sliding across the pane. */
export const glassGlide = defineShape({
  name: 'glass-glide',
  about: 'Slanted reflection bands of sky light gliding across the window, bright in the middle and striped with an accent sheen.',
  params: { ratio: 0.62, bands: 2, width: 0.34, angle: 0.3, softness: 0.5, slide: 2, phase: 0 },
  glsl: `${BOX}
${WAVE}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * p_ratio);
  float pane = coachBox(q, vec2(0.885, 0.885 * p_ratio), 0.115);
  float mask = fillw(pane + 0.004, 0.03);
  float nb = max(1.0, floor(p_bands + 0.5));
  float ns = max(1.0, floor(p_slide + 0.5));
  float ca = cos(p_angle);
  float sa = sin(p_angle);
  float across = q.x * ca + q.y * sa;
  float along = -q.x * sa + q.y * ca;
  float pitch = 2.2 / nb;
  float cell = across / pitch - U * ns + p_phase;
  float local = fract(cell) - 0.5;
  float halfW = clamp(p_width, 0.12, 0.62) * 0.5;
  float bandD = (abs(local) - halfW) * pitch;
  float feather = mix(0.08, 0.85, p_softness) * halfW * pitch;
  float covMain = EDGE > 0.2 ? (1.0 - smoothstep(-feather, feather, bandD)) : step(bandD, 0.0);
  // Band profile: c0 at the bright core shading to c1 at the edges, mottled like reflected foliage.
  float x = clamp(abs(local) / max(halfW, 1e-3), 0.0, 1.0);
  float prof = 1.0 - x;
  float wisp = wave(along * 0.65 + U * ns * 2.0 + p_phase, 2.1);
  float bright = smoothstep(0.55, 1.15 - 0.35 * p_softness, prof + 0.10 * (wisp - 0.5));
  vec3 tint = mix(c1, c0, bright);
  // A slim accent stripe in the gap between bands.
  float gap = max(0.5 - halfW, 0.001);
  float accCenter = -(halfW + gap * 0.5);
  float accHalf = clamp(halfW * 0.5, 0.012, 0.062);
  float accD = (abs(local - accCenter) - accHalf) * pitch;
  float featherA = feather * 0.4;
  float covAcc = EDGE > 0.2 ? (1.0 - smoothstep(-featherA, featherA, accD)) : step(accD, 0.0);
  float trans = EDGE > 0.2 ? mix(0.72, 0.28, p_softness) : 1.0;
  vec3 col = mix(tint, c2, clamp(covAcc / max(covMain + covAcc, 1e-4), 0.0, 1.0));
  float a = clamp(covMain * trans + covAcc * trans, 0.0, 1.0) * mask;
  return vec4(col, a);
}`,
});

/** Sunlit glints twinkling on the glass and sliding past with the fields. */
export const glassGlints = defineShape({
  name: 'glass-glints',
  about: 'Small four-pointed glints twinkling on the window and drifting left in two rows.',
  params: { ratio: 0.62, glints: 8, scroll: 2, phase: 0 },
  glsl: `${BOX}
vec4 shape(vec2 uv) {
  vec2 q = vec2(uv.x, uv.y * p_ratio);
  float pane = coachBox(q, vec2(0.885, 0.885 * p_ratio), 0.115);
  float mask = fillw(pane + 0.004, 0.03);
  float cols = max(1.0, floor(p_glints * 0.5 + 0.5));
  float rows = 2.0;
  float row = clamp(floor((1.0 - uv.y) * 0.5 * rows), 0.0, rows - 1.0);
  float rowSpeed = row < 0.5 ? 1.0 : 2.0;
  float turns = max(1.0, floor(p_scroll + 0.5));
  float shift = cols * turns * rowSpeed;
  float gx = (uv.x + 1.0) * 0.5 * cols + U * shift + p_phase * cols;
  float lx = fract(gx);
  float id = mod(floor(gx), cols);
  float sd = floor(p_phase * 13.0);
  float h1 = hash21(vec2(id, row * 7.0 + 1.0 + sd));
  float h2 = hash21(vec2(id + 19.0, row * 3.0 + 5.0 + sd));
  float h3 = hash21(vec2(id + 41.0, row * 11.0 + 2.0 + sd));
  vec2 cellSize = vec2(2.0 / cols, 2.0 / rows);
  float rowCenter = 1.0 - (row + 0.5) * cellSize.y;
  vec2 d = vec2((lx - 0.5 - (h1 - 0.5) * 0.55) * cellSize.x,
    uv.y - rowCenter - (h2 - 0.5) * cellSize.y * 0.55);
  vec2 qd = vec2(d.x, d.y * p_ratio);
  float cycles = 1.0 + floor(h3 * 2.0);
  float tw = 0.5 + 0.5 * sin(6.2831853 * (U * cycles + h3));
  float rad = (0.026 + 0.022 * h2) * (0.55 + 0.45 * tw);
  float rd = length(qd);
  float dia = abs(qd.x) + abs(qd.y);
  float coreD = min(dia - rad, rd - rad * 0.82);
  float crossD = min(max(abs(qd.x) - rad * 0.95, abs(qd.y) - rad * 0.16),
    max(abs(qd.y) - rad * 0.95, abs(qd.x) - rad * 0.16));
  float gD = min(coreD, crossD);
  float cov;
  float a;
  if (EDGE > 0.2) {
    cov = max(fillw(gD, 0.09), 0.55 * halo(max(gD, 0.0), rad * 1.7));
    a = cov * (0.35 + 0.65 * tw);
  } else {
    cov = step(gD, 0.0);
    a = cov;
  }
  vec3 col = mix(c1, c0, step(rd, rad * 0.62));
  return vec4(col, clamp(a, 0.0, 1.0) * mask);
}`,
});
