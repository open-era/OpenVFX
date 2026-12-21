import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

type Params = 'reach' | 'arc' | 'tailWidth' | 'sweep' | 'rocks' | 'stoneSize' | 'stones' | 'dust' | 'flour' | 'push';

const DURATION = 1.45;
/** When the tail starts its swing, in seconds. */
const SW0 = 0.12;
/** The tail's root above the spot it sweeps. */
const PIVOT_Y = 1.42;
/** Where the tail's base sits from its root. */
const BASE_R = 0.34;
/** Straight below the root: the arc the tail sweeps passes through the play spot. */
const MID = -Math.PI / 2;

export default defineEffect({
  id: 'earth.tail-sweep-pebbles',
  title: 'Tail sweep clearing pale stones',
  category: 'earth',
  use: "Play on the floor at a creature's side when its tail sweeps low in an arc, shoving pale stones aside and scattering dust and flour.",
  find: {
    en: [
      'tail sweep clearing pale stones',
      'tail sweeping pebbles aside',
      'big tail wiping stones off paving',
      'tail brushing dust and gravel',
      'tail sweep clearing dust',
      'tail swish scatter stones',
    ],
    zh: ['尾巴扫清浅色石子', '尾巴扫开卵石', '尾巴扫尘扬尘', '大尾巴横扫石子', '尾巴拂开碎石'],
  },
  events: ['attack.slash', 'attack.melee'],
  elemental: true,
  timing: 'once',
  duration: DURATION,
  extent: 2.12,
  extentMax: 3.15,
  center: [0.35, 0.27],
  kind: 'debris',
  objects: ['tail'],
  params: {
    reach: { default: 1.55, min: 1.3, max: 1.8, about: 'Length of the tail from its root to the tip of the sweep.' },
    arc: { default: 1.02, min: 0.72, max: 1.28, about: 'Half-angle of the arc the tail sweeps across, in radians.' },
    tailWidth: { default: 0.68, min: 0.46, max: 0.9, about: 'Thickness of the tail at its widest point.' },
    sweep: { default: 0.5, min: 0.34, max: 0.68, about: 'Seconds the tail takes to swing across the arc.' },
    rocks: { default: 6, min: 3, max: 7, about: 'Number of big pale stones kicked up along the sweep.' },
    stoneSize: { default: 0.15, min: 0.1, max: 0.21, about: 'Radius of a big pale stone.' },
    stones: { default: 68, min: 28, max: 140, about: 'Number of small pale pebbles lifted and scattered.' },
    dust: { default: 64, min: 24, max: 100, about: 'Number of dust puffs raised along the swept arc.' },
    flour: { default: 170, min: 70, max: 290, about: 'Number of fine pale grains drifting in the air.' },
    push: { default: 1.85, min: 1.2, max: 2.6, about: 'Force of the sweep that shoves the stones aside.' },
  },
  variants: {
    thickTail: {
      about: 'A thick, heavy tail grinds slowly across the paving and heaves up big stones and a wall of dust.',
      colors: ['#c9b79c', '#7c6750', '#fff1d6', '#3c2f22'],
      speed: 0.9,
      params: { tailWidth: 0.82, sweep: 0.66, reach: 1.7, stoneSize: 0.16, rocks: 7, stones: 118, dust: 58, flour: 210, push: 1.5 },
    },
    dustCloud: {
      about: 'A dry sweep raises a thick pale cloud of flour-fine dust that hangs over the cleared paving.',
      colors: ['#f1e4c8', '#b59b74', '#fffdf2', '#6f5a3e'],
      speed: 1.05,
      params: { dust: 64, flour: 280, sweep: 0.44, push: 1.45, stones: 44, tailWidth: 0.52 },
    },
    quickFlick: {
      about: 'A snappy narrow tail flicks the pebbles far across the floor with hardly any dust.',
      colors: ['#8feeff', '#5b6cff', '#ffd1f2', '#ffffff'],
      params: { sweep: 0.34, arc: 1.24, tailWidth: 0.48, push: 2.5, dust: 24, flour: 72, rocks: 4, stoneSize: 0.11 },
    },
    mini: {
      about: 'A small nimble sweep that scatters a few little pebbles for a tiny creature.',
      colors: ['#ffd166', '#c1121f', '#fff3c4', '#2b1a1a'],
      scale: 0.84,
      params: { reach: 1.42, arc: 0.92, tailWidth: 0.52, sweep: 0.38, rocks: 4, stoneSize: 0.1, stones: 40, dust: 24, flour: 95, push: 1.6 },
    },
  },
  build(fx: Fx<Params>) {
    const { reach, arc, tailWidth, sweep, rocks, stoneSize, stones, dust, flour, push } =
      fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const skew = fx.rand.range(-0.09, 0.09);
    const mid = MID + skew;
    const a0 = mid - arc;
    const a1 = mid + arc;
    const R = reach * k;
    const py = PIVOT_Y * k;
    const r0 = BASE_R * k;

    // The tail swings left to right, fast out of the corner and slowing as it crosses the pebbles.
    const swing = (t: number): number => ease.outCubic(clamp01((t - SW0) / sweep));
    const tipAngle = (t: number): number => a0 + 2 * arc * swing(t);
    const reachTime = (p: number): number => SW0 + sweep * (1 - Math.cbrt(Math.max(0, 1 - p)));
    /** How long the tail and its arc trail stay on screen. */
    const wingDur = SW0 + sweep + 0.32;

    // ---- The tail itself: a curved ground ribbon with a brighter ridge along it.
    const retractAt = (t: number): number => 1 - ease.smooth(clamp01((t - (SW0 + sweep)) / 0.2));
    const tailShow = (t: number): number =>
      ease.smooth(clamp01(t / 0.03)) * (1 - ease.smooth(clamp01((t - (SW0 + sweep + 0.12)) / 0.1)));
    const curl = 0.22 + 0.12 * arc;
    const tailPath = (s: number, u: number): [number, number] => {
      const t = u * wingDur;
      const ang = tipAngle(t) - curl * Math.pow(1 - s, 1.45);
      const ret = 0.12 + 0.88 * retractAt(t);
      const rad = r0 + (R - r0) * Math.pow(s, 0.92) * ret;
      return [Math.cos(ang) * rad, py + Math.sin(ang) * rad];
    };
    const tailTaper = (s: number): number =>
      Math.pow(Math.min(1, s / 0.26), 0.6) * Math.pow(1 - s, 0.52) / 0.8;
    const solidShow = (w: number): number => clamp01((w - 0.1) / 0.9);
    fx.ribbon({
      name: 'tail', space: 'ground', dur: wingDur, segments: 20,
      path: tailPath, width: u => tailWidth * k * solidShow(tailShow(u * wingDur)), taper: tailTaper,
      color: ['secondary', 'secondary', 'primary', 'accent'], glow: 0.2,
    });
    fx.ribbon({
      name: 'tail', space: 'ground', dur: wingDur, segments: 20,
      path: tailPath, width: u => tailWidth * k * 0.42 * solidShow(tailShow(u * wingDur)), taper: tailTaper,
      color: ['primary', 'accent', 'core'], glow: 0.5,
    });

    // ---- The swept arc glowing along the paving behind the tail tip.
    const sweepShow = (t: number): number =>
      ease.smooth(clamp01(t / 0.08)) * (1 - ease.smooth(clamp01((t - (SW0 + sweep)) / 0.26)));
    const trailSpan = 0.5 + 0.55 * arc;
    fx.ribbon({
      name: 'sweep', space: 'ground', dur: wingDur, segments: 22,
      path: (s, u) => {
        const head = tipAngle(u * wingDur);
        const start = Math.max(a0, head - trailSpan);
        const ang = start + (head - start) * s;
        const rad = R * (0.985 - 0.09 * (1 - s));
        return [Math.cos(ang) * rad, py + Math.sin(ang) * rad];
      },
      width: u => 0.42 * k * solidShow(sweepShow(u * wingDur)), taper: s => Math.pow(s, 0.8),
      color: ['accent', 'secondary', 'secondary', 'core'], glow: 0.65,
    });

    // ---- Pale stones resting along the arc, cleared one by one as the tail tip reaches their bearing.
    const restLife = SW0 + sweep + 0.08;
    fx.sprites({
      name: 'stones', space: 'ground', sprite: 'shard',
      count: Math.max(4, Math.round(stones * 0.28 * fx.intensity)),
      life: restLife,
      from: { shape: 'arc', r: R * 0.95, a0: a0 + 0.06, a1: a1 - 0.01, at: [0, py] },
      speed: 0,
      size: [stoneSize * 0.58 * k, stoneSize * 1.02 * k], aspect: [0.75, 1.35], rot: [0, Math.PI * 2],
      color: 'accent', glow: 0.1,
      each(part) {
        const ang = Math.atan2(part.y - py, part.x);
        if (tipAngle(part.age) >= ang - 0.02) part.alpha = 0;
      },
    });

    // The 3D region of the swept arc, for dust and stones lifted out of the floor.
    const xL = Math.cos(a0) * R, yL = py + Math.sin(a0) * R;
    const xM = Math.cos(mid) * R, yM = py + Math.sin(mid) * R;
    const xR = Math.cos(a1) * R, yR = py + Math.sin(a1) * R;
    const bx = (Math.min(xL, xM, xR) + Math.max(xL, xM, xR)) / 2;
    const by = (Math.min(yL, yM, yR) + Math.max(yL, yM, yR)) / 2;
    const bw = Math.max(xL, xM, xR) - Math.min(xL, xM, xR) + 0.24 * k;
    const bh = Math.max(yL, yM, yR) - Math.min(yL, yM, yR) + 0.18 * k;
    const dir = MID + skew + 0.28;

    // ---- Small pale pebbles lifted in 3D from the floor along the swept arc and tossed outward.
    fx.field({
      name: 'stones', sprite: 'shard', space: 'ground',
      at: SW0 + 0.02, emit: sweep * 0.78,
      count: Math.round(stones * fx.intensity),
      life: [0.42, 0.7],
      from3d: { shape: 'box', at: [bx, by, 0.07 * k], w: bw, h: bh, d: 0.14 * k },
      dir, spread: 1.75, tilt: 0.95,
      speed: [push * 0.9 * k, push * 1.7 * k], drag: 0.5, dragZ: 0.4,
      gravity: 0.5, gravityZ: -4.1 * push * k,
      size: [stoneSize * 0.55 * k, stoneSize * 1.0 * k],
      aspect: [0.78, 1.35], rot: [0, Math.PI * 2], spin: [-9, 9],
      sizeOver: keys([0, 0.55], [0.08, 1], [0.8, 0.95], [1, 0]),
      alphaOver: keys([0, 1], [0.72, 1], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0,
    });

    // ---- Soft dust puffs rolled up off the floor in 3D behind the sweeping tail.
    fx.field({
      name: 'dust', sprite: 'puff', space: 'ground',
      at: SW0 + 0.03, emit: sweep * 0.78,
      count: Math.round(dust * fx.intensity),
      life: [0.44, 0.74],
      from3d: { shape: 'box', at: [bx, by, 0.09 * k], w: bw, h: bh, d: 0.2 * k },
      dir: MID + skew + 0.3, spread: 2.0, tilt: 0.72,
      speed: [0.4 * k, 1.1 * k], drag: 1.5, dragZ: 1.4,
      gravity: 0.3, gravityZ: -0.6,
      size: [0.16 * k, 0.3 * k],
      sizeOver: keys([0, 0.25], [0.1, 0.72], [0.4, 1.15], [1, 0]),
      alphaOver: keys([0, 0], [0.07, 0.92], [0.58, 0.72], [1, 0]),
      color: ['primary', 'secondary', 'secondary'], glow: 0.12,
    });

    // ---- Flour-fine pale grains catching the light and curling through the air.
    fx.field({
      name: 'flour', sprite: 'mote', space: 'ground',
      at: SW0 + 0.03, emit: sweep * 0.78,
      count: Math.round(flour * fx.intensity),
      life: [0.34, 0.62],
      from3d: { shape: 'box', at: [bx, by, 0.09 * k], w: bw, h: bh, d: 0.18 * k },
      dir: MID + skew + 0.25, spread: 2.1, tilt: 0.92,
      speed: [push * 0.5 * k, push * 1.2 * k], drag: 0.8, dragZ: 1.0,
      gravity: 0.4, gravityZ: -2.4,
      flow: { strength: 0.22 * k, scale: 0.45 * k, scroll: 1.8, z: 0.16 * k },
      size: [0.028 * k, 0.062 * k],
      sizeOver: keys([0, 0.4], [0.1, 1], [0.74, 0.7], [1, 0]),
      alphaOver: keys([0, 0], [0.06, 0.9], [0.6, 0.7], [1, 0]),
      color: ['core', 'accent', 'secondary'], glow: 0.45,
    });

    // ---- Big faceted pale stones tumbling in 3D: one each at stations along the arc, timed to the tail tip.
    const stations = Math.max(3, Math.min(7, Math.round(rocks)));
    const rockDur = 0.8;
    const rockSize = keys([0, 0.4], [0.08, 1], [0.78, 1], [0.97, 0], [1, 0]);
    for (let i = 0; i < stations; i += 1) {
      const p = clamp01(0.1 + 0.82 * ((i + 0.5) / stations + fx.rand.range(-0.1, 0.1)));
      const ang = a0 + 2 * arc * p;
      const tAt = reachTime(p);
      const rr = R * (0.94 + fx.rand.range(0, 0.07));
      const sx = Math.cos(ang) * rr;
      const sy = py + Math.sin(ang) * rr;
      const launch = Math.atan2(
        0.68 * Math.sin(ang) + 0.62 * Math.cos(ang),
        0.68 * Math.cos(ang) - 0.62 * Math.sin(ang),
      );
      const sSpeed = push * k * (0.8 + 0.34 * fx.rand.next());
      const sLift = push * k * (0.95 + 0.45 * fx.rand.next());
      const sSize = stoneSize * k * (0.8 + 0.42 * fx.rand.next());
      fx.mesh({
        name: 'stones', at: tAt, dur: rockDur, geometry: 'chunks', count: 1,
        pos: [sx, sy, 0.08 * k], radius: 0.03 * k, rot: launch,
        size: u => sSize * rockSize(u),
        speed: sSpeed, lift: sLift, gravity: 4.0 * push * k, drag: 0.55, spin: 8.5, variation: 0.16,
        color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.62, emissive: 0.15,
        fallback: 'none',
      });
      if (i % 2 === 0) fx.sound('hit', { at: tAt + 0.02, volume: 0.2, pitch: 0.62 + 0.09 * i });
    }

    fx.sound('sweep', { at: SW0, volume: 0.5, pitch: 0.8 });
    fx.sound('whoosh', { at: SW0 + 0.02, volume: 0.35, pitch: 0.7 });
    fx.feel({ at: SW0 + sweep * 0.4, shake: 0.12 });
  },
});
