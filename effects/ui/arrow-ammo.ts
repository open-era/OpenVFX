import { defineEffect, keys } from '../../core/index.ts';
import { quiverArrow, quiverGlint, quiverSocket } from '../../shapes/arrow-ammo.ts';

export default defineEffect({
  id: 'ui.arrow-ammo',
  title: 'Glowing arrow ammo indicators',
  category: 'ui',
  use: 'Center the row on a bow HUD and set the live ammo input to the number of arrows left in the quiver.',
  find: {
    en: ['glowing arrow ammo indicators', 'arrows remaining', 'quiver ammo counter', 'bow ammunition HUD', 'lit arrows and empty slots'],
    zh: ['发光箭矢弹药指示器', '弓箭剩余数量', '箭袋余量', '弓箭弹药栏', '箭矢计数器'],
  },
  events: ['attack.shoot'],
  timing: 'reactive', duration: 2, attack: 0.12, release: 0.4,
  extent: 2.24, extentMax: 3.98,
  kind: 'glyph', objects: [],
  params: {
    capacity: { default: 6, min: 3, max: 8, about: 'Number of slots across the quiver.' },
    ammo: { default: 4, min: 0, max: 8, about: 'Initial shots remaining, capped at capacity; 0 leaves empty slots with no glints.' },
    spacing: { default: 0.66, min: 0.56, max: 0.81, about: 'Distance between arrow centers in units of arrow size.' },
    size: { default: 1, min: 0.78, max: 1.16, about: 'Scale of the whole ammo strip.' },
    lean: { default: 0.17, min: 0, max: 0.28, about: 'Rightward slant of the shafts; 0 stands them upright.' },
    shaft: { default: 0.065, min: 0.045, max: 0.092, about: 'Half width of each loaded shaft.' },
    head: { default: 0.235, min: 0.185, max: 0.255, about: 'Width of the barbed points and vanes.' },
    glint: { default: 0.19, min: 0.1, max: 0.28, about: 'Reach of the glint on each loaded point.' },
    stagger: { default: 0.14, min: 0.06, max: 0.22, about: 'Fraction of a cycle between glints on adjacent arrows.' },
  },
  variants: {
    lastShot: { about: 'A single amber shot warns that the quiver is nearly empty.', colors: ['#ff8b21', '#ad4252', '#fff193'], params: { ammo: 1, glint: 0.28, lean: 0.24 } },
    fullQuiver: { about: 'Eight closely packed jade arrows mark a complete refill.', colors: ['#42ffba', '#217997', '#e3ff82'], params: { ammo: 8, capacity: 8, spacing: 0.57, lean: 0.05 } },
    heavyBolts: { about: 'Three thick upright bolts show a small crossbow magazine.', params: { capacity: 3, ammo: 3, size: 1.14, lean: 0, shaft: 0.092, head: 0.255, spacing: 0.78 } },
  },
  build(fx) {
    const { capacity, ammo, spacing, size, lean, shaft, head, glint, stagger } = fx.p as Record<
      'capacity' | 'ammo' | 'spacing' | 'size' | 'lean' | 'shaft' | 'head' | 'glint' | 'stagger', number>;
    const n = Math.round(capacity);
    const r = size * Math.sqrt(fx.intensity);
    const start = fx.rand.next();
    const close = { size: keys([0, 1], [0.2, 0.87], [0.7, 0]) };
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * spacing * r;
      const loaded = () => Math.round(fx.input('ammo', ammo)) > i ? 1 : 0;
      const phase = start + stagger * i + fx.rand.range(-0.018, 0.018);
      const shine = (u: number) => fx.reduced ? 0.35 : (0.5 + 0.5 * Math.cos(2 * Math.PI * (u - phase))) ** 6;
      fx.shape(quiverArrow, {
        name: 'arrows', pos: [x, 0.08 * r], size: [0.56 * r, r], close,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.18,
        p: { loaded, lean, shaft, head, shine },
      });
    }
    const remaining = () => Math.max(0, Math.min(n, Math.round(fx.input('ammo', ammo))));
    const halfRow = n * spacing * r * 0.5;
    fx.shape(quiverSocket, {
      name: 'slots', pos: [0, -0.9 * r], size: [halfRow, 0.088 * r],
      close: { size: keys([0, 1], [0.36, 1], [0.45, 0]), p: { height: keys([0, 1], [0.36, 0]) } },
      color: 'accent', color2: 'secondary', p: { count: n, ammo: remaining, height: 1 },
    });
    fx.shape(quiverGlint, {
      name: 'glints', pos: [(lean * 0.58 - head * 0.46) * r, 0.66 * r],
      size: [halfRow, 0.36 * r], close: { size: keys([0, 1], [0.1, 0]) },
      color: 'core', color2: 'primary', glow: 0.85,
      p: { count: n, ammo: remaining, start, stagger, spacing, reach: glint, calm: fx.reduced ? 1 : 0 },
    });
    fx.sound('hit', { volume: 0.12, pitch: 1.65 });
  },
});
