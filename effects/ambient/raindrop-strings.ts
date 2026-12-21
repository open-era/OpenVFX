import { defineEffect, keys } from '../../core/index.ts';
import { rainPendant } from '../../shapes/rain-pendant.ts';

export default defineEffect({
  id: 'ambient.raindrop-strings',
  title: 'Shimmering raindrop strings',
  category: 'ambient',
  use: 'Centre a swaying curtain of glistening drops in a window or under the eaves of a rain garden.',
  find: {
    en: ['shimmering raindrop strings', 'hanging water beads', 'sparkling droplet curtain', 'dew on threads'],
    zh: ['闪烁的雨滴串', '水珠帘', '摇曳的雨珠', '露珠挂饰'],
  },
  events: ['weather.rain'],
  timing: 'loop', duration: 4, release: 0.48,
  extent: 2.3, extentMax: 2.3,
  kind: 'drops', objects: ['threads'], elemental: true,
  params: {
    strings: { default: 7, min: 3, max: 9, about: 'Number of separate hanging strands.' },
    beads: { default: 4, min: 2, max: 6, about: 'Number of drops along a full strand.' },
    spread: { default: 0.69, min: 0.48, max: 0.72, about: 'Half span of the row of hanging points.' },
    length: { default: 1.45, min: 1, max: 1.54, about: 'Reach of the longest central string.' },
    radius: { default: 0.073, min: 0.05, max: 0.095, about: 'Width of each drop relative to the curtain, limited by its spacing.' },
    sway: { default: 0.083, min: 0.012, max: 0.15, about: 'Sideways travel at the loose ends.' },
    shimmer: { default: 2, min: 1, max: 4, about: 'Number of light sweeps in a single sway cycle.' },
    weight: { default: 1, min: 0.65, max: 1.5, about: 'Thickness of the threads and reach of the reflected rays.' },
  },
  variants: {
    rainbowSway: {
      about: 'Bright strings of colored drops swing in a broad wave for a festive window.',
      colors: ['#21e7f2', '#f648ab', '#ffce43', '#fffbd3'], params: { sway: 0.15, strings: 6, radius: 0.09, shimmer: 3 },
    },
    icicles: {
      about: 'A dense fringe of small silver and blue drops hangs almost still under a cold roof.',
      colors: ['#b5faff', '#4975d3', '#81bcff'], params: { strings: 9, beads: 6, radius: 0.05, sway: 0.015, length: 1.18 },
    },
    amber: {
      about: 'Three long strands of large honey drops catch a slow wash of sunset light.',
      colors: ['#ffb338', '#d35516', '#ffeb8d'], params: { strings: 3, beads: 3, spread: 0.48, radius: 0.095, shimmer: 1 }, speed: 0.7,
    },
  },
  build(fx) { hang(fx, false); },
  reduced(fx) { hang(fx, true); },
});

function hang(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const p = fx.p;
  const count = Math.max(3, Math.min(10, Math.round(p.strings! * Math.sqrt(fx.intensity))));
  const close = { size: keys([0, 1], [0.17, 0.93], [0.78, 0]) };
  const phase = fx.rand.range(0, Math.PI * 2);
  const cycle = calm ? 1 : Math.round(p.shimmer!);
  const colors = ['primary', 'secondary', 'accent'] as const;
  const groups = colors.map((body, i) => ({
    body, rim: colors[(i + 1) % 3]!,
    common: {
      group: i, strands: count, spread: p.spread!, reach: p.length!, weight: p.weight!,
      radius: Math.min(p.radius!, 0.8 * p.spread! / (count - 1)), beads: p.beads!,
      bend: p.sway! * (calm ? 0.12 : 1),
      phase: (u: number) => 2 * Math.PI * u + phase,
      gleam: (u: number) => phase + cycle * u,
    },
  }));
  const lanes = (i: number) => Math.floor((count - 1 - i) / 3) + 1;
  // Each group hangs on a few upright planes at different depths, so the curtain recedes into space.
  // The mask bits choose which lanes of that group stand on the plane; together they still cover every strand.
  // Planes run far to near so nearer drops sit over the ones behind them.
  const planes: readonly (readonly [group: number, mask: number, z: number])[] = [
    [0, 12, -0.38], [2, 10, -0.253], [1, 15, 0.063], [2, 5, 0.126], [0, 3, 0.19],
  ];
  for (const [i, mask, z] of planes) {
    if ((mask & ((1 << lanes(i)) - 1)) !== 0) {
      const { body, rim, common } = groups[i]!;
      const pos: [number, number, number] = [0, 0, z];
      const p0 = { ...common, mask };
      fx.shape(rainPendant, {
        name: 'threads', dur: 4, size: 2.25, color: rim, color2: body, close, pos, facing: 'upright', p: { ...p0, layer: 0 },
      });
      fx.shape(rainPendant, {
        name: 'drops', dur: 4, size: 2.25, color: body, color2: rim, color3: 'core', close, pos, facing: 'upright', p: { ...p0, layer: 1 },
      });
      fx.shape(rainPendant, {
        name: 'glints', dur: 4, size: 2.25, color: body, color2: 'core', close, glow: 0.85, pos, facing: 'upright', p: { ...p0, layer: 2 },
      });
    }
  }
  fx.sound('rain', { loop: true, volume: 0.16 });
}
