import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { turningTankard } from '../../shapes/turning-tankard.ts';

type Dial = 'size' | 'spacing' | 'depth' | 'flutes' | 'grip' | 'polish' | 'gleam' | 'turns';

function build(fx: Fx<Dial>) {
  const { size, spacing, depth, flutes, grip, polish, gleam, turns } = fx.p as Record<Dial, number>;
  const scale = size * Math.sqrt(fx.intensity);
  const close = { size: keys([0, 1], [0.18, 0.97], [0.62, 0.12], [0.74, 0], [1, 0]) };
  const start = fx.rand.range(-0.55, 0.55);
  const offset = fx.rand.range(0.55, 1.15);
  for (let i = 0; i < 2; i++) {
    const dir = i === 0 ? -1 : 1;
    const pos: [number, number] = [dir * scale * spacing, -dir * 0.21 * scale];
    const radius = scale * (i === 0 ? 0.84 : 1);
    const initial = start + dir * 1.4 + i * offset;
    const angle = (u: number) => initial + dir * (fx.reduced
      ? 0.13 * Math.sin(TAU * u)
      : TAU * Math.round(turns) * u + 0.16 * Math.sin(TAU * u));
    const p = { angle, depth, flutes: Math.round(flutes), grip, polish, gleam };
    const frame = { pos, size: radius, close };
    fx.shape(turningTankard, {
      ...frame, name: 'cups', color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { ...p, pass: 0 },
    });
    fx.shape(turningTankard, {
      ...frame, name: 'reflections', color: 'core', color2: 'secondary', color3: 'primary', glow: 0.38,
      p: { ...p, pass: 1 },
    });
    fx.shape(turningTankard, {
      ...frame, name: 'rimGlints', color: 'core', color2: 'accent', glow: 0.85,
      p: { ...p, pass: 2 },
    });
  }
  fx.sound('sparkle', { loop: true, volume: 0.12 });
}

export default defineEffect({
  id: 'light.turning-tankards', category: 'light', title: 'Turning tankards',
  use: 'Place between two polished tankards in a loot display as their handles turn and the ridges catch the light.',
  find: {
    en: ['rotating metal vessels catch light', 'turning tankards', 'spinning metal mugs', 'light glinting on rotating cups'],
    zh: ['旋转的金属器皿反光', '金属酒杯转动', '旋转杯口闪光'],
  },
  kind: 'glints', objects: ['cups'], events: ['ui.target'],
  timing: 'loop', duration: 4, release: 0.48, extent: 1.95, extentMax: 2.65,
  params: {
    size: { default: 1.12, min: 0.78, max: 1.38, about: 'Half-size of the near cup and its handle in world units.' },
    spacing: { default: 0.79, min: 0.68, max: 0.95, about: 'Distance of each axis from the centre in cup units.' },
    depth: { default: 0.29, min: 0.18, max: 0.4, about: 'Foreshortening of the open mouths and curved bands.' },
    flutes: { default: 10, min: 5, max: 16, about: 'Number of hammered ridges around each vessel.' },
    grip: { default: 0.33, min: 0.23, max: 0.4, about: 'How far each handle bows out from the wall.' },
    polish: { default: 0.19, min: 0.09, max: 0.37, about: 'Breadth of light reflected from the flutes.' },
    gleam: { default: 0.21, min: 0.12, max: 0.3, about: 'Longest ray of the star caught on the lip.' },
    turns: { default: 1, min: 1, max: 3, about: 'Whole turns in one four-second display cycle.' },
  },
  variants: {
    brass: { about: 'Broad amber facets turn slowly on a pair of antique brass mugs.', colors: ['#efaf46', '#70351b', '#ffdd83', '#fff9de'], speed: 0.72, params: { flutes: 6, polish: 0.3, grip: 0.39 } },
    pewter: { about: 'Fine pewter ribs show a thin strip of light across a deep opening.', colors: ['#adc1d0', '#394459', '#d1e5ed', '#ffffff'], params: { depth: 0.4, flutes: 16, gleam: 0.13, polish: 0.1 } },
    prize: { about: 'A close pair of prize cups spins twice with bright catches on the rims.', params: { turns: 2, spacing: 0.69, gleam: 0.3, size: 1.3, depth: 0.2 } },
  },
  build, reduced: build,
});
