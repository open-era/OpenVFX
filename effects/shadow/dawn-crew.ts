import { defineEffect } from '../../core/index.ts';
import { shiftGround, shiftLight, shiftWorker } from '../../shapes/dawn-crew.ts';

const duration = 4;
type Builder = Parameters<typeof defineEffect>[0]['build'];

function dawn(fx: Parameters<Builder>[0], calm: boolean) {
  const { count, spread, length, slant, sun, pace, leaves, shade } = fx.p as Record<
    'count' | 'spread' | 'length' | 'slant' | 'sun' | 'pace' | 'leaves' | 'shade', number
  >;
  const n = Math.round(count);
  const smooth = (v: number) => {
    const t = Math.min(1, Math.max(0, v));
    return t*t*(3-2*t);
  };
  const rise = (u: number) => {
    const t = smooth((u-0.06)/pace);
    return calm ? 0.28 + 0.34*t : t;
  };
  const size = (u: number) => 2.65 * Math.sqrt(fx.intensity) * smooth(u/0.106) * smooth((0.99-u)/0.18);
  const layer = { dur: duration, size, glow: 0 };
  const grain = fx.rand.range(0, 1);
  fx.shape(shiftLight, {
    ...layer, name: 'sun', color: 'accent', color2: 'core', color3: 'primary',
    p: { rise, side: slant, radius: sun },
  });
  fx.shape(shiftGround, {
    ...layer, name: 'ground', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { rise, side: slant, leaves, grain },
  });
  const crew = Array.from({ length: n }, (_, i) => ({
    x: (i-(n-1)*0.5)*spread - 0.22*slant,
    base: 0.025 + 0.046*(i%2) + 0.016*fx.rand.range(0, 1),
    pose: i%2 ? -1 : 1, tool: i%2, stature: 0.91+0.12*fx.rand.range(0, 1),
  }));
  for (const { stature, ...worker } of crew) {
    const reach = (u: number) => length*stature*(1-0.82*rise(u));
    fx.shape(shiftWorker, {
      ...layer, name: 'shadows', color: 'secondary', color2: 'primary',
      p: { ...worker, cast: 1, shade, height: reach, side: u => reach(u)*(0.83*slant+0.14*worker.x) },
    });
  }
  for (const { stature, ...worker } of crew.reverse()) {
    fx.shape(shiftWorker, {
      ...layer, name: 'workers', color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...worker, height: 0.485*stature },
    });
  }
  fx.sound('sweep', { volume: 0.23 });
}

export default defineEffect({
  id: 'shadow.dawn-crew',
  title: 'Worker shadows shortening at dawn',
  category: 'shadow',
  use: 'Centre on a work site at shift change as the rising sun draws long shadows back to the crew’s boots.',
  find: {
    en: ['long worker shadows shortening dawn', 'sunrise time lapse', 'hard hat crew', 'early shift', 'receding cast shadows'],
    zh: ['清晨工人长影缩短', '日出延时', '早班工人', '安全帽', '影子收短'],
  },
  events: ['level.start'],
  timing: 'once', duration,
  extent: 2.65,
  kind: 'shadow',
  objects: ['ground', 'workers'],
  params: {
    count: { default: 3, min: 1, max: 3, about: 'Number of workers casting shadows.' },
    spread: { default: 0.415, min: 0.34, max: 0.48, about: 'Spacing between neighbouring pairs of boots.' },
    length: { default: 0.79, min: 0.5, max: 0.87, about: 'Initial shadow length from the boots to the helmet.' },
    slant: { default: 0.32, min: -0.44, max: 0.44, about: 'Sun offset and opposing angle of the cast shadows.' },
    sun: { default: 0.225, min: 0.15, max: 0.29, about: 'Radius of the rising disc.' },
    pace: { default: 0.73, min: 0.45, max: 0.86, about: 'Fraction of the play spent climbing to morning light.' },
    leaves: { default: 0, min: 0, max: 1, about: 'Coverage of leaf litter on the lit ground, 0 for bare earth.' },
    shade: { default: 0.19, min: 0.08, max: 0.47, about: 'Amount of ground colour reflected in the shadow.' },
  },
  variants: {
    leafBed: { about: 'A lone long shadow recedes over a carpet of green leaves at sunrise.', colors: ['#83be49', '#226155', '#ffdc72', '#fff7c2'], params: { count: 1, leaves: 1, length: 0.86, slant: -0.39 } },
    daybreak: { about: 'Two workers greet a large apricot sun on a slow morning shift.', colors: ['#ff9859', '#694b76', '#ffda6b', '#fff9de'], params: { count: 2, sun: 0.285, pace: 0.84, slant: -0.29 }, speed: 0.74 },
    quickShift: { about: 'A tight crew casts steep shadows under a small sun for a quick time skip.', speed: 1.55, params: { spread: 0.345, slant: 0.08, sun: 0.16, pace: 0.49, length: 0.54 } },
    stoneSentinel: { about: 'A lone sandstone figure stands at sunrise while its long shadow shortens back to its feet.', colors: ['#e2b877', '#565064', '#fff0cf', '#fff8e8'], params: { count: 1, length: 0.87, slant: 0.06, sun: 0.28, pace: 0.86, leaves: 0, shade: 0.1 }, parts: { workers: { saturation: 0.55, brightness: 0.95 } }, speed: 0.92 },
  },
  build(fx) { dawn(fx, false); },
  reduced(fx) { dawn(fx, true); },
});
