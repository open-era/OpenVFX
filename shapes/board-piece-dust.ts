// Shapes for ambient.board-piece-dust: a perspective checkered game board strip, a turned board-game pawn,
// a curling multi-lobe dust plume, and a tapered chalk floor scuff. Every colour comes from c0, c1 and c2 so
// themes, elements and game recolours reach all of them.
import { defineShape } from '../core/define.ts';

/** Perspective checkered board-game tile strip that scales cleanly via shrink so flat themes leave no ghost. */
export const boardStrip = defineShape({
  name: 'board-strip',
  about: 'A checkered tabletop game-board strip with bevelled rim: c0 light tiles, c1 rim and grout, c2 dark tiles.',
  params: {
    /** Number of tile columns along x. */
    tilesX: 6,
    /** Number of tile rows along y. */
    tilesY: 3,
    /** Scale 0..1 for clean pop-in and shrink-out without flat-theme ghosting. */
    shrink: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_shrink, 0.0, 1.0);
  if (sc <= 0.005) return vec4(0.0);
  float edgeFade = (1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y))));

  // Sleek 3/4-tabletop perspective foreshortening: narrower at the far back (+y), wider toward the viewer (-y).
  vec2 q = vec2(uv.x * (1.0 + uv.y * 0.22), uv.y);
  vec2 halfBox = vec2(0.86, 0.68) * sc;
  float r = 0.08 * sc;
  vec2 bq = abs(q) - (halfBox - vec2(r));
  float d = length(max(bq, 0.0)) + min(max(bq.x, bq.y), 0.0) - r;

  // Inner checkered playfield inset inside a bevelled wooden border frame.
  vec2 innerHalf = vec2(0.77, 0.56) * sc;
  vec2 iq = abs(q) - innerHalf;
  float dInner = length(max(iq, 0.0)) + min(max(iq.x, iq.y), 0.0);

  vec2 gridUv = (q / max(innerHalf, vec2(0.01))) * 0.5 + 0.5;
  float cols = max(2.0, floor(p_tilesX + 0.5));
  float rows = max(2.0, floor(p_tilesY + 0.5));
  vec2 cell = gridUv * vec2(cols, rows);
  vec2 idx = floor(cell);
  vec2 f = fract(cell);
  float checker = mod(idx.x + idx.y, 2.0);

  // Calmer, grounded tabletop shading so bright pawns and airy dust clouds pop cleanly off the board.
  float grout = 1.0 - smoothstep(0.02, 0.08, min(min(f.x, 1.0 - f.x), min(f.y, 1.0 - f.y)));
  vec3 lightTile = mix(c0, c2, 0.22) * (0.78 + 0.14 * (1.0 - gridUv.y));
  vec3 darkTile = mix(c2, c0, 0.08) * 0.68;
  vec3 tileCol = mix(lightTile, darkTile, checker);
  tileCol = mix(tileCol, c1 * 0.85, grout * 0.26);

  // Outer board rim with warm bevel trim.
  vec3 rimCol = mix(c2 * 0.72, c1 * 0.88, clamp(0.42 + uv.y * 0.35 - uv.x * 0.15, 0.0, 1.0));
  float inField = fillw(dInner, 0.18);
  vec3 col = mix(rimCol, tileCol, inField);
  col = inked(col, d);

  float bodyA = fill(d);
  float softHalo = EDGE * 0.24 * halo(max(d, 0.0), 0.10 * sc);
  float a = clamp(max(bodyA, softHalo), 0.0, 1.0) * edgeFade;
  return vec4(col, a);
}`,
});

/** Classic turned board-game pawn with finial head, neck collar, conical torso and broad circular base. */
export const gamePiece = defineShape({
  name: 'game-piece',
  about: 'A turned tabletop board-game pawn: c0 body, c1 highlight and collar trim, c2 shaded side and base rim.',
  params: {
    /** Overall scale 0..1 so flat themes pop in and clear away cleanly. */
    shrink: 1,
    /** Vertical stretch (+) on hop takeoff and squash (-) on landing stomp, -0.35..0.35. */
    squash: 0,
    /** Finial style: 0 classic round pawn ball, 0.5 tall finial, 1 flat-crowned king token. */
    crown: 0,
  },
  glsl: `float pieceSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float sc = clamp(p_shrink, 0.0, 1.0);
  if (sc <= 0.005) return vec4(0.0);
  float edgeFade = (1.0 - smoothstep(0.88, 0.99, max(abs(uv.x), abs(uv.y))));

  // Anchor squash-and-stretch at the pawn's bottom rim so the base stays planted on stomp.
  float sq = clamp(p_squash, -0.35, 0.35);
  float sx = 1.0 - sq * 0.36;
  float sy = 1.0 + sq * 0.36;
  vec2 baseAnchor = vec2(0.0, -0.62 * sc);
  vec2 p = (uv - baseAnchor) / vec2(sx, sy) + baseAnchor;
  vec2 q = p / sc;

  // 1. Broad turned pedestal base at the bottom.
  vec2 baseQ = abs(q - vec2(0.0, -0.52)) - vec2(0.32, 0.06);
  float dBase = length(max(baseQ, 0.0)) + min(max(baseQ.x, baseQ.y), 0.0) - 0.095;

  // 2. Concave tapered conical body from base (-0.46) up to neck (+0.14).
  float ty = clamp((q.y + 0.46) / 0.60, 0.0, 1.0);
  float halfW = mix(0.33, 0.13, pow(ty, 0.78));
  float dxBody = abs(q.x) - halfW;
  float dyBody = max(-0.46 - q.y, q.y - 0.14);
  float dBody = length(max(vec2(dxBody, dyBody), 0.0)) + min(max(dxBody, dyBody), 0.0) - 0.03;

  // 3. Turned collar ring under the head.
  vec2 colQ = abs(q - vec2(0.0, 0.15)) - vec2(0.18, 0.015);
  float dCollar = length(max(colQ, 0.0)) + min(max(colQ.x, colQ.y), 0.0) - 0.055;

  // 4. Finial head: round pawn sphere blended optionally toward a tall or flat-crowned token.
  float cr = clamp(p_crown, 0.0, 1.0);
  float dBall = length(q - vec2(0.0, 0.40)) - 0.235;
  vec2 capQ = abs(q - vec2(0.0, 0.41)) - vec2(0.19, 0.15);
  float dCap = length(max(capQ, 0.0)) + min(max(capQ.x, capQ.y), 0.0) - 0.07;
  float dHead = mix(dBall, dCap, smoothstep(0.45, 0.95, cr));

  float dLower = pieceSmin(dBase, dBody, 0.08);
  float dMid = pieceSmin(dLower, dCollar, 0.05);
  float d = pieceSmin(dMid, dHead, 0.05) * sc;

  // Turned-wood cylindrical shading: bright highlight on top-left (c1), rich main colour (c0), shaded right/base (c2).
  float cylLight = clamp(0.56 - q.x * 1.15 + q.y * 0.22, 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.12, 0.68, cylLight));
  float specHead = (1.0 - smoothstep(0.03, 0.14, length(q - vec2(-0.08, 0.47))));
  float specBody = (1.0 - smoothstep(0.02, 0.16, abs(q.x + halfW * 0.42))) * smoothstep(-0.38, -0.05, q.y) * (1.0 - smoothstep(-0.05, 0.10, q.y));
  col = mix(col, c1, clamp(specHead * 0.72 + specBody * 0.36, 0.0, 0.82));

  // Collar band and bottom base rim read crisply in every art style.
  float collarBand = (1.0 - smoothstep(0.01, 0.06, abs(q.y - 0.15)));
  float baseRim = (1.0 - smoothstep(0.01, 0.05, abs(q.y + 0.54)));
  col = mix(col, mix(c1, c2, 0.35), collarBand * 0.45);
  col = mix(col, c2, baseRim * 0.42);
  col = inked(col, d);

  float bodyA = fill(d);
  float softHalo = EDGE * 0.38 * halo(max(d, 0.0), 0.14 * sc);
  float a = clamp(max(bodyA, softHalo), 0.0, 1.0) * edgeFade;
  return vec4(col, a);
}`,
});

/** Billowing four-lobe tabletop dust plume kicked backward (-x) and curling upward on stomp and skid. */
export const boardDustPlume = defineShape({
  name: 'board-dust-plume',
  about: 'A cohesive billowing dust cloud kicked backward behind a board piece, shrinking cleanly to zero.',
  params: {
    /** Overall cloud scale 0..1; shrink to 0 at end so flat themes leave no ghost. */
    shrink: 1,
    /** Lobe plumpness 0.5..1.6. */
    billow: 1,
    /** Upward curl progress 0..1 over the plume life. */
    curl: 0.4,
  },
  glsl: `float plumeSmin(float a, float b, float k) {
  float h = clamp(0.5 + 0.5 * (b - a) / max(k, 1e-4), 0.0, 1.0);
  return mix(b, a, h) - k * h * (1.0 - h);
}
vec4 shape(vec2 uv) {
  float sc = clamp(p_shrink, 0.0, 1.0);
  if (sc <= 0.005) return vec4(0.0);
  float edgeFade = (1.0 - smoothstep(0.80, 0.98, max(abs(uv.x), abs(uv.y))));

  float s = fract(SEED * 23.17 + PLAY * 13.71) * 19.0;
  float jx = (hash21(vec2(s, 1.7)) - 0.5) * 0.07;
  float jy = (hash21(vec2(s, 4.3)) - 0.5) * 0.07;

  float k = clamp(p_billow, 0.45, 1.6);
  float c = clamp(p_curl, 0.0, 1.0);
  vec2 p1 = vec2(-0.22 + jx, 0.05 + 0.15 * c + jy) * sc;
  vec2 p2 = vec2(0.04 - jx * 0.5, 0.16 + 0.10 * c - jy * 0.5) * sc;
  vec2 p3 = vec2(0.24, -0.04 + 0.05 * c) * sc;
  vec2 p4 = vec2(-0.04, -0.11 + 0.04 * c) * sc;

  float r1 = 0.34 * sc * (0.72 + 0.28 * k);
  float r2 = 0.27 * sc * (0.74 + 0.26 * k);
  float r3 = 0.20 * sc * (0.76 + 0.24 * k);
  float r4 = 0.21 * sc * (0.74 + 0.26 * k);

  float d1 = length(uv - p1) - r1;
  float d2 = length(uv - p2) - r2;
  float d3 = length(uv - p3) - r3;
  float d4 = length(uv - p4) - r4;
  float d = plumeSmin(plumeSmin(d1, d2, 0.15 * sc), plumeSmin(d3, d4, 0.14 * sc), 0.14 * sc);

  float n = vnoise(uv * 4.2 + vec2(s, s * 0.7)) - 0.5;
  d += n * 0.055 * sc;

  float bodyA = fill(d);
  float softHalo = EDGE * 0.45 * halo(max(d, 0.0), 0.16 * sc);
  float a = clamp(max(bodyA, softHalo), 0.0, 1.0) * edgeFade;

  float topLight = clamp(0.55 + uv.y * 0.92 - uv.x * 0.25 + n * 0.3, 0.0, 1.0);
  vec3 col = mix(c2, c0, smoothstep(0.14, 0.72, topLight));
  col = mix(col, c1, smoothstep(0.62, 0.98, topLight) * 0.58);
  col = inked(col, d);
  return vec4(col, a);
}`,
});

/** Tapered chalky floor scuff smear kicked backward (-x) where a pawn pushes off, stomps or skids. */
export const boardScuff = defineShape({
  name: 'board-scuff',
  about: 'A tapered ground chalk scuff stretching backward along -x behind a landing or skidding board piece.',
  params: {
    /** Half-length along x in uv units. */
    length: 0.7,
    /** Half-width along y in uv units. */
    width: 0.22,
    /** Scale 0..1 so flat themes close solid with no ghost. */
    shrink: 1,
  },
  glsl: `vec4 shape(vec2 uv) {
  float sc = clamp(p_shrink, 0.0, 1.0);
  if (sc <= 0.005) return vec4(0.0);
  float edgeFade = (1.0 - smoothstep(0.80, 0.98, max(abs(uv.x), abs(uv.y))));

  float L = p_length * sc;
  float t = clamp((uv.x + L) / max(2.0 * L, 1e-4), 0.0, 1.0);
  float cx = clamp(uv.x, -L * 0.74, L * 0.54);
  float w = max(p_width * sc * (0.28 + 0.72 * sqrt(t)), PIXEL * 1.15);
  float d = length(vec2(uv.x - cx, uv.y * (L / max(w, 0.02)) * 0.42)) - w;

  float bodyA = fillw(d, 0.35);
  float a = clamp(max(bodyA, EDGE * 0.42 * halo(max(d, 0.0), 0.14 * sc)), 0.0, 1.0) * edgeFade;
  vec3 col = mix(c2, c0, 0.32 + 0.68 * t);
  col = mix(col, c1, smoothstep(0.62, 1.0, t) * 0.4);
  col = inked(col, d);
  return vec4(col, a);
}`,
});
