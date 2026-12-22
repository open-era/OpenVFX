import { defineEffect, keys } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { watchfulEye } from '../../shapes/watchful-eye.ts';

export default defineEffect({
  id: 'shadow.snapping-eyes',
  title: 'Snapping eyes with falling spark',
  category: 'shadow',
  use: 'Place between an ambusher’s eyes when it spots the player and a spark drops from its stare.',
  find: {
    en: ['snapping eyes with falling spark', 'eyes snap open', 'glowing stare in the dark', 'predator gaze', 'alert eyes', 'falling eye glint'],
    zh: ['双眼猛睁火星落下', '暗处发光的眼睛', '警觉的目光', '猛兽凝视', '眼角火花坠落'],
  },
  events: ['enemy.alert', 'spawn.enemy'],
  timing: 'once', duration: 1.1, extent: 1.85, extentMax: 2.35,
  kind: 'figure', objects: ['eyes', 'brows'],
  params: {
    spacing: { default: 0.86, min: 0.78, max: 1.06, about: 'Distance from the midpoint to each eye.' },
    aperture: { default: 0.43, min: 0.28, max: 0.56, about: 'How wide the lids open before settling.' },
    tilt: { default: 0.2, min: 0.03, max: 0.36, about: 'How steeply the outer eye corners rise.' },
    iris: { default: 0.34, min: 0.24, max: 0.46, about: 'Radius of each iris around its slit pupil.' },
    snap: { default: 0.14, min: 0.08, max: 0.26, about: 'Seconds until the stare locks and the spark breaks free.' },
    sparkSize: { default: 0.16, min: 0.1, max: 0.24, about: 'Size of the falling star and its initial glint.' },
    fall: { default: 5.8, min: 3.2, max: 7.1, about: 'Downward acceleration of the loose spark.' },
    flecks: { default: 7, min: 3, max: 14, about: 'Number of smaller chips scattered at the snap.' },
  },
  variants: {
    hunter: { about: 'A narrow crimson glare snaps into focus before a quick attack.', colors: ['#ff512c', '#961329', '#ffc24d'], params: { tilt: 0.36, aperture: 0.28, snap: 0.08, iris: 0.25 }, speed: 1.25 },
    startled: { about: 'Wide round eyes throw off a bright shower when surprised.', params: { aperture: 0.56, iris: 0.43, tilt: 0.04, flecks: 14, sparkSize: 0.22 }, parts: { brows: { off: true } } },
    frost: { about: 'An icy blue stare opens slowly and sheds a drifting crystal.', colors: ['#66cfff', '#3937ac', '#79ffed'], params: { spacing: 1.04, snap: 0.24, fall: 3.3, flecks: 3 }, speed: 0.78 },
    pumpkinWink: {
      about: 'Glowing orange carved-pumpkin eyes snap open and wink shut.',
      colors: ['#ff8500', '#9a2a00', '#ffb000', '#ffec9e'],
      params: { spacing: 0.98, aperture: 0.56, tilt: 0.36, iris: 0.46, snap: 0.16 },
      parts: { brows: { off: true }, glint: { off: true }, spark: { off: true }, flecks: { off: true } },
      glow: 1.5, speed: 0.9,
    },
  },
  build(fx) {
    const { spacing, aperture, tilt, iris, snap, sparkSize, fall, flecks } = fx.p as Record<'spacing' | 'aperture' | 'tilt' | 'iris' | 'snap' | 'sparkSize' | 'fall' | 'flecks', number>;
    const k = Math.sqrt(fx.intensity);
    const gaze = (fx.rand.next() - 0.5) * 0.24;
    const side = fx.rand.next() < 0.5 ? -1 : 1;
    const drift = 0.17 + 0.26 * fx.rand.next();
    const dur = 0.88;
    const lock = snap / dur;
    const reveal = keys([0, 0.2], [lock * 0.54, 0.93], [lock, 1.04], [lock + 0.12, 1], [0.78, 1], [0.89, 0.87], [1, 0]);
    const open = keys([0, 0], [lock * 0.52, 0.03], [lock, 1.19], [lock + 0.09, 0.92], [lock + 0.18, 1], [0.66, 0.9], [0.84, 0.04], [1, 0]);
    for (const sign of [-1, 1]) {
      fx.shape(watchfulEye, {
        name: 'eyes', dur, pos: [sign * spacing * k, 0], size: u => 0.8 * k * reveal(u),
        color: 'core', color2: 'secondary', color3: 'primary', glow: 0.13,
        p: { side: sign, open: u => aperture * open(u), tilt, iris, gaze: u => gaze * Math.min(1, u / lock) },
      });
      fx.ribbon({
        name: 'brows', dur, color: ['secondary', 'accent', 'primary'], glow: 0.32,
        path: (s, u) => {
          const x = 2 * s - 1;
          const y = 0.15 + tilt * x + (1 - x*x) * (0.09 + 0.85 * aperture * open(u));
          return [sign * (spacing + 0.74 * x * reveal(u)) * k, y * k * reveal(u)];
        },
        width: u => k * 0.145 * reveal(u), taper: s => Math.sin(Math.PI * s) ** 0.65,
      });
    }
    const at = [k * (side * (spacing + 0.18) + gaze * 0.5), -k * aperture * 0.69] as const;
    fx.shape(burst, {
      name: 'glint', pos: at, at: snap * 0.7, dur: 0.27, color: 'accent', glow: 0.8,
      size: u => k * sparkSize * 3.4 * Math.sin(Math.PI * Math.sqrt(u)), rot: u => side * (0.16 + 0.6 * u),
      p: { spikes: 4, jitter: 0, sharp: 3, inner: 0.16 },
    });
    const flight = {
      name: 'spark', at: snap, from: { shape: 'point', at }, count: 1, life: 0.76,
      dir: side > 0 ? 0 : Math.PI, speed: drift * k, spread: 0, gravity: fall * k,
    } as const;
    fx.sprites({
      ...flight, sprite: 'flare', size: sparkSize * k * (fx.look.solid > 0 ? 1 : 1.55),
      sizeOver: keys([0, 0.65], [0.2, 1.2], [0.6, 1], [0.78, 0.76], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: 0.8, aspect: 1.25,
    });
    fx.sprites({
      ...flight, sprite: 'mote', size: sparkSize * k * (fx.look.solid > 0 ? 0.32 : 0.56), sizeOver: u => 1 - u**4,
      color: ['core', 'core', 'accent'], glow: 0.45, velocityStretch: { amount: 0.35, max: 2.3 },
    });
    fx.sprites({
      name: 'flecks', at: snap, emit: 0.08, from: { shape: 'point', at }, count: Math.round(flecks * fx.intensity),
      sprite: 'spark', life: [0.23, 0.52], speed: [0.6 * k, 2.2 * k], gravity: fall * k,
      drag: 2.5, size: [0.035 * k, 0.072 * k], aspect: [1.4, 2.6], sizeOver: u => 1 - u*u,
      color: ['accent', 'primary', 'secondary'], glow: 0.55,
    });
    fx.sound('hit', { at: snap, pitch: 1.65, volume: 0.44 });
  },
});
