import { defineShape } from '../core/index.ts';

// Shared clay surface for the slab and the pressed scallop panel: same coordinates, same pigment, same pores, so the
// panel melts into the slab with no seam. Lighting comes from the upper left.
const clayTone = `
float clayNoise(vec2 q, float salt) {
  return vnoise(q * 5.4 + PLAY * 12.0 + salt * 8.0) - 0.5;
}
float clayPores(vec2 q, float salt) {
  vec2 cell = q * vec2(21.0, 26.0) + salt * 13.0 + PLAY * 5.0;
  float fleck = hash21(floor(cell));
  vec2 pore = fract(cell) - 0.5;
  return fillw(length(pore) - 0.15, 0.11) * step(0.87, fleck);
}
vec3 claySurface(vec2 q, float h0, float hx, float hy, float shadeK, float grainK, float salt) {
  vec3 n = normalize(vec3(-hx * 0.62, -hy * 0.62, 1.0));
  float diff = dot(n, vec3(-0.461, 0.635, 0.620));
  float rough = clayNoise(q, salt);
  float light = 0.5 + 0.24 * q.y - 0.15 * q.x + (diff - 0.620) * 1.72 + 0.11 * rough;
  float ao = clamp(1.0 + h0 * 5.0, 0.38, 1.0);
  light = clamp(light * mix(1.0, ao, 0.72) * (1.0 - 0.58 * shadeK), 0.0, 1.0);
  vec3 mid = mix(c0, c2, 0.06 + 0.10 * rough);
  vec3 col = mix(c1 * 0.50, mid, smoothstep(0.07, 0.58, light));
  float hi = smoothstep(0.56, 1.0, light);
  col = mix(col, mix(c0, c2, 0.46), hi * 0.78);
  float lipHi = smoothstep(0.003, 0.022, h0) * clamp(0.32 + 0.68 * diff, 0.0, 1.0);
  col = mix(col, mix(c0, c2, 0.62), lipHi * 0.68);
  col = mix(col, c1 * 0.46, shadeK * 0.34);
  float gr = vnoise(q * 66.0 + PLAY * 9.0 + salt * 5.0) - 0.5;
  float pits = clayPores(q, salt);
  col *= 1.0 + grainK * (0.20 * gr - 0.26 * pits + 0.08 * rough);
  return col;
}
`;

// A soft rounded pillow of clay seen from above, with a rolled rim, a thick shaded side wall and fine pores.
export const scallopSlab = defineShape({
  name: 'scalloped-clay-slab',
  about: 'A soft rounded pillow of clay seen from above with a rolled rim, a shaded side wall and fine pores.',
  params: { thick: 0.085, grain: 1, salt: 0 },
  glsl: clayTone + `
float slabOutline(vec2 q, float wob) {
  float pv = pow(pow(abs(q.x) / 0.87, 3.2) + pow(abs(q.y) / 0.86, 3.2), 1.0 / 3.2);
  return (pv - 1.0 + wob) * 0.98;
}
vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, 0.022);
  q.x -= 0.06 * q.y;
  float rough = clayNoise(q, p_salt);
  float wob = 0.016 * rough + 0.007 * sin(5.6 * q.x + p_salt * 4.0) * sin(5.0 * q.y + 1.3);
  float top = slabOutline(q, wob);
  float side = slabOutline(q + vec2(0.0, p_thick), wob);
  float d = min(top, side);
  float lit = clamp(0.5 + 0.24 * q.y - 0.15 * q.x, 0.0, 1.0);
  vec3 face = claySurface(q, 0.0, 0.0, 0.0, 0.0, p_grain, p_salt);
  float roll = smoothstep(-0.13, 0.0, top);
  vec3 rimCol = mix(c1 * 0.54, c2, 0.14 + 0.84 * lit);
  vec3 colTop = mix(face, rimCol, roll * 0.82);
  float wallD = clamp(-side / max(p_thick * 0.96, 0.001), 0.0, 1.0);
  vec3 wall = c1 * mix(0.86, 0.42, wallD) * (0.70 + 0.30 * lit);
  vec3 col = mix(colTop, wall, smoothstep(-0.008, 0.006, top));
  return vec4(inked(col, d), fillw(d, 0.24));
}`,
});

// Staggered rows of scooped scallop indentations pressed into the clay, each ringed by a rolled lip. The rim of every
// scallop in the row above overhangs the bowl below it and throws a crescent cast shadow across it.
export const scallopField = defineShape({
  name: 'scalloped-clay-indentations',
  about: 'Rows of staggered scallop-shaped indentations pressed into clay, each a fluted bowl with a raised lip and a cast shadow.',
  params: {
    cols: 5,
    rows: 6,
    depth: 0.82,
    lip: 0.85,
    shadow: 0.85,
    flutes: 5,
    overlap: 0.6,
    press: 0,
    grain: 1,
    salt: 0,
  },
  glsl: clayTone + `
float tilePress(float rowF, float colF) {
  float rn = clamp(rowF / max(p_rows - 1.0, 1.0), 0.0, 1.0);
  float cn = clamp(colF / max(p_cols - 1.0, 1.0), 0.0, 1.0);
  float order = 0.65 * rn + 0.35 * cn;
  float local = clamp((p_press - order * 0.78) / 0.22, 0.0, 1.0);
  return local * local * (3.0 - 2.0 * local);
}
float scallopHeight(vec2 q) {
  float cols = max(p_cols, 1.0);
  float rows = max(p_rows, 1.0);
  float cs = 1.52 / cols;
  float rg = 1.52 / rows;
  float ax = cs * (0.50 + 0.10 * p_overlap);
  float ay = rg * (0.84 + 0.24 * p_overlap);
  float jb = floor((0.76 - q.y) / rg - 0.5);
  float best = 0.0;
  float bestRow = 1000.0;
  float bestRe2 = 1000.0;
  for (int r = 0; r < 3; r++) {
    float row = jb - 1.0 + float(r);
    float odd = fract(row * 0.5) * 2.0;
    float ucol = (q.x + 0.76) / cs - (0.5 + 0.5 * odd);
    float cbase = floor(ucol);
    for (int c = 0; c < 2; c++) {
      float col = cbase + float(c);
      vec2 centre = vec2(-0.76 + (col + 0.5 + 0.5 * odd) * cs, 0.76 - (row + 0.5) * rg);
      vec2 l = q - centre;
      vec2 lr = vec2(l.x / ax, l.y / ay);
      float re2 = dot(lr, lr);
      if (re2 < 1.0 && (row < bestRow || (row == bestRow && re2 < bestRe2))) {
        float pr = tilePress(row, col);
        bestRow = row;
        bestRe2 = re2;
        float jit = hash21(vec2(col + 3.0, row + 7.0) + vec2(p_salt * 17.0, p_salt * 11.0));
        float re = sqrt(re2);
        float dome = max(0.0, 1.0 - re2);
        float yf = l.y / ay;
        float asym = 0.72 + 0.28 * (0.5 + 0.5 * yf);
        float depthK = 0.105 * p_depth * (0.88 + 0.24 * jit) * pr;
        float h = -depthK * pow(dome, 1.25) * asym;
        vec2 hinge = vec2(l.x, ay * 0.88 - l.y);
        float ang = atan(hinge.x, max(hinge.y, 0.001));
        float rib = sin(p_flutes * ang * 1.9);
        h += depthK * 0.42 * rib * pow(dome, 0.95);
        float rim = smoothstep(0.76, 0.99, re);
        float lipK = 0.050 * p_lip * (0.85 + 0.30 * jit) * pr * pr;
        float low = 0.25 + 0.75 * (0.5 - 0.5 * yf);
        h += lipK * rim * low;
        best = h;
      }
    }
  }
  return best;
}
vec4 shape(vec2 uv) {
  vec2 q = uv + vec2(0.0, 0.022);
  q.x -= 0.06 * q.y;
  float rough = clayNoise(q, p_salt);
  float wob = 0.016 * rough + 0.007 * sin(5.6 * q.x + p_salt * 4.0) * sin(5.0 * q.y + 1.3);
  float pv = pow(pow(abs(q.x) / (0.87 * 0.88), 3.2) + pow(abs(q.y) / (0.86 * 0.88), 3.2), 1.0 / 3.2);
  float d = (pv - 1.0 + wob * 0.6) * 0.98;
  float h0 = scallopHeight(q);
  float e = 0.006;
  float hx = (scallopHeight(q + vec2(e, 0.0)) - h0) / e;
  float hy = (scallopHeight(q + vec2(0.0, e)) - h0) / e;
  hx = clamp(hx, -7.0, 7.0);
  hy = clamp(hy, -7.0, 7.0);
  vec2 l2 = normalize(vec2(-0.461, 0.635));
  float hs1 = scallopHeight(q + l2 * 0.048);
  float hs2 = scallopHeight(q + l2 * 0.10);
  float occ = max(hs1 - h0, hs2 - h0);
  float shadeK = clamp(smoothstep(0.006, 0.05, occ) * p_shadow, 0.0, 1.0);
  vec3 col = claySurface(q, h0, hx, hy, shadeK, p_grain, p_salt);
  return vec4(inked(col, d), fillw(d, 0.16));
}`,
});
