import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Pen, Role, RngLike, SimIo, Sprite } from '../../core/index.ts';

type Params =
  | 'rows' | 'width' | 'spacing' | 'thickness' | 'nodes' | 'sweep' | 'trail'
  | 'barWidth' | 'nodeSize' | 'reach' | 'halo' | 'sparkCount';

/** Whole play length in seconds. */
const DURATION = 2;
/** Height of the bottom row's centre above the floor. */
const Y_BASE = 0.36;
/** Gap from the row ends to the side posts of the rack. */
const POST_GAP = 0.16;
/** Half-width of a side post. */
const POST_HALF = 0.042;
/** How far the rack wall bows toward the viewer at its centre, in effect units. */
const BOW = 0.3;
/** How far the lamp nodes stand in front of the row wall. */
const NODE_Z = 0.14;
/** How far the scan bar rides in front of the lamp nodes. */
const BAR_Z = 0.36;

interface Spark {
  r: number;
  birth: number;
  life: number;
  size: number;
  tone: Role;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
}

function rowRole(i: number): Role {
  const m = i % 3;
  return m === 0 ? 'primary' : m === 1 ? 'secondary' : 'accent';
}

export default defineEffect({
  id: 'tech.descending-row-scanner',
  title: 'Descending scanner over colored rows',
  category: 'tech',
  use: 'Place on a rack or display panel when a scan bar sweeps downward and lights successive colored rows.',
  find: {
    en: ['downward scanner lights colored rows', 'descending scan bar lighting rows', 'scanner lighting colored rows in sequence', 'row light scan sweeping down', 'scan bar lights stacked rows'],
    zh: ['向下扫描灯逐行点亮', '向下扫描条点亮彩色灯排', '扫描灯依次点亮彩色行', '下行扫描点亮灯列'],
  },
  events: ['scene.change'],
  timing: 'once',
  duration: DURATION,
  extent: 1.7,
  extentMax: 2.2,
  center: [0, 1.15],
  kind: 'sweep',
  objects: ['rack'],
  params: {
    rows: { default: 7, min: 4, max: 9, about: 'Number of colored light rows stacked in the rack.' },
    width: { default: 1.25, min: 0.85, max: 1.5, about: 'Half the span of each row from the centre.' },
    spacing: { default: 0.26, min: 0.18, max: 0.3, about: 'Vertical gap between neighbouring row centres.' },
    thickness: { default: 0.105, min: 0.06, max: 0.13, about: 'Half-height of each row bar.' },
    nodes: { default: 9, min: 5, max: 13, about: 'Number of lamp nodes along each row.' },
    sweep: { default: 0.52, min: 0.34, max: 0.68, about: 'Share of the play the scan bar takes to travel from above the top row to below the bottom row.' },
    trail: { default: 0.6, min: 0.15, max: 1, about: 'How long each row keeps glowing after the scan bar lights it.' },
    barWidth: { default: 0.075, min: 0.045, max: 0.11, about: 'Half-thickness of the descending scan bar.' },
    nodeSize: { default: 0.055, min: 0.035, max: 0.085, about: 'Radius of the lamp node on each row.' },
    reach: { default: 0.9, min: 0.5, max: 1.5, about: 'Outward speed of the sparks thrown off each lit row.' },
    halo: { default: 0.52, min: 0.25, max: 0.85, about: 'Size of the glow halo around each lit row.' },
    sparkCount: { default: 5, min: 2, max: 9, about: 'Sparks thrown off by each row when scanned.' },
  },
  variants: {
    tallTower: {
      about: 'A tall narrow rack of nine thin rows is scanned quickly in cool blue and cyan.',
      colors: ['#5cf2ff', '#2f5bff', '#c8ff6b'],
      speed: 1.1,
      params: { rows: 9, width: 1, spacing: 0.2, thickness: 0.07, nodes: 11, sweep: 0.62 },
    },
    amberAlert: {
      about: 'A few wide heavy rows in warning orange and red light up under a slow thick bar.',
      colors: ['#ffb020', '#c22b1c', '#ffe37a'],
      speed: 0.9,
      params: { rows: 5, width: 1.45, spacing: 0.3, thickness: 0.11, barWidth: 0.1, sweep: 0.64, trail: 0.85 },
    },
    quickPulse: {
      about: 'A fast tight sweep ignites many rows in a short pink and violet burst with few sparks.',
      colors: ['#ff4fd8', '#7b2dff', '#7dfcff'],
      speed: 1.15,
      params: { rows: 8, width: 1.2, spacing: 0.22, nodes: 12, sweep: 0.36, trail: 0.2, sparkCount: 2, barWidth: 0.06 },
    },
    deepGlow: {
      about: 'A wide rack glows with big green and gold halos and heavy sparks trailing past the scan.',
      colors: ['#3dff9a', '#0d8f68', '#fff27a'],
      speed: 0.85,
      params: { rows: 6, width: 1.35, spacing: 0.29, thickness: 0.105, halo: 0.85, reach: 1.35, sparkCount: 8, trail: 0.9 },
    },
  },
  build: scanner(false),
  reduced: scanner(true),
});

function scanner(calm: boolean): (fx: Fx<Params>) => void {
  return (fx) => {
    const { rows, width, spacing, thickness, nodes, sweep, trail, barWidth, nodeSize, reach, halo, sparkCount } = fx.p;
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2;
    const lightBg = fx.look.backdrop === 'light';
    const k = Math.sqrt(fx.intensity);

    const n = Math.max(4, Math.min(9, Math.round(rows)));
    const K = Math.max(5, Math.min(13, Math.round(nodes * (calm ? 0.6 : 1))));
    const thick = thickness * k;
    const node = nodeSize * k;

    // Rack geometry, shared by the frame, rows, lamps, scan bar, floor and sparks so everything lines up in space.
    const topY = Y_BASE + (n - 1) * spacing;
    const postX = width + POST_GAP;
    const outerX = postX + POST_HALF + 0.02;
    const topMargin = Math.max(0.3, spacing * 1.15);
    const rackTop = topY + topMargin;
    const postH = rackTop / 2;
    const rowY = (i: number) => topY - i * spacing;
    // The wall of rows bows toward the viewer at the centre and recedes at the rack's sides.
    const wallZ = (x: number) => BOW * Math.max(0, 1 - (x / outerX) * (x / outerX));
    const pitch = (2 * width) / K;
    const cellX = (j: number) => -width + pitch * (j + 0.5);

    // Timing: the bar enters at the top of the rack and travels to below the bottom row over `sweep` of the play.
    const sweepDur = sweep * DURATION;
    const tEnter = 0.06 * DURATION;
    const tExit = tEnter + sweepDur;
    const yHigh = topY + spacing;
    const yLow = Y_BASE - spacing;
    const scanY = (t: number) => {
      const f = clamp01((t - tEnter) / Math.max(0.001, sweepDur));
      return yHigh - f * (yHigh - yLow);
    };
    const tHit = (i: number) => tEnter + (sweepDur * (1 + i)) / (n + 1);
    const fadeStart = 0.84 * DURATION;
    const fadeEnd = DURATION - 0.01;
    const fadeOut = (t: number) => clamp01((t - fadeStart) / (fadeEnd - fadeStart));
    const held = 0.55 + 0.4 * trail;
    const decay = 0.12 + 0.3 * trail;
    const level = (i: number, t: number): { body: number; hot: number } => {
      const dt = t - tHit(i);
      if (dt < 0) return { body: 0, hot: 0 };
      const hot = Math.exp(-dt / decay);
      return { body: held + (1 - held) * hot, hot };
    };
    const appear = (t: number) => ease.smooth(clamp01((t - tEnter) / 0.06) * clamp01((tExit - t) / 0.06));

    // A stretched square mark: halfLen along its rotation, halfThick across it.
    const bar = (pen: Pen, x: number, y: number, z: number, halfLen: number, halfThick: number, rot: number,
      color: Role, alpha: number, glow: number, sprite: Sprite = 'square'): void => {
      if (halfLen < 0.006 || halfThick < 0.004 || alpha <= 0.002) return;
      pen.mark({ x, y, z, size: halfThick, aspect: halfLen / halfThick, rot, sprite, color, alpha, glow });
    };

    const fixed = { init: () => null, step: () => {} };

    // 1. Rack: two upright side posts, a top cap and a floor plinth that carries the rows, standing on the floor.
    fx.sim({
      name: 'rack', facing: 'upright', ...fixed,
      draw(_, pen, t) {
        const fo = fadeOut(t);
        const endS = flat ? 1 - ease.smooth(fo) : 1;
        const endA = soft ? 1 - fo : 1;
        if (endS <= 0.01 || endA <= 0.01) return;
        const alpha = soft ? 0.95 * endA : 1;
        const trimAlpha = soft ? 0.9 * endA : 1;
        const glow = soft && !lightBg ? 0.55 : 0;
        const f = 0.55 + 0.45 * endS;
        for (const side of [-1, 1]) {
          bar(pen, side * postX, postH * endS, 0.02, postH * endS, POST_HALF * f, Math.PI / 2, 'secondary', alpha, glow);
          bar(pen, side * (postX - POST_HALF - 0.022), postH * endS, 0.03, (postH - 0.07) * endS, 0.016 * f, Math.PI / 2, 'accent', trimAlpha, glow);
        }
        bar(pen, 0, rackTop * endS, 0.02, (postX + 0.06) * endS, 0.036 * f, 0, 'secondary', alpha, glow);
        bar(pen, 0, rackTop * endS, 0.036, (postX - 0.03) * endS, 0.014 * f, 0, 'accent', trimAlpha, glow);
        bar(pen, 0, 0.05 * endS, 0.05, (postX + 0.12) * endS, 0.048 * f, 0, 'secondary', alpha, glow);
      },
    });

    // 2. Rows: a curved wall of colored light bars. The soft glow halos sit behind the bars on dark backdrops.
    fx.sim({
      name: 'rows', facing: 'upright', ...fixed,
      draw(_, pen, t) {
        const fo = fadeOut(t);
        const endA = soft ? 1 - fo : 1;
        if (flat || lightBg || endA <= 0.01) return;
        for (let i = 0; i < n; i++) {
          const role = rowRole(i);
          const { body } = level(i, t);
          if (body > 0.01) {
            const gh = (thick * 1.7 + 0.05) * (1 + halo);
            const gw = width * 1.08;
            pen.mark({ x: 0, y: rowY(i), z: wallZ(0) - 0.06, size: gh, aspect: gw / gh, rot: 0,
              sprite: 'glow', color: role, alpha: body * 0.42 * endA, glow: 1 });
          }
        }
      },
    });
    for (let i = 0; i < n; i++) {
      const role = rowRole(i);
      const baseY = rowY(i);
      fx.ribbon({
        name: 'rows', dur: DURATION, segments: 16,
        path: (s) => {
          const x = (2 * s - 1) * width;
          return [x, baseY, wallZ(x)];
        },
        width: (u) => {
          const t = u * DURATION;
          const { body, hot } = level(i, t);
          if (flat) {
            const endS = 1 - ease.smooth(fadeOut(t));
            const lit = body > 0.3;
            return 2 * thick * (lit ? 0.92 + 0.22 * hot : 0.34) * endS;
          }
          return 2 * thick * (0.82 + 0.18 * body + 0.14 * hot) * (1 - fadeOut(t));
        },
        taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.14),
        color: role,
        alpha: (u) => {
          const t = u * DURATION;
          const { body } = level(i, t);
          return (flat ? 1 : 0.22 + 0.78 * body) * (1 - fadeOut(t));
        },
        glow: lightBg ? 0.1 : flat ? 0.35 : 0.9,
      });
    }

    // 3. Lamps: a row of rounded lamp nodes standing in front of every row, hot white when first hit.
    fx.sim({
      name: 'lamps', facing: 'upright', ...fixed,
      draw(_, pen, t) {
        const fo = fadeOut(t);
        const endS = flat ? 1 - ease.smooth(fo) : 1;
        const endA = soft ? 1 - fo : 1;
        if (endS <= 0.01 || endA <= 0.01) return;
        for (let i = 0; i < n; i++) {
          const y = rowY(i);
          const role = rowRole(i);
          const { body, hot } = level(i, t);
          for (let j = 0; j < K; j++) {
            const x = cellX(j);
            const z = wallZ(x) + NODE_Z;
            if (flat) {
              const lit = body > 0.3;
              const s = node * (0.66 + 0.44 * hot) * (lit ? 1 : 0.7) * endS;
              if (s > 0.005) pen.mark({ x, y, z, size: s, sprite: 'mote', color: 'core', alpha: lit ? 1 : 0.1, glow: 0.5 });
            } else {
              const lampAlpha = (0.2 + 0.8 * body) * endA;
              if (lampAlpha > 0.01) pen.mark({ x, y, z, size: node * (0.55 + 0.45 * body), sprite: 'mote', color: role,
                alpha: lampAlpha, glow: lightBg ? 0 : 0.75 });
              if (hot > 0.02 && !calm) {
                pen.mark({ x, y, z: z + 0.015, size: node * (0.6 + 0.4 * hot), sprite: 'mote', color: 'core',
                  alpha: Math.min(1, hot) * 0.95 * endA, glow: lightBg ? 0.1 : 1 });
              }
            }
          }
        }
      },
    });

    // 4. Scan bar: a curved ribbon riding down the front of the rack in 3D, a colored halo band and a hot core band.
    const spanX = width + 0.16;
    const barPath = (s: number, t: number): [number, number, number] => {
      const x = (2 * s - 1) * spanX;
      return [x, scanY(t), wallZ(x) + BAR_Z];
    };
    fx.ribbon({
      name: 'scanBar', dur: DURATION, segments: 20,
      path: (s, u) => barPath(s, u * DURATION),
      width: (u) => barWidth * k * 2 * 2.6 * appear(u * DURATION),
      taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.5),
      color: 'primary',
      alpha: (u) => appear(u * DURATION) * (flat ? 1 : lightBg ? 0.3 : 0.55), glow: lightBg ? 0.12 : 0.9,
    });
    fx.ribbon({
      name: 'scanBar', dur: DURATION, segments: 20,
      path: (s, u) => barPath(s, u * DURATION),
      width: (u) => barWidth * k * 2 * appear(u * DURATION),
      taper: (s) => Math.pow(Math.sin(Math.PI * s), 0.25),
      color: 'core',
      alpha: (u) => appear(u * DURATION), glow: lightBg ? 0.12 : 0.95,
    });
    fx.light({
      name: 'scanBar', at: 0, dur: DURATION, color: 'primary', radius: Math.max(1.5, width * 1.6),
      pos: [0, rackTop * 0.58, wallZ(0) + 0.4],
      intensity: (u) => {
        const t = u * DURATION;
        return 1.1 * appear(t) * (0.75 + 0.25 * Math.sin(Math.PI * clamp01((t - tEnter) / Math.max(0.001, sweepDur))));
      },
    });

    // 5. Floor light: a pool of light on the ground under the rack and a reflected bar for each lit row.
    fx.sim({
      name: 'floorLight', space: 'ground', ...fixed,
      draw(_, pen, t) {
        const fo = fadeOut(t);
        const endS = flat ? 1 - ease.smooth(fo) : 1;
        const endA = soft ? 1 - fo : 1;
        if (endS <= 0.01 || endA <= 0.01) return;
        let litSum = 0;
        for (let i = 0; i < n; i++) litSum += level(i, t).body;
        const litAvg = litSum / n;
        const poolH = 0.21;
        const poolW = width + 0.42;
        if (flat) {
          const sh = 0.03 * endS;
          if (sh > 0.004) pen.mark({ x: 0, y: -0.03, size: sh, aspect: (postX + 0.14) / 0.03, rot: 0, sprite: 'square', color: 'secondary', alpha: 1, glow: 0 });
        } else {
          const poolBase = lightBg ? 0.16 : 0.3;
          const poolGrow = lightBg ? 0.16 : 0.4;
          const poolGlow = lightBg ? 0.18 : 1;
          pen.mark({ x: 0, y: -0.16, size: poolH, aspect: poolW / poolH, rot: 0, sprite: 'glow', color: 'secondary', alpha: (poolBase + poolGrow * litAvg) * endA, glow: poolGlow });
          const ph2 = poolH * 0.55;
          pen.mark({ x: 0, y: -0.14, size: ph2, aspect: (poolW * 0.8) / ph2, rot: 0, sprite: 'glow', color: 'primary', alpha: (poolBase * 0.7 + poolGrow * 0.75 * litAvg) * endA, glow: poolGlow });
        }
        for (let i = 0; i < n; i++) {
          const { body } = level(i, t);
          if (body > 0.02) {
            const role = rowRole(i);
            const gy = -(0.07 + 0.05 * (n - 1 - i));
            const rw = width * (0.86 + 0.08 * (1 - i / Math.max(1, n - 1)));
            const rh = 0.034;
            if (flat) {
              if (body > 0.3) pen.mark({ x: 0, y: gy, size: rh * endS, aspect: rw / rh, rot: 0, sprite: 'square', color: role, alpha: 1, glow: 0.15 });
            } else {
              pen.mark({ x: 0, y: gy, size: rh, aspect: rw / rh, rot: 0, sprite: 'square', color: role, alpha: Math.min(1, body) * (lightBg ? 0.85 : 0.8) * endA, glow: lightBg ? 0.05 : 0.7 });
            }
          }
        }
      },
    });

    // 6. Sparks: motes thrown forward and up in 3D from each row the instant the scan bar crosses it.
    const perRow = Math.max(1, Math.round(sparkCount * (calm ? 0.35 : 1)));
    const sparkGravity = 3;
    const sparkDrag = 1.15;
    const initSparks = (rng: RngLike): Spark[] => {
      const list: Spark[] = [];
      for (let i = 0; i < n; i++) {
        for (let s = 0; s < perRow; s++) {
          const j = rng.int(K);
          const x = cellX(j) + rng.range(-0.3, 0.3) * pitch;
          const y = rowY(i) + rng.range(-0.25, 0.25) * thick;
          const z = wallZ(x) + NODE_Z + 0.03;
          list.push({
            r: rng.next(),
            birth: tHit(i) + rng.range(0, 0.05),
            life: rng.range(0.42, 0.78),
            size: node * rng.range(0.34, 0.58),
            tone: s % 2 === 0 ? 'core' : rowRole(i),
            x, y, z,
            vx: rng.range(-0.45, 0.45) * reach * k,
            vy: rng.range(0.4, 0.95) * reach * k,
            vz: rng.range(0.15, 0.8) * reach * k,
          });
        }
      }
      return list;
    };
    const stepSparks = (list: Spark[], dt: number, t: number, _rng: RngLike, io: SimIo): void => {
      const drag = Math.exp(-sparkDrag * dt);
      const floor = io.floor;
      for (const p of list) {
        const age = t - p.birth;
        if (age >= 0 && age < p.life) {
          p.vx = (p.vx + io.wind * dt) * drag;
          p.vy -= sparkGravity * io.gravity * dt;
          p.vz *= drag;
          p.x += p.vx * dt;
          p.y += p.vy * dt;
          p.z += p.vz * dt;
          if (floor && p.y < floor.y && p.vy < 0) {
            p.y = floor.y;
            p.vy = -p.vy * (floor.bounce ?? 0.35);
            p.vx *= 1 - (floor.friction ?? 0.45);
            p.vz *= 0.55;
          }
        }
      }
    };
    fx.sim<Spark[]>({
      name: 'sparks', facing: 'upright', init: initSparks, step: stepSparks,
      draw(list, pen, t, io) {
        const fo = fadeOut(t);
        const endS = flat ? 1 - ease.smooth(fo) : 1;
        const endA = soft ? 1 - fo : 1;
        if (endS <= 0.01 || endA <= 0.01) return;
        const floorY = io.floor?.y ?? -0.12;
        for (const p of list) {
          const age = t - p.birth;
          if (p.r <= io.density && age >= 0 && age < p.life && p.y >= floorY) {
            const ratio = age / p.life;
            const sz = p.size * (1 - ratio * ratio) * (flat ? endS : 1);
            if (sz >= 0.005) {
              const alpha = flat ? 1 : Math.min(1, (1 - ratio) * 1.5) * endA;
              pen.mark({ x: p.x, y: p.y, z: p.z, size: sz, aspect: 2.3, rot: Math.atan2(p.vy, p.vx),
                sprite: 'spark', color: p.tone, alpha, glow: lightBg ? 0.15 : 0.8 });
            }
          }
        }
      },
    });

    fx.sound('sweep', { at: tEnter, volume: 0.42, pitch: 0.85 });
    for (let i = 0; i < n; i++) {
      const f = i / Math.max(1, n - 1);
      fx.sound('tick', { at: tHit(i), volume: 0.16 + 0.12 * (1 - 0.5 * f), pitch: 1.42 - 0.5 * f });
    }
    if (!calm) fx.feel({ shake: 0.04 });
  };
}
