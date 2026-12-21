import { defineEffect, ease, ramp } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { grabber, parcel } from '../../shapes/claw-package-drop.ts';

const phase = (t: number, start: number, length: number) => Math.max(0, Math.min(1, (t - start) / length));

export default defineEffect({
  id: 'pickup.claw-package-drop',
  title: 'Metal claws drop a small package',
  category: 'pickup',
  use: 'Play at the landing spot when a mechanical grabber releases a boxed item into the world.',
  find: {
    en: ['metal claws drop small package', 'robot gripper releases parcel', 'claw machine prize drop', 'crane delivers supply box', 'mechanical pincers open'],
    zh: ['金属爪放下小包裹', '机械抓手松开纸箱', '抓娃娃机掉落奖品', '吊爪投放补给箱'],
  },
  events: ['item.drop'], timing: 'once', duration: 1.6,
  center: [0, 1.65], extent: 2, extentMax: 2.75,
  kind: 'figure', objects: ['claw', 'package'],
  params: {
    size: { default: 1, min: 0.76, max: 1.2, about: 'Size of the parcel and the grabber fitted to it.' },
    height: { default: 1.36, min: 0.82, max: 1.9, about: 'Clearance under the suspended parcel in world units.' },
    opening: { default: 0.39, min: 0.22, max: 0.46, about: 'Outward turn of each jaw in radians.' },
    gauge: { default: 1, min: 0.72, max: 1.22, about: 'Thickness of the articulated metal fingers and knuckles.' },
    tape: { default: 0.14, min: 0.07, max: 0.25, about: 'Half-width of the seal over the lid and down the front.' },
    hold: { default: 0.46, min: 0.3, max: 0.61, about: 'Seconds before the box comes free of the hooks.' },
    bounce: { default: 0.15, min: 0.035, max: 0.32, about: 'Height of the first bounce off the ground.' },
    count: { default: 14, min: 6, max: 28, about: 'Number of small flecks kicked out from the corners on landing.' },
  },
  variants: {
    express: { about: 'A compact grabber snaps open quickly and tosses out a bouncy little delivery.',
      speed: 1.25, params: { size: 0.78, hold: 0.32, opening: 0.46, bounce: 0.31, count: 8 } },
    freight: { about: 'A reinforced clamp lowers a wide-taped heavy box just above the floor for a short drop.',
      params: { size: 1.19, tape: 0.24, gauge: 1.22, hold: 0.58, height: 0.86, bounce: 0.04, count: 24 }, shake: 1.7 },
    airMail: { about: 'A silver-blue crane releases a warm kraft carton from high above the target.',
      colors: ['#9ec9e4', '#31496a', '#ffb15a', '#eefaff'], params: { height: 1.88, gauge: 0.78, tape: 0.09, opening: 0.3 } },
  },
  build(fx) {
    const { size, height, opening, gauge, tape, hold, bounce, count } = fx.p as Record<
      'size' | 'height' | 'opening' | 'gauge' | 'tape' | 'hold' | 'bounce' | 'count', number>;
    const calm = fx.reduced;
    const drop = height * (calm ? 0.45 : 1);
    const flight = 0.35 * Math.sqrt(height / 1.36);
    const land = hold + flight;
    const angle = fx.rand.sign() * fx.rand.range(0.09, 0.19);
    const label = fx.rand.range(0.385, 0.495);
    const rise = (t: number) => (calm ? 0 : 0.32) * (1 - ease.outCubic(phase(t, 0, hold * 0.7)));
    const retract = (t: number) => ease.inOut(phase(t, hold + 0.08, 0.42));
    const exit = (t: number) => 1 - ease.smooth(phase(t, 1.24, 0.29));
    const fall = (t: number) => phase(t, hold, flight);
    const hop = (t: number) => phase(t, land + 0.075, 0.192);
    const air = (t: number) => drop * (1 - fall(t) ** 2) + rise(t)
      + (calm ? 0 : 4 * bounce * hop(t) * (1 - hop(t)));
    const squash = (t: number) => calm ? 0 : 0.14 * Math.sin(Math.PI * phase(t, land, 0.075));
    const s = (u: number) => size * exit(u * fx.duration);
    const boxY = (u: number) => 0.384 * s(u) * (1 - squash(u * fx.duration)) + air(u * fx.duration);

    fx.shape(disc, {
      name: 'shadow', size: [u => s(u) * (0.68 + 0.085 * air(u * fx.duration)), u => 0.093 * s(u)],
      color: 'dark', alpha: fx.look.solid ? 1 : 0.55, p: { radius: 0.84, hole: -0.1 },
    });
    fx.shape(ring, {
      name: 'landing', at: land, dur: 0.34, size: [1.48 * size, 0.26 * size],
      color: 'primary', color2: 'accent', p: { radius: ramp(0.24, 0.9, ease.outCubic), width: ramp(0.2, 0, ease.in), bloom: 0.15 },
      alpha: u => 1 - u * u,
    });
    for (const side of [-1, 1]) {
      fx.sprites({
        name: 'flecks', at: land, sprite: 'shard', count: 0.5 * count * fx.intensity,
        from: { shape: 'point', at: [side * 0.42 * size, 0.04] }, life: [0.17, 0.35],
        dir: side > 0 ? 0.64 : Math.PI - 0.64, spread: 0.83, speed: [1.85, 4.3], drag: 2.2, gravity: 6.5,
        size: [0.042, 0.088], aspect: [1.2, 2.3], sizeOver: u => 1 - u * u, spin: [-6, 6],
        color: ['core', 'accent', 'primary'], glow: 0.28,
      });
    }
    // The bottom stays on the landing point through compression and shrink-out.
    fx.shape(parcel, {
      name: 'package', pos: u => [0, boxY(u)],
      size: [u => 0.6 * s(u) * (1 + squash(u * fx.duration)), u => 0.6 * s(u) * (1 - squash(u * fx.duration))],
      rot: u => calm ? 0 : angle * (Math.sin(Math.PI * fall(u * fx.duration)) - 0.48 * Math.sin(Math.PI * hop(u * fx.duration))),
      color: 'accent', color2: 'secondary', color3: 'core', p: { tape, label },
    });
    fx.shape(grabber, {
      name: 'claw', dur: hold + 0.55,
      pos: u => {
        const t = u * (hold + 0.55);
        return [0, drop + 0.704 * size + rise(t) + (calm ? 0.13 : 0.74) * retract(t)];
      },
      size: u => 1.17 * size * (1 - ease.smooth(phase(u * (hold + 0.55), hold + 0.24, 0.28))),
      color: 'primary', color2: 'secondary', color3: 'core',
      p: {
        open: u => opening * ease.smooth(phase(u * (hold + 0.55), hold - 0.09, 0.2)),
        gauge, shine: ramp(0.53, -1.12),
      },
    });
    fx.signal('release', hold);
    fx.signal('land', land);
    fx.sound('hit', { at: hold - 0.055, pitch: 1.85, volume: 0.31 });
    fx.sound('hit', { at: land, pitch: 0.76, volume: 0.62 });
    fx.feel({ at: land, shake: 0.085 });
  },
});
