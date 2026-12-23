import { defineShape } from '../core/define.ts';

// Three passes over one floor puzzle board, sharing the same tilted grid projection:
//   sunBoard  the cool, unsolved tiles with an empty socket (drawn as the board object),
//   sunLit    the tiles once sunlight reaches them: glowing gold with a check mark and an ignition star,
//   sunbeam   the rising sun band with sideways streaks, and the sun crown rising behind the far edge.
// Everything lives in the quad's uv (-1..1, +v up / away from the viewer).

const GRID = `
const float GRID_CY = -0.10;
float gridPitch() { return 1.62 / max(p_cols, p_rows); }
float gridSquash() { return 1.0 - 0.55 * p_tilt; }
vec2 gridCells(vec2 uv) {
  float pitch = gridPitch();
  vec2 g = vec2(uv.x, (uv.y - GRID_CY) / gridSquash()) / pitch;
  g.x /= max(0.55, 1.0 - 0.16 * p_tilt * g.y);
  return g + vec2(p_cols, p_rows) * 0.5;
}
float gridTopUv() { return GRID_CY + 0.5 * p_rows * gridPitch() * gridSquash(); }
float boxSd(vec2 q, float r, float rr) {
  vec2 d = abs(q) - vec2(max(r - rr, 0.0));
  return length(max(d, vec2(0.0))) + min(max(d.x, d.y), 0.0) - rr;
}
float segDist(vec2 p, vec2 a, vec2 b) {
  vec2 pa = p - a, ba = b - a;
  float h = clamp(dot(pa, ba) / max(dot(ba, ba), 1e-5), 0.0, 1.0);
  return length(pa - ba * h);
}
`;

/** The unsolved puzzle board: dim tiles with an accent bevel frame and a recessed socket. */
export const sunBoard = defineShape({
  name: 'sun-board',
  about: 'Unsolved puzzle tiles on a tilted floor board, each with a bevel frame and a recessed socket.',
  params: { cols: 5, rows: 4, tilt: 0.16, gap: 0.14 },
  glsl: `${GRID}
vec4 shape(vec2 uv) {
  vec2 gc = gridCells(uv);
  vec2 cell = floor(gc);
  if (cell.x < 0.0 || cell.y < 0.0 || cell.x >= p_cols || cell.y >= p_rows) return vec4(0.0);
  vec2 q = gc - cell - 0.5;
  float pitch = gridPitch();
  float det = pitch * 0.5;
  float hs = 0.5 * (1.0 - p_gap);
  float sd = boxSd(q, hs, 0.115);
  float a = fillw(sd * pitch, det);
  if (a <= 0.001) return vec4(0.0);
  float inEdge = -sd;
  vec3 col = c0 * (0.84 + 0.12 * q.y + 0.08 * clamp(q.x - q.y, -0.5, 0.5));
  float bev = 1.0 - smoothstep(0.030, 0.062, inEdge);
  vec3 bevCol = c2 * (0.80 + 0.20 * clamp(0.5 + 0.7 * (q.x + q.y), 0.0, 1.0));
  col = mix(col, bevCol, bev);
  float socket = boxSd(q, 0.14, 0.05);
  float sock = fillw(socket * pitch, det);
  col = mix(col, c0 * 0.5, sock * (1.0 - bev));
  float srim = stroke((socket + 0.042) * pitch, 0.014 * pitch);
  col = mix(col, mix(c1, c0, 0.25), srim * (1.0 - bev));
  // Ink is a share of the quad, so scale each tile's distance up to keep its outline a sliver of the tile.
  return vec4(inked(col, sd * pitch * 3.2), a);
}`,
});

/** The solved cells: each tile ignites when the sun front reaches it, bright gold with an accent check. */
export const sunLit = defineShape({
  name: 'sun-lit',
  about: 'Puzzle tiles lighting row by row with a glowing check mark and an ignition star.',
  params: { cols: 5, rows: 4, tilt: 0.16, gap: 0.14, start: 0.1, climb: 1.05, ripple: 0.4, glow: 0.85, pop: 1 },
  glsl: `${GRID}
vec4 shape(vec2 uv) {
  vec2 gc = gridCells(uv);
  vec2 cell = floor(gc);
  if (cell.x < 0.0 || cell.y < 0.0 || cell.x >= p_cols || cell.y >= p_rows) return vec4(0.0);
  float fcol = cell.x / max(p_cols - 1.0, 1.0);
  float ignite = p_start + p_climb * (cell.y + p_ripple * fcol) / max(p_rows - 1.0 + p_ripple, 0.001);
  float age = T - ignite;
  if (age < 0.0) return vec4(0.0);
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  float lit = soft > 0.5 ? smoothstep(0.0, 0.12, age) : 1.0;
  float pop = clamp(p_pop, 0.0, 1.0);
  float flash = exp(-age * 8.5) * pop;
  vec2 q = gc - cell - 0.5;
  float pitch = gridPitch();
  float det = pitch * 0.5;
  float hs = 0.5 * (1.0 - p_gap);
  float grow = 1.0 + 0.10 * flash;
  float sd = boxSd(q / grow, hs, 0.115) * grow;
  float tile = fillw(sd * pitch, det);
  float r = length(q);
  float hot = (1.0 - smoothstep(0.05, 0.48, r));
  float breathe = 0.92 + 0.08 * sin(T * 5.5 + cell.x * 1.7 + cell.y * 2.3);
  vec3 body = mix(c0, c1, 0.08 + 0.30 * hot * breathe + 0.24 * flash);
  float rim = stroke((sd + 0.0975) * pitch, 0.0375 * pitch);
  body = mix(body, c2, rim * 0.95);
  float chkD = min(segDist(q, vec2(-0.225, 0.02), vec2(-0.06, -0.155)),
                   segDist(q, vec2(-0.06, -0.155), vec2(0.245, 0.195))) - 0.086;
  float chk = fillw(chkD * pitch, det);
  body = mix(body, c2, chk);
  float ang = atan(q.y, q.x + 1e-5);
  float spike = pow(0.5 + 0.5 * cos(ang * 4.0), 5.0);
  float starR = 0.48 * pop * (1.0 - exp(-age * 10.0)) * exp(-age * 5.0);
  float sdStar = r - (0.03 + starR * (0.26 + 0.74 * spike));
  float star = fillw(sdStar * pitch, det);
  body = mix(body, c1, star);
  vec3 bodyI = inked(body, sd * pitch * 3.0);
  if (soft > 0.5) {
    float reach = max(0.10, p_glow * pitch * 1.55);
    float haloA = halo(max(sd, 0.0) * pitch, reach) * (0.36 * breathe + 0.5 * flash) * lit;
    float a = max(tile * lit, haloA * 0.85);
    vec3 haloCol = mix(c0, c1, clamp(0.14 + 0.5 * flash, 0.0, 1.0));
    return vec4(mix(haloCol, bodyI, clamp(tile * lit, 0.0, 1.0)), clamp(a, 0.0, 1.0));
  }
  return vec4(bodyI, tile);
}`,
});

/** The sunlight: a rising band across the board with sideways streaks, then the sun crown behind the far edge. */
export const sunbeam = defineShape({
  name: 'sun-beam',
  about: 'A rising band of sunlight climbing the board, with side streaks and a sun crown rising behind it.',
  params: { cols: 5, rows: 4, tilt: 0.16, start: 0.1, climb: 1.05, ripple: 0.4, front: 0.95, glow: 0.85 },
  glsl: `${GRID}
vec4 shape(vec2 uv) {
  float tAll = p_start + p_climb;
  float soft = EDGE > 0.2 ? 1.0 : 0.0;
  vec2 gc = gridCells(uv);
  float cx = p_cols * 0.5;
  float offX = abs(gc.x - cx);
  float xw = cx + 0.22;

  // ---- 1. Rising sun band: leading ridge at F, warm tail below, glow above ----
  float F = (T - p_start) / max(p_climb, 0.0001) * (p_rows - 1.0 + p_ripple);
  float dy = gc.y - F;
  float breadth = max(p_front, 0.25);
  float on = soft > 0.5
    ? smoothstep(0.0, 0.05, T - p_start) * (1.0 - smoothstep(tAll - 0.05, tAll + 0.17, T))
    : step(p_start, T) * (1.0 - step(tAll + 0.12, T));
  float travel = on;
  float tail = dy <= 0.0 ? pow(clamp(1.0 + dy / breadth, 0.0, 1.0), 2.6) : exp(-dy * 6.5);
  float lead = exp(-abs(dy) * 15.0);
  float xSoft = 1.0 - smoothstep(xw * 0.80, xw * 1.02, offX);
  float xMask = soft > 0.5 ? xSoft : (1.0 - step(xw * 0.94, offX));
  float bandI = soft > 0.5
    ? clamp(tail * 0.86 + lead * 0.55, 0.0, 1.0) * xMask * travel
    : step(-breadth, dy) * step(dy, 0.24) * xMask * travel;
  vec3 bandCol = mix(c0, c1, clamp(0.22 * tail + lead * 1.15, 0.0, 1.0));
  if (soft < 0.5) bandCol = mix(c0, c1, step(abs(dy), 0.14));

  // Side streaks poking out from the ridge.
  float rayA = exp(-pow(abs((dy - 0.05) / 0.13), 2.0));
  float rayB = exp(-pow(abs((dy + 0.46) / 0.19), 2.0));
  float rayC = exp(-pow(abs((dy - 0.38) / 0.17), 2.0));
  float rayX = soft > 0.5 ? 1.0 - smoothstep(xw * 0.60, xw + 0.46, offX) : 1.0 - step(xw + 0.34, offX);
  float rays = 0.0;
  if (soft > 0.5) {
    rays = clamp(rayA * 0.95 + rayB * 0.72 + rayC * 0.68, 0.0, 1.0);
    rays *= 0.65 + 0.35 * cos(gc.x * 1.7 + gc.y * 0.9 + 0.6);
    rays = clamp(rays, 0.0, 1.0) * rayX * travel;
  } else {
    rays = max(max(step(abs(dy - 0.05), 0.11), step(abs(dy + 0.46), 0.16)), step(abs(dy - 0.38), 0.14)) * rayX * travel;
  }

  // ---- 2. Sun crown rising behind the far edge of the board ----
  float topUv = gridTopUv();
  vec2 cuv = uv - vec2(0.0, topUv);
  float rc = length(cuv);
  float reveal = clamp((T - (tAll - 0.10)) / 0.36, 0.0, 1.0);
  float grow = 1.0 - pow(1.0 - reveal, 3.0);
  float cr = (0.18 + 0.055 * min(p_glow, 1.5)) * (0.32 + 0.68 * grow) * (1.0 + 0.03 * sin((T - tAll) * 4.0));
  float crownMask = soft > 0.5 ? smoothstep(topUv - 0.012, topUv + 0.026, uv.y) : step(topUv, uv.y);
  float onCrown = step(0.001, reveal) * crownMask;

  float discA = fillw(rc - cr, 0.35) * onCrown;
  vec3 discCol = mix(c1, c0, smoothstep(0.22, 1.0, rc / max(cr, 0.01)));
  discCol = mix(discCol, c2, stroke(rc - cr, 0.016));

  float ang = atan(cuv.y, cuv.x + 1e-5) / 6.2831853 + 0.5 + T * 0.05;
  float rn = 8.0;
  float wedge = ang * rn;
  float idx = min(floor(wedge), rn - 1.0);
  float halfW = fract(wedge) - 0.5;
  float lenVar = 0.55 + 0.45 * hash21(vec2(idx + floor(SEED * 23.0), 5.0));
  float rin = cr * 1.06;
  float rout = rin + cr * 1.18 * lenVar * grow;
  float tRay = (rc - rin) / max(rout - rin, 1e-4);
  float wfrac = 0.34 * (1.0 - clamp(tRay, 0.0, 1.0));
  float rayShape = soft > 0.5
    ? (1.0 - smoothstep(wfrac * 0.72, wfrac, abs(halfW))) * smoothstep(0.0, 0.08, tRay) * (1.0 - smoothstep(0.80, 1.0, tRay))
    : step(abs(halfW), wfrac) * step(0.0, tRay) * step(tRay, 1.0);
  float sunRays = rayShape * step(cr * 1.02, rc) * onCrown;

  float sunHalo = 0.0;
  if (soft > 0.5) sunHalo = halo(rc, cr * (1.9 + 0.6 * min(p_glow, 1.5)) * (1.0 + 0.05 * sin(T * 5.0))) * onCrown * (0.45 + 0.35 * grow);

  // ---- 3. Combine: band, streaks, crown halo, disc, rim, crown rays ----
  vec3 col = bandCol;
  float a = bandI;
  float sa = soft > 0.5 ? clamp(rays, 0.0, 1.0) * 0.95 : rays;
  col = mix(col, c2, clamp(sa * (1.0 - a * 0.35), 0.0, 1.0));
  a = max(a, sa);
  if (sunHalo > 0.001) {
    col = mix(col, mix(c0, c1, 0.35), clamp(sunHalo * (1.0 - a), 0.0, 1.0));
    a = max(a, sunHalo);
  }
  col = mix(col, discCol, discA);
  a = max(a, discA);
  col = mix(col, c2, sunRays * 0.95);
  a = max(a, sunRays * 0.95);
  return vec4(col, clamp(a, 0.0, 1.0));
}`,
});
