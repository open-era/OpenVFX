import { bump, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { burst, disc, ring } from '../../shapes/basic.ts';
import { prizeCup, prizeShaft } from '../../shapes/trophy-rise.ts';

export default defineEffect({
  id: 'light.trophy-rise',
  title: 'Trophy rising in a beam',
  category: 'light',
  use: 'Place at the foot of the winner’s podium to lift a polished trophy into the light.',
  find: {
    en: ['polished award rising in beam', 'victory cup', 'trophy reveal', 'championship prize', 'achievement spotlight', 'shining trophy lift'],
    zh: ['奖杯升起', '光柱中的奖杯', '冠军奖杯', '颁奖特效', '成就解锁', '金杯闪光'],
  },
  events: ['victory', 'achievement', 'reward.big'],
  timing: 'once', duration: 2.4, center: [0, 1.8], extent: 2.15, extentMax: 3.05,
  kind: 'lightcast', objects: ['trophy'], elemental: true,
  params: {
    cupSize: { default: 1.1, min: 0.74, max: 1.36, about: 'Half-size of the trophy and its rim reflections.' },
    rise: { default: 2.12, min: 1.54, max: 2.65, about: 'Height of the cup centre above the podium.' },
    liftTime: { default: 0.96, min: 0.58, max: 1.32, about: 'Seconds for the cup to crest and catch the light.' },
    beamWidth: { default: 1.48, min: 1.06, max: 2.02, about: 'Width of the light column and its pool.' },
    flare: { default: 0.39, min: 0.16, max: 0.56, about: 'How much narrower the beam is at the foot than the crown.' },
    polish: { default: 0.94, min: 0.38, max: 1.45, about: 'Strength of the travelling reflections and size of the glints.' },
    count: { default: 32, min: 10, max: 58, about: 'Number of floating flecks caught in the shaft.' },
  },
  variants: {
    grandFinal: {
      about: 'A large gold cup climbs slowly through a broad violet spotlight for the tournament winner.',
      colors: ['#ffbe32', '#6030ab', '#ffa243', '#fffbd9'],
      params: { cupSize: 1.34, beamWidth: 2, liftTime: 1.24, rise: 2.54, count: 54 },
    },
    silver: {
      about: 'A silver cup flashes in a narrow blue beam for the runner-up.',
      colors: ['#b7d4f3', '#344594', '#52dfff', '#ffffff'],
      params: { beamWidth: 1.1, flare: 0.18, polish: 1.35, cupSize: 0.94 },
    },
    quickUnlock: {
      about: 'A small prize pops up with a short lift and few flecks for a minor achievement.',
      speed: 1.45, scale: 0.78, params: { cupSize: 0.84, rise: 1.62, liftTime: 0.62, count: 12 },
      parts: { glints: { off: true } },
    },
  },
  build(fx) {
    const { cupSize, rise, liftTime, beamWidth, flare, polish, count } = fx.p as Record<
      'cupSize' | 'rise' | 'liftTime' | 'beamWidth' | 'flare' | 'polish' | 'count', number>;
    const calm = fx.reduced;
    const phase = fx.rand.next() * Math.PI * 2;
    const side = fx.rand.next() < 0.5 ? -1 : 1;
    const flat = fx.look.solid > 0;
    const height = rise + cupSize + 0.56;
    const pool = (0.91 - flare) * beamWidth;
    const open = keys([0, 0], [0.06, 0.88], [0.15, 1], [0.75, 1], [0.94, 0]);
    const beamHalf = (u: number) => height * 0.5 * ease.out(Math.min(1, u*9, Math.max(0, (0.94-u)*6.5)));
    fx.shape(prizeShaft, {
      name: 'beam', size: [u => open(u) * beamWidth, beamHalf], pos: u => [0, beamHalf(u)],
      color: 'accent', color2: 'secondary', color3: 'primary', glow: flat ? 0 : 0.74,
      p: { flare, phase: u => phase + (calm ? 0 : 4*u) },
    });
    fx.shape(disc, {
      name: 'pool', space: 'ground', size: [u => 1.4 * pool * open(u), u => 0.336 * pool * open(u)],
      color: 'primary', color2: 'core', glow: 0.7, p: { radius: 0.63, hole: -0.1 },
    });
    fx.shape(ring, {
      name: 'pool', space: 'ground', size: [pool * 1.94, pool * 0.5], color: 'accent', color2: 'primary',
      p: { radius: u => 0.67 * open(u), width: u => 0.086 * open(u) }, alpha: fade(0.08, 0.18), glow: 0.6,
    });
    fx.sprites({
      name: 'flecks', sprite: 'mote', count: count * fx.intensity, at: 0.06, emit: 1.36,
      from: { shape: 'box', w: beamWidth * 1.46, h: rise, at: [0, rise * 0.62] },
      life: [0.46, 0.8], speed: [0.04, 0.25], gravity: calm ? -0.42 : -2.65,
      size: [0.037, 0.077], sizeOver: bump(0.36), color: ['accent', 'core', 'primary'], glow: 0.88,
    });

    const start = 0.12;
    const life = 2.14;
    const ascent = (u: number) => Math.min(1, u * life / liftTime);
    const level = (u: number) => rise * (calm ? 0.86 + 0.14 * ease.out(ascent(u))
      : (0.13 + 0.87 * ease.out(ascent(u)) + 0.055 * Math.sin(Math.PI * ascent(u)))
        * (1 - 0.48 * ease.inOut(Math.max(0, (u - 0.8) * 5))));
    const size = (u: number) => cupSize * ease.outCubic(Math.min(1, u * 4.6)) * ease.inOut(Math.min(1, (1-u)*5));
    fx.shape(prizeCup, {
      name: 'trophy', at: start, dur: life, pos: u => [0, level(u)], size,
      color: 'gold', color2: 'core', color3: 'secondary', glow: 0,
      p: { polish, sweep: u => calm ? 0.48 : side * (3.6 * (u*life - liftTime) + 0.1*Math.sin(phase)) },
    });
    // The moving highlight catches the lip first, then the opposite handle.
    const glint = bump(0.37);
    for (const [offset, x, y, radius] of [[-0.31, -0.55, 0.7, 0.40], [0.12, 0.81, 0.44, 0.33]] as const) {
      const at = liftTime + offset;
      const dur = 0.4;
      fx.shape(burst, {
        name: 'glints', at: start + at, dur,
        pos: u => {
          const v = (at + u * dur) / life;
          return [side*x*size(v), level(v) + y*size(v)];
        },
        size: u => radius * cupSize * polish * glint(u) * (calm ? 0.5 : 1),
        color: 'core', glow: 0.92, rot: u => 0.08*phase + (calm ? 0 : u*0.64),
        p: { spikes: 4, radius: 0.78, inner: 0.19, jitter: 0, sharp: 2.15 },
      });
    }
    fx.sound('hit', { at: start, pitch: 1.32, volume: 0.18 });
    fx.sound('hit', { at: start + liftTime, pitch: 1.92, volume: 0.24 });
  },
});
