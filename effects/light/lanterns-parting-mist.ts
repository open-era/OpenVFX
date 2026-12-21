import { clamp01, defineEffect, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { lanternBody, lanternHalo, partingMist } from '../../shapes/lantern-parting-mist.ts';

type Param = 'spread' | 'count' | 'size' | 'gap' | 'billow' | 'reveal' | 'rise' | 'motes';

function sweep(a: number, b: number, u: number) {
  const t = clamp01((u - a) / Math.max(b - a, 1e-4));
  return t * t * (3 - 2 * t);
}

function reveal(fx: Fx<Param>, calm: boolean) {
  const { spread, count, size, gap, billow, reveal: span, rise, motes } = fx.p as Record<Param, number>;
  const k = Math.sqrt(fx.intensity);
  const motion = calm ? 0.14 : 1;
  const phase = fx.rand.angle();
  const turn = fx.rand.sign();
  const clock = fx.duration;
  const n = Math.max(3, Math.min(6, Math.round(count * (0.75 + 0.25 * fx.intensity))));
  const H = Math.max(3.0, spread + 1.1);
  const leaveMist = (u: number) => H * (1 - sweep(0.88, 0.98, u));

  // The mist banks part between the open and closing sweeps, and finish by sliding off the frame.
  const open = (u: number) => sweep(0.075, 0.075 + span, u);
  const out = (u: number) => sweep(0.6, 0.97, u);
  const gapAt = (u: number) =>
    gap * (open(u) * 0.9 + out(u) * 0.72) + out(u) * 0.45 - 0.12 * (1 - open(u));

  const soft = fx.look.edge > 0.2;

  // Far bank behind the lanterns, then the near bank that hides them until it parts.
  fx.shape(partingMist, {
    name: 'mist', dur: clock, size: leaveMist,
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: {
      gap: (u: number) => gapAt(u) * 1.05,
      billow: billow * 1.25,
      phase: phase + 2.1,
      depth: (u: number) => 1.06 * (1 - 0.36 * open(u) - 0.4 * out(u)),
      drift: (u: number) => motion * u * 1.05,
    },
  });

  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0 : (2 * i / (n - 1) - 1);
    const offX = fx.rand.range(-0.07, 0.07);
    const offY = fx.rand.range(-0.14, 0.14);
    const lift = fx.rand.range(0.86, 1.08);
    const sw = fx.rand.range(0, TAU);
    const tallR = fx.rand.range(0.92, 1.08);
    const x0 = spread * (t + offX);
    const start = 0.075 + Math.abs(t) * span * 0.6;
    const grow = (u: number) => {
      const s = clamp01((u - start) / Math.min(0.3, span * 0.8 + 0.08));
      return 1 - Math.pow(1 - s, 3);
    };
    const finish = (u: number) => 1 - sweep(0.79 + 0.04 * Math.abs(t), 0.94, u);
    const scale = (u: number) => size * k * lift * grow(u) * finish(u);
    const yBase = 0.02 + 0.26 * (1 - t * t) + offY * 0.6;
    const bob = (u: number) => motion * 0.055 * Math.sin(TAU * 1.35 * u + sw);
    const pos = (u: number): [number, number] => {
      const g = grow(u);
      return [x0 * (0.9 + 0.1 * g), yBase + rise * (0.55 * g - 0.45) + bob(u)];
    };
    const rot = (u: number) => motion * (0.05 * Math.sin(TAU * 1.1 * u + sw) + 0.018 * turn);
    const heat = (u: number) => clamp01(grow(u) * (0.82 + 0.18 * Math.sin(TAU * 2.3 * u + sw) * (calm ? 0.35 : 1)));

    fx.shape(lanternHalo, {
      name: 'halo', dur: clock, pos, rot,
      size: (u: number) => scale(u) * 1.2,
      color: 'accent', color2: 'primary', color3: 'core',
      glow: soft ? 0.45 : 0,
      p: {
        heat: (u: number) => clamp01(grow(u) * (0.78 + 0.22 * Math.sin(TAU * 1.8 * u + sw + 0.6))),
        rays: 12, reach: 1,
      },
    });
    fx.shape(lanternBody, {
      name: 'lanterns', dur: clock, pos, rot,
      size: scale,
      color: 'primary', color2: 'secondary', color3: 'core',
      p: { heat, tall: tallR, ribs: 4, tassel: 1 },
    });
  }

  fx.shape(partingMist, {
    name: 'mist', dur: clock, size: leaveMist,
    color: 'secondary', color2: 'primary', color3: 'accent',
    p: {
      gap: gapAt,
      billow,
      phase,
      depth: (u: number) => 1.04 * (1 - 0.5 * open(u) - 0.4 * out(u)),
      drift: (u: number) => motion * u * 1.9,
    },
  });

  fx.sprites({
    name: 'motes', sprite: 'mote',
    at: 0.12, emit: clock * (0.1 + span * 0.6),
    count: motes * fx.intensity,
    from: { shape: 'box', w: spread * 1.7, h: 1.0, at: [0, 0.15] },
    life: [0.6, 1.15],
    speed: [0.12, 0.55],
    gravity: -0.55 * k * (calm ? 0.55 : 1),
    drag: 0.55,
    size: [0.045 * k, 0.095 * k],
    sizeOver: (u) => Math.sin(Math.PI * u),
    color: ['accent', 'core', 'primary'],
    glow: soft ? 0.8 : 0.3,
  });

  fx.sound('whoosh', { at: clock * 0.1, volume: 0.32, pitch: 0.62 });
  fx.sound('chime', { at: clock * (0.12 + span * 0.8), volume: 0.26, pitch: 1.08 });
}

export default defineEffect({
  id: 'light.lanterns-parting-mist',
  title: 'Lanterns through parting mist',
  category: 'light',
  use: 'Place at the centre of a hidden cluster of paper lanterns when the mist draws back and reveals them glowing.',
  find: {
    en: ['lanterns emerging through parting mist', 'mist banks open to reveal lanterns', 'paper lanterns appear as fog clears', 'hidden lanterns in the fog'],
    zh: ['灯笼从散开的薄雾中显现', '雾散露出纸灯笼', '薄雾分开灯笼出现'],
  },
  events: ['spawn'],
  timing: 'once', duration: 3,
  extent: 3.05, extentMax: 3.9,
  kind: 'fog', objects: ['lanterns'], elemental: true,
  params: {
    spread: { default: 1.8, min: 1.05, max: 2.4, about: 'Half-width across the row of lanterns.' },
    count: { default: 5, min: 3, max: 6, about: 'Number of lanterns revealed.' },
    size: { default: 0.8, min: 0.5, max: 1.0, about: 'Size of each paper lantern.' },
    gap: { default: 0.94, min: 0.8, max: 0.99, about: 'How far the mist banks part.' },
    billow: { default: 0.9, min: 0.35, max: 1.35, about: 'Turbulence and puffed edges of the mist.' },
    reveal: { default: 0.4, min: 0.24, max: 0.58, about: 'Fraction of the play spent parting the mist.' },
    rise: { default: 0.45, min: 0.1, max: 0.85, about: 'How far the lanterns rise as they emerge.' },
    motes: { default: 16, min: 6, max: 34, about: 'Number of drifting light motes.' },
  },
  variants: {
    festival: { about: 'A crowded ribbon of crimson lanterns leans out of rose-gold evening mist.', colors: ['#ff5a4d', '#6e1a2c', '#ffd166', '#fff3c9'], params: { count: 6, spread: 2.05, size: 0.68 } },
    marsh: { about: 'A quiet line of pale green lanterns drifts up from heavy grey-green bog fog.', colors: ['#8fe8b8', '#28544e', '#c9f7e2', '#f2fff5'], params: { count: 4, spread: 1.3, size: 0.56, rise: 0.7, billow: 1.25 } },
    swift: { about: 'A quick reveal of warm amber lanterns as the mist snaps apart.', colors: ['#ffb347', '#6b3410', '#ffe39b', '#fffbe8'], speed: 1.45, params: { count: 5, spread: 1.9, rise: 0.25, reveal: 0.26, motes: 26 } },
  },
  build(fx) { reveal(fx, false); },
  reduced(fx) { reveal(fx, true); },
});
