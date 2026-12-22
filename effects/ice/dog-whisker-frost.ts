import { defineEffect } from '../../core/index.ts';
import { dogMuzzle } from '../../shapes/dog-whisker-frost.ts';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x * x * (3 - 2 * x);
}

export default defineEffect({
  id: 'ice.dog-whisker-frost', category: 'ice', title: 'Dog whiskers icing over',
  use: 'Place at a dog’s muzzle when frost creeps along its whiskers in freezing air.',
  find: {
    en: ['dog whiskers icing over', 'frost on a canine muzzle', 'frozen dog whiskers', 'ice beads on snout', 'rime on whiskers'],
    zh: ['狗胡须结冰', '狗嘴边的冰霜', '犬须挂冰', '胡须结霜'],
  },
  kind: 'creep', objects: ['muzzle', 'whiskers'], events: ['hit.light'], elemental: true,
  timing: 'once', duration: 2.4, extent: 2.22, extentMax: 2.94,
  params: {
    muzzle: { default: 0.85, min: 0.62, max: 1.08, about: 'Size of the nose and spacing of the roots.' },
    count: { default: 4, min: 3, max: 5, about: 'Whiskers on each side of the snout.' },
    length: { default: 1.62, min: 1.08, max: 2.16, about: 'Reach of the longest whiskers from their roots.' },
    spread: { default: 0.75, min: 0.43, max: 1.16, about: 'Vertical fan of the whisker tips.' },
    bend: { default: 0.25, min: 0.1, max: 0.48, about: 'Upward bow before each hair droops at its tip.' },
    thickness: { default: 0.058, min: 0.035, max: 0.084, about: 'Thickness of the creeping jacket of frost.' },
    crystal: { default: 0.115, min: 0.074, max: 0.16, about: 'Size of the hanging ice grains.' },
    freeze: { default: 0.48, min: 0.28, max: 0.57, about: 'Fraction of the play for frost to reach the tips.' },
  },
  variants: {
    flurry: { about: 'Short fine whiskers freeze in a quick gust.', params: { count: 3, length: 1.17, freeze: 0.28, crystal: 0.08 }, speed: 1.35 },
    deepWinter: { about: 'Heavy ice pulls down a wide fan of long whiskers.', params: { length: 1.88, spread: 1.1, crystal: 0.16, thickness: 0.08, bend: 0.4 }, speed: 0.83 },
    overlay: { about: 'Only the glaze and crystals for a dog with painted whiskers.', objects: false, params: { count: 5, spread: 0.86 } },
  },
  build(fx) {
    const { muzzle, count, length, spread, bend, thickness, crystal, freeze } = fx.p as Record<
      'muzzle' | 'count' | 'length' | 'spread' | 'bend' | 'thickness' | 'crystal' | 'freeze', number>;
    const rows = Math.round(count);
    const weight = Math.sqrt(fx.intensity);
    const close = (u: number) => smooth((0.945 - u) / 0.15);
    const body = (u: number) => smooth(u / 0.105) * close(u);
    fx.shape(dogMuzzle, { name: 'muzzle', pos: u => [0, 0, 0.08 * body(u)], facing: 'upright', size: u => muzzle * body(u), color: 'primary', color2: 'secondary', color3: 'core', glow: 0 });

    for (const side of [-1, 1]) for (let i = 0; i < rows; i++) {
      const row = i / (rows - 1);
      const h = 1 - 2 * row;
      const root = muzzle * (0.41 + fx.rand.range(-0.05, 0.085));
      const reach = length * (1 - 0.16 * Math.abs(h)) * fx.rand.range(0.93, 1.035);
      const lift = h * spread + fx.rand.range(-0.05, 0.05);
      const arch = bend * fx.rand.range(0.76, 1.14);
      const zYaw = (i % 2 ? 0.34 : -0.34) + h * 0.22 + fx.rand.range(-0.1, 0.1);
      const start = 0.09 + 0.085 * row + fx.rand.range(0, 0.055);
      const front = (u: number) => smooth((u - start) / freeze);
      // The bare hair, the moving frost line and each pendant share the same 3D curve under load.
      const path = (s: number, u: number): [number, number, number] => {
        const y = muzzle * (0.02 - 0.43 * row) + lift * s + arch * s * (3.4 - 4 * s) - crystal * front(u) * s * s;
        const z = 0.08 + reach * (zYaw * s + 0.12 * Math.sin(Math.PI * s) - 0.16 * s * s);
        return [side * (root + reach * s) * body(u), y * body(u), z * body(u)];
      };
      fx.ribbon({ name: 'whiskers', path, segments: 12, head: close, alpha: close, width: u => 0.046 * body(u),
        taper: s => 1 - 0.54 * s, color: ['secondary', 'primary', 'primary'], glow: 0 });
      const facets = fx.rand.range(4.2, 6.3);
      fx.ribbon({ name: 'glaze', path, segments: 18, head: front, alpha: close,
        width: u => thickness * weight * body(u) * smooth((u - start) / 0.06),
        taper: s => (1.35 - 0.43 * s) * (1 + 0.19 * Math.sin(facets * 6.28 * s)),
        color: ['primary', 'accent', 'accent', 'core'], glow: 0.24 });
      const shoulder = fx.rand.range(0.41, 0.69);
      for (let j = 0; j < 3; j++) {
        const s = j === 2 ? fx.rand.range(0.91, 0.998) : j === 1 ? shoulder : shoulder * fx.rand.range(0.42, 0.64);
        const size = crystal * weight * fx.rand.range(0.63, 1.26) * (0.62 + 0.59 * s);
        const hang = fx.rand.range(1.1, 1.92);
        const tilt = fx.rand.range(-0.21, 0.21);
        const grain = (u: number) => size * body(u) * smooth((front(u) - s + 0.08) / 0.09);
        const glint = (u: number) => smooth(1 - Math.abs(u - start - freeze * (0.17 + 0.86 * s)) / 0.072);
        fx.ribbon({ name: 'crystals', segments: 3, alpha: close,
          path: (t, u) => {
            const [x, y, z] = path(s, u);
            const drop = (0.31 - 1.46 * t) * hang * grain(u);
            return [x - tilt * drop, y + drop, z];
          },
          width: u => grain(u) * (1.24 + 0.45 * glint(u)),
          taper: t => Math.min(0.26 + t * 2.35, (1 - t) * 1.5),
          color: ['core', 'core', 'accent', 'primary'], glow: 0.14 });
      }
    }
    fx.sound('hit', { at: 2.4 * (0.13 + freeze), pitch: 1.85, volume: 0.16 });
  },
});
