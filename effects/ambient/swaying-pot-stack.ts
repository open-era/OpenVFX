import { defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { slipPot } from '../../shapes/slip-pot.ts';

type Controls = 'count' | 'width' | 'height' | 'sway' | 'cycles' | 'handles' | 'band' | 'grit';

function stack(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { count, width, height, sway, cycles, handles, band, grit } = fx.p as Record<Controls, number>;
    const n = Math.round(count);
    const side = fx.rand.next() < 0.5 ? -1 : 1;
    const phase = fx.rand.next() * 0.48;
    const swing = side * sway * (calm ? 0.16 : Math.sqrt(fx.intensity));
    const turns = calm ? 0.72 : cycles;
    const shrink = (u: number) => 1 - ease.smooth(Math.max(0, Math.min(1, (u - 0.78) / 0.18)));
    const scale = (i: number) => 1 - 0.092 * i;

    // Integrate the tilted foot-to-mouth axes. Each foot stays seated in the
    // previous opening as the wobble rolls up the stack and back into line.
    const pose = (i: number, u: number) => {
      let x = 0, y = 0, z = 0, roll = 0, pitch = 0;
      for (let j = 0; j <= i; j++) {
        const level = j / (n - 1);
        const t = Math.min(1, u / (0.57 + 0.16 * level));
        const wave = turns * TAU * t + phase - level * 0.68;
        const a = swing * (0.31 + level) * (1 - t) ** 1.32;
        roll = a * Math.cos(wave);
        pitch = 0.45 * a * Math.sin(wave);
        const link = height * scale(j) * (j === i ? 0.675 : 1.135);
        x += link * Math.sin(roll) * Math.cos(pitch);
        y += link * Math.cos(roll) * Math.cos(pitch);
        z += link * Math.sin(pitch);
      }
      const k = shrink(u) / (1 + 0.18 * z);
      return { x: x * k, y: (y + 0.24 * z) * k, k, roll, pitch };
    };

    fx.shape(disc, {
      name: 'shadow', space: 'ground', dur: fx.duration, color: 'dark', glow: 0,
      size: [u => width * 0.81 * shrink(u), u => width * 0.19 * shrink(u)],
      alpha: 0.48, p: { radius: 0.85, hole: -0.1, bloom: 0 },
    });
    for (let i = 0; i < n; i++) {
      const twist = fx.rand.next() * 0.6;
      const glaze = -0.53 + 0.18 * fx.rand.next();
      const r = width * scale(i) * (0.97 + 0.06 * fx.rand.next());
      fx.shape(slipPot, {
        name: 'pots', dur: fx.duration, glow: 0,
        pos: u => { const p = pose(i, u); return [p.x, p.y]; },
        rot: u => -pose(i, u).roll,
        size: [u => r * pose(i, u).k, u => height * scale(i) * pose(i, u).k],
        color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: i % 2 ? 'primary' : 'accent',
        p: {
          band, handles, mouth: u => 0.115 + 0.08 * Math.tanh(2.65 * pose(i, u).pitch),
          shine: u => glaze + 0.46 * pose(i, u).roll,
          turn: u => twist + 0.63 * pose(i, u).pitch,
        },
      });
    }

    // A pair of short, bowed strokes follows the high handles through the first rocks.
    for (const sign of [-1, 1]) {
      fx.ribbon({
        name: 'swayLines', dur: fx.duration * 0.57, color: ['secondary', 'accent', 'core'],
        width: u => width * (calm ? 0.04 : 0.077) * (1 - u) * (0.74 + 0.26 * Math.cos(TAU * u * turns * 1.56)),
        taper: s => Math.sin(Math.PI * s) ** 0.65, glow: 0.14,
        path: (s, u) => {
          const p = pose(n - 1, u * 0.57);
          const dx = sign * width * scale(n - 1) * (0.82 + handles + 0.13 * Math.sin(Math.PI * s));
          const dy = (s - 0.42) * height;
          return [p.x + dx * Math.cos(p.roll) + dy * Math.sin(p.roll),
            p.y - dx * Math.sin(p.roll) + dy * Math.cos(p.roll)];
        },
      });
      fx.field({
        name: 'grit', at: sign === side ? 0.06 : 0.29, count: Math.round(grit * fx.intensity),
        sprite: 'mote', life: [0.21, 0.33], emit: 0.07,
        from3d: { shape: 'sphere', r: 0.046, at: [sign * width * 0.34, 0.053, 0] },
        dir: sign > 0 ? 0.62 : Math.PI - 0.62, spread: 0.56, speed: [0.85, 1.65],
        gravity: 5.6, drag: 1.3, dragZ: 1.9, size: [0.032, 0.063], sizeOver: u => 1 - u * u,
        color: ['accent', 'primary', 'secondary'], glow: 0,
      });
    }
    for (let i = 0; i < 3; i++) {
      fx.sound('hit', { at: 0.055 + i * fx.duration * 0.31 / cycles, volume: 0.18 / (1 + i), pitch: 1.55 + 0.16 * i });
    }
  };
}

export default defineEffect({
  id: 'ambient.swaying-pot-stack', title: 'Swaying pot stack steadying', category: 'ambient',
  use: 'Place at the foot of a stack of glazed pots when a bump nearly topples them but they settle upright.',
  find: {
    en: ['swaying pot stack steadying', 'stack of clay pots wobbling', 'pottery tower regains balance', 'teetering ceramic pots settling upright'],
    zh: ['叠放的陶罐摇晃后站稳', '摇摇欲坠的陶锅', '陶罐堆恢复平衡'],
  },
  events: ['hit.light'], kind: 'jolt', objects: ['pots'], timing: 'once', duration: 1.85,
  center: [0, 1.18], extent: 1.47, extentMax: 2.62,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of pots balanced on one another.' },
    width: { default: 0.97, min: 0.76, max: 1.23, about: 'Width scale of each turned pot and its handles.' },
    height: { default: 0.74, min: 0.61, max: 0.88, about: 'Height scale of each pot from foot to lip.' },
    sway: { default: 0.42, min: 0.14, max: 0.56, about: 'Initial rocking angle in radians before it damps out.' },
    cycles: { default: 2.45, min: 1.35, max: 3.5, about: 'Number of swings before the top pot comes to rest.' },
    handles: { default: 0.19, min: 0.135, max: 0.27, about: 'Reach of the loop handles at each shoulder.' },
    band: { default: 0.115, min: 0.055, max: 0.195, about: 'Half-width of the painted band around each belly.' },
    grit: { default: 7, min: 2, max: 18, about: 'Grains shaken loose on each side of the foot.' },
  },
  variants: {
    terracotta: { about: 'Two squat terracotta crocks with broad cream bands rock slowly.', colors: ['#d76034', '#592435', '#ffd588'], params: { count: 2, width: 1.18, band: 0.185, cycles: 1.45 } },
    porcelain: { about: 'A tall stack of four narrow blue and white pots gives a quick shiver.', colors: ['#82c8fc', '#183979', '#fff5df'], params: { count: 4, width: 0.78, sway: 0.2, cycles: 3.4, band: 0.06 } },
    nearMiss: { about: 'Wide handles swing far out and scatter grit before the tower rights itself.', params: { handles: 0.27, sway: 0.56, cycles: 1.68, grit: 17, height: 0.86 }, speed: 0.82 },
  },
  build: stack(false), reduced: stack(true),
});
