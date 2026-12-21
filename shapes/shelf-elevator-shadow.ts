import { defineShape } from '../core/index.ts';

const BOX = `
float sdBox2(vec2 p, vec2 b, float r) {
  vec2 q = abs(p) - b + r;
  return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r;
}
`;

export const shelfCast = defineShape({
  name: 'shelf-elevator-cast',
  about: 'The cast shadow of an open shelf rack lift: two upright posts, top and bottom beams and evenly spaced shelf boards.',
  params: { mode: 1, w: 1.02, h: 1.32, shelves: 3, board: 0.38, frame: 0.13, soft: 0.08, lean: 0.1 },
  glsl: `${BOX}
float rackDist(vec2 p) {
  float W = max(p_w, 0.15);
  float H = max(p_h, 0.15);
  float tp = clamp(W * p_frame, 0.015, W * 0.4);
  float N = max(2.0, min(5.0, floor(p_shelves + 0.5)));
  float r = min(0.045, tp * 0.32);
  float d = sdBox2(p - vec2(-W + tp * 0.5, 0.0), vec2(tp * 0.5, H), r);
  d = min(d, sdBox2(p - vec2(W - tp * 0.5, 0.0), vec2(tp * 0.5, H), r));
  d = min(d, sdBox2(p - vec2(0.0, H - tp * 0.5), vec2(W, tp * 0.5), r));
  d = min(d, sdBox2(p - vec2(0.0, -H + tp * 0.5), vec2(W, tp * 0.5), r));
  float inner = max(2.0 * H - 2.0 * tp, 0.04);
  float pitch = inner / (N + 1.0);
  float tb = max(0.12, min(0.9, p_board)) * pitch;
  float v = p.y + H - tp;
  float k = clamp(floor(v / pitch + 0.5), 1.0, N);
  float sy = v - k * pitch;
  vec2 b = vec2(abs(p.x) - (W - tp * 0.5), abs(sy) - tb * 0.5);
  float rs = min(0.035, tb * 0.28);
  b += rs;
  float ds = length(max(b, 0.0)) + min(max(b.x, b.y), 0.0) - rs;
  return min(d, ds);
}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  vec2 q = vec2(p.x - p.y * p_lean, p.y);
  if (p_mode < 0.5) {
    float s = max(p_soft, 0.0);
    float d = rackDist(q - vec2(s * 0.62, -s * 0.62)) - s * 0.48;
    vec3 col = mix(c1, c0, 0.42) * 0.64;
    return vec4(col, fillw(d, 0.42));
  }
  float d = rackDist(q);
  vec3 col = mix(c1, c0, 0.22) * 0.21;
  return vec4(col, fillw(d, 0.30));
}
`,
});

export const shaftWall = defineShape({
  name: 'shelf-elevator-shaft',
  about: 'A panelled hoistway wall behind the lift: joint strips, two steel guide rails and their bolt heads.',
  params: { railX: 1.41, railW: 0.1, seams: 2, rows: 3, boltGap: 0.95 },
  glsl: `${BOX}
vec4 shape(vec2 uv) {
  vec2 p = uv * SIZE;
  vec2 ext = SIZE * 0.96;
  float pxU = PIXEL * max(ext.y, 1e-3);
  float wpx = step(0.5, PIXEL);
  float aa = max(fwidth(p.x), fwidth(p.y)) * 0.75 + 0.0005;
  float rEdge = min(ext.x, ext.y) * 0.035;
  float dWall = sdBox2(p, ext, rEdge);

  float xN = clamp(p.x / max(ext.x, 1e-3), -1.0, 1.0);
  float yN = clamp(p.y / max(ext.y, 1e-3), -1.0, 1.0);
  float lit = clamp(0.5 + 0.42 * yN - 0.10 * xN, 0.0, 1.0);
  float wear = (vnoise(p * vec2(1.7, 0.85) + 4.0) - 0.5) * 0.10;
  wear *= 1.0 - 0.6 * wpx;
  lit = clamp(lit + wear, 0.0, 1.0);
  vec3 col = mix(c1, c0, smoothstep(0.08, 0.88, lit));

  // Panel joints: accent trim strips with a dark crease below and to the right.
  float sc = max(1.0, floor(p_seams + 0.5));
  float ux = (xN * 0.5 + 0.5) * sc;
  float dxSeam = abs(fract(ux + 0.5) - 0.5) * (2.0 * ext.x / sc);
  float seamOpen = step(0.5, ux) * step(ux, sc - 0.5);
  float rc = max(1.0, floor(p_rows + 0.5));
  float uy = (yN * 0.5 + 0.5) * rc;
  float dyRow = abs(fract(uy + 0.5) - 0.5) * (2.0 * ext.y / rc);
  float rowOpen = step(0.5, uy) * step(uy, rc - 0.5);
  float jh = max(0.05, 1.4 * pxU);
  float seam = (1.0 - smoothstep(jh, jh + aa * 1.6, dxSeam)) * seamOpen;
  float row = (1.0 - smoothstep(jh * 0.85, jh * 0.85 + aa * 1.6, dyRow)) * rowOpen;
  float joint = max(seam, row);
  float crease = max(
    (1.0 - smoothstep(jh * 0.6, jh * 1.5 + aa * 2.0, dxSeam - jh * 0.9)) * seamOpen,
    (1.0 - smoothstep(jh * 0.6, jh * 1.5 + aa * 2.0, dyRow - jh * 0.9)) * rowOpen);
  col = mix(col, mix(c1, c0, 0.12) * 0.40, crease * (1.0 - joint) * 0.55);
  col = mix(col, mix(c2, c0, 0.20) * 0.88, joint * 0.92);

  // Two steel guide rails with a contact shadow on the wall beside them.
  float railX = p_railX;
  float railHalf = max(p_railW * 0.5, 0.02);
  float railY = ext.y * 0.955;
  float ax = abs(p.x);
  float dRail = max(abs(ax - railX) - railHalf, abs(p.y) - railY);
  float railMask = 1.0 - smoothstep(-aa, aa, dRail);
  float sx = (p.x < 0.0 ? -1.0 : 1.0) * (ax - railX) / railHalf;
  float rl = clamp(0.5 - 0.5 * sx, 0.0, 1.0);
  vec3 railCol = mix(mix(c2, c1, 0.26) * 0.70, mix(c2, c0, 0.34), rl) * (0.78 + 0.30 * rl);
  float shX = railHalf * 0.62;
  float shY = -railHalf * 0.42;
  float dRailSh = max(abs(abs(p.x - shX) - railX) - railHalf * 1.12, abs(p.y - shY) - railY);
  float contact = (1.0 - smoothstep(-aa, railHalf * 0.75, dRailSh)) * (1.0 - railMask);
  col *= 1.0 - 0.34 * contact;
  col = mix(col, railCol, railMask);

  // Bolt heads spaced along both rails.
  float gap = max(p_boltGap, 0.25);
  float by = (fract((p.y + ext.y) / gap + 0.5) - 0.5) * gap;
  float br = max(railHalf * 0.42, 0.8 * pxU);
  float dBolt = length(vec2(ax - railX, by)) - br;
  float bolt = (1.0 - smoothstep(-aa, aa, dBolt)) * railMask;
  float ring = (1.0 - smoothstep(-aa, aa, abs(dBolt + br * 0.36) - br * 0.18)) * railMask;
  col = mix(col, mix(c1, c0, 0.1) * 0.5, ring * 0.7);
  col = mix(col, mix(c2, c0, 0.62) * 1.05, bolt);

  // Bevel light along the top-left edge of the wall panel.
  float rim = (1.0 - smoothstep(0.0, max(0.1, 2.2 * pxU), dWall + 0.1)) * clamp(0.5 + 0.5 * (yN * 0.8 - xN * 0.6), 0.0, 1.0);
  col = mix(col, mix(c0, c2, 0.55), rim * 0.34);

  return vec4(inked(col, dWall), fillw(dWall, 0.5));
}
`,
});
