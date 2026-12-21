import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { shadowPortrait, squareShutter } from '../../shapes/silhouette-square-reveal.ts';

type Controls = 'count' | 'side' | 'gap' | 'rim' | 'breadth' | 'sequence' | 'sweep' | 'sparks';

export default defineEffect({
  id: 'ui.silhouette-square-reveal',
  title: 'Squares revealing silhouettes in order',
  category: 'ui',
  use: 'Center on a roster or party preview to uncover one portrait silhouette at a time from left to right.',
  find: {
    en: ['squares revealing silhouettes in order', 'sequential portrait unlock', 'party lineup reveal', 'square tiles uncover shadow profiles', 'roster slots opening one by one'],
    zh: ['方格依次揭示剪影', '头像逐个解锁', '队伍剪影依次亮相', '方框扫描显影'],
  },
  events: ['ui.confirm'],
  kind: 'hud', objects: ['portraits'],
  timing: 'once', duration: 2.65, extent: 2.75, extentMax: 4.65,
  params: {
    count: { default: 3, min: 2, max: 4, about: 'Number of square portrait slots.' },
    side: { default: 1.45, min: 1.05, max: 1.7, about: 'Side of each square in game units.' },
    gap: { default: 0.16, min: 0.09, max: 0.34, about: 'Separation of the squares in side lengths.' },
    rim: { default: 0.085, min: 0.045, max: 0.14, about: 'Width of the corner brackets and scan line relative to half a tile.' },
    breadth: { default: 0.93, min: 0.7, max: 1.18, about: 'Shoulder width of each silhouette.' },
    sequence: { default: 1.12, min: 0.78, max: 1.32, about: 'Seconds between the first and last shutters starting to open.' },
    sweep: { default: 0.39, min: 0.24, max: 0.52, about: 'Seconds for the light to cross one portrait.' },
    sparks: { default: 8, min: 3, max: 16, about: 'Motes knocked free as each latch opens.' },
  },
  variants: {
    duel: { about: 'Two broad portraits open in quick succession for a head-to-head match.', params: { count: 2, side: 1.7, breadth: 1.16, sequence: 0.78, sweep: 0.26 }, colors: ['#ffb866', '#4a1935', '#e85142'] },
    fullParty: { about: 'Four closely spaced blue tiles reveal a full squad.', params: { count: 4, side: 1.16, gap: 0.1, rim: 0.12, sequence: 1.25 }, colors: ['#62cbff', '#233589', '#ffcc48'] },
    dossier: { about: 'A slower, fine-lined scan identifies each suspect without sparks.', params: { rim: 0.05, sweep: 0.52, gap: 0.3, breadth: 0.74 }, parts: { sparks: { off: true } }, colors: ['#c0e8c6', '#194946', '#64bd94'] },
  },
  build(fx) {
    const { count, side, gap, rim, breadth, sequence, sweep, sparks } = fx.p as Record<Controls, number>;
    const n = Math.round(count);
    const unit = side * (0.8 + 0.2 * Math.sqrt(fx.intensity));
    const calm = fx.reduced;
    const duration = fx.duration;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * unit * (1 + gap);
      const at = 0.23 + sequence * i / (n - 1);
      const tilt = calm ? 0 : fx.rand.range(-0.11, 0.11);
      const lean = fx.rand.range(-0.105, 0.105);
      const scan = (u: number) => ease.smooth(clamp01((u * duration - at) / (calm ? 0.52 : sweep)));
      const size = (u: number) => {
        const t = u * duration;
        const arrive = ease.outCubic(clamp01(t / 0.22));
        const leave = ease.smooth(clamp01((2.46 + 0.08 * i / (n - 1) - t) / 0.36));
        const lift = calm ? 0 : 0.055 * Math.sin(Math.PI * scan(u));
        return unit / 1.76 * arrive * leave * (1 + lift);
      };
      fx.shape(squareShutter, {
        name: 'squares', pos: [x, 0], size, color: i % 2 ? 'accent' : 'primary', color2: 'secondary', color3: 'core',
        glow: 0, p: { scan, tilt, rim },
      });
      fx.shape(shadowPortrait, {
        name: 'portraits', pos: [x, 0], size, color: 'secondary', color2: 'accent', glow: 0,
        p: { scan, tilt, style: i, breadth, lean },
      });
      fx.shape(squareShutter, {
        name: 'scanner', pos: [x, 0], size, color: i % 2 ? 'accent' : 'primary', color2: i % 2 ? 'primary' : 'accent', color3: 'core',
        glow: calm ? 0 : 0.22, p: { scan, tilt, rim, trim: 1 },
      });
      fx.field({
        name: 'sparks', at: at + 0.08, count: sparks * fx.intensity, sprite: 'mote',
        from3d: { shape: 'box', at: [x, unit * 0.42, 0], w: unit * 0.82, h: unit * 0.09, d: unit * 0.22 },
        life: [0.22, 0.42], dir: Math.PI / 2, spread: 1.8, tilt: 0.4, drag: 3,
        speed: calm ? 0.18 : [unit * 0.82, unit * 1.9], gravity: calm ? 0.25 : 3.4,
        size: [unit * 0.028, unit * 0.058], sizeOver: u => 1 - u * u,
        color: ['core', 'accent', 'secondary'], glow: 0.36,
      });
      fx.sound('hit', { at, pitch: 1.3 + i * 0.16, volume: 0.1 });
    }
  },
});
