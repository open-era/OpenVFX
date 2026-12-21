// Solid extruded bricks matching the kiln-face shader grid, so the 3D relief stays registered
// with the painted mortar, heat front and ash veins in every view.
export interface KilnBrickField {
  course: number;
  bond: number;
  gap: number;
  grain: number;
  salt: number;
  ash: number;
  /** How far the solid bricks sit inside the painted convex field (shader soft edge and noise margin). */
  inset: number;
}

export interface KilnBrickGeometry {
  kind: 'custom';
  positions: number[];
  indices: number[];
}

const f = Math.fround;

/** The shape library's hash21, rounded at each step as 32-bit GLSL floats are. */
function hash21(x: number, y: number): number {
  let px = f(f(x) * f(123.34));
  let py = f(f(y) * f(456.21));
  px = px - Math.floor(px);
  py = py - Math.floor(py);
  const ax = f(px + f(45.32));
  const ay = f(py + f(45.32));
  const dot = f(f(px * ax) + f(py * ay));
  px = px + dot;
  py = py + dot;
  px = px - Math.floor(px);
  py = py - Math.floor(py);
  const r = f(px * py);
  return r - Math.floor(r);
}

/** Clip a convex polygon against the half-plane a*x + b*y <= c. */
function clip(poly: number[][], a: number, b: number, c: number): number[][] {
  const out: number[][] = [];
  for (let i = 0; i < poly.length; i += 1) {
    const p = poly[i]!, q = poly[(i + 1) % poly.length]!;
    const dp = p[0]! * a + p[1]! * b - c;
    const dq = q[0]! * a + q[1]! * b - c;
    if (dp <= 0) out.push(p);
    if ((dp < 0 && dq > 0) || (dp > 0 && dq < 0)) {
      const t = dp / (dp - dq);
      out.push([p[0]! + (q[0]! - p[0]!) * t, p[1]! + (q[1]! - p[1]!) * t]);
    }
  }
  return out;
}

/** Drop repeated and collinear vertices so every fan triangle has area. */
function clean(poly: number[][]): number[][] {
  const out: number[][] = [];
  for (const p of poly) {
    const last = out[out.length - 1];
    if (!last || Math.hypot(p[0]! - last[0]!, p[1]! - last[1]!) > 1e-7) out.push(p);
  }
  if (out.length > 1) {
    const first = out[0]!, last = out[out.length - 1]!;
    if (Math.hypot(first[0]! - last[0]!, first[1]! - last[1]!) <= 1e-7) out.pop();
  }
  let res = out;
  let changed = true;
  while (changed && res.length > 3) {
    changed = false;
    const keep: number[][] = [];
    for (let i = 0; i < res.length; i += 1) {
      const a = res[(i + res.length - 1) % res.length]!, b = res[i]!, c = res[(i + 1) % res.length]!;
      const cross = (b[0]! - a[0]!) * (c[1]! - b[1]!) - (b[1]! - a[1]!) * (c[0]! - b[0]!);
      if (Math.abs(cross) > 1e-9) keep.push(b);
      else changed = true;
    }
    if (keep.length >= 3) res = keep;
    else changed = false;
  }
  return res;
}

/** Convex outline of the chamfered masonry field, inset by `inset`, in shader q coordinates. */
function framedField(x0: number, x1: number, y0: number, y1: number, inset: number): number[][] {
  let poly: number[][] = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]];
  const xm = 0.92 - inset;
  const ym = (0.92 - inset) / (0.92 / 0.69);
  poly = clip(poly, 1, 0, xm);
  poly = clip(poly, -1, 0, xm);
  poly = clip(poly, 0, 1, ym);
  poly = clip(poly, 0, -1, ym);
  // Chamfer lines matching kiln-face: 0.6288*|x| + 0.7775*|y| <= 0.825.
  const c = 0.825 - inset;
  for (const [sx, sy] of [[1, 1], [1, -1], [-1, 1], [-1, -1]] as const) poly = clip(poly, sx * 0.6288, sy * 0.7775, c);
  return clean(poly);
}

/** Signed area of a polygon in the q plane; positive when counterclockwise. */
function area(poly: number[][]): number {
  let s = 0;
  for (let i = 0; i < poly.length; i += 1) {
    const a = poly[i]!, b = poly[(i + 1) % poly.length]!;
    s += a[0]! * b[1]! - b[0]! * a[1]!;
  }
  return s / 2;
}

/** Push a triangle facing along (nx, ny, nz) with counterclockwise winding seen from outside; skip zero-area ones. */
function tri(p: number[], idx: number[], a: number[], b: number[], c: number[],
  nx: number, ny: number, nz: number): void {
  const ux = b[0]! - a[0]!, uy = b[1]! - a[1]!, uz = b[2]! - a[2]!;
  const vx = c[0]! - a[0]!, vy = c[1]! - a[1]!, vz = c[2]! - a[2]!;
  const cx = uy * vz - uz * vy, cy = uz * vx - ux * vz, cz = ux * vy - uy * vx;
  if (Math.hypot(cx, cy, cz) < 1e-12) return;
  const base = p.length / 3;
  for (const v of [a, b, c]) p.push(v[0]!, v[1]!, v[2]!);
  if (cx * nx + cy * ny + cz * nz < 0) idx.push(base, base + 2, base + 1);
  else idx.push(base, base + 1, base + 2);
}

/** A solid brick: a convex outline in q (right, up) extruded from away = 0 toward the viewer at away = -t. */
function prism(p: number[], idx: number[], outline: number[][], t: number): void {
  const poly: number[][] = outline.map(([x, y]) => [x!, y! / 0.76]);
  if (poly.length < 3) return;
  if (area(poly) < 0) poly.reverse();
  const n = poly.length;
  const front = (k: number): number[] => [poly[k]![0]!, -t, poly[k]![1]!];
  const back = (k: number): number[] => [poly[k]![0]!, 0, poly[k]![1]!];
  for (let i = 1; i < n - 1; i += 1) {
    tri(p, idx, front(0), front(i), front(i + 1), 0, -1, 0);
    tri(p, idx, back(0), back(i), back(i + 1), 0, 1, 0);
  }
  for (let i = 0; i < n; i += 1) {
    const a = poly[i]!, b = poly[(i + 1) % n]!;
    const dx = b[0]! - a[0]!, dz = b[1]! - a[1]!;
    const len = Math.hypot(dx, dz) || 1;
    // Outward normal of a counterclockwise edge in (right, up).
    const nx = dz / len, nz = -dx / len;
    tri(p, idx, front(i), front((i + 1) % n), back((i + 1) % n), nx, 0, nz);
    tri(p, idx, front(i), back((i + 1) % n), back(i), nx, 0, nz);
  }
}

/**
 * Every solid brick of the kiln patch in the shape's own uv coordinates (the same units the
 * kiln-face shader reads, before the layer's size multiplies them). Bricks stay inside the
 * convex painted field so the 2D silhouette of the solid matches the painted face.
 */
export function kilnBricks(o: KilnBrickField): KilnBrickGeometry {
  const C = o.course * 0.68;
  const B = o.bond;
  const ash = o.ash > 0.5;
  const positions: number[] = [];
  const indices: number[] = [];
  const keyY = 3.7 + o.salt * 0.31;
  const rows = Math.ceil(0.75 * C + 2);
  const cols = Math.ceil(C / B + 2);
  const ellipseLimit = 0.68;
  for (let row = -rows; row <= rows; row += 1) {
    const parity = ((row % 2) + 2) % 2;
    const shift = 0.5 * parity + 0.04 * (hash21(o.salt + row, keyY + row) - 0.5);
    const cy = row / C;
    for (let tx = -cols; tx <= cols; tx += 1) {
      const cx = (tx - shift) * B / C;
      const clay = hash21(tx + o.salt, row + keyY);
      const inset = ash ? o.gap * 2.2 : o.gap;
      const hx = (0.5 * B - inset) / C;
      const hy = (0.5 - inset) / C;
      const x0 = cx - hx, x1 = cx + hx, y0 = cy - hy, y1 = cy + hy;
      // The ash variant clips the whole field to one ellipse instead of the chamfered frame.
      const inAsh = Math.hypot(x0 * 0.95, y0 * 1.38) <= ellipseLimit && Math.hypot(x1 * 0.95, y0 * 1.38) <= ellipseLimit
        && Math.hypot(x1 * 0.95, y1 * 1.38) <= ellipseLimit && Math.hypot(x0 * 0.95, y1 * 1.38) <= ellipseLimit;
      const ok = ash ? inAsh : true;
      if (ok) {
        // A tiny per-brick inset keeps clipped corners off one shared line, so the flat hull stays strictly convex.
        const insetBrick = o.inset + 0.003 + 0.015 * hash21(tx * 0.37 + 5.1, row * 0.73 + 9.4);
        const outline = ash
          ? [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]
          : framedField(x0, x1, y0, y1, insetBrick);
        if (outline.length >= 3 && Math.abs(area(outline)) >= 0.00018) {
          const depth = hash21(tx * 1.7 + 11.3, row * 1.1 + 7.9);
          const t = ash ? 0.028 + 0.012 * depth : 0.055 + 0.02 * depth + (clay - 0.5) * 0.006;
          prism(positions, indices, outline, Math.max(0.02, t));
        }
      }
    }
  }
  return { kind: 'custom', positions, indices };
}
