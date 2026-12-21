import { defineEffect, keys } from '../../core/index.ts';
import { hatchDragon, hatchRadiance, hatchShell } from '../../shapes/dragon-egg-hatch.ts';

export default defineEffect({
  id: 'spawn.dragon-egg-hatch',
  title: 'Dragon snout through a glowing egg',
  category: 'spawn',
  use: 'Place at the centre of an egg as a baby dragon cracks the shell and pokes its snout through.',
  find: {
    en: ['dragon snout through glowing egg', 'dragon egg hatching', 'baby dragon poking its nose out', 'hatchling breaks shell', 'dragon muzzle emerging from egg'],
    zh: ['幼龙破壳', '发光的龙蛋', '小龙从蛋壳里探出头', '龙蛋孵化', '龙吻顶破蛋壳'],
  },
  events: ['spawn.enemy'],
  timing: 'once', duration: 2.4, extent: 2.45, extentMax: 3.3,
  elemental: true, kind: 'figure', objects: ['egg', 'hatchling'],
  params: {
    radius: { default: 2, min: 1.5, max: 2.5, about: 'Scale of the shell and hatchling together in units.' },
    snout: { default: 1.08, min: 0.85, max: 1.34, about: 'Length of the dragon’s muzzle relative to its brow.' },
    horns: { default: 0.94, min: 0.52, max: 1.18, about: 'Length of the two swept horns.' },
    breakTime: { default: 0.72, min: 0.48, max: 0.96, about: 'Seconds of glowing cracks before the shell opens.' },
    chips: { default: 13, min: 5, max: 26, about: 'Number of shell splinters tossed up at the break.' },
    radiance: { default: 1.12, min: 1, max: 1.28, about: 'Reach of the rays behind the shell.' },
    gape: { default: 0.21, min: 0.06, max: 0.32, about: 'How far the jaw opens during the first little roar.' },
  },
  variants: {
    ember: { about: 'A long-nosed fire drake bursts through a shower of hot shell fragments.',
      colors: ['#ff942c', '#962342', '#e44320', '#fff6a8'], params: { chips: 24, snout: 1.3, breakTime: 0.5, gape: 0.32 } },
    moonstone: { about: 'A slow silver-blue hatch with tall horns and a broad pool of light.',
      colors: ['#7de8fa', '#384292', '#956bff', '#fcffd8'], params: { horns: 1.15, radiance: 1.27, breakTime: 0.95 }, speed: 0.84 },
    runt: { about: 'A small, blunt-nosed hatchling peeks out almost silently.',
      scale: 0.72, params: { horns: 0.56, snout: 0.87, chips: 6, gape: 0.09 }, volume: 0.45 },
  },
  build(fx) {
    const { radius, snout, horns, breakTime, chips, radiance, gape } = fx.p as Record<
      'radius' | 'snout' | 'horns' | 'breakTime' | 'chips' | 'radiance' | 'gape', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const b = breakTime / 2.4;
    const shift = fx.rand.range(-0.11, 0.11);
    const lean = fx.rand.range(-0.07, 0.07);
    const size = keys([0, 0], [0.055, 0.88], [0.1, 1], [b, 1.035], [b + 0.06, 0.97],
      [b + 0.13, 1], [0.8, 1], [0.85, 1.035], [0.93, 0.24], [0.97, 0]);
    const heat = keys([0, 0.2], [b * 0.52, 0.55], [b, 1], [b + 0.11, 0.47], [0.8, 0.27], [0.95, 0]);
    const shellSize = (u: number) => r * size(u);
    const rot = keys([0, lean], [b * 0.48, -0.058], [b * 0.79, 0.07], [b, -0.045], [b + 0.1, 0.02], [0.78, 0]);
    fx.shape(hatchRadiance, {
      name: 'rays', size: u => shellSize(u) * radiance, color: 'primary', color2: 'accent', glow: 0.65,
      p: { heat, shift: shift * 16 },
    });
    fx.shape(hatchShell, {
      name: 'egg', size: shellSize, rot, color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
      p: { shift, heat, crack: keys([0, 0], [0.09, 0], [b, 1]), open: keys([b, 0], [b + 0.065, 0.72], [b + 0.15, 1]) },
    });
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'shellChips', sprite: 'shard', at: breakTime, count: Math.round(chips * fx.intensity / 2),
        from: { shape: 'point', at: [side * 0.43 * r, 0.13 * r] }, emit: 0.08, life: [0.33, 0.61],
        dir: Math.PI / 2 - side * 0.94, spread: 1.5, speed: [1.45 * r, 2.25 * r], drag: 2.45, gravity: 9,
        size: [0.027 * r, 0.055 * r], aspect: [1.1, 1.85], spin: [-10, 10], sizeOver: u => 1 - u * u,
        color: ['core', 'secondary', 'primary'], glow: 0.12,
      });
    }
    fx.shape(hatchDragon, {
      name: 'hatchling', size: shellSize, rot, color: 'accent', color2: 'secondary', color3: 'core', glow: 0,
      p: {
        shift, reach: snout, horn: horns,
        rise: keys([b, -0.35], [b + 0.055, 0.52], [b + 0.145, 1.02], [b + 0.22, 0.94], [0.71, 1], [0.8, 0.97]),
        tilt: keys([b, 0.42], [b + 0.075, 0.31], [b + 0.16, -0.08], [0.64, lean], [0.71, 0.12], [0.8, lean]),
        blink: keys([0, 0.1], [b + 0.08, 0.1], [b + 0.14, 1], [0.73, 1], [0.755, 0.04], [0.79, 1]),
        jaw: keys([0, 0], [0.59, 0], [0.66, gape], [0.71, gape], [0.77, 0]),
      },
    });
    fx.feel({ at: breakTime, shake: 0.1, hitstop: 16 });
    fx.sound('hit', { at: breakTime * 0.52, pitch: 1.7, volume: 0.23 });
    fx.sound('hit', { at: breakTime, pitch: 1.24, volume: 0.68 });
  },
});
