/** Local geometry helpers for the wobbling shell: a fluted scallop half-shell and its oval water surface. */

type Ring = readonly [radius: number, height: number];

function solid(positions: number[], indices: number[]) {
  // Smooth vertex normals from the accumulated face normals.
  const normals = new Array<number>(positions.length).fill(0);
  for (let t = 0; t < indices.length; t += 3) {
    const ia = indices[t]!, ib = indices[t + 1]!, ic = indices[t + 2]!;
    const ax = positions[ia * 3]!, ay = positions[ia * 3 + 1]!, az = positions[ia * 3 + 2]!;
    const bx = positions[ib * 3]!, by = positions[ib * 3 + 1]!, bz = positions[ib * 3 + 2]!;
    const cx = positions[ic * 3]!, cy = positions[ic * 3 + 1]!, cz = positions[ic * 3 + 2]!;
    const ux = bx - ax, uy = by - ay, uz = bz - az;
    const vx = cx - ax, vy = cy - ay, vz = cz - az;
    const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
    for (const idx of [ia, ib, ic]) {
      const k = idx * 3;
      normals[k] = (normals[k] ?? 0) + nx;
      normals[k + 1] = (normals[k + 1] ?? 0) + ny;
      normals[k + 2] = (normals[k + 2] ?? 0) + nz;
    }
  }
  for (let i = 0; i < normals.length; i += 3) {
    const x = normals[i]!, y = normals[i + 1]!, z = normals[i + 2]!;
    const d = Math.hypot(x, y, z) || 1;
    normals[i] = x / d;
    normals[i + 1] = y / d;
    normals[i + 2] = z / d;
  }
  return { positions, indices, normals };
}

/** Stitch a closed solid of revolution from rings between a bottom and top centre point. */
function revolve(
  cols: number,
  rings: readonly Ring[],
  bottomH: number,
  topH: number,
  point: (r: number, theta: number, h: number) => [number, number],
) {
  const positions: number[] = [0, 0, bottomH];
  const grid: number[][] = [];
  for (const [r, h] of rings) {
    const row: number[] = [];
    for (let i = 0; i < cols; i++) {
      const [x, y] = point(r, (i / cols) * Math.PI * 2, h);
      row.push(positions.length / 3);
      positions.push(x, y, h);
    }
    grid.push(row);
  }
  const top = positions.length / 3;
  positions.push(0, 0, topH);
  const indices: number[] = [];
  const add = (a: number, b: number, c: number) => indices.push(a, b, c);
  const first = grid[0]!;
  for (let i = 0; i < cols; i++) add(0, first[(i + 1) % cols]!, first[i]!);
  for (let j = 0; j < grid.length - 1; j++) {
    const a = grid[j]!;
    const b = grid[j + 1]!;
    for (let i = 0; i < cols; i++) {
      const n = (i + 1) % cols;
      add(a[i]!, a[n]!, b[n]!);
      add(a[i]!, b[n]!, b[i]!);
    }
  }
  const last = grid[grid.length - 1]!;
  for (let i = 0; i < cols; i++) add(top, last[i]!, last[(i + 1) % cols]!);
  return solid(positions, indices);
}

/** A fluted, slightly oval scallop half-shell bowl in local units (radius about 0.95, height 0.78). */
export function scallopShell(flutes: number, turn: number) {
  const k = Math.round(flutes);
  // [radius, height, flute weight] from the rounded base up the outer wall, over the lip and into the dish.
  const rings: readonly (readonly [number, number, number])[] = [
    [0.14, 0.005, 0],
    [0.32, 0.020, 0.05],
    [0.50, 0.070, 0.22],
    [0.68, 0.155, 0.52],
    [0.82, 0.275, 0.82],
    [0.91, 0.425, 1],
    [0.95, 0.575, 1],
    [0.93, 0.685, 0.98],
    [0.86, 0.755, 0.86],
    [0.74, 0.785, 0.58],
    [0.60, 0.775, 0.30],
    [0.50, 0.745, 0.08],
    [0.42, 0.700, 0],
  ];
  const cols = 30;
  const positions: number[] = [0, 0, 0.045];
  const grid: number[][] = [];
  for (const [r, h, w] of rings) {
    const row: number[] = [];
    for (let i = 0; i < cols; i++) {
      const theta = (i / cols) * Math.PI * 2 + turn;
      const wave = Math.cos(k * theta);
      const rr = r * (1 + 0.085 * w * wave);
      const hh = h + 0.03 * w * wave + 0.034 * Math.sin(theta) * (h / 0.78);
      row.push(positions.length / 3);
      positions.push(rr * Math.cos(theta), rr * Math.sin(theta) * 0.86, hh);
    }
    grid.push(row);
  }
  const top = positions.length / 3;
  positions.push(0, 0, 0.67);
  const indices: number[] = [];
  const add = (a: number, b: number, c: number) => indices.push(a, b, c);
  const first = grid[0]!;
  for (let i = 0; i < cols; i++) add(0, first[(i + 1) % cols]!, first[i]!);
  for (let j = 0; j < grid.length - 1; j++) {
    const a = grid[j]!;
    const b = grid[j + 1]!;
    for (let i = 0; i < cols; i++) {
      const n = (i + 1) % cols;
      add(a[i]!, a[n]!, b[n]!);
      add(a[i]!, b[n]!, b[i]!);
    }
  }
  const last = grid[grid.length - 1]!;
  for (let i = 0; i < cols; i++) add(top, last[i]!, last[(i + 1) % cols]!);
  return solid(positions, indices);
}

/** A shallow oval water disc with a raised rim (local radius 1, height about 0.07). */
export function ovalWater(depth: number) {
  return { kind: 'custom' as const, ...revolve(
    24,
    [[1, 0.012], [1, 0.060]],
    0,
    0.072,
    (r, theta) => [r * Math.cos(theta), r * Math.sin(theta) * depth],
  ) };
}
