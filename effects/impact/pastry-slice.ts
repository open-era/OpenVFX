import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { pastrySlice } from '../../shapes/pastry-slice.ts';

type Control = 'size' | 'thickness' | 'gap' | 'turns' | 'count' | 'speed' | 'flake' | 'heat';
const duration = 1.15;

export default defineEffect({
  id: 'impact.pastry-slice', title: 'Sliced pastry with glowing edge crumbs', category: 'impact',
  use: 'Place at the centre of a pastry when a knife splits the roll and luminous crumbs spring from the cut.',
  find: {
    en: ['sliced pastry glowing edge crumbs', 'swiss roll cut in half', 'flaky crust splitting', 'glowing cake slice', 'pastry crumb burst'],
    zh: ['切开酥皮点心', '糕点切面发光', '蛋糕卷切片', '酥皮碎屑飞溅', '发光面包屑'],
  },
  events: ['hit.light', 'pickup.item'], kind: 'spray', objects: ['pastry'],
  timing: 'once', duration, extent: 1.95, extentMax: 2.65,
  params: {
    size: { default: 1.9, min: 1.35, max: 2.35, about: 'Half size of the space occupied by the opened roll.' },
    thickness: { default: 0.255, min: 0.19, max: 0.3, about: 'Radius of the rolled dough relative to the pastry size.' },
    gap: { default: 0.12, min: 0.055, max: 0.17, about: 'Distance each cut edge moves from the knife as a fraction of size.' },
    turns: { default: 2.25, min: 1.3, max: 3.2, about: 'Number of turns of filling exposed by the cut.' },
    count: { default: 32, min: 14, max: 56, about: 'Number of crumbs thrown from the fresh edges.' },
    speed: { default: 4.4, min: 2.6, max: 5.7, about: 'Launch speed of the fastest crumbs in units per second.' },
    flake: { default: 0.077, min: 0.045, max: 0.115, about: 'Half width of a large crust flake in units.' },
    heat: { default: 0.92, min: 0.45, max: 1.35, about: 'Thickness and reach of the light around the two cut faces.' },
  },
  variants: {
    cinnamon: { about: 'A plump cinnamon roll opens slowly to show a tight spiral of dark sugar.',
      colors: ['#eda148', '#743419', '#ffe5ac', '#fff6d8'], speed: 0.85, params: { thickness: 0.3, turns: 3, gap: 0.07, speed: 2.8 } },
    berry: { about: 'A wide cut reveals a red berry swirl and sheds a shower of tiny pink crumbs.',
      colors: ['#ffa887', '#a11f50', '#ffecbb', '#fffce0'], params: { gap: 0.17, turns: 1.5, count: 54, flake: 0.05, heat: 1.25 } },
    brittle: { about: 'A thin crisp roll cracks quickly and flings a few large flakes into the air.',
      speed: 1.23, params: { size: 1.48, thickness: 0.2, count: 16, speed: 5.6, flake: 0.115, heat: 0.53 } },
    cheese: { about: 'A plump golden cheese wheel splits in two and sprays small pale curd crumbs from its rind.',
      colors: ['#e39a2e', '#9e5c15', '#ffe08a', '#ffe9a8'], glow: 0.42, particleSize: 1.15,
      params: { size: 2.05, thickness: 0.3, turns: 1.3, gap: 0.14, count: 38, speed: 4, flake: 0.064, heat: 0.62 },
      parts: { flakes: { colors: ['#ffe38f', '#e6a733', '#fff6d2'] } } },
  },
  build(fx) {
    const { size, thickness, gap, turns, count, speed, flake, heat } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const half = size * k;
    const seed = fx.rand.range(0.1, 12);
    const open = (u: number) => ease.outCubic(clamp01((u - 0.11) / (fx.reduced ? 0.4 : 0.26)));
    const form = { seed, radius: thickness, gap, turns, open };
    const scale = (u: number) => half * (0.82 + 0.18 * ease.outCubic(clamp01(u / 0.11)))
      * (1 - ease.smooth(clamp01((u - 0.63) / 0.29)));
    const tinted = fx.recoloured('pastry');
    fx.shape(pastrySlice, {
      name: 'pastry', dur: duration, size: scale, color: tinted ? 'primary' : 'gold', color2: 'secondary', color3: 'accent',
      p: { ...form, tinted: tinted ? 1 : 0 }, glow: 0,
    });
    fx.shape(pastrySlice, {
      name: 'cutEdge', dur: duration, size: scale, color: 'primary', color2: 'core', glow: 0.84,
      p: { ...form, rim: 1, heat: u => heat * open(u) * (1 - ease.smooth(clamp01((u - 0.34) / 0.33))) },
    });
    fx.ribbon({
      name: 'slice', at: 0.035, dur: 0.27, segments: 12, color: ['accent', 'core', 'primary'], glow: 0.9,
      path: s => [(s - 0.5) * half * 0.12, (0.5 - s) * half * (2 * thickness + 0.57)],
      head: u => ease.out(clamp01(u * 1.5)), tail: u => ease.in(clamp01((u - 0.22) / 0.78)),
      width: u => half * 0.065 * (1 - u * u), taper: s => 0.1 + 0.9 * Math.sin(Math.PI * s),
    });
    // Emit first at the top of the cut, then from the near and far lips as they turn out.
    for (const side of [-1, 1]) {
      for (let j = 0; j < 3; j++) {
        const at = 0.13 + j * 0.08;
        const turn = open(at / duration);
        const x = side * half * turn * (gap + thickness * (j === 1 ? 0.08 : 0.61));
        const y = half * ((1 - j) * thickness * 0.88 + side * turn * 0.041);
        const z = half * thickness * (j === 1 ? 0.87 : -0.25);
        const v = speed * (fx.reduced ? 0.42 : 1) * (j === 2 ? 0.66 : 1);
        const chip = j === 1;
        const radius = flake * k * (chip ? 1.16 : 0.88) * (1 + 0.92 * fx.look.edge);
        fx.sprites({
          name: chip ? 'flakes' : 'crumbs', at, emit: 0.1, count: count * fx.intensity / 6,
          sprite: chip ? 'shard' : 'mote', life: [0.37, 0.64], from: { shape: 'disc', at: [x, y], r: radius },
          flight: { from3d: { shape: 'sphere', at: [x, y, z], r: radius }, tilt: fx.rand.range(-0.55, 0.55), dragZ: 1.7 },
          dir: Math.PI / 2 - side * (0.61 + 0.36 * j), spread: 1.4, speed: [v * 0.46, v],
          gravity: fx.reduced ? 3 : 7.2, drag: 2.25, rot: [0, 6.28], spin: [-9, 9],
          size: [radius * 0.65, radius], aspect: chip ? [1.05, 1.65] : 1,
          sizeOver: u => 1 - ease.in(clamp01((u - 0.22) / 0.78)),
          color: chip ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'], glow: chip ? 0.26 : 0.89,
        });
      }
    }
    // The thick outer crust shears into solid chips; the fine spray carries the cut on flat hosts.
    for (const side of [-1, 1]) {
      fx.mesh({
        name: 'flakes', geometry: 'chunks', at: 0.22, dur: 0.64, count: Math.round(count * fx.intensity / 9),
        pos: [side * half * gap, -half * thickness * 0.45, half * thickness * 0.32],
        size: u => flake * k * 1.12 * (1 - ease.in(clamp01((u - 0.18) / 0.77))),
        speed: speed * (fx.reduced ? 0.15 : 0.5), lift: speed * (fx.reduced ? 0.16 : 0.46),
        gravity: 8, drag: 1.5, spin: fx.reduced ? 1 : 8, variation: 0.48,
        color: fx.recoloured('flakes') ? 'primary' : 'gold', color2: 'secondary', color3: 'core',
        rim: 0.52, emissive: 0.32, fallback: 'none',
      });
    }
    fx.sound('hit', { at: 0.11, volume: 0.34, pitch: 1.45 });
    fx.feel({ shake: 0.045 });
  },
});
