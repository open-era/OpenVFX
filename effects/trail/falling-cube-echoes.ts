import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { fallingCube } from '../../shapes/falling-cube-echoes.ts';

// Flat 2D hosts draw solid cutouts with a 30° ground tilt: local z is foreshortened by cos(30°) and a mesh's
// height offset projects 0.5·away + 0.866·height. The block's real 3D path drops in height while drifting toward
// the viewer by DPT = 2·(1 - cos 30°) of that height, which projects to exactly the drawn 2D fall; the solid's
// z axis is stretched by TILT so its 2D silhouette keeps the drawn block's full height.
const TILT = 1 / Math.sqrt(0.75);
const DPT = 2 * (1 - Math.sqrt(0.75));
const HALF_W = 0.76;
const SIDE_H = 0.45;
const DEPTH_HALF = 0.85;

type CubeGeometry = { kind: 'custom'; positions: number[]; indices: number[] };

// A chamfered cube turned corner-on and pitched so its front silhouette is the drawn three-face block: vertical
// sides at ±HALF_W spanning ±SIDE_H and top/bottom peaks at ±(SIDE_H + pitch). Cached per look so the solid and
// its silhouette stay one immutable object.
const solids = new Map<number, CubeGeometry>();
function cubeSolid(pitch: number, rim: number): CubeGeometry {
  const pk = Math.round(pitch * 100);
  const rk = Math.round(rim * 1000);
  const key = pk * 10000 + rk;
  const cached = solids.get(key);
  if (cached) return cached;
  const cp = pk / 100, cr = rk / 1000;
  const d = Math.min(0.3, 1.15 * cr);
  const q = 1 - 2 * d;
  // A unit cube whose 8 corners are truncated at d along each edge.
  const faces: [number, number, number][][] = [];
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    faces.push([[sx * q, sy, sz], [sx, sy * q, sz], [sx, sy, sz * q]]);
  }
  for (const [a, b, c] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]] as const) {
    for (const s of [-1, 1]) {
      const ring: [number, number, number][] = [];
      for (const [bs, cs] of [[1, 1], [-1, 1], [-1, -1], [1, -1]] as const) {
        const pB: [number, number, number] = [0, 0, 0]; pB[a] = s; pB[b] = bs; pB[c] = cs; pB[b] = bs * q;
        const pC: [number, number, number] = [0, 0, 0]; pC[a] = s; pC[b] = bs; pC[c] = cs; pC[c] = cs * q;
        ring.push(pB, pC);
      }
      faces.push(ring);
    }
  }
  // Yaw 45° about the up axis, then pitch about the right axis.
  const turn = (p: [number, number, number], phi: number): [number, number, number] => {
    const x1 = (p[0] - p[1]) * Math.SQRT1_2, y1 = (p[0] + p[1]) * Math.SQRT1_2;
    const c = Math.cos(phi), s = Math.sin(phi);
    return [x1, y1 * c - p[2] * s, y1 * s + p[2] * c];
  };
  let lo = 0.15, hi = 1.1;
  for (let it = 0; it < 44; it++) {
    const mid = (lo + hi) / 2;
    let xm = 0, zm = 0, zEdge = 0;
    for (const f of faces) for (const p of f) {
      const r = turn(p, mid);
      xm = Math.max(xm, Math.abs(r[0]));
      zm = Math.max(zm, Math.abs(r[2]));
    }
    for (const f of faces) for (const p of f) {
      const r = turn(p, mid);
      if (Math.abs(r[0]) > xm - 1e-9) zEdge = Math.max(zEdge, Math.abs(r[2]));
    }
    const vh = zEdge * ((SIDE_H + cp) / zm);
    if (vh > SIDE_H) lo = mid; else hi = mid;
  }
  const phi = (lo + hi) / 2;
  let xm = 0, ym = 0, zm = 0;
  for (const f of faces) for (const p of f) {
    const r = turn(p, phi);
    xm = Math.max(xm, Math.abs(r[0]));
    ym = Math.max(ym, Math.abs(r[1]));
    zm = Math.max(zm, Math.abs(r[2]));
  }
  const sx = HALF_W / xm, sy = DEPTH_HALF / ym, sz = (SIDE_H + cp) / zm;
  const positions: number[] = [];
  const indices: number[] = [];
  const at = new Map<string, number>();
  const vert = (p: [number, number, number]): number => {
    const r = turn(p, phi);
    const v: [number, number, number] = [r[0] * sx, r[1] * sy, r[2] * sz * TILT];
    const k = `${v[0].toFixed(4)},${v[1].toFixed(4)},${v[2].toFixed(4)}`;
    let i = at.get(k);
    if (i === undefined) {
      i = positions.length / 3;
      positions.push(v[0], v[1], v[2]);
      at.set(k, i);
    }
    return i;
  };
  for (const face of faces) {
    const ids = face.map(p => vert([p[0], p[1], p[2]]));
    for (let i = 1; i < ids.length - 1; i++) {
      const a = ids[0]!, b = ids[i]!, c = ids[i + 1]!;
      const ax = positions[a * 3]!, ay = positions[a * 3 + 1]!, az = positions[a * 3 + 2]!;
      const bx = positions[b * 3]!, by = positions[b * 3 + 1]!, bz = positions[b * 3 + 2]!;
      const cx = positions[c * 3]!, cy = positions[c * 3 + 1]!, cz = positions[c * 3 + 2]!;
      const ux = bx - ax, uy = by - ay, uz = bz - az;
      const wx = cx - ax, wy = cy - ay, wz = cz - az;
      const nx = uy * wz - uz * wy, ny = uz * wx - ux * wz, nz = ux * wy - uy * wx;
      const out = nx * (ax + bx + cx) + ny * (ay + by + cy) + nz * (az + bz + cz);
      if (out < 0) indices.push(a, c, b); else indices.push(a, b, c);
    }
  }
  const solid: CubeGeometry = { kind: 'custom', positions, indices };
  solids.set(key, solid);
  return solid;
}

export default defineEffect({
  id: 'trail.falling-cube-echoes',
  title: 'Fading afterimages of falling cubes',
  category: 'trail',
  use: 'Play midway down a block drop to leave fading cube silhouettes suspended above the falling pieces.',
  find: {
    en: ['fading afterimages of falling cubes', 'descending voxel trail', 'falling blocks with ghost copies', 'cube drop echoes'],
    zh: ['下落方块的渐隐残影', '立方体坠落拖影', '方块下坠', '体素幻影'],
  },
  events: ['item.drop'],
  timing: 'once', duration: 1.65, extent: 3.35, extentMax: 3.95,
  kind: 'echo', objects: ['cubes'], elemental: true,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of blocks dropping in staggered lanes.' },
    radius: { default: 0.54, min: 0.39, max: 0.65, about: 'Half-size of the largest block in units.' },
    spread: { default: 1.35, min: 1.08, max: 1.78, about: 'Distance from the centre to either outer lane.' },
    distance: { default: 3.68, min: 2.85, max: 4.4, about: 'Drop distance at normal gravity in units.' },
    copies: { default: 4, min: 2, max: 5, about: 'Impressions left along each descent.' },
    linger: { default: 0.56, min: 0.38, max: 0.62, about: 'Seconds for an impression to lose its faces and disappear.' },
    tumble: { default: 0.62, min: 0.12, max: 1.55, about: 'Roll angle during the fall in radians.' },
    rim: { default: 0.082, min: 0.05, max: 0.14, about: 'Width of the bevel and ghost edges relative to block size.' },
  },
  variants: {
    twins: { about: 'Two heavy gold blocks leave broad, widely spaced prints.', colors: ['#ffa337', '#c63a41', '#ffeb91'], params: { count: 2, copies: 2, radius: 0.65, spread: 1.08, rim: 0.135 }, speed: 0.8 },
    shower: { about: 'Four small blocks tumble rapidly across a wide lane.', params: { count: 4, radius: 0.4, spread: 1.77, tumble: 1.53, linger: 0.41 }, speed: 1.3 },
    phantom: { about: 'Slow purple blocks leave closely packed, fine blue cages in the air.', colors: ['#aa75ff', '#5351c7', '#75eaff'], params: { copies: 5, tumble: 0.13, rim: 0.055, linger: 0.62, distance: 3.2 }, speed: 0.72 },
  },
  build(fx) {
    const { count, radius, spread, distance, copies, linger, tumble, rim } = fx.p as Record<
      'count' | 'radius' | 'spread' | 'distance' | 'copies' | 'linger' | 'tumble' | 'rim', number>;
    const calm = fx.reduced;
    const flat = fx.look.solid > 0;
    const scale = Math.sqrt(fx.intensity);
    const lanes = Math.round(count);
    const prints = calm ? 2 : Math.round(copies);
    const { gravity, wind, lift, floor } = fx.look;
    // The original per-lane draws come first so every lane keeps the same flight, drift, tilt and spin it had.
    const laneData: { lane: number; depth: number; flight: number; tilt: number; spin: number; drift: number; pitch: number }[] = [];
    for (let i = 0; i < lanes; i++) {
      const lane = 2 * i / (lanes - 1) - 1;
      laneData.push({
        lane,
        depth: 1 - 0.17 * Math.abs(lane) + fx.rand.range(-0.035, 0.035),
        flight: fx.rand.range(0.77, 0.89),
        tilt: fx.rand.range(-0.24, 0.24),
        spin: (i % 2 ? -1 : 1) * tumble * fx.rand.range(0.8, 1.15),
        drift: fx.rand.range(-0.17, 0.17),
        pitch: fx.rand.range(0.32, 0.43),
      });
    }
    for (let i = 0; i < lanes; i++) {
      const { lane, depth, flight, tilt, spin, drift, pitch } = laneData[i]!;
      const size = radius * scale * depth;
      const start = (i + Math.floor(lanes / 2)) % lanes * 0.18 / (lanes - 1);
      // Depth through space: the fall itself drifts toward the viewer, outer (smaller) lanes stay a little
      // further back, and each lane's impressions step along depth so the trail bends through the scene.
      const zLane = fx.rand.range(-0.28, 0.28) - 0.22 * Math.abs(lane);
      const zTrail = fx.rand.range(-0.8, 0.8);
      const yawSpin = (i % 2 ? -1 : 1) * (1.05 + 1.8 * tumble) * fx.rand.range(0.85, 1.15);
      const solid = cubeSolid(pitch, rim);
      const rimLight = 0.4 + 2.4 * rim;
      const sd = scale * distance;
      const X0 = scale * lane * spread;
      const Lx = scale * drift / flight;
      const C_y = -sd * gravity / (flight * flight) + lift / 2;
      const hasGravity = Math.abs(gravity) > 1e-6;
      const gravitySpec = hasGravity ? -2 * C_y / gravity : 0;
      const gravityMesh = hasGravity ? 2 * C_y : 0;
      const liftSpec = hasGravity ? 0 : lift * flight / 2;
      const windMesh = gravityMesh !== 0 || liftSpec !== 0 ? wind : 0;
      // The block's 3D path over age (seconds since its start): x drifts sideways, height follows the drawn fall
      // and away (depth) follows height toward the viewer so the 2D projection equals the drawn 2D fall exactly.
      const pathX = (a: number) => X0 + Lx * a + wind * a * a / 2;
      const pathY = (a: number) => 0.5 * sd + C_y * a * a;
      const pathAway = (a: number) => DPT * pathY(a);
      // Radial launch origin offset: keeps the ground-plane polar angle small and stable for every lane.
      const ox = -2.5 * scale;
      const angleAt = (a: number) => Math.atan2(pathAway(a), pathX(a) - ox - windMesh * a * a / 2);
      // Both the rolling blocks and the stationary exposures sample one ballistic path.
      const place = (t: number): [number, number] => {
        const seconds = t * flight;
        const x = scale * (lane * spread + drift * t) + wind * seconds ** 2 / 2;
        const y = sd * (0.5 - gravity * t * t) + lift * seconds ** 2 / 2;
        return [x, floor ? Math.max(floor.y, y) : y];
      };
      const turn = (t: number) => tilt + spin * (t - 0.45);
      for (let j = 0; j < prints; j++) {
        // Equal distances keep the first impressions from piling up at the apex.
        const t = Math.sqrt((j + 0.08) / prints);
        const [ex, ey] = place(t);
        const name = j < prints / 2 ? 'upperEchoes' : 'lowerEchoes';
        // The drawn plate stands upright in space on the block's path, stepped along depth through the trail.
        const zToward = -DPT * ey + scale * (zLane + zTrail * (t - 0.5));
        fx.shape(fallingCube, {
          name, at: start + (calm ? 0 : flight * t), dur: calm ? 1.16 : linger,
          pos: [ex, ey, zToward], facing: 'upright', rot: turn(t),
          size: u => size * (flat ? 0.94 * (1 - ease.smooth(clamp01((u - 0.12) / 0.8))) : 0.98 - 0.22 * u),
          alpha: flat ? 1 : u => 0.83 * (1 - u ** 1.45),
          color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.28,
          p: { pitch, rim, hollow: u => 0.54 + 0.46 * ease.smooth(u) },
        });
      }
      const dur = flight + 0.24;
      const time = (u: number) => calm ? 0.94 : Math.min(1, u * dur / flight);
      const release = (u: number) => ease.smooth(clamp01((1 - u) * dur / 0.27));
      const grow = (u: number) => ease.outCubic(clamp01(u * 10));
      const cubeFallback = {
        shape: fallingCube,
        spec: {
          name: 'cubes', at: start, dur, pos: (u: number) => place(time(u)), rot: (u: number) => turn(time(u)),
          size: (u: number) => size * grow(u) * release(u),
          color: 'primary' as const, color2: 'secondary' as const, color3: 'accent' as const,
          glow: 0.13, alpha: flat ? 1 : release, p: { pitch, rim },
        },
      };
      if (calm) {
        // Reduced motion: the solid block hangs still at its late-descent point, growing and shrinking in place.
        const [cx, cy] = place(0.94);
        const a94 = 0.94 * flight;
        fx.mesh({
          name: 'cubes', geometry: solid, at: start, dur,
          pos: [cx, DPT * cy, cy], variation: 0,
          rot: angleAt(a94) + 0.63 * yawSpin * a94, tilt: turn(0.94),
          color: 'secondary', color2: 'primary', color3: 'accent', rim: rimLight, emissive: 0.13,
          size: (u: number) => size * grow(u) * release(u), alpha: flat ? 1 : release,
          fallback: cubeFallback,
        });
      } else {
        // The fall: a solid block dropping along a 3D path that descends while drifting toward the viewer and
        // yaws as it turns. Radial motion (radius with rot) carries the ground-plane x and depth curves exactly;
        // gravity carries the height, so the 2D projection is the drawn fall and the solid matches the echoes.
        const ratio = flight / dur;
        fx.mesh({
          name: 'cubes', geometry: solid, at: start, dur: flight,
          pos: [ox, 0, 0.5 * sd], variation: 0,
          radius: (u: number) => {
            const a = u * flight;
            const ax = pathX(a) - ox - windMesh * a * a / 2;
            const away = pathAway(a);
            return Math.hypot(ax, away);
          },
          speed: 0, lift: liftSpec, gravity: gravitySpec, drag: 0,
          rot: (u: number) => angleAt(u * flight),
          spin: yawSpin, tilt: (u: number) => turn(u) - yawSpin * u * flight,
          color: 'secondary', color2: 'primary', color3: 'accent', rim: rimLight, emissive: 0.13,
          size: (u: number) => size * grow(u * ratio) * release(u * ratio),
          alpha: flat ? 1 : (u: number) => release(u * ratio),
          fallback: cubeFallback,
        });
        // The landing beat: the block holds its last path point and shrinks away there.
        const [cx, cy] = place(1);
        const aEnd = flight;
        fx.mesh({
          name: 'cubes', geometry: solid, at: start + flight, dur: dur - flight,
          pos: [cx, DPT * cy, cy], variation: 0,
          rot: angleAt(aEnd) + 0.63 * yawSpin * aEnd, tilt: turn(1),
          color: 'secondary', color2: 'primary', color3: 'accent', rim: rimLight, emissive: 0.13,
          size: (u: number) => size * release((flight + u * (dur - flight)) / dur),
          alpha: flat ? 1 : (u: number) => release((flight + u * (dur - flight)) / dur),
          fallback: cubeFallback,
        });
      }
      fx.sound('hit', { at: start + flight, volume: 0.13 * depth, pitch: 1.42 - 0.17 * i });
    }
  },
});
