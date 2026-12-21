import { defineEffect } from '../../core/index.ts';
import { pondStrider } from '../../shapes/pond-strider.ts';

const tau = Math.PI * 2;
const clamp = (x: number) => Math.min(1, Math.max(0, x));
const smooth = (x: number) => clamp(x) ** 2 * (3 - 2 * clamp(x));

export default defineEffect({
  id: 'water.strider-wake',
  title: 'Pond skater with a bright wake',
  category: 'water',
  use: 'Place at the middle of a pond crossing to send a water strider skating along a luminous S-shaped streak.',
  find: {
    en: ['pond insect leaving bright streak', 'water strider', 'pond skater', 'glowing insect wake', 'water bug skimming the surface', 'ripples under insect feet'],
    zh: ['水黾划水', '池塘水虫的发光拖尾', '水面滑行的昆虫', '水黾足下涟漪'],
  },
  events: ['footstep'],
  timing: 'once', duration: 2.4,
  extent: 2.44, extentMax: 3.1,
  kind: 'trail', objects: ['strider'], elemental: true,
  params: {
    reach: { default: 1.8, min: 1.25, max: 2.25, about: 'Half the distance skated across the pond.' },
    bend: { default: 0.55, min: 0.12, max: 0.84, about: 'Depth of the two turns in the track.' },
    size: { default: 0.71, min: 0.49, max: 0.84, about: 'Span from the insect to its rowing feet.' },
    strokes: { default: 4, min: 2, max: 6, about: 'Number of pushes and pairs of foot ripples.' },
    linger: { default: 0.53, min: 0.32, max: 0.83, about: 'Fraction of the trip remembered by the bright streak.' },
    width: { default: 0.16, min: 0.085, max: 0.25, about: 'Width of the luminous track.' },
    ripple: { default: 0.32, min: 0.19, max: 0.47, about: 'Radius reached by each expanding foot dimple.' },
  },
  variants: {
    moonlit: { about: 'A long silver-blue trail follows a slow glide across still water.', speed: 0.77, colors: ['#65dafa', '#344ea8', '#b7fbff'], params: { linger: 0.81, strokes: 2, bend: 0.29 } },
    dart: { about: 'A fast straight dash throws a short bright wake between broad rings.', speed: 1.48, params: { reach: 2.02, bend: 0.14, linger: 0.43, size: 0.69, width: 0.2, strokes: 5, ripple: 0.39 } },
    lantern: { about: 'A large amber insect carves broad turns and wide ripples in the shallows.', colors: ['#ffbc3e', '#bf4526', '#fff599'], params: { size: 0.78, ripple: 0.46, bend: 0.79, width: 0.22 } },
  },
  build(fx) {
    const { reach, bend, size, strokes, linger, width, ripple } = fx.p as Record<'reach' | 'bend' | 'size' | 'strokes' | 'linger' | 'width' | 'ripple', number>;
    const calm = fx.reduced;
    const scale = Math.sqrt(fx.intensity);
    const cycles = calm ? 1 : Math.round(strokes);
    const phase = fx.rand.range(-0.46, 0.46);
    const turn = bend * fx.rand.range(0.88, 1.04) * (fx.rand.next() < 0.5 ? -1 : 1) * (calm ? 0.46 : 1);
    const span = reach * 2;
    const stride = (t: number) => tau * cycles * t;
    const track = (u: number) => {
      const t = clamp(u / 0.85);
      return calm ? 0.46 + 0.18 * smooth(t) : t - 0.48 * Math.sin(stride(t)) / (tau * cycles);
    };
    const point = (t: number): [number, number] => [span * (t - 0.5), turn * Math.sin(tau * t + phase)];
    const heading = (t: number) => Math.atan2(turn * tau * Math.cos(tau * t + phase), span);
    const body = (u: number) => size * scale * smooth(u / 0.075) * smooth((0.9 - u) / 0.123);
    const fan = (u: number) => smooth(u / 0.11) * smooth((0.97 - u) / 0.21);
    const wake = (s: number, u: number) => {
      const head = track(u);
      return head - (1 - s) * Math.min(head, linger) * smooth((0.99 - u) / 0.19);
    };
    const path = (s: number, u: number) => point(wake(s, u));
    const band = (u: number) => width * scale * fan(u);
    const taper = (s: number) => Math.sqrt(s) * (1.2 - 0.36 * s);
    const crossing = fx.duration * 0.94;
    const surface = { space: 'ground', dur: crossing } as const;

    // The two shoulders peel out of the main track, leaving a fine continuous centre line.
    for (const sign of [-1, 1]) {
      fx.ribbon({ ...surface, name: 'bowWaves', segments: 32,
        path: (s, u) => {
          const t = wake(0.19 + 0.81 * s, u);
          const [x, y] = point(t);
          const a = heading(t);
          const offset = sign * size * scale * (0.19 + 0.54 * (1 - s)) * fan(u) * smooth(track(u) / 0.18);
          return [x - Math.sin(a) * offset, y + Math.cos(a) * offset];
        },
        taper: s => Math.sin(Math.PI * s) ** 0.7, width: u => band(u) * 0.42 * smooth((0.89 - u) / 0.12),
        color: ['secondary', 'accent', 'primary'], glow: 0.46,
      });
    }
    fx.ribbon({ ...surface, name: 'wake', path, segments: 42, taper, width: u => band(u) * 1.45,
      color: ['secondary', 'secondary', 'primary'], glow: 0.22 });
    fx.ribbon({ ...surface, name: 'wake', path, segments: 42, taper, width: band,
      color: ['accent', 'primary', 'accent'], glow: 0.72 });
    fx.ribbon({ ...surface, name: 'streak', path, segments: 42, taper: s => taper(s) * (1.24 - s * 0.55),
      width: u => band(u) * 0.41, color: ['primary', 'core', 'core'], glow: 0.95 });

    // Freeze each contact in pond coordinates at the end of the power stroke.
    const stroke = (u: number) => (calm ? 0.18 : 1) * Math.sin(stride(u / 0.85) - Math.PI);
    for (let i = 0; i < cycles; i++) {
      const at = 0.85 * (i + 0.56) / cycles;
      const t = track(at);
      const [x, y] = point(t);
      const angle = heading(t);
      const push = stroke(at);
      const dx = (-0.12 - 0.28 * push) * body(at);
      for (const sign of [-1, 1]) {
        const dy = sign * (0.84 - 0.06 * push * push) * body(at);
        const cx = x + dx * Math.cos(angle) - dy * Math.sin(angle);
        const cy = y + dx * Math.sin(angle) + dy * Math.cos(angle);
        const radius = ripple * scale * fx.rand.range(0.86, 1.07);
        fx.ribbon({ ...surface, name: 'ripples', at: at * crossing, dur: Math.min(0.29, 0.97 - at) * crossing,
          segments: 22, path: (s, u) => {
            const a = angle + sign * (0.54 + 5.65 * s);
            const r = radius * (1 - 0.86 * (1 - u) ** 2);
            return [cx + r * Math.cos(a), cy + r * Math.sin(a)];
          },
          taper: s => Math.sin(Math.PI * s) ** 0.42, width: u => radius * 0.32 * (1 - u * u),
          color: ['primary', 'accent', 'secondary', 'primary'], glow: 0.46,
        });
      }
    }
    fx.shape(pondStrider, { ...surface, name: 'strider', pos: u => point(track(u)), size: body,
      rot: u => heading(track(u)), color: 'primary', color2: 'secondary', color3: 'core', p: { strokePhase: stroke } });
    fx.sound('chime', { at: 0.85 * 0.56 * crossing / cycles, volume: 0.13, pitch: 1.5 });
  },
});
