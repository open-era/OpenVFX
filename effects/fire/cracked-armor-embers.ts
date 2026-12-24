import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { emberCuirass } from '../../shapes/ember-cuirass.ts';

type Point = [number, number];
type Controls = 'plate' | 'split' | 'count' | 'size' | 'spread' | 'weight' | 'shed';

export default defineEffect({
  id: 'fire.cracked-armor-embers',
  title: 'Embers falling from cracked armor',
  category: 'fire',
  use: 'Play at the chest when a heavy blow splits hot armor and glowing cinders tumble out.',
  find: {
    en: ['embers falling from cracked armor', 'cinders dropping from split armour', 'burning breastplate', 'molten cracks in armor'],
    zh: ['破裂盔甲掉落余烬', '胸甲裂缝冒火星', '铠甲碎裂', '火红甲片掉渣'],
  },
  events: ['hit.heavy'], elemental: true,
  timing: 'once', duration: 1.65, center: [0, -1.02], extent: 2.34, extentMax: 2.96,
  kind: 'motes', objects: ['armor'],
  params: {
    plate: { default: 1.4, min: 1.05, max: 1.65, about: 'Half span of the pauldrons and the cracks between them.' },
    split: { default: 0.078, min: 0.045, max: 0.12, about: 'Width of the glowing breaks in the metal.' },
    count: { default: 33, min: 12, max: 60, about: 'Number of hot fragments released across the three vents.' },
    size: { default: 0.072, min: 0.046, max: 0.11, about: 'Typical half width of each falling coal.' },
    spread: { default: 0.95, min: 0.35, max: 1.65, about: 'Sideways speed as the split sheds fragments.' },
    weight: { default: 8.4, min: 5, max: 11, about: 'Downward acceleration of the cooling embers.' },
    shed: { default: 0.57, min: 0.29, max: 0.69, about: 'Seconds each crack spends shedding embers.' },
  },
  variants: {
    forge: { about: 'A freshly forged plate spills a thick shower of gold and scarlet coals.',
      colors: ['#ff852b', '#b22c17', '#ffce50', '#fff9c0'], params: { count: 56, spread: 1.4, split: 0.105 } },
    smolder: { about: 'Only a few heavy coals escape through hairline fractures in a dying breastplate.',
      speed: 0.8, params: { count: 14, weight: 10.5, size: 0.102, spread: 0.48, split: 0.05 } },
    exposed: { about: 'Lay the branching hot cracks and quick shower directly over an existing suit of armor.',
      parts: { armor: { off: true } }, params: { shed: 0.33, split: 0.11, count: 43 }, speed: 1.15 },
    shardfall: { about: 'Pale luminous armour fragments break from the plate and drop heavy and bright in angular pieces.',
      colors: ['#bfe6ff', '#6fb4ff', '#ffe9a8', '#ffffff'],
      shapes: { mote: 'diamond', spark: 'triangle' },
      glow: 1.45, particleSize: 1.6, speed: 0.92,
      params: { count: 34, size: 0.11, spread: 0.62, weight: 10.6, split: 0.118, shed: 0.68, plate: 1.52 } },
  },
  build(fx) {
    const { plate, split, count, size, spread, weight, shed } = fx.p as Record<Controls, number>;
    const phase = fx.rand.range(-0.055, 0.055);
    const heat = keys([0, 0.2], [0.1, 1], [0.36, 0.68], [0.48, 0.82], [0.85, 0.18], [1, 0]);
    const fold = (u: number) => ease.smooth(clamp01((1 - u) / 0.27));
    fx.shape(emberCuirass, {
      name: 'armor', dur: 1.35, size: u => plate * fold(u), color: 'secondary', color2: 'primary', color3: 'accent',
      p: { heat }, glow: 0,
    });

    // Branch at two knuckles in the central tear. Every last vertex is also a source of grit.
    const fork: Point = [-0.12 + phase, 0.055];
    const root: Point = [0.055 + phase, -0.16];
    const tears: Point[][] = [
      [[0.23, 0.49], [0.05, 0.255], [0.12 + phase, 0.22], fork, [-0.025, -0.012], root, [-0.075, -0.36], [0.03, -0.39], [-0.065, -0.69]],
      [fork, [-0.295, -0.03], [-0.245, -0.16], [-0.42, -0.23], [-0.38, -0.325], [-0.51, -0.43]],
      [root, [0.24, -0.075], [0.235, -0.25], [0.395, -0.21], [0.36, -0.35], [0.49, -0.48]],
    ];
    for (const [i, points] of tears.entries()) {
      const segments = points.length - 1;
      const at = i * 0.044;
      const path = (s: number, u: number): Point => {
        const step = clamp01(s) * segments;
        const j = Math.min(Math.floor(step), segments - 1);
        const [x, y] = points[j]!;
        const [a, b] = points[j + 1]!;
        const r = plate * fold((at + u * (1.35 - at)) / 1.35);
        return [(x + (a - x) * (step - j)) * r, (y + (b - y) * (step - j)) * r];
      };
      const band = { name: 'fractures', at, dur: 1.35 - at, path, segments: segments * 3,
        head: (u: number) => ease.outCubic(clamp01(u * 8)),
        taper: (s: number) => (i === 0 ? 1 : 0.74) * (0.75 + 0.25 * Math.cos(s * segments * 5)),
      };
      fx.ribbon({ ...band, color: ['secondary', 'accent', 'secondary'], width: u => split * 2.65 * heat(u), glow: 0.22 });
      fx.ribbon({ ...band, color: ['accent', 'core', 'primary', 'core'], width: u => split * heat(u), glow: 0.88 });
      const [x, y] = points[segments]!;
      const from = { shape: 'point' as const, at: [x * plate, y * plate] as Point };
      const kick = i === 0 ? fx.rand.angle() : i === 1 ? Math.PI : 0;
      const start = at + 0.135;
      const n = count * fx.intensity / 3;
      const coal = size * (fx.look.edge > 0.2 ? 1.62 : fx.look.theme.pixel > 0 ? 0.91 : 1.16);
      fx.sprites({
        name: 'embers', sprite: 'mote', from, at: start, count: n, emit: shed,
        life: [0.46, 0.72], dir: kick, spread: 4.9, speed: [spread * 0.38, spread * 1.16],
        drag: 1.05, gravity: weight, spin: [-5, 5], size: [coal * 0.65, coal * 1.2], aspect: [1.05, 1.7],
        sizeOver: keys([0, 0.38], [0.18, 1], [0.7, 0.91], [1, 0]),
        color: ['core', 'primary', 'core', 'accent', 'secondary'], glow: 0.55,
      });
      fx.sprites({
        name: 'sparks', sprite: 'spark', from, at: start + 0.025, count: n * 0.74, emit: shed * 0.86,
        life: [0.29, 0.57], dir: 0, spread: Math.PI * 2, speed: [0.18, spread * 1.4],
        drag: 1.3, gravity: weight * 1.2, size: [coal * 0.27, coal * 0.54], velocityStretch: { amount: 0.55, max: 3.2 },
        sizeOver: keys([0, 0.35], [0.2, 1], [0.72, 0.8], [1, 0]), color: ['core', 'primary', 'accent'], glow: 1,
      });
    }
    fx.feel({ shake: 0.075 });
    fx.sound('hit', { volume: 0.58, pitch: 0.78 });
  },
});
