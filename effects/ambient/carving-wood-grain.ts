import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Pen, SimIo } from '../../core/index.ts';
import { carvingKnife, carvedGroove, darkPlank, woodGrain } from '../../shapes/carving-wood-grain.ts';

const DUR = 1.85;
const CUT_START = 0.12;
/** Everything is drawn smaller and gone by this time, before DUR, so stepped themes never pop. */
const GONE = 1.6;
const FADE = 0.2;

/** Quick, clean end: small shrink in the flat themes and a gentle fade in the soft ones. */
const fadeOut = (t: number): number => Math.pow(clamp01((GONE - t) / FADE), 1.5);

type Params =
  | 'span'
  | 'depth'
  | 'width'
  | 'wave'
  | 'drift'
  | 'carveTime'
  | 'grain'
  | 'curl'
  | 'chips'
  | 'dust';

interface Chip {
  born: number;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  rot: number;
  spin: number;
  len: number;
  wid: number;
  kind: number;
  rest: number;
}

export default defineEffect({
  id: 'ambient.carving-wood-grain',
  title: 'Carving reveals wood grain',
  category: 'ambient',
  use: 'Play on a dark wooden board on the ground when a carving knife scores a bright groove across its grain.',
  find: {
    en: ['carving reveals dark wood grain', 'knife cuts a bright groove in wood', 'wood carving groove', 'whittling a plank', 'exposing fresh wood'],
    zh: ['雕刻露出深色木纹', '刻刀划出亮槽', '木工刻槽', '削开木头露木纹'],
  },
  events: ['hit.light', 'attack.slash'],
  timing: 'once',
  duration: DUR,
  extent: 2.4,
  extentMax: 2.6,
  kind: 'trace',
  objects: ['plank', 'grain'],
  params: {
    span: { default: 1.72, min: 1.3, max: 2.05, about: 'Half-length of the board and the reach of the cut.' },
    depth: { default: 0.78, min: 0.58, max: 0.96, about: 'Half-depth of the board from front to back.' },
    width: { default: 0.2, min: 0.12, max: 0.28, about: 'Breadth of the bright groove the blade opens.' },
    wave: { default: 0.16, min: 0.03, max: 0.27, about: 'Sideways wave of the carving path across the board.' },
    drift: { default: 0.08, min: -0.16, max: 0.16, about: 'Slant of the carving path from one end of the board to the other.' },
    carveTime: { default: 0.78, min: 0.46, max: 1.02, about: 'Seconds the blade takes to cross the board.' },
    grain: { default: 0.8, min: 0.35, max: 1, about: 'Strength of the dark wood grain lines already on the board.' },
    curl: { default: 0.18, min: 0.1, max: 0.24, about: 'Radius of the curled shavings peeling off the blade.' },
    chips: { default: 16, min: 6, max: 32, about: 'Number of wood chips thrown off the cut.' },
    dust: { default: 36, min: 10, max: 70, about: 'Number of fine dust motes lifting along the cut.' },
  },
  variants: {
    fineEngraving: {
      about: 'A thin fast incision with only a tiny curl and a few specks of dust.',
      params: { width: 0.12, wave: 0.05, carveTime: 0.48, curl: 0.1, chips: 6, dust: 10, grain: 0.55 },
    },
    deepFlute: {
      about: 'A broad slow flute scooped deep across heavier grain, throwing big curls and chips.',
      params: { width: 0.28, wave: 0.22, carveTime: 1, curl: 0.24, chips: 30, dust: 64, grain: 1 },
    },
    roughChisel: {
      about: 'A quick rough slash that skips the curls and sprays many chips and dust.',
      params: { width: 0.24, wave: 0.27, drift: -0.12, carveTime: 0.5, curl: 0.1, chips: 32, dust: 70, grain: 0.45 },
      speed: 1.25,
      parts: { shavings: { off: true } },
    },
  },
  build(fx) {
    const { span, depth, width, wave, drift, carveTime, grain, curl, chips: chipCount, dust } = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const sizeK = Math.pow(fx.intensity, 0.18);
    const phase = fx.rand.angle();
    const knotX = fx.rand.range(-0.34, 0.36);
    const knotY = fx.rand.range(-0.26, 0.26);
    const x0 = -0.82;
    const x1 = 0.82;
    const pathY = (xu: number) => drift * xu + wave * Math.sin(xu * 2.2 + phase);
    const pathSlope = (xu: number) => drift + wave * 2.2 * Math.cos(xu * 2.2 + phase);
    const point = (s: number): [number, number] => {
      const xu = x0 + (x1 - x0) * clamp01(s);
      return [xu * span, pathY(xu) * depth];
    };
    const tangent = (s: number): [number, number] => {
      const xu = x0 + (x1 - x0) * clamp01(s);
      const dx = (x1 - x0) * span;
      const dy = pathSlope(xu) * depth * (x1 - x0);
      const n = Math.hypot(dx, dy) || 1;
      return [dx / n, dy / n];
    };
    const linear = (t: number) => clamp01((t - CUT_START) / carveTime);
    // A steady carving stroke with a soft start and finish.
    const progress = (u: number) => {
      const s = linear(u * DUR);
      return 0.42 * s + 0.58 * (s * s * (3 - 2 * s));
    };
    const boardFade = (u: number) => fadeOut(u * DUR);
    const bladeSize = sizeK * (0.46 + 0.72 * width) * k;

    // The wooden board and its grain are already fully there on the first frame.
    fx.shape(darkPlank, {
      name: 'plank', space: 'ground', dur: DUR, size: [span, depth],
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: boardFade, p: { bevel: 1, wear: 0.5 },
    });
    fx.shape(woodGrain, {
      name: 'grain', space: 'ground', dur: DUR, size: [span, depth],
      color: 'secondary', color2: 'accent', color3: 'primary',
      alpha: boardFade,
      p: { strength: grain, knotX, knotY, lines: 3.1, phase: phase * 1.7 + knotX * 4 },
    });

    // The bright groove the blade opens.
    fx.shape(carvedGroove, {
      name: 'groove', space: 'ground', dur: DUR, size: [span, depth],
      color: 'accent', color2: 'core', color3: 'secondary',
      alpha: boardFade,
      p: { cut: u => progress(u), wave, w: (0.5 * width) / depth, slope: drift, phase, depth: 1 },
    });

    // The carving knife riding the head of the cut.
    const bladeEnvelope = (t: number) => ease.smooth(clamp01((t - (CUT_START - 0.09)) / 0.11))
      * ease.outCubic(clamp01((CUT_START + carveTime + 0.2 - t) / 0.2));
    const bladeMiddle = (u: number): [number, number] => {
      const s = progress(u);
      const [px, py] = point(s);
      const [tx, ty] = tangent(s);
      const back = 0.42 * bladeSize;
      return [px - tx * back, py - ty * back];
    };
    fx.shape(carvingKnife, {
      name: 'blade', space: 'ground', dur: DUR,
      pos: bladeMiddle,
      rot: u => {
        const [tx, ty] = tangent(progress(u));
        return Math.atan2(ty, tx);
      },
      size: u => bladeSize * bladeEnvelope(u * DUR),
      color: 'accent', color2: 'core', color3: 'secondary',
      p: { glint: u => 0.34 + 0.3 * Math.sin(u * DUR * 26 + phase) },
    });

    // Wood shavings curling away from the cut head, lying over the plank around the groove.
    const shK = k * Math.sqrt(curl / 0.18);
    const curls = [
      { side: 1, back: 0.03, turns: 2.5, w: 0.125, colors: ['secondary', 'primary', 'accent', 'core'] as const },
      { side: -1, back: 0.065, turns: -2.1, w: 0.098, colors: ['primary', 'accent', 'core', 'accent'] as const },
      { side: 1, back: 0.1, turns: 1.85, w: 0.075, colors: ['secondary', 'primary', 'core'] as const },
    ];
    curls.forEach((curlDef, j) => {
      const phi = phase * 1.4 + j * 2.35;
      const env = (t: number) => ease.smooth(clamp01((t - CUT_START - j * 0.05 + 0.02) / 0.14))
        * Math.pow(clamp01((GONE - 0.05 * j - t) / 0.3), 1.5);
      fx.ribbon({
        name: 'shavings', space: 'ground', dur: DUR, segments: 26, glow: 0.05,
        color: curlDef.colors as unknown as readonly ('secondary' | 'primary' | 'accent' | 'core')[],
        width: curlDef.w * shK,
        alpha: u => env(u * DUR),
        taper: s => 0.24 + 0.76 * Math.sin(Math.PI * (0.08 + 0.84 * s)),
        path(s, u) {
          const t = u * DUR;
          const prog = progress(u);
          const sa = Math.max(0, prog - curlDef.back * (0.5 + 0.5 * ease.smooth(clamp01(t / 0.55))));
          const [ax, ay] = point(sa);
          const [tx, ty] = tangent(sa);
          const nx = -ty * curlDef.side;
          const ny = tx * curlDef.side;
          const peel = ease.outCubic(clamp01((t - CUT_START + 0.04 - j * 0.04) / 0.34));
          const driftBack = ease.smooth(clamp01((t - (CUT_START + carveTime * 0.3)) / 0.6));
          const spin = phi + curlDef.side * 0.95 * (t - CUT_START);
          const a = spin + s * curlDef.turns * Math.PI;
          const r = curl * (0.22 + 0.86 * s) * (0.5 + 0.5 * peel) * (1 + 0.28 * driftBack);
          const offN = curl * (0.68 + 0.34 * peel) * (1 + 0.42 * driftBack);
          const offT = -curl * (0.42 + 0.22 * j) * (0.35 + 0.65 * driftBack);
          return [ax + nx * offN + tx * offT + Math.cos(a) * r, ay + ny * offN + ty * offT + Math.sin(a) * r * 0.88];
        },
      });
    });

    // Wood chips skidding and hopping over the board, thrown out at the blade head.
    fx.sim<Chip[]>({
      name: 'chips', space: 'ground',
      init(rng) {
        const n = Math.max(1, Math.round(chipCount * fx.intensity));
        return Array.from({ length: n }, (_, i) => {
          const frac = (i + rng.range(0.08, 0.92)) / n;
          const born = CUT_START + frac * carveTime;
          const s = progress(born / DUR);
          const [px, py] = point(s);
          const [tx, ty] = tangent(s);
          const side = rng.sign();
          const nx = -ty * side;
          const ny = tx * side;
          const kick = rng.range(0.44, 1.14) * k;
          return {
            born,
            x: px + nx * rng.range(0, 0.06) + tx * rng.range(-0.05, 0.05),
            y: py + ny * rng.range(0, 0.06) + ty * rng.range(-0.05, 0.05),
            z: rng.range(0.015, 0.05),
            vx: nx * kick + tx * rng.range(0.06, 0.46),
            vy: ny * kick + ty * rng.range(0.06, 0.46),
            vz: rng.range(0.9, 2.1) * (fx.reduced ? 0.45 : 1),
            rot: rng.angle(),
            spin: rng.range(5.5, 12.5) * rng.sign(),
            len: rng.range(0.095, 0.19),
            wid: rng.range(0.04, 0.078),
            kind: i % 4,
            rest: 0,
          };
        });
      },
      step(chips, dt, t, _rng, io) {
        for (const c of chips) {
          if (t >= c.born && c.rest === 0) {
            c.vz -= 4.6 * dt * io.gravity;
            c.vx += io.wind * dt;
            c.vx -= c.vx * 2.4 * dt;
            c.vy -= c.vy * 2.4 * dt;
            c.vz -= c.vz * 0.55 * dt;
            c.x += c.vx * dt;
            c.y += c.vy * dt;
            c.z += c.vz * dt;
            c.rot += c.spin * dt * (c.z > 0.03 ? 1 : 0.25);
            if (c.z < 0.014 && c.vz < 0) {
              c.z = 0.014;
              c.vz = -c.vz * (io.floor?.bounce ?? 0.32);
              const fr = 1 - (io.floor?.friction ?? 0.5);
              c.vx *= fr;
              c.vy *= fr;
              c.spin *= 0.5;
              if (c.vz < 0.16) {
                c.vz = 0;
                c.rest = t;
              }
            }
          }
        }
      },
      draw(chips, pen: Pen, t: number, io: SimIo) {
        const visible = Math.round(chips.length * io.density);
        for (let i = 0; i < chips.length && i < visible; i++) {
          const c = chips[i] as Chip;
          const age = t - c.born;
          const alpha = ease.smooth(clamp01(age / 0.05)) * fadeOut(t);
          if (age >= 0 && alpha > 0.01) {
            const grow = ease.outCubic(clamp01(age / 0.09));
            const len = c.len * sizeK * (0.55 + 0.45 * grow);
            const wid = c.wid * sizeK * (0.55 + 0.45 * grow);
            const air = clamp01(c.z / 0.12);
            const rot = c.rot + 0.22 * Math.sin(age * 6 + i) * air;
            const dx = Math.cos(rot);
            const dy = Math.sin(rot);
            const nx = -dy;
            const ny = dx;
            const face = c.kind === 0 ? 'primary' : c.kind === 1 ? 'secondary' : c.kind === 2 ? 'accent' : 'primary';
            pen.mark({
              x: c.x, y: c.y, z: c.z, size: wid, aspect: len / Math.max(wid, 1e-4), rot,
              sprite: c.kind === 3 ? 'square' : 'diamond', color: face, alpha, glow: 0.05,
            });
            pen.mark({
              x: c.x + nx * wid * 0.42, y: c.y + ny * wid * 0.42, z: c.z + 0.006, size: wid * 0.42,
              aspect: (len * 0.86) / Math.max(wid * 0.42, 1e-4), rot: rot + 0.1, sprite: 'diamond',
              color: 'core', alpha: alpha * 0.95, glow: 0.2,
            });
            if (c.kind === 2) {
              pen.mark({
                x: c.x - nx * wid * 0.55, y: c.y - ny * wid * 0.55, z: c.z + 0.004, size: wid * 0.28,
                aspect: (len * 0.6) / Math.max(wid * 0.28, 1e-4), rot: rot - 0.2, sprite: 'streak',
                color: 'accent', alpha, glow: 0.1,
              });
            }
          }
        }
      },
    });

    // Fine pale dust lifting off the cut through the whole stroke.
    fx.field({
      name: 'dust', space: 'ground', sprite: 'mote',
      at: CUT_START, count: Math.round(dust * fx.intensity), emit: carveTime,
      life: [0.3, 0.6],
      from3d: { shape: 'box', at: [0, 0, 0.04], w: span * 1.5, h: depth * 1.25, d: 0.03 },
      dir: Math.PI / 2, tilt: 1.15, spread: 2.6,
      speed: [0.16, 0.52],
      gravity: 0, gravityZ: -0.5, dragZ: 1.4, drag: 2,
      flow: { strength: 0.06, z: 0.16, scale: 0.55, scroll: 1.3 },
      size: [0.03, 0.068], sizeOver: u => 0.7 + 0.5 * Math.sin(Math.PI * u),
      alphaOver: fade(0.12, 0.45),
      color: ['core', 'accent', 'primary'], glow: 0.55,
    });

    fx.sound('slash', { at: CUT_START - 0.03, volume: 0.42, pitch: 1.15 });
    fx.sound('sweep', { at: CUT_START + 0.04, volume: 0.26, pitch: 1.35 });
  },
});
