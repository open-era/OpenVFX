import { defineShape } from '../core/define.ts';

/** Slate-shingled gable roof with a capped ridge, an eave board and a brick chimney. Geometry fills the inner 1/1.4 of the quad. */
export const slateRoof = defineShape({
  name: 'slate-roof',
  about: 'A steep gable roof of staggered slate courses with a segmented ridge cap, an eave board and a brick chimney.',
  params: {},
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * 1.4;
    float x = q.x;
    float y = q.y;
    float ax = abs(x);
    float edgeY = 0.66 - 0.907 * ax;
    float dTri = max(max(y - edgeY, ax - 0.97), -0.22 - y);
    float dBoard = max(max(y + 0.22, -0.37 - y), ax - 1.04);
    float dRoof = min(dTri, dBoard);
    float dStack = max(max(abs(x - 0.41) - 0.11, y - 0.85), 0.18 - y);
    float dCap = max(max(abs(x - 0.41) - 0.135, y - 0.92), 0.85 - y);
    float dChim = min(dStack, dCap);
    float d = min(dRoof, dChim);

    float course = 0.145;
    float v = (0.70 - y) / course;
    float row = floor(v);
    float fy = fract(v);
    float tileW = 0.235;
    float sx = (x + 0.5 * mod(row, 2.0) * tileW) / tileW;
    float tcol = floor(sx);
    float fx = fract(sx);
    float h1 = hash21(vec2(mod(tcol, 13.0) + 0.37, mod(row, 9.0) + 1.91));
    float h2 = hash21(vec2(mod(tcol, 13.0) + 7.31, mod(row, 9.0) + 4.17));
    vec3 slate = mix(c1, c0, 0.28 + 0.68 * h1);
    slate = mix(slate, c2, 0.62 * step(0.74, h2));
    float gx = min(fx, 1.0 - fx) * tileW;
    float gy = min(fy, 1.0 - fy) * course;
    float grv = 1.0 - smoothstep(0.004, 0.016, min(gx, gy));
    slate *= 1.0 - 0.42 * grv;
    slate *= 0.82 + 0.18 * smoothstep(0.0, 0.32, fy);
    slate = mix(slate, c0, 0.22 * smoothstep(0.80, 0.98, fy));

    float onFace = step(-0.22, y);
    float capBand = (1.0 - smoothstep(0.042, 0.060, edgeY - y)) * onFace;
    float seg = abs(fract(x * 4.6) - 0.5);
    vec3 capCol = mix(c2, c0, 0.38);
    capCol *= 1.0 - 0.30 * smoothstep(0.40, 0.47, seg);
    capCol *= 0.86 + 0.20 * smoothstep(0.0, 0.05, edgeY - y);
    slate = mix(slate, capCol, capBand);

    vec3 board = mix(c1, c0, 0.20);
    board *= 0.82 + 0.24 * smoothstep(-0.37, -0.24, y);
    board = mix(board, c2, 0.38 * (1.0 - smoothstep(-0.365, -0.32, y)));
    vec3 colOut = mix(slate, board, step(y, -0.22));

    float bv = (0.92 - y) / 0.085;
    float brow = floor(bv);
    float bfy = fract(bv);
    float bsx = (x + 0.5 * mod(brow, 2.0) * 0.12) / 0.12;
    float bcol = floor(bsx);
    float bfx = fract(bsx);
    float bh = hash21(vec2(mod(bcol, 8.0) + 2.34, mod(brow, 9.0) + 0.71));
    vec3 brick = mix(c2, c1, 0.25 + 0.35 * bh);
    float mortar = 1.0 - smoothstep(0.004, 0.013, min(min(bfx, 1.0 - bfx) * 0.12, min(bfy, 1.0 - bfy) * 0.085));
    brick *= 1.0 - 0.42 * mortar;
    vec3 slab = mix(c2, c0, 0.30);
    slab *= 0.80 + 0.24 * smoothstep(0.85, 0.92, y);
    vec3 chim = mix(brick, slab, step(0.85, y));
    colOut = mix(colOut, chim, step(dChim, dRoof));

    return vec4(inked(colOut, d), fillw(d, 0.5));
  }`,
});

/** Settling snow blanket on the same roof: creeps down the slopes, piles thick on the ridge and droops over the eaves. */
export const roofSnow = defineShape({
  name: 'roof-snow',
  about: 'A soft snow blanket growing down the roof slopes, piled thick along the ridge and hanging in rounded lips over the eaves.',
  params: { cover: 0, thick: 0.1, lump: 0.4, grain: 0 },
  glsl: `vec4 shape(vec2 uv) {
    vec2 q = uv * 1.4;
    float x = q.x;
    float y = q.y;
    float ax = abs(x);
    float cover = clamp(p_cover, 0.0, 1.0);
    float edgeY = 0.66 - 0.907 * ax;
    float n1 = vnoise(vec2(x * 6.3 + p_grain, 1.7));
    float n2 = vnoise(vec2(x * 13.0 - p_grain * 0.7, 6.1));
    float lump = (n1 - 0.5) + 0.4 * (n2 - 0.5);
    float th = p_thick * (0.30 + 0.70 * cover);
    float droop = 0.085 * cover * smoothstep(0.48, 0.96, ax);
    float front = mix(0.64, -0.30, cover) + p_lump * lump * 0.13 - droop;
    float sdBody = max(max(y - edgeY, front - y), ax - 1.02);

    vec2 p = vec2(ax, y);
    vec2 a = vec2(0.0, 0.66);
    vec2 ab = vec2(0.97, -0.88);
    float t = clamp(dot(p - a, ab) / dot(ab, ab), 0.0, 1.0);
    float dist = length(p - (a + ab * t));
    float prof = 0.62 + 0.55 * smoothstep(0.0, 0.55, t);
    float h = th * prof * (0.78 + 0.44 * (0.6 * n2 + 0.4 * n1));
    float sdOuter = max(dist - h, front - y);
    float sd = min(sdBody, sdOuter);

    float capH = p_thick * 0.8 * cover * (0.8 + 0.4 * n1);
    float capD = length(vec2(max(abs(x - 0.41) - 0.12, 0.0), abs(y - 0.92))) - capH;
    sd = min(sd, capD);

    float g = clamp((y - front) / 0.28, 0.0, 1.0);
    float sn = vnoise(vec2(x * 8.0 + p_grain * 1.3, y * 6.0 + 2.5));
    float k = clamp(g * 0.7 + sn * 0.45, 0.0, 1.0);
    vec3 col = mix(c2, c1, smoothstep(0.12, 0.42, k));
    col = mix(col, c0, smoothstep(0.46, 0.88, k));
    col *= 1.0 - 0.20 * p_lump * (1.0 - smoothstep(0.0, 0.05, y - front));
    return vec4(inked(col, sd), fillw(sd, 0.35));
  }`,
});
