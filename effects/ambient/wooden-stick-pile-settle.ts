import { clamp01, defineEffect, ease, fall, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { looseStick, pileShadow, stickPile } from '../../shapes/wood-stick-pile.ts';

type Param = 'width' | 'height' | 'settle' | 'slide' | 'sticks' | 'stickLength' | 'scatter' | 'dust' | 'chips';

const DURATION = 2.35;
const HALF_PI = Math.PI / 2;

function buildPile(calm: boolean) {
  return function build(fx: Fx<Param>): void {
    const { width, height, settle, slide, sticks, stickLength, scatter, dust, chips } = fx.p as Record<Param, number>;
    const k = Math.sqrt(fx.intensity);
    const W = width * k;
    const H = height * k;
    const settleT = settle;
    const slideK = slide * (calm ? 0.78 : 1);
    const gravityK = fx.look.gravity;
    const wind = fx.look.wind;

    // Shared timeline, in seconds from the start of the play.
    const startSlump = 0.08;
    const settleProg = (t: number): number => ease.smooth(clamp01((t - startSlump) / settleT));
    const slideProg = (t: number): number => ease.out(clamp01((t - 0.10) / (settleT * 1.08)));
    // The pile flattens and sinks into the ground once it has come to rest, so nothing is left behind.
    const leave = (t: number): number => 1 - ease.smooth(clamp01((t - DURATION * 0.76) / (DURATION * 0.21)));

    // 1. Soft contact shadow on the ground under the pile, spreading as the heap slumps.
    fx.shape(pileShadow, {
      name: 'shadow',
      space: 'ground',
      dur: DURATION,
      size: [
        (u: number): number => W * 1.0 * (1 + 0.16 * settleProg(u * DURATION)) * leave(u * DURATION),
        (u: number): number => W * 0.42 * (1 + 0.16 * settleProg(u * DURATION)) * leave(u * DURATION),
      ],
      color: 'dark',
      color2: 'dark',
      alpha: 1,
      glow: 0,
    });

    // 2. The pile itself: a stacked woodpile that sinks, loosens and slides its top sticks down the sides.
    const scaleAt = (t: number): number => leave(t);
    fx.shape(stickPile, {
      name: 'pile',
      dur: DURATION,
      pos: (u: number): readonly [number, number] => [0, 0.5 * H * scaleAt(u * DURATION)],
      size: [
        (u: number): number => W * scaleAt(u * DURATION),
        (u: number): number => 0.5 * H * scaleAt(u * DURATION),
      ],
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      glow: 0,
      p: {
        settle: (u: number): number => settleProg(u * DURATION),
        slide: (u: number): number => slideProg(u * DURATION) * slideK,
      },
    });

    // 3. Loose sticks: real 3D cylinders leaning out of the pile, sliding down its slopes and settling on the ground.
    const nLoose = Math.max(1, Math.round(sticks * fx.intensity));
    for (let i = 0; i < nLoose; i++) {
      const side = i % 2 === 0 ? -1 : 1;
      const az = side > 0 ? fx.rand.range(-1.0, 1.0) : Math.PI + fx.rand.range(-1.0, 1.0);
      const at = Math.max(0.07, 0.10 + settleT * (0.06 + 0.64 * (i / Math.max(1, nLoose - 1))) + fx.rand.range(-0.04, 0.04));
      const dur = DURATION - at;
      const len = stickLength * k * fx.rand.range(0.84, 1.14);
      const stickR = 0.22 * len;
      const zf = stickR + 0.02;
      const z0 = Math.max(zf + 0.07, H * fx.rand.range(0.26, 0.78));
      // Falls from its height in the pile to rest on the ground exactly as its own layer ends.
      const g = (2 * (z0 - zf)) / (dur * dur);
      const r0 = W * fx.rand.range(0.0, 0.18) * (calm ? 0.8 : 1);
      const r1 = W * (0.48 + 0.52 * scatter) * fx.rand.range(0.80, 1.10) * (calm ? 0.82 : 1);
      const tiltStart = fx.rand.range(1.0, 1.38);
      const spin = fx.rand.range(-0.35, 0.35) * (calm ? 0.4 : 1);
      const grain = fx.rand.range(0, 1);

      const age = (u: number): number => u * dur;
      const radAt = (u: number): number => r0 + (r1 - r0) * ease.outCubic(u);
      const tiltAt = (u: number): number => tiltStart + (HALF_PI - tiltStart) * ease.outCubic(u);
      const aAt = (u: number): number => az + spin * 0.63 * age(u);
      const bAt = (u: number): number => tiltAt(u) + spin * age(u);
      const zAt = (u: number): number => z0 - 0.5 * g * gravityK * age(u) * age(u);
      const windX = (u: number): number => 0.5 * wind * age(u) * age(u);
      const leaveStick = (u: number): number => 1 - ease.inCubic(clamp01((u - 0.86) / 0.14));
      const sizeAt = (u: number): number => len * leaveStick(u);

      const axisOf = (u: number): readonly [number, number, number] => {
        const a = aAt(u);
        const b = bAt(u);
        return [Math.cos(a) * Math.sin(b), Math.sin(a) * Math.sin(b), Math.cos(b)];
      };
      const pos2 = (u: number): readonly [number, number] => {
        const r = radAt(u);
        const s = sizeAt(u);
        const ax = axisOf(u);
        const cx = r * Math.cos(az) + windX(u) + 0.5 * s * ax[0];
        const cy = r * Math.sin(az) + 0.5 * s * ax[1];
        const cz = zAt(u) + 0.5 * s * ax[2];
        return [cx, cy * 0.5 + cz * 0.866];
      };
      const rot2 = (u: number): number => {
        const a = aAt(u);
        const b = bAt(u);
        const sx = Math.cos(a) * Math.sin(b);
        const sy = Math.sin(a) * Math.sin(b) * 0.5 + Math.cos(b) * 0.866;
        return Math.atan2(sy, sx);
      };
      const screenLen = (u: number): number => {
        const a = aAt(u);
        const b = bAt(u);
        const sx = Math.cos(a) * Math.sin(b);
        const sy = Math.sin(a) * Math.sin(b) * 0.5 + Math.cos(b) * 0.866;
        return Math.max(0.34, Math.hypot(sx, sy));
      };

      fx.mesh({
        name: 'sticks',
        geometry: 'column',
        at,
        dur,
        pos: [0, 0, z0],
        radius: radAt,
        rot: az,
        tilt: tiltAt,
        size: sizeAt,
        speed: 0,
        lift: 0,
        gravity: g,
        spin,
        variation: 0,
        color: 'primary',
        color2: 'secondary',
        color3: 'accent',
        rim: 0.85,
        emissive: 0.05,
        fallback: {
          shape: looseStick,
          spec: {
            name: 'sticks',
            at,
            dur,
            pos: pos2,
            size: [
              (u: number): number => 0.52 * sizeAt(u) * screenLen(u),
              (u: number): number => 0.23 * sizeAt(u),
            ],
            rot: rot2,
            color: 'primary',
            color2: 'secondary',
            color3: 'accent',
            glow: 0,
            p: { grain },
          },
        },
      });
    }

    // 4. Dust kicked out from the foot of the pile as it slumps (3D volume emission).
    const dustN = Math.round(dust * fx.intensity);
    if (dustN > 0) {
      const emit = 0.22 + settleT * 0.85;
      const dustLife = 0.82;
      for (const side of [-1, 1]) {
        fx.field({
          name: 'dust',
          at: 0.08 + (side > 0 ? 0 : 0.06),
          dur: emit + dustLife,
          count: Math.max(1, Math.round(dustN * 0.5)),
          emit,
          life: [0.46, dustLife],
          sprite: 'puff',
          from3d: { shape: 'box', w: W * 0.36, h: H * 0.08, d: W * 0.8, at: [side * W * 0.72, H * 0.07, 0] },
          dir: side > 0 ? 0 : Math.PI,
          spread: 1.05,
          tilt: 0.42,
          speed: [0.28 * k, 0.9 * k],
          drag: 2.1,
          gravity: -0.26,
          size: [0.16 * k, 0.36 * k],
          sizeOver: keys([0, 0.35], [0.25, 1], [0.75, 1.2], [1, 0]),
          color: ['primary', 'secondary', 'accent'],
          alpha: 0.5,
          alphaOver: keys([0, 0], [0.12, 1], [0.7, 0.8], [1, 0]),
          glow: 0.05,
        });
      }
    }

    // 5. Wood chips flicked off the pile while it shifts (3D volume emission, real gravity).
    const chipN = Math.round(chips * fx.intensity);
    if (chipN > 0) {
      const emit = 0.18 + settleT * 0.72;
      const chipLife = 0.68;
      fx.field({
        name: 'chips',
        at: 0.12,
        dur: emit + chipLife,
        count: chipN,
        emit,
        life: [0.34, chipLife],
        sprite: 'shard',
        from3d: { shape: 'sphere', r: W * 0.5, at: [0, H * 0.38, 0] },
        dir: HALF_PI,
        spread: 1.9,
        tilt: 0.4,
        speed: [1.05 * k, 2.35 * k],
        drag: 0.7,
        gravity: 4.4,
        size: [0.028 * k, 0.06 * k],
        aspect: [1.8, 3.4],
        rot: [0, TAU],
        spin: [-7, 7],
        sizeOver: fall(0.58, ease.in),
        color: ['accent', 'primary', 'secondary'],
        glow: 0.14,
      });
    }

    fx.signal('settled', startSlump + settleT);
    fx.sound('heavy', { at: 0.12 + settleT * 0.3, pitch: 0.72, volume: 0.34 });
    fx.sound('sweep', { at: 0.1, pitch: 0.58, volume: 0.22 });
    fx.sound('pop', { at: 0.16 + settleT * 0.62, pitch: 0.7, volume: 0.18 });
    fx.feel({ at: startSlump + settleT * 0.35, shake: 0.07 });
  };
}

export default defineEffect({
  id: 'ambient.wooden-stick-pile-settle',
  title: 'Wooden stick pile settling',
  category: 'ambient',
  use: 'Place on a stacked pile of cut wooden sticks when it is disturbed, so the heap sinks, slides and settles with dust and chips.',
  find: {
    en: [
      'wooden stick pile settling and sliding',
      'stacked firewood heap slumping',
      'logs sliding off a pile',
      'woodpile settling down',
      'stick stack shifting',
    ],
    zh: ['木棍堆沉降滑落', '木柴堆松动', '木棒堆塌落', '木料堆滑落', '原木堆沉实'],
  },
  events: ['land.heavy', 'break.wood'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  extentMax: 3.45,
  center: [0, 0.4],
  kind: 'debris',
  objects: ['pile'],
  params: {
    width: { default: 1.35, min: 0.95, max: 1.85, about: 'Half-width of the stick pile in units.' },
    height: { default: 1.05, min: 0.72, max: 1.45, about: 'Height of the stacked pile in units.' },
    settle: { default: 0.9, min: 0.55, max: 1.35, about: 'Seconds the pile takes to sink and loosen.' },
    slide: { default: 0.55, min: 0.25, max: 0.9, about: 'How far the top sticks slide down the sides.' },
    sticks: { default: 5, min: 2, max: 9, about: 'How many loose sticks slide out of the pile.' },
    stickLength: { default: 0.72, min: 0.5, max: 1.05, about: 'Length of each loose wooden stick in units.' },
    scatter: { default: 0.5, min: 0.28, max: 0.92, about: 'How far loose sticks spread out from the pile.' },
    dust: { default: 18, min: 0, max: 36, about: 'Dust puffs at the foot of the pile, 0 for none.' },
    chips: { default: 22, min: 6, max: 44, about: 'Wood chips flicked off as the pile shifts.' },
  },
  variants: {
    oakPile: {
      about: 'A heavy oak woodpile slumps slowly with a few thick sticks and little dust.',
      colors: ['#b97942', '#5c3520', '#ffd08a', '#fff3d6'],
      speed: 0.84,
      params: { width: 1.55, height: 1.22, settle: 1.25, slide: 0.42, sticks: 4, stickLength: 0.9, scatter: 0.42, dust: 10, chips: 14 },
    },
    kindling: {
      about: 'A small heap of pale pine sticks skitters apart quickly in a cloud of chips and dust.',
      colors: ['#f0cf92', '#9a6a3a', '#fff3c4'],
      speed: 1.22,
      params: { width: 1.05, height: 0.8, settle: 0.62, slide: 0.82, sticks: 9, stickLength: 0.55, scatter: 0.8, dust: 28, chips: 40 },
    },
    timber: {
      about: 'A broad pile of long timbers slides far down both sides with a slow, heavy settle.',
      colors: ['#9a6b43', '#4a2c1c', '#e2a96b', '#ffe7c2'],
      speed: 0.78,
      params: { width: 1.85, height: 1.4, settle: 1.3, slide: 0.86, sticks: 5, stickLength: 1.0, scatter: 0.68, dust: 6, chips: 20 },
    },
  },
  build: buildPile(false),
  reduced: buildPile(true),
});
