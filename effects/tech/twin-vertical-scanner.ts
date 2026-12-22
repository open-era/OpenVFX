import { defineEffect } from '../../core/index.ts';

export default defineEffect({
  id: 'tech.twin-vertical-scanner',
  title: 'Twin vertical scanner light sweep',
  category: 'tech',
  use: 'Place at the centre of a target to pass two upright lines of light over it from left to right during an inspection.',
  find: {
    en: ['twin vertical scanner light sweep', 'two parallel scanning beams', 'double laser readout', 'paired upright scan lines', 'biometric scanner pass'],
    zh: ['双竖线扫描光效', '双束激光横扫', '两道垂直扫描光', '生物识别扫描'],
  },
  events: [],
  timing: 'once',
  duration: 1.35,
  extent: 2.25,
  extentMax: 3.25,
  kind: 'sweep',
  objects: [],
  elemental: true,
  params: {
    travel: { default: 1.36, min: 0.7, max: 1.85, about: 'Distance from the centre to either end of the pass.' },
    height: { default: 1.52, min: 0.95, max: 2.15, about: 'Half the height of each vertical beam.' },
    gap: { default: 0.72, min: 0.46, max: 1.18, about: 'Separation between the two reading edges.' },
    width: { default: 0.105, min: 0.065, max: 0.16, about: 'Thickness of the luminous stripe on each bar.' },
    rows: { default: 11, min: 5, max: 16, about: 'Number of sample rows illuminated behind the reading edges.' },
    wake: { default: 0.53, min: 0.24, max: 0.86, about: 'Length of the longest trailing sample mark.' },
    focus: { default: 0.16, min: 0.09, max: 0.3, about: 'Fraction of the pass spent opening the beams to full height.' },
  },
  variants: {
    access: { about: 'A close green pair reads a small access token in a quick pass.', colors: ['#32efa8', '#137f85', '#ceff74'], speed: 1.45, params: { height: 1, gap: 0.48, travel: 0.85, rows: 6 } },
    lockdown: { about: 'Heavy amber and red beams move far apart for a security check.', colors: ['#ff582a', '#ad1640', '#ffd652'], params: { gap: 1.16, width: 0.15, wake: 0.79, rows: 8 } },
    finePrint: { about: 'Tall narrow violet readers take a slow, detailed sample of a document.', colors: ['#ae81ff', '#5738ba', '#6feaff'], speed: 0.78, params: { width: 0.07, height: 2, rows: 16, wake: 0.32 } },
    neonStreak: { about: 'Tall thin pink-white neon streaks blaze across the target with white-hot cores.', colors: ['#ff86ee', '#a86bff', '#ffe0fd', '#ffffff'], glow: 2.3, speed: 1.1, params: { height: 2.15, width: 0.065, gap: 0.56, travel: 1.6, focus: 0.2 }, parts: { samples: { off: true }, readPoint: { off: true }, filaments: { size: 1.45 }, tips: { size: 1.25 } } },
  },
  build: scan(false),
  reduced: scan(true),
});

function scan(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const { travel, height, gap, width, rows, wake, focus } = fx.p as Record<'travel' | 'height' | 'gap' | 'width' | 'rows' | 'wake' | 'focus', number>;
    const flat = fx.look.solid > 0;
    const stroke = { dur: 1.28, segments: 8 };
    const k = Math.sqrt(fx.intensity);
    const count = Math.round(rows);
    const smooth = (t: number) => {
      const v = Math.max(0, Math.min(1, t));
      return v * v * (3 - 2 * v);
    };
    const aperture = (u: number) => smooth(u / focus) * smooth((0.97 - u) / 0.19);
    const centre = (u: number) => travel * (calm ? 0.18 : 1) * (2 * smooth((u - 0.035) / 0.89) - 1);
    const line = width * k;
    for (const side of [-1, 1]) {
      const x = (u: number) => centre(u) + side * gap * 0.5;
      const y = (u: number) => height * aperture(u);
      const zBase = side * Math.max(0.28, gap * 0.56);
      const zBow = (row: number, u: number) => zBase * aperture(u) + side * 0.22 * aperture(u) * Math.cos(row * Math.PI * 0.5);
      const phase = fx.rand.range(0, Math.PI * 2);
      const tone = side === 1 ? 'primary' : 'accent';
      // Each sample is pinned to its reading edge in 3D, fanning in Z behind the bowed laser bar.
      for (let i = 0; i < count; i++) {
        const row = (2 * (i + 0.5) / count - 1) * 0.94;
        const length = (side < 0 ? wake : Math.min(wake, gap * 0.77)) * fx.rand.range(0.62, 1.08);
        const mark = fx.rand.range(0.055, 0.105) * k * Math.min(1, height * 9 / count);
        const slot = phase + i * 1.78;
        const zFan = ((i % 3) - 1) * 0.24;
        const echo = (u: number) => length * aperture(u) * (calm ? 0.8 : 0.73 + 0.27 * Math.cos(slot + u * 13));
        fx.ribbon({ ...stroke, name: 'samples',
          path: (s, u) => [x(u) - (1 - s) * echo(u), y(u) * row, zBow(row, u) + (1 - s) * zFan * aperture(u)],
          width: u => mark * aperture(u), taper: s => 0.68 + 0.32 * s,
          color: ['secondary', tone], alpha: flat ? 1 : 0.88, glow: 0.45 });
      }
      fx.ribbon({ ...stroke, name: 'aura', path: (s, u) => [x(u) - line * 0.43, (2 * s - 1) * y(u), zBow(2 * s - 1, u) - side * 0.03],
        width: u => line * (flat ? 2.1 : 4.2) * aperture(u), taper: s => 0.45 + 0.55 * Math.sin(s * Math.PI),
        color: 'secondary', alpha: flat ? 1 : 0.36, glow: 0.7 });
      fx.ribbon({ ...stroke, name: 'beams', path: (s, u) => [x(u), (2 * s - 1) * y(u), zBow(2 * s - 1, u)],
        width: u => line * 1.38 * aperture(u), color: [tone, 'primary', tone], glow: 0.72 });
      fx.ribbon({ ...stroke, name: 'filaments', path: (s, u) => [x(u) + line * 0.18, (2 * s - 1) * y(u), zBow(2 * s - 1, u) + side * 0.02],
        width: u => line * 0.46 * aperture(u), color: [tone, 'core', 'core', tone], glow: 1 });
      const readAt = (u: number) => side * (calm ? 0.28 : 0.76 * Math.cos(Math.PI * smooth((u - 0.1) / 0.73)));
      fx.ribbon({ ...stroke, name: 'readPoint',
        path: (s, u) => [x(u) + (s - 0.5) * 5 * line * aperture(u), y(u) * readAt(u), zBow(readAt(u), u) + side * 0.03],
        width: u => line * 1.65 * aperture(u), taper: s => (1 - Math.abs(2 * s - 1)) ** 2,
        color: [tone, 'core', 'core', tone], glow: 1 });
      for (const end of [-1, 1]) {
        fx.ribbon({ ...stroke, name: 'tips',
          path: (s, u) => [x(u) + (s - 0.5) * line * 3.6 * aperture(u), end * y(u), zBow(end, u)],
          width: u => line * aperture(u), taper: s => 1 - Math.abs(2 * s - 1), color: ['accent', 'core', 'accent'], glow: 0.85 });
      }
    }
    fx.sound('sweep', { at: 0.06, volume: 0.48 });
  };
}
