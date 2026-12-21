import { defineEffect, ease } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { kissHeart } from '../../shapes/kiss-heart.ts';

const unit = (t: number) => Math.max(0, Math.min(1, t));
const smooth = (t: number) => ease.smooth(unit(t));

export default defineEffect({
  id: 'trail.blown-kiss',
  title: 'Blown kiss light streak',
  category: 'trail',
  use: 'Play at the lips or an open palm to send a shining heart toward a friend or a charm target.',
  find: {
    en: ['blown kiss light streak', 'blow a kiss', 'flying heart with a luminous tail', 'love charm projectile', 'sparkling heart trail'],
    zh: ['飞吻光迹', '吹出爱心', '拖着光尾的飞心', '魅惑爱心弹', '爱心流光'],
  },
  events: ['spell.cast', 'projectile.fire'],
  timing: 'once', duration: 1.2, center: [1.8, 0.35], extent: 2.65, extentMax: 3.7,
  kind: 'pathpulse', objects: [], elemental: true,
  params: {
    reach: { default: 3.6, min: 2.5, max: 4.4, about: 'Distance the kiss travels from the palm.' },
    arc: { default: 0.62, min: 0.16, max: 1.1, about: 'Height of the swoop above the line of flight.' },
    radius: { default: 0.64, min: 0.44, max: 0.84, about: 'Half-size of the flying heart before its final beat.' },
    flight: { default: 0.83, min: 0.62, max: 0.95, about: 'Seconds from launch to the last heartbeat.' },
    length: { default: 0.63, min: 0.39, max: 0.89, about: 'Fraction of the flight traced by the trailing light.' },
    width: { default: 0.32, min: 0.2, max: 0.43, about: 'Thickness of the streak and spacing of its fine strands.' },
    count: { default: 8, min: 4, max: 14, about: 'Number of little stars left along the wake.' },
  },
  variants: {
    peck: { about: 'A small coral kiss skims straight out for a quick greeting.', speed: 1.24, colors: ['#ff626c', '#ae214d', '#ffc683'], params: { reach: 2.6, arc: 0.19, radius: 0.48, count: 4, length: 0.44 } },
    valentine: { about: 'A large rose heart drifts over a high arch of pink and gold light.', colors: ['#ff4185', '#a31566', '#ffe888'], speed: 0.83, params: { radius: 0.82, arc: 1.05, width: 0.33, length: 0.87 } },
    enchant: { about: 'A violet charm shoots a long way with a fine mint tail and a shower of stars.', colors: ['#aa73ff', '#5636b3', '#6affe0'], params: { reach: 4.3, width: 0.21, flight: 0.71, count: 14, arc: 0.38 } },
  },
  build(fx) {
    const { reach, arc, radius, flight, length, width, count } = fx.p as Record<
      'reach' | 'arc' | 'radius' | 'flight' | 'length' | 'width' | 'count', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const dur = flight + 0.22;
    const bend = arc * fx.rand.range(0.9, 1.08) * (calm ? 0.55 : 1);
    const sway = (fx.rand.range(0, 1) < 0.5 ? 1 : -1) * (0.42 + 0.58 * arc) * fx.rand.range(0.85, 1.12) * (calm ? 0.5 : 1);
    const tilt = fx.rand.range(-0.24, -0.09);
    const point = (t: number, offset = 0, zOffset = 0): [number, number, number] => [
      reach * t,
      0.22 * t + bend * Math.sin(Math.PI * t) * (1.27 - 0.54 * t) + offset,
      sway * Math.sin(Math.PI * t) * (1.2 - 0.5 * t) + zOffset,
    ];
    const front = (u: number) => {
      const t = unit(u * dur / flight);
      return calm ? 0.63 + 0.09 * smooth(t) : t + 0.48 * t * (1 - t);
    };
    const close = (u: number) => smooth((u * dur - flight + 0.14) / 0.32);
    const breath = (u: number) => smooth(u / (calm ? 0.26 : 0.105)) * (1 - smooth((u - 0.755) / 0.24));
    const band = (strand: number) => (s: number, u: number) => {
      const end = front(u);
      const t = end - Math.min(end, length) * (1 - s) * (1 - close(u));
      const gap = width * k * strand * Math.sin(Math.PI * s) * (1 - close(u));
      const zGap = strand === 0 ? 0 : gap * 1.45 * Math.sin(5 * s + (strand > 0 ? 0.5 : -0.5));
      return point(t, gap * (1.12 - 0.36 * Math.cos(5 * s)), zGap);
    };
    const weight = (u: number) => width * k * breath(u) * (1 - close(u));
    const taper = (s: number) => s ** 0.67;
    fx.ribbon({ name: 'streak', dur, path: band(0), segments: 32, taper, width: weight,
      color: ['secondary', 'secondary', 'primary', 'primary'], glow: 0.58 });
    fx.ribbon({ name: 'streak', dur, path: band(0), segments: 32, taper, width: u => 0.42 * weight(u),
      color: ['accent', 'accent', 'core'], glow: 0.96 });
    for (const side of [-0.64, 0.82]) {
      fx.ribbon({ name: 'filaments', dur, path: band(side), segments: 30, taper: s => Math.sin(Math.PI * s) ** 0.65,
        width: u => 0.29 * weight(u), color: ['secondary', 'accent', 'primary'], glow: 0.76 });
    }

    // Each star catches the light just after the heart passes it, then contracts in place.
    const n = Math.max(2, Math.round(count * k));
    for (let i = 0; i < n; i++) {
      const t = (i + fx.rand.range(0.21, 0.76)) / n;
      const s = calm ? 0.13 + 0.49 * t : t + 0.48 * t * (1 - t);
      const side = i % 2 === 0 ? 1 : -1;
      const sideZ = i % 3 === 0 ? -1 : 1;
      const pos = point(
        s,
        side * fx.rand.range(0.23, 0.41) * k * (1 + width),
        sideZ * fx.rand.range(0.26, 0.5) * k * (1 + width),
      );
      const size = k * fx.rand.range(0.18, 0.32);
      const at = calm ? 0.08 : flight * t + 0.04;
      fx.shape(burst, { name: 'twinkles', pos, at, dur: calm ? dur - 0.1 : Math.min(0.34, dur - at),
        size: u => size * Math.sin(Math.PI * u) ** 1.4, rot: u => side * (calm ? 0.04 : 0.37 * u),
        color: i % 3 === 0 ? 'primary' : 'accent', color2: 'core', glow: 0.92,
        p: { spikes: 4, sharp: 1.95, inner: 0.23, jitter: 0 } });
    }
    const beat = (u: number) => 1 + (calm ? 0.03 : 0.17) * Math.exp(-(((u * dur - flight) / 0.084) ** 2));
    fx.shape(kissHeart, { name: 'heart', dur, pos: u => point(front(u)), facing: 'upright',
      size: u => 1.16 * radius * k * breath(u) * beat(u), rot: u => tilt + (calm ? 0 : 0.19 * Math.sin(6.28 * u)),
      color: 'primary', color2: 'secondary', color3: 'core', glow: 0.1,
      p: { shine: u => 0.72 + 0.28 * beat(u) / 1.17 } });
    fx.sound('whoosh', { volume: 0.28 });
    fx.sound('sparkle', { at: flight, volume: 0.42 });
  },
});
