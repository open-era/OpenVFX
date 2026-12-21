import { defineEffect, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { breathingBust } from '../../shapes/breathing-bust.ts';

const tau = 2 * Math.PI;

export default defineEffect({
  id: 'light.breathing-ribbon',
  title: 'Breathing ribbon',
  category: 'light',
  use: 'Place at the chest of a resting character to keep a luminous sash wrapped around the body as it inhales and exhales.',
  find: {
    en: ['glowing ribbon wrapping breathing body', 'breath synced torso wrap', 'meditation sash', 'light coil expanding with each breath'],
    zh: ['随呼吸起伏的光带', '光带缠绕身体', '冥想呼吸光效', '胸前环绕光带'],
  },
  events: ['buff.regen', 'charge.gather'],
  timing: 'sustained', duration: 4, release: 0.6, elemental: true,
  extent: 1.04, extentMax: 1.32,
  kind: 'strips', objects: ['body'],
  params: {
    radius: { default: 0.63, min: 0.55, max: 0.79, about: 'Distance from the chest centre to the side folds at rest.' },
    turns: { default: 3, min: 2, max: 4, about: 'Number of ribbon passes across the chest.' },
    width: { default: 0.115, min: 0.076, max: 0.155, about: 'Full breadth of the silk at the front of each turn.' },
    depth: { default: 0.13, min: 0.075, max: 0.18, about: 'How far the front of each loop dips towards the waist.' },
    expansion: { default: 0.32, min: 0.12, max: 0.46, about: 'Fractional expansion of the upper coil on inhaling.' },
    inhale: { default: 0.42, min: 0.28, max: 0.68, about: 'Fraction of each breath spent filling the chest.' },
    gleam: { default: 0.077, min: 0.043, max: 0.112, about: 'Length of the moving diamond highlights along the hem.' },
  },
  variants: {
    deepBreath: { about: 'Slow wide breaths with two broad loops for guided meditation.', speed: 0.72, params: { turns: 2, width: 0.153, expansion: 0.46, depth: 0.17 } },
    quickRecovery: { about: 'Four close strands of green light for catching a second wind.', speed: 1.55, colors: ['#50efa2', '#155488', '#ffed87'], params: { turns: 4, radius: 0.56, width: 0.08, inhale: 0.32 } },
    spiritWrap: { about: 'A loose violet wrap to lay over an existing character.', parts: { body: { off: true } }, colors: ['#ce95ff', '#6554ed', '#ffb4cf'], params: { radius: 0.73, gleam: 0.106, depth: 0.095 } },
    wristCoil: { about: 'A small, fast golden coil winds tightly around the wrist like a trailing sword arc.', parts: { body: { off: true } }, colors: ['#ffc44a', '#ff6a1f', '#fff6d8'], scale: 0.58, speed: 1.68, params: { radius: 0.55, turns: 3, width: 0.08, depth: 0.16, expansion: 0.14, gleam: 0.09 } },
  },
  build(fx) {
    const { radius, turns, width, depth, expansion, inhale, gleam } = fx.p as Record<
      'radius' | 'turns' | 'width' | 'depth' | 'expansion' | 'inhale' | 'gleam', number>;
    const n = Math.round(turns);
    const phase = fx.rand.next() * tau;
    const calm = fx.reduced ? 0.22 : 1;
    const weight = Math.sqrt(fx.intensity);
    const close = {
      size: keys([0, 1], [0.24, 0.8], [0.5, 0]),
      alpha: keys([0, 1], [0.29, 1], [0.5, 0]),
    };
    const breath = (u: number) => {
      const t = u < inhale ? u / inhale : (1 - u) / (1 - inhale);
      return (0.5 - 0.5 * Math.cos(Math.PI * t)) * calm + (1 - calm) * 0.31;
    };
    // Every half turn shares its endpoints with the next, including during the shoulder lift.
    const point = (half: number, s: number, u: number): [number, number] => {
      const h = (half + s) / (2 * n - 1);
      const angle = Math.PI * (half + s);
      const b = breath(u) * expansion;
      const r = radius * (0.81 + 0.19 * h) * (1 + b * (0.34 + 0.66 * h));
      return [-r * Math.cos(angle), -0.585 + h * (0.86 + 0.23 * b) - depth * Math.sin(angle)];
    };
    const band = (u: number) => width * weight * (0.91 + 0.18 * breath(u));
    for (let i = 1; i < 2 * n - 1; i += 2) {
      fx.ribbon({ name: 'folds', path: (s, u) => point(i, s, u), segments: 24,
        width: u => band(u) * 0.62, taper: s => 0.84 - 0.26 * Math.sin(Math.PI * s),
        color: ['primary', 'secondary', 'secondary', 'primary'], glow: 0.17, close });
    }
    fx.shape(breathingBust, {
      name: 'body', size: 1, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      p: { inhale: u => breath(u) * expansion / 0.32, breadth: radius / 0.63 },
      close: { size: keys([0, 1], [0.35, 0.94], [0.78, 0]) },
    });
    for (let j = 0; j < n; j++) {
      const i = j * 2;
      const path = (s: number, u: number) => point(i, s, u);
      const taper = (s: number) => (0.51 + 0.49 * Math.sin(Math.PI * s))
        * (j === 0 ? Math.min(1, s * 5) : 1) * (j === n - 1 ? Math.min(1, (1 - s) * 5) : 1);
      if (fx.look.solid === 0) {
        fx.ribbon({ name: 'sash', path, segments: 22, width: u => band(u) * 2.1, taper,
          color: 'primary', glow: 1, alpha: u => 0.18 + 0.16 * breath(u), close });
      }
      fx.ribbon({ name: 'sash', path, segments: 22, width: band, taper,
        color: ['secondary', 'primary', 'accent', 'primary', 'secondary'], glow: 0.23, close });
      fx.ribbon({ name: 'hem', segments: 22, path: (s, u) => {
        const [x, y] = path(s, u);
        return [x, y + band(u) * 0.26 * taper(s) * Math.sin(Math.PI * s)];
      }, width: u => band(u) * 0.24, taper, color: ['primary', 'core', 'core', 'accent'], glow: 0.88, close });
      const shine = (u: number) => 0.5 + 0.28 * Math.sin(phase + j * 2.3 + tau * u) * calm;
      const length = (u: number) => gleam * weight * (0.68 + 0.62 * breath(u));
      if (fx.look.solid === 0) {
        fx.shape(glow, { name: 'glints', pos: u => path(shine(u), u), size: u => length(u) * 2.9,
          color: 'accent', color2: 'core', glow: 1, alpha: 0.57, close });
      }
      for (const vertical of [true, false]) {
        fx.ribbon({ name: 'glints', segments: 8, path: (s, u) => {
          const [x, y] = path(shine(u), u);
          const t = (s * 2 - 1) * length(u);
          return [x + (vertical ? 0 : t * 0.75), y + (vertical ? t * 1.35 : 0)];
        }, width: u => length(u) * 0.53, taper: s => (1 - Math.abs(2 * s - 1)) ** 2,
        color: ['accent', 'core', 'accent'], glow: 0.96, close });
      }
    }
    fx.sound('charge', { loop: true, volume: 0.14, pitch: 0.77 });
    fx.sound('sparkle', { when: 'stop', volume: 0.21, pitch: 0.94 });
  },
});
