import { defineEffect, ease } from '../../core/index.ts';
import { poolDiffuser, poolFloat, poolWake } from '../../shapes/floating-pool-lights.ts';

const smooth = (x: number) => ease.inOut(Math.max(0, Math.min(1, x)));

export default defineEffect({
  id: 'light.floating-pool-lights',
  title: 'Floating pool lights waking up',
  category: 'light',
  use: 'Play at the centre of a pool at dusk to switch on a group of floating lamps one by one.',
  find: {
    en: ['floating pool lights waking up', 'pool lamps turning on', 'bobbing glowing orbs', 'floating lights on water', 'rippling reflections at dusk'],
    zh: ['泳池浮灯依次亮起', '水面漂浮灯', '泳池灯光倒影', '发光浮球', '池塘水波灯影'],
  },
  events: ['checkpoint', 'spawn'],
  timing: 'once', duration: 3.6, extent: 3.15, extentMax: 4.35,
  kind: 'lamprow', objects: ['floats'], elemental: true,
  params: {
    count: { default: 5, min: 3, max: 5, about: 'Number of lamps across the pool.' },
    spread: { default: 1, min: 0.86, max: 1.28, about: 'Distance between the floating lamps.' },
    radius: { default: 0.49, min: 0.36, max: 0.59, about: 'Size of a foreground lamp and its reflection.' },
    stagger: { default: 1.42, min: 0.38, max: 2.04, about: 'Seconds from the first switch to the last.' },
    bob: { default: 0.09, min: 0.02, max: 0.18, about: 'Height of the gentle rocking on the water.' },
    reflection: { default: 1.86, min: 1.1, max: 2.6, about: 'Length of the broken reflection in lamp radii.' },
    ripple: { default: 2.45, min: 1.75, max: 3.1, about: 'Reach of each bow wave in lamp radii.' },
  },
  variants: {
    moonlit: { about: 'Three large silver lamps wake slowly on almost still water.', colors: ['#7acfff', '#3857bf', '#a1f6ff', '#faffff'],
      params: { count: 3, stagger: 2, bob: 0.025, radius: 0.59, reflection: 2.55 } },
    festival: { about: 'Five small rose and gold floats light up in quick succession.', colors: ['#ff973e', '#cb366b', '#ffd257', '#fff6c7'],
      params: { count: 5, stagger: 0.58, radius: 0.4, ripple: 3, spread: 1.13 } },
    lagoon: { about: 'Wide turquoise ripples rock the lamps in choppy water.', colors: ['#32e8bd', '#186fa2', '#aff451', '#e2fff5'],
      params: { count: 4, bob: 0.18, ripple: 3.1, reflection: 1.35, spread: 0.94 } },
  },
  build(fx) {
    const { count, spread, radius, stagger, bob, reflection, ripple } = fx.p as Record<
      'count' | 'spread' | 'radius' | 'stagger' | 'bob' | 'reflection' | 'ripple', number>;
    const n = Math.round(count);
    // Far to near: the last lamp is the largest and catches the last note.
    const seats: [number, number, number][] = n === 4 ? [[0.21, 1.56, 0.76]]
      : [[-1.04, 1.57, 0.76], [1.02, 1.23, 0.82]];
    if (n > 3) seats.push([-1.82, 0.05, 0.91], [1.77, -0.38, 0.96]);
    seats.push([-0.27, -1.27, 1.12]);
    const motion = fx.reduced ? 0.14 : 1;
    const k = Math.sqrt(fx.intensity);
    const scale = 0.77 + 0.23 * k;
    for (let i = 0; i < n; i++) {
      const [sx, sy, depth] = seats[i]!;
      const x = sx * spread + fx.rand.range(-0.09, 0.09);
      const y = sy * spread + fx.rand.range(-0.07, 0.07);
      const z = (depth - 0.92) * 3.2 * spread;
      const phase = fx.rand.range(0, 6.28);
      const r = radius * depth * scale;
      const at = 0.21 + stagger * i / (n - 1);
      const wave = (u: number) => phase + u * motion * (9 + depth * 3);
      const cx = (u: number) => x + bob * motion * 0.82 * Math.cos(wave(u) * 0.57);
      const cy = (u: number) => y + bob * motion * Math.sin(wave(u));
      const pos = (u: number) => [cx(u), cy(u), z] as const;
      const age = (u: number) => u * fx.duration - at;
      const on = (u: number) => smooth(age(u) / 0.35);
      const appear = (u: number) => smooth(u / 0.058) * smooth((0.98 - u) / 0.17);
      const body = (u: number) => r * appear(u);
      const lit = (u: number) => body(u) * on(u);
      const swell = (u: number) => 1 + 0.19 * motion * Math.exp(-6 * (age(u) - 0.39) ** 2);
      const reach = (u: number) => ripple * (0.48 + 0.52 * smooth(age(u) / 1.04)) * (1 + 0.045 * Math.sin(wave(u)));

      fx.shape(poolWake, { name: 'reflections', pos: u => [cx(u), cy(u) - body(u) * 1.55, z], facing: 'floor',
        size: [u => 3.5 * body(u), u => 2.15 * body(u)], color: 'accent', color2: 'secondary', color3: 'primary',
        glow: 0.31, p: { phase: wave, reach, reflection, power: on } });
      fx.shape(poolFloat, { name: 'floats', pos, facing: 'upright', size: body, color: 'secondary', color2: 'primary', color3: 'accent' });
      fx.shape(poolDiffuser, { name: 'lamps', pos: u => [cx(u), cy(u), z + 0.035], facing: 'upright', size: u => lit(u) * 3.4, color: 'accent', color2: 'primary', color3: 'core',
        glow: 0.51, p: { spread: swell, flat: fx.look.solid > 0 ? 1 : 0,
          power: u => on(u) * swell(u) * (0.91 + 0.08 * Math.sin(wave(u))) } });
      fx.sound('sparkle', { at, volume: 0.13, pitch: 0.75 + 0.56 * i / (n - 1) });
    }
    fx.sound('rise', { at: 0.13, volume: 0.21, pitch: 0.83 });
  },
});
