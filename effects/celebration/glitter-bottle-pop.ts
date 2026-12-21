import { bump, clamp01, defineEffect, ease, fade, fall, keys } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { bottleCork, foilBottle } from '../../shapes/glitter-bottle-pop.ts';

type Control = 'bottleSize' | 'lean' | 'count' | 'speed' | 'spread' | 'flakeSize' | 'pour' | 'throw' | 'tumble';

export default defineEffect({
  id: 'celebration.glitter-bottle-pop', title: 'Glitter bottle pop', category: 'celebration',
  use: 'Place at the bottle mouth when a victory toast sends a cork flying ahead of a glitter fountain.',
  find: {
    en: ['uncorked bottle sprays glitter', 'champagne cork pop', 'bottle shoots glitter', 'celebration bottle sparkle fountain', 'victory toast'],
    zh: ['开瓶喷出闪粉', '香槟瓶塞弹出', '庆祝开香槟', '闪光彩屑喷泉'],
  },
  events: ['pickup.powerup'], timing: 'once', duration: 1.48, kind: 'spray', objects: ['bottle', 'cork'],
  center: [0.42, 0.08], extent: 2.98, extentMax: 4.18,
  params: {
    bottleSize: { default: 1.23, min: 0.88, max: 1.49, about: 'Half-height of the bottle including its foil neck.' },
    lean: { default: 0.34, min: 0.06, max: 0.64, about: 'Angle of the neck and jet to the right of vertical in radians.' },
    count: { default: 115, min: 52, max: 192, about: 'Number of foil flecks in the plume before the smaller dust is added.' },
    speed: { default: 9.4, min: 7.2, max: 11, about: 'Launch speed of the fastest glitter in units per second.' },
    spread: { default: 0.72, min: 0.28, max: 1.05, about: 'Radius of the spray cone per unit of height.' },
    flakeSize: { default: 0.079, min: 0.057, max: 0.11, about: 'Radius of the broadest foil diamonds.' },
    pour: { default: 0.42, min: 0.18, max: 0.54, about: 'Seconds the bottle keeps spraying after release.' },
    throw: { default: 1, min: 0.7, max: 1.14, about: 'Strength of the cork launch relative to the normal pop.' },
    tumble: { default: 5.3, min: 1.1, max: 9, about: 'Radians the cork tumbles in flight.' },
  },
  variants: {
    champagne: {
      about: 'A tilted emerald bottle showers the podium with a broad fan of gold foil.',
      colors: ['#37c595', '#104f58', '#ffcd55', '#fff5bc'], params: { lean: 0.56, spread: 1, count: 180, pour: 0.51 },
      parts: { glitter: { colors: ['#ffc432', '#f29121', '#fff7a1'] } },
    },
    rose: {
      about: 'A small pink bottle tosses a few chunky sparkles in a short, gentle toast.',
      colors: ['#ff72a5', '#982654', '#ffddb5'], params: { bottleSize: 0.93, count: 55, speed: 7.5, flakeSize: 0.108, throw: 0.74, pour: 0.23 },
    },
    midnight: {
      about: 'A nearly upright blue bottle fires a tight silver jet high into the air.',
      colors: ['#5f92ff', '#382e91', '#abf7ff'], params: { lean: 0.07, spread: 0.31, speed: 10.8, tumble: 8.7, flakeSize: 0.058 },
      speed: 0.82, glow: 1.35,
    },
  },
  build(fx) {
    const { bottleSize, lean, count, speed, spread, flakeSize, pour, throw: force, tumble } = fx.p as Record<Control, number>;
    const calm = fx.reduced;
    const pop = 0.14;
    const dx = Math.sin(lean), dy = Math.cos(lean);
    const clock = (u: number) => Math.max(0, fx.duration * u - pop);
    const kick = keys([0, 0], [0.055, 0.095], [0.18, -0.018], [0.29, 0]);
    const retire = fall(0.52 + 0.16 * pour, ease.smooth);
    const seat = (u: number) => 0.88 * bottleSize + (calm ? 0 : kick(clock(u)));
    const turn = fx.rand.range(0.85, 1.16);
    const tilt = fx.rand.range(-0.15, 0.15);
    const dir = Math.PI / 2 - lean;
    const k = Math.sqrt(fx.intensity);
    const launch = speed * (calm ? 0.62 : 1);
    const gravity = calm ? 6.1 : 10.2;
    const radius = flakeSize * (fx.look.solid > 0 ? 0.98 : 1.34);
    const quantity = fx.intensity * count;
    const corkLife = 0.91;
    const time = (u: number) => Math.max(0, u * corkLife - pop);
    const arc = force * (calm ? 0.51 : 1);
    const flick = fx.rand.range(1.28, 1.72) - dx * 3.2;
    const shrink = fall(0.67, ease.smooth);

    fx.shape(foilBottle, {
      name: 'bottle', size: u => bottleSize * retire(u), rot: -lean,
      pos: u => [-dx * seat(u), -dy * seat(u)], color: 'primary', color2: 'secondary', color3: 'accent',
      p: { glint: u => calm ? 0 : Math.sin(clock(u) * 9) },
    });
    fx.shape(burst, {
      name: 'pop', at: pop, dur: 0.19, size: u => (calm ? 0.31 : 0.62) * k * bump(0.22)(u), rot: fx.rand.angle(),
      color: 'accent', color2: 'core', glow: 0.66, p: { spikes: 8, sharp: 2.1, inner: 0.16, jitter: 0.49 },
    });
    // Each cone starts at the same narrow mouth. The dense dust hugs the axis;
    // larger foil pieces spill out around it and catch the light as they turn.
    const cone = (width: number) => ({ shape: 'cone' as const, h: 0.068 * bottleSize, r: 0.068 * bottleSize * spread * width });
    fx.field({
      name: 'dust', sprite: 'mote', from3d: cone(0.7), dir, tilt, spread: 0.83 * spread, at: pop + 0.025, emit: pour,
      count: quantity * 1.8, life: [0.23, 0.56], speed: [0.42 * launch, 0.93 * launch], gravity, drag: 2.45,
      size: [0.22 * radius, 0.56 * radius], sizeOver: fall(0.37), color: ['core', 'accent', 'primary'], glow: 0.82,
    });
    fx.field({
      name: 'glitter', sprite: 'diamond', from3d: cone(1), dir, tilt, spread: 1.85 * spread, at: pop + 0.018, emit: pour,
      count: quantity, life: [0.44, 0.75], speed: [0.57 * launch, launch], gravity, drag: 1.85,
      size: [0.52 * radius, radius], aspect: [1.03, 1.64], rot: [0, Math.PI], spin: calm ? 0 : [-9, 9],
      sizeOver: fade(0.09, 0.31), color: ['core', 'accent', 'primary', 'secondary'], glow: 0.36,
    });
    fx.sprites({
      name: 'glints', sprite: 'star', from: { shape: 'disc', r: 0.05 * bottleSize },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.05 * bottleSize }, tilt, dragZ: 1.8, flowZ: 0.42 },
      dir, spread: 2.1 * spread, at: pop + 0.04, emit: pour * 0.85,
      count: quantity * 0.19, life: [0.49, 0.76], speed: [0.66 * launch, launch], gravity, drag: 1.95,
      size: [1.6 * radius, 2.95 * radius], rot: [-0.38, 0.38], spin: calm ? 0 : [-1.9, 1.9],
      sizeOver: keys([0, 0], [0.3, 0.56], [0.49, 0.18], [0.66, 1], [1, 0]), color: ['accent', 'core', 'accent'], glow: 0.76,
    });
    // The cork leaves along the neck, then tumbles clear to one side of the jet.
    fx.shape(bottleCork, {
      name: 'cork', dur: corkLife, size: u => 0.234 * bottleSize * shrink(u),
      pos: u => {
        const t = time(u);
        const reach = 0.085 * bottleSize + 7.95 * arc * t;
        return [dx * reach + flick * arc * t + 0.5 * fx.look.wind * t * t,
          dy * reach - (calm ? 4.2 : 7.7) * fx.look.gravity * t * t];
      },
      rot: u => -lean - (calm ? 0.15 : 1) * turn * tumble * clamp01(time(u) / (corkLife - pop)),
      color: 'accent', color2: 'secondary', color3: 'core',
    });
    fx.sound('hit', { at: pop, pitch: 1.74, volume: 0.53 });
    fx.feel({ at: pop, shake: 0.085 });
  },
});
