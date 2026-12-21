import { defineShape } from '../core/define.ts';

type Vec3 = readonly [number, number, number];

/** Build the 3D faceted vertices of a brilliant cut in [right, away, up] axes. */
export function jewelGeometry(table: number, seam: number) {
  const r = 0.90;
  const d = Math.sqrt(Math.max(0.08, r * r - seam * seam));
  const dt = Math.min(d * 0.78, table * 0.96);
  const ty = Math.min(dt * 0.52, table * 0.42);
  const zLift = 0.91;
  const zTop = 0.64 + zLift, zUp = 0.215 + zLift, zLo = 0.185 + zLift, zMid = -0.3425 + zLift, zTip = -0.87 + zLift;
  // Counterclockwise around +up: right, front-right, front-left, left, back-left, back-right.
  const gxy: readonly [number, number][] = [
    [r, 0], [seam, -d], [-seam, -d], [-r, 0], [-seam, d], [seam, d],
  ];
  // Table corners rotated half a sector: front peak sits at x = 0 above the front girdle edge.
  const txy: readonly [number, number][] = [
    [table, -ty], [0, -dt], [-table, -ty], [-table, ty], [0, dt], [table, ty],
  ];
  const gUp: Vec3[] = gxy.map(([x, y]) => [x, y, zUp]);
  const gLo: Vec3[] = gxy.map(([x, y]) => [x, y, zLo]);
  const tbl: Vec3[] = txy.map(([x, y]) => [x, y, zTop]);
  const mid: Vec3[] = gxy.map(([x, y], i) => {
    const [nx, ny] = gxy[(i + 1) % 6]!;
    return [(x + nx) * 0.28, (y + ny) * 0.28, zMid];
  });
  const topCenter: Vec3 = [0, 0, zTop];
  const girdleCenter: Vec3 = [0, 0, zLo];
  const tip: Vec3 = [0, 0, zTip];

  const buildPart = (verts: Vec3[], center: Vec3, addFaces: (tri: (a: number, b: number, c: number) => void) => void) => {
    const positions: number[] = [];
    const indices: number[] = [];
    for (const v of verts) positions.push(v[0], v[1], v[2]);
    const tri = (ia: number, ib: number, ic: number) => {
      const a = verts[ia]!, b = verts[ib]!, c = verts[ic]!;
      const e1x = b[0] - a[0], e1y = b[1] - a[1], e1z = b[2] - a[2];
      const e2x = c[0] - a[0], e2y = c[1] - a[1], e2z = c[2] - a[2];
      const nx = e1y * e2z - e1z * e2y;
      const ny = e1z * e2x - e1x * e2z;
      const nz = e1x * e2y - e1y * e2x;
      const ox = (a[0] + b[0] + c[0]) / 3 - center[0];
      const oy = (a[1] + b[1] + c[1]) / 3 - center[1];
      const oz = (a[2] + b[2] + c[2]) / 3 - center[2];
      if (nx * ox + ny * oy + nz * oz < 0) indices.push(ia, ic, ib);
      else indices.push(ia, ib, ic);
    };
    addFaces(tri);
    return { kind: 'custom' as const, positions, indices };
  };

  // Crown + girdle band (indices: gUp 0..5, gLo 6..11, tbl 12..17, topCenter 18, girdleCenter 19).
  const crown = buildPart([...gUp, ...gLo, ...tbl, topCenter, girdleCenter], [0, 0, 0.36 + zLift], (tri) => {
    for (let i = 0; i < 6; i++) {
      const j = (i + 1) % 6;
      tri(18, 12 + i, 12 + j);      // table top
      tri(i, j, 12 + i);            // crown upward triangle
      tri(12 + i, j, 12 + j);       // crown downward triangle
      tri(6 + i, 6 + j, j);         // girdle band
      tri(6 + i, j, i);
      tri(19, 6 + j, 6 + i);        // closed bottom face at girdle
    }
  });

  // Pavilion split cleanly at x = 0 into left and right halves so primary/secondary/accent each hold a real share.
  const frontMid: Vec3 = [0, -d, zLo];
  const backMid: Vec3 = [0, d, zLo];
  const pavilionRight = buildPart(
    [gLo[5]!, gLo[0]!, gLo[1]!, frontMid, backMid, mid[5]!, mid[0]!, mid[1]!, mid[4]!, girdleCenter, tip],
    [0.25, 0, -0.22 + zLift],
    (tri) => {
      tri(9, 4, 0); tri(9, 0, 1); tri(9, 1, 2); tri(9, 2, 3);  // top cap
      tri(0, 1, 5); tri(0, 5, 10); tri(1, 10, 5);               // sector 5
      tri(1, 2, 6); tri(1, 6, 10); tri(2, 10, 6);               // sector 0
      tri(2, 3, 7); tri(2, 7, 10);                              // half-sector 1R
      tri(4, 0, 8); tri(0, 10, 8);                              // half-sector 4R
      tri(9, 3, 7); tri(9, 7, 10); tri(9, 10, 8); tri(9, 8, 4); // split wall at x = 0
    },
  );
  const pavilionLeft = buildPart(
    [gLo[2]!, gLo[3]!, gLo[4]!, backMid, frontMid, mid[2]!, mid[3]!, mid[4]!, mid[1]!, girdleCenter, tip],
    [-0.25, 0, -0.22 + zLift],
    (tri) => {
      tri(9, 4, 0); tri(9, 0, 1); tri(9, 1, 2); tri(9, 2, 3);  // top cap
      tri(0, 1, 5); tri(0, 5, 10); tri(1, 10, 5);               // sector 2
      tri(1, 2, 6); tri(1, 6, 10); tri(2, 10, 6);               // sector 3
      tri(2, 3, 7); tri(2, 7, 10);                              // half-sector 4L
      tri(4, 0, 8); tri(0, 10, 8);                              // half-sector 1L
      tri(9, 3, 7); tri(9, 7, 10); tri(9, 10, 8); tri(9, 8, 4); // split wall at x = 0
    },
  );

  // Convert a mesh vertex [right, away, up] to slightly lifted ribbon/shape axes [right, up, toward].
  const onEdge = ([x, y, z]: Vec3, lift = 1.035): Vec3 => {
    const oy = 0.08 + zLift;
    const rx = x, ry = z, rz = -y;
    const dy = ry - oy;
    const len = Math.hypot(rx, dy, rz) || 1;
    const pad = (lift - 1) * 0.9;
    return [rx + (rx / len) * pad, ry + (dy / len) * pad, rz + (rz / len) * pad];
  };

  return {
    crown,
    pavilionLeft,
    pavilionRight,
    lift: zLift,
    // Named ridge vertices in ribbon/shape [right, up, toward] coordinates.
    right: onEdge([r, 0, 0.20 + zLift]),
    left: onEdge([-r, 0, 0.20 + zLift]),
    r: onEdge([seam, -d, 0.20 + zLift]),
    l: onEdge([-seam, -d, 0.20 + zLift]),
    br: onEdge([seam, d, 0.20 + zLift]),
    bl: onEdge([-seam, d, 0.20 + zLift]),
    b: onEdge([table, -ty, zTop]),
    top: onEdge([0, -dt, zTop]),
    a: onEdge([-table, -ty, zTop]),
    ba: onEdge([-table, ty, zTop]),
    btop: onEdge([0, dt, zTop]),
    bb: onEdge([table, ty, zTop]),
    tip: onEdge(tip),
  };
}

/** A brilliant cut seen from the side. The girdle joins the crown to the pointed pavilion. */
export const cutJewel = defineShape({
  name: 'crawl-cut-jewel',
  about: 'Triangular crown and pavilion facets with a narrow polished girdle.',
  params: { table: 0.54, seam: 0.36, light: 0 },
  glsl: `vec4 shape(vec2 uv) {
  float x = abs(uv.x);
  float y = uv.y;
  float h = clamp((y - 0.20) / 0.44, 0.0, 1.0);
  float t = clamp((y + 0.87) / 1.07, 0.0, 1.0);
  float crown = (x - 0.90) * 0.44 + (y - 0.20) * (0.90 - p_table);
  float d = max(y - 0.64, max(crown / length(vec2(0.44, 0.90 - p_table)), (x * 1.07 - (y + 0.87) * 0.90) / 1.398));
  float side = step(0.0, uv.x);
  float lower = p_seam * t;
  float inner = p_seam * (1.0 - h);
  float outer = inner + p_table * h;
  vec3 col;
  if (y > 0.20) {
    col = mix(c0, c1, 0.24 + 0.22 * h);
    if (x > inner) col = mix(c0, c2, 0.19 + 0.48 * side);
    if (x > outer) col = mix(c1, c0, 0.20 + 0.48 * side);
    col *= 0.64 + 0.32 * h;
    col = mix(col, c0, 0.72 * stroke(min(abs(x - inner), abs(x - outer)), 0.014));
  } else {
    col = mix(c1, c0, 0.18 + 0.21 * t);
    if (x > lower) col = mix(c1, c2, 0.64 - 0.53 * side);
    if (x > mix(lower, 0.90 * t, t)) col = mix(c0, c1, 0.16 + 0.54 * side);
    if (x < p_seam * min(t, 1.0 - t)) col = mix(c1, c0, 0.55 + 0.25 * side);
    col *= 0.31 + 0.43 * t;
    col = mix(col, c0, 0.58 * stroke(x - lower, 0.014));
  }
  col = mix(col, c0, 0.72 * stroke(y - 0.20, 0.025));
  col = mix(col, c2, 0.64 * stroke(d + 0.036, 0.023));
  float glint = max(0.0, 1.0 - abs(uv.x - 0.32 * y - p_light) * 5.5);
  col = mix(col, c0, glint * glint * (0.15 + 0.35 * h));
  return vec4(inked(col, d), fillw(d, 0.12));
}`,
});

export const jewelSpark = defineShape({
  name: 'crawl-jewel-spark',
  about: 'Four tapered rays around a white-hot point with a coloured shoulder.',
  params: { pinch: 0.17 },
  glsl: `vec4 shape(vec2 uv) {
  vec2 q = abs(uv);
  float a = max(q.x, q.y);
  float b = min(q.x, q.y);
  float d = max(a - 0.92, b - p_pinch * pow(max(0.0, 1.0 - a / 0.92), 2.0));
  d = min(d, length(q) - 0.21);
  vec3 col = mix(c1, c0, smoothstep(0.065, 0.22, a));
  float mist = 0.48 * EDGE * halo(length(q), 0.88);
  return vec4(inked(col, 1.8 * d), max(fillw(d, 0.12), mist));
}`,
});
