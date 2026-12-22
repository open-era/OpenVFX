import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2, Vec3 } from '../../core/index.ts';
import { chartSheet, scallopMark, stampDie } from '../../shapes/ui-map-scallop-stamps.ts';

type Param = 'size' | 'count' | 'bend' | 'stampSize' | 'lobes' | 'lift' | 'pressTime' | 'motes' | 'grid';

const DUR = 3;
const ROUTE_HALF = 1.62;
const STAMP_START = 0.34;
const STAMP_SPAN = 1.8;
const LINE_START = 0.2;
const DIE_START = 0.2;
/** Distance from the quad centre to the hinge at the bottom of the scallop, in quad half-sizes. */
const HINGE = 0.72;
const FAN_SPREAD = 0.78;
const FAN_R = 1.36;

interface Station {
  s: number;
  x: number;
  y: number;
  rot: number;
  nx: number;
  ny: number;
  tx: number;
  ty: number;
  scale: number;
  at: number;
}

interface Mote {
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  age: number;
  life: number;
  size: number;
  color: 'accent' | 'core' | 'primary';
}

interface MoteState {
  fired: boolean[];
  pts: Mote[];
}

/** Rim radius of the scallop fan at t in -1..1 across the fan, in quad half-sizes. */
function rimRadius(lobes: number, t: number): number {
  const wave = 0.5 + 0.5 * Math.cos(lobes * Math.PI * t);
  return FAN_R * (0.9 + 0.16 * wave) * 0.985;
}

/** A solid stamping die cut to the scallop outline: a flat slab with a turned grip knob on top. Local up is z. */
function dieSolid(lobes: number): { kind: 'custom'; positions: number[]; indices: number[] } {
  const seg = Math.max(16, lobes * 4);
  const thick = 0.16;
  const positions: number[] = [];
  const indices: number[] = [];
  const vert = (x: number, y: number, z: number): number => {
    positions.push(x, y, z);
    return positions.length / 3 - 1;
  };
  const tri = (a: number, b: number, c: number): void => { indices.push(a, b, c); };
  const rim: Vec2[] = [];
  for (let i = 0; i <= seg; i++) {
    const a = FAN_SPREAD - 2 * FAN_SPREAD * (i / seg);
    const r = rimRadius(lobes, a / FAN_SPREAD);
    rim.push([Math.sin(a) * r, -HINGE + Math.cos(a) * r]);
  }
  const hinge: Vec2 = [0, -HINGE + 0.02];
  // Counterclockwise outline seen from above: rim from the right side over the top to the left, then the hinge.
  const top: number[] = [];
  const bot: number[] = [];
  const hTop = vert(hinge[0], hinge[1], thick);
  const hBot = vert(hinge[0], hinge[1], 0);
  for (let i = 0; i <= seg; i++) {
    const p = rim[i]!;
    top.push(vert(p[0], p[1], thick));
    bot.push(vert(p[0], p[1], 0));
  }
  for (let i = 0; i < seg; i++) {
    tri(hTop, top[i]!, top[i + 1]!);
    tri(hBot, bot[i + 1]!, bot[i]!);
  }
  const wall = (aB: number, bB: number, aT: number, bT: number): void => {
    tri(aB, bB, bT);
    tri(aB, bT, aT);
  };
  for (let i = 0; i < seg; i++) wall(bot[i]!, bot[i + 1]!, top[i]!, top[i + 1]!);
  wall(bot[seg]!, hBot, top[seg]!, hTop);
  wall(hBot, bot[0]!, hTop, top[0]!);
  // Turned grip knob seated on the slab.
  const kx = 0;
  const ky = 0.05;
  const prof: readonly (readonly [number, number])[] = [
    [0.26, thick], [0.22, thick + 0.1], [0.13, thick + 0.24], [0.17, thick + 0.42],
    [0.23, thick + 0.56], [0.19, thick + 0.66], [0, thick + 0.7],
  ];
  const ns = 10;
  for (let j = 0; j < prof.length - 1; j++) {
    const pa = prof[j]!;
    const pb = prof[j + 1]!;
    const ra = pa[0], za = pa[1], rb = pb[0], zb = pb[1];
    for (let k = 0; k < ns; k++) {
      const a0 = (k / ns) * TAU;
      const a1 = ((k + 1) / ns) * TAU;
      const a0x = kx + Math.cos(a0) * ra, a0y = ky + Math.sin(a0) * ra;
      const a1x = kx + Math.cos(a1) * ra, a1y = ky + Math.sin(a1) * ra;
      if (rb <= 0) {
        const i0 = vert(a0x, a0y, za);
        const i1 = vert(a1x, a1y, za);
        const ap = vert(kx, ky, zb);
        tri(i0, i1, ap);
      } else {
        const b0x = kx + Math.cos(a0) * rb, b0y = ky + Math.sin(a0) * rb;
        const b1x = kx + Math.cos(a1) * rb, b1y = ky + Math.sin(a1) * rb;
        const i0 = vert(a0x, a0y, za);
        const i1 = vert(a1x, a1y, za);
        const j1 = vert(b1x, b1y, zb);
        const j0 = vert(b0x, b0y, zb);
        tri(i0, i1, j1);
        tri(i0, j1, j0);
      }
    }
  }
  return { kind: 'custom', positions, indices };
}

function draw(fx: Fx<Param>, calm: boolean): void {
  const { size, count, stampSize, lobes, lift, pressTime, motes, grid } = fx.p as Record<Param, number>;
  const bend = fx.p.bend;
  const k = Math.sqrt(fx.intensity);
  const N = Math.max(2, Math.round(count));
  const L = Math.max(2, Math.round(lobes));
  const stampR = stampSize * size * k;
  const sway = fx.rand.range(-0.05, 0.05);

  const routePoint = (s: number): Vec2 => [
    (2 * s - 1) * ROUTE_HALF * size,
    size * (bend * Math.sin(TAU * s) + sway * Math.sin(TAU * s * 2)),
  ];
  const routeRot = (s: number): number => {
    const dx = 2 * ROUTE_HALF * size;
    const dy = size * (bend * TAU * Math.cos(TAU * s) + sway * TAU * 2 * Math.cos(TAU * s * 2));
    return Math.atan2(dy, dx);
  };

  const step = STAMP_SPAN / N;
  const stations: Station[] = [];
  for (let i = 0; i < N; i++) {
    const s = (i + 0.5) / N;
    const p = routePoint(s);
    const rot = routeRot(s) + fx.rand.range(-0.045, 0.045);
    const tx = Math.cos(rot);
    const ty = Math.sin(rot);
    stations.push({
      s, x: p[0], y: p[1], rot, tx, ty, nx: -ty, ny: tx,
      scale: fx.rand.range(0.93, 1.07),
      at: STAMP_START + (i + 0.5) * step,
    });
  }

  // ---- Map sheet on the floor: opens, holds, folds away.
  const mapSize = (u: number): number =>
    ease.smooth(clamp01(u / 0.08)) * ease.smooth(clamp01((0.97 - u) / 0.13));
  const mapAlpha = (u: number): number => 1 - ease.smooth(clamp01((u - 0.9) / 0.06));
  fx.shape(chartSheet, {
    name: 'map', space: 'ground', at: 0, dur: DUR,
    size: [(u: number): number => 2.2 * size * mapSize(u), (u: number): number => 1.5 * size * mapSize(u)],
    color: 'secondary', color2: 'primary', color3: 'accent', alpha: mapAlpha, glow: 0.04,
    p: { grid: Math.max(3, Math.round(grid)) },
  });

  // ---- Route line traced on the floor just ahead of the die.
  const lineW = 0.125 * size * k;
  fx.ribbon({
    name: 'line', space: 'ground', at: LINE_START, dur: 2.7,
    path: (s: number): Vec3 => {
      const p = routePoint(s);
      return [p[0], p[1], 0.02 * size];
    },
    head: (u: number) => clamp01(u * 2.7 / STAMP_SPAN),
    tail: () => 0,
    width: (u: number) => lineW * (1 - ease.inOut(clamp01((u - 0.86) / 0.1))),
    taper: (s: number) => 0.74 + 0.26 * Math.sqrt(s),
    segments: 48,
    color: ['accent', 'core', 'accent'],
    glow: 0.28,
  });

  // ---- Scallop stamps pressed onto the line, one after another.
  for (let i = 0; i < N; i++) {
    const st = stations[i]!;
    const at = st.at;
    const dur = DUR - at;
    const quad = stampR * st.scale;
    const cx = st.x + st.nx * HINGE * quad;
    const cy = st.y + st.ny * HINGE * quad;
    const pop = calm
      ? (u: number): number => 0.84 + 0.16 * ease.outCubic(clamp01((u * dur) / 0.18))
      : keys([0, 0.66], [0.1 / dur, 1.12], [0.26 / dur, 1], [1, 1]);
    const close = (u: number): number => ease.smooth(clamp01(((1 - u) * dur - 0.06) / 0.34));
    const fade = (u: number): number => ease.smooth(clamp01(((1 - u) * dur - 0.18) / 0.22));
    fx.shape(scallopMark, {
      name: 'stamps', space: 'ground', at, dur,
      pos: [cx, cy, 0.035 * size], rot: st.rot,
      size: (u: number) => quad * pop(u) * close(u),
      color: 'primary', color2: 'secondary', color3: 'accent', alpha: fade, glow: 0.12,
      p: {
        lobes: L,
        glint: (u: number) => (calm ? 0.55 : 1) * (1 - clamp01((u * dur) / 0.22)) ** 2,
      },
    });
    fx.sound('click', { at: at + 0.004, volume: 0.16, pitch: fx.rand.range(0.78, 1.04) });
  }
  fx.sound('sweep', { at: LINE_START, volume: 0.2, pitch: 0.86 });
  fx.sound('chime', { at: STAMP_START + STAMP_SPAN, volume: 0.24, pitch: 1.05 });

  // ---- Solid stamping die: travels the route, presses at each station, lifts away.
  const pressT = Math.min(pressTime, step * 0.88);
  const down = pressT * 0.42;
  const hold = pressT * 0.16;
  const up = pressT * 0.42;
  const hover = lift * size * k;
  const touch = 0.02 * size;
  const heightOf = (t: number): { x: number; y: number; rot: number; h: number } => {
    const first = stations[0]!;
    const last = stations[N - 1]!;
    if (t <= first.at - down) {
      const settle = 1 - ease.outCubic(clamp01((t - DIE_START) / 0.2));
      return { x: first.x, y: first.y, rot: first.rot, h: hover + 0.3 * hover * settle };
    }
    for (let i = 0; i < N; i++) {
      const st = stations[i]!;
      if (t < st.at - down) {
        const prev = stations[i - 1]!;
        const from = prev.at + hold + up;
        const frac = clamp01((t - from) / Math.max(1e-4, st.at - down - from));
        const e = ease.inOut(frac);
        return {
          x: prev.x + (st.x - prev.x) * e,
          y: prev.y + (st.y - prev.y) * e,
          rot: prev.rot + (st.rot - prev.rot) * e,
          h: hover + (calm ? 0.06 : 0.16) * hover * Math.sin(Math.PI * frac),
        };
      }
      if (t <= st.at + hold + up) {
        let h: number;
        if (t < st.at) {
          h = hover + (touch - hover) * ease.in(clamp01((t - (st.at - down)) / down));
        } else if (t <= st.at + hold) {
          h = touch;
        } else {
          h = touch + (hover - touch) * ease.outCubic(clamp01((t - (st.at + hold)) / up));
        }
        return { x: st.x, y: st.y, rot: st.rot, h };
      }
    }
    const riseFrom = last.at + hold + up;
    const rise = ease.inOut(clamp01((t - riseFrom) / 0.55));
    return { x: last.x, y: last.y, rot: last.rot, h: hover + (0.42 + 0.4 * (calm ? 1 : 0)) * hover * rise };
  };
  const dieDur = DUR - DIE_START;
  const dieQuad = stampR * 1.08;
  const dieSize = (u: number): number =>
    dieQuad * ease.outCubic(clamp01(u / 0.07)) * ease.smooth(clamp01(((1 - u) * dieDur - 0.12) / 0.32));
  const dieAt = (u: number): { x: number; y: number; rot: number; h: number } => {
    const d = heightOf(DIE_START + clamp01(u) * dieDur);
    return {
      x: d.x - Math.sin(d.rot) * HINGE * dieQuad,
      y: d.y + Math.cos(d.rot) * HINGE * dieQuad,
      rot: d.rot,
      h: d.h,
    };
  };
  const diePos = (u: number): Vec3 => {
    const d = dieAt(u);
    return [d.x, d.y, d.h];
  };
  const dieRot = (u: number): number => dieAt(u).rot;
  fx.mesh({
    name: 'die', geometry: dieSolid(L),
    at: DIE_START, dur: dieDur,
    pos: diePos, rot: dieRot, size: dieSize,
    tilt: 0, variation: 0,
    color: 'accent', color2: 'secondary', color3: 'primary', rim: 0.55, emissive: 0.08,
    fallback: {
      shape: stampDie,
      spec: {
        space: 'ground', at: DIE_START, dur: dieDur,
        pos: (u: number): Vec2 => {
          const d = dieAt(u);
          return [d.x, d.y];
        },
        rot: dieRot, size: dieSize,
        color: 'accent', color2: 'secondary', color3: 'primary', glow: 0.12,
        p: { lobes: L },
      },
    },
  });

  // ---- Ink specks flicked up by each press (3D spray off the floor).
  fx.sim<MoteState>({
    name: 'motes', space: 'ground',
    init: (): MoteState => ({ fired: stations.map(() => false), pts: [] }),
    step: (st, dt, t, rng, io) => {
      for (let i = 0; i < stations.length; i++) {
        const s0 = stations[i]!;
        if (!st.fired[i] && t >= s0.at) {
          st.fired[i] = true;
          if (!io.stopped) {
            const n = Math.max(1, Math.round(motes * io.intensity * io.density));
            for (let j = 0; j < n; j++) {
              const ang = rng.range(-FAN_SPREAD, FAN_SPREAD);
              const rad = rng.range(0.98, 1.42) * stampR * s0.scale;
              const sx = Math.sin(ang);
              const cy = Math.cos(ang);
              const ox = s0.tx * sx * rad + s0.nx * cy * rad;
              const oy = s0.ty * sx * rad + s0.ny * cy * rad;
              const sp = rng.range(0.32, 1.0) * size * k;
              const roll = rng.next();
              st.pts.push({
                x: s0.x + ox, y: s0.y + oy, z: rng.range(0.03, 0.2) * size,
                vx: (s0.tx * sx + s0.nx * cy) * sp + rng.range(-0.2, 0.2) * size,
                vy: (s0.ty * sx + s0.ny * cy) * sp + rng.range(-0.2, 0.2) * size,
                vz: rng.range(0.9, 2.2) * k * size,
                age: 0, life: rng.range(0.34, 0.62),
                size: rng.range(0.065, 0.13) * size * k,
                color: roll < 0.34 ? 'accent' : roll < 0.62 ? 'core' : 'primary',
              });
            }
          }
        }
      }
      const kept: Mote[] = [];
      for (const p of st.pts) {
        p.age += dt;
        if (p.age < p.life) {
          p.vx += io.wind * 0.7 * dt;
          p.vz -= 6.2 * io.gravity * dt;
          const drag = Math.max(0, 1 - 2.4 * dt);
          p.vx *= drag;
          p.vy *= drag;
          p.vz *= drag;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z = Math.max(0.01, p.z + p.vz * dt);
          kept.push(p);
        }
      }
      st.pts = kept;
    },
    draw: (st, pen) => {
      const flat = fx.look.solid > 0;
      for (const p of st.pts) {
        const u = p.age / Math.max(0.01, p.life);
        const grow = ease.outCubic(clamp01(u * 3));
        const sz = p.size * (flat ? (u > 0.55 ? 1 - (u - 0.55) / 0.45 : 1) * grow : 0.7 + 0.4 * grow);
        const al = flat ? (sz > 0.02 ? 1 : 0) : u < 0.12 ? u / 0.12 : 1 - ease.in(clamp01((u - 0.12) / 0.88));
        if (sz > 0.015 && al > 0.01) {
          pen.mark({ x: p.x, y: p.y, z: p.z, size: sz, sprite: 'mote', color: p.color, alpha: al, glow: 0.55 });
        }
      }
    },
  });
}

export default defineEffect({
  id: 'ui.map-scallop-stamps',
  title: 'Scallop stamps along a map line',
  category: 'ui',
  use: 'Play on a travel map to press a row of scalloped shell stamps one by one along a traced route line.',
  find: {
    en: ['scallops stamping along map line', 'stamped scallop shells on a route', 'map route with shell stamps', 'stamp scalloped marks along a map path', 'stamping seals along a route line'],
    zh: ['地图路线上盖扇贝印章', '沿地图线依次盖章', '路线盖满贝壳印章', '地图路线压印', '沿着线路盖扇贝戳'],
  },
  events: ['ui.confirm', 'checkpoint', 'level.start'],
  timing: 'once', duration: DUR,
  extent: 2.15, extentMax: 2.6,
  kind: 'trace', objects: ['map'],
  params: {
    size: { default: 1, min: 0.7, max: 1.2, about: 'Scale of the map sheet, line and stamps.' },
    count: { default: 6, min: 4, max: 9, about: 'Number of scallop stamps pressed along the line, rounded to a whole number.' },
    bend: { default: 0.44, min: 0.08, max: 0.7, about: 'How far the map line winds above and below the middle.' },
    stampSize: { default: 0.5, min: 0.32, max: 0.58, about: 'Half-width of each pressed scallop stamp.' },
    lobes: { default: 5, min: 3, max: 8, about: 'Ribs and rounded lobes around each scallop rim.' },
    lift: { default: 0.62, min: 0.35, max: 0.95, about: 'Height the stamp head rises above the map between presses.' },
    pressTime: { default: 0.19, min: 0.12, max: 0.28, about: 'Seconds each press takes to come down, hold and lift.' },
    motes: { default: 5, min: 2, max: 9, about: 'Ink specks flicked up by each press.' },
    grid: { default: 7, min: 4, max: 11, about: 'Number of printed divisions across the chart.' },
  },
  variants: {
    fastTrack: {
      about: 'A brisk run of eight small stamps lands in rapid succession along a bent route.',
      speed: 1.3,
      params: { count: 8, stampSize: 0.4, bend: 0.55, lift: 0.8, pressTime: 0.14, motes: 7 },
    },
    bigSeals: {
      about: 'Four broad heavy seals press slowly into the chart with a deep thud.',
      colors: ['#ffd9a8', '#9c3b22', '#ffb347', '#fff1d0'],
      params: { count: 4, stampSize: 0.58, bend: 0.3, lift: 0.9, pressTime: 0.28, lobes: 6, motes: 8 },
    },
    fineChart: {
      about: 'A finely ruled chart carries nine small deeply fluted scallops on a long winding line.',
      colors: ['#bfe6ff', '#2a4d7a', '#ffb14a', '#fff7dc'],
      params: { count: 9, stampSize: 0.34, bend: 0.68, lobes: 7, lift: 0.45, pressTime: 0.15, grid: 10, motes: 3 },
    },
  },
  build: fx => draw(fx, false),
  reduced: fx => draw(fx, true),
});
