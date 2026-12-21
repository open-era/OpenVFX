import { defineEffect } from '../../core/index.ts';
import { bronzeLaurel } from '../../shapes/bronze-laurel.ts';

const clamp = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => clamp(v) ** 2 * (3 - 2 * clamp(v));

export default defineEffect({
  id: 'reward.bronze-wreath-etching',
  title: 'Bronze wreath etching',
  category: 'reward',
  use: 'Center on a medal or portrait to engrave a bronze laurel wreath as a rank is awarded.',
  find: {
    en: ['glowing line etching bronze wreath', 'laurel engraving', 'bronze medal reveal', 'victory wreath draw on', 'rank award flourish'],
    zh: ['发光线条刻出青铜桂冠', '铜质月桂花环', '铜牌揭晓', '胜利桂冠描边', '段位奖励'],
  },
  events: ['achievement', 'victory', 'levelup'],
  timing: 'once', duration: 2.4, extent: 1.86, extentMax: 2.49,
  kind: 'trace', objects: [],
  params: {
    radius: { default: 1.2, min: 0.8, max: 1.6, about: 'Radius of the engraved stems around the award.' },
    pairs: { default: 8, min: 5, max: 10, about: 'Number of leaf pairs along each branch.' },
    span: { default: 0.29, min: 0.2, max: 0.38, about: 'How far the leaf tips flare away from the stems.' },
    breadth: { default: 0.079, min: 0.05, max: 0.098, about: 'Width of the facets on each bronze leaf.' },
    arc: { default: 2.72, min: 2.32, max: 2.92, about: 'Angle swept by each branch, controlling the opening at the crown.' },
    stroke: { default: 0.055, min: 0.035, max: 0.09, about: 'Thickness of the line cut into the metal.' },
    etchTime: { default: 1.34, min: 0.8, max: 1.65, about: 'Seconds for the two bright tips to travel from base to crown.' },
    wake: { default: 0.22, min: 0.1, max: 0.44, about: 'Fraction of each branch left glowing behind the cutting tip.' },
  },
  variants: {
    silver: { about: 'Slim silver leaves close high around a second-place medal.', colors: ['#bbcde1', '#445370', '#ecffff'], params: { pairs: 10, arc: 2.9, breadth: 0.055, span: 0.23 } },
    champion: { about: 'A wide, slowly drawn gold crown for a championship win.', colors: ['#ffc048', '#ab4c10', '#fff5a1'], params: { span: 0.37, pairs: 6, stroke: 0.075, etchTime: 1.64, wake: 0.4 } },
    verdigris: { about: 'A quick open wreath of weathered copper for an antique badge.', colors: ['#44b098', '#104345', '#ffc381'], params: { arc: 2.36, pairs: 5, breadth: 0.095, etchTime: 0.83 } },
  },
  build(fx) {
    const { radius, pairs, span, breadth, arc, stroke, etchTime, wake } = fx.p;
    const r = radius * Math.sqrt(fx.intensity);
    const cut = (u: number) => {
      const t = clamp(u * 2.4 / etchTime);
      return t + 0.055 * Math.sin(Math.PI * t);
    };
    const erase = (u: number) => smooth((u - 0.775) / 0.18);
    const start = -0.2;
    const end = arc - 0.13;
    const angleAt = (s: number) => start + (end - start) * s;
    const gilded = fx.recoloured('leaves');
    // Cup both laurel branches backward around the award so the wreath reads in 3D while meeting at x = 0.
    const yaw = 0.36;
    const cy = Math.cos(yaw);
    const sy = Math.sin(yaw);
    const ox = 0.56;
    const halfW = 0.94;
    const twinkle = (fx.rand.next() - 0.5) * 0.08;
    for (const side of [-1, 1] as const) {
      const zLayer = side * 0.015 * r;
      fx.shape(bronzeLaurel, {
        name: 'leaves', size: [halfW * r, 1.5 * r], dur: 2.4,
        pos: [side * ox * r * cy, 0, -ox * r * sy + zLayer],
        facing: [side * sy, 0, cy],
        color: gilded ? 'primary' : 'gold', color2: gilded ? 'secondary' : 'gold', color3: gilded ? 'accent' : 'core',
        p: { pairs: Math.round(pairs), span, breadth, arc, tinted: gilded ? 1 : 0,
          side, ox: side * ox, halfW,
          front: u => angleAt(cut(u)) + 0.48 * smooth((u * 2.4 - etchTime) / 0.19),
          back: u => angleAt(erase(u)) + 0.25 * smooth((u - 0.76) / 0.08) },
        alpha: u => 1 - smooth((u - 0.9) / 0.065),
      });
    }
    for (const side of [-1, 1] as const) {
      const zLayer = side * 0.015 * r;
      const path = (s: number): [number, number, number] => {
        const a = angleAt(s);
        const foot = 0.16 * (1 - smooth((a + 0.2) / 0.36));
        const x = side * r * Math.sin(a);
        const y = -r * (Math.cos(a) + foot);
        return [x * cy, y, -side * x * sy + zLayer];
      };
      const finish = (u: number) => 1 - smooth((u - 0.87) / 0.075);
      const width = (u: number) => stroke * r * finish(u);
      fx.ribbon({ name: 'stems', dur: 2.4, path, head: cut, tail: erase, width, alpha: finish,
        taper: s => 1.2 - 0.82 * s, color: fx.recoloured('stems') ? 'secondary' : 'gold' });
      fx.ribbon({ name: 'stems', dur: 2.4, path, head: cut, tail: erase, alpha: finish, width: u => width(u) * 0.4,
        taper: s => 1.1 - 0.95 * s, color: fx.recoloured('stems') ? 'accent' : 'core' });
      const burn = etchTime + 0.19;
      const head = (u: number) => cut(u * burn / 2.4);
      const cool = (u: number) => smooth((u * burn - etchTime) / 0.19);
      const tail = (u: number) => Math.max(0, head(u) - wake * (1 - cool(u)));
      const hot = (u: number) => stroke * r * (1 - cool(u));
      fx.ribbon({ name: 'emberLine', dur: burn, path, head, tail,
        width: u => hot(u) * (2.2 + 2.8 * fx.look.edge), taper: s => 0.72 + 0.28 * s,
        color: ['secondary', 'primary', 'accent'], alpha: 0.68, glow: 0.86 });
      fx.ribbon({ name: 'emberLine', dur: burn, path, head, tail,
        width: u => hot(u) * 1.14, color: 'core', glow: 0.85 });
      for (const tilt of [0, Math.PI / 2]) {
        fx.ribbon({ name: 'tips', dur: burn, head: 1, tail: 0,
          path: (s, u): [number, number, number] => {
            const [x, y, z] = path(head(u));
            const ray = (s * 2 - 1) * hot(u) * (tilt ? 2.25 : 3.3);
            const angle = tilt + side * 0.24 + twinkle;
            const dx = ray * Math.cos(angle);
            return [x + dx * cy, y + ray * Math.sin(angle), z - side * dx * sy];
          }, width: u => hot(u) * 1.25, taper: s => (1 - Math.abs(2 * s - 1)) ** 2,
          color: ['accent', 'core', 'accent'], glow: 0.78 });
      }
    }
    fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: etchTime });
  },
});
