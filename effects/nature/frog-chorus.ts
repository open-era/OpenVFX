import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { chorusFrog, chorusLeaf } from '../../shapes/frog-chorus.ts';

const phrase = keys([0, 0], [0.27, 1], [0.45, 0.85], [0.62, 0.96], [1, 0]);
const appear = keys([0, 0], [0.055, 1], [0.91, 1], [0.98, 0]);

export default defineEffect({
  id: 'nature.frog-chorus', title: 'Frog chorus', category: 'nature',
  use: 'Place at the edge of a pond after a splash to show two waves of croaking as frogs join in and fall quiet again.',
  find: {
    en: ['frog calls swell in waves', 'frog chorus', 'croaking frogs', 'ribbits rising and falling', 'pond frogs calling in unison', 'bullfrog vocal sacs'],
    zh: ['蛙声一浪接一浪', '蛙鸣此起彼伏', '青蛙合唱', '池塘蛙叫', '青蛙鼓起声囊'],
  },
  events: ['water.splash'], timing: 'once', duration: 5.6, extent: 2.74, extentMax: 3.48,
  kind: 'rings', objects: ['pads', 'frogs'],
  params: {
    voices: { default: 3, min: 2, max: 4, about: 'Number of frogs answering one another.' },
    spacing: { default: 1.59, min: 1.37, max: 1.91, about: 'Sideways spacing between singers in the trio.' },
    size: { default: 0.78, min: 0.6, max: 0.88, about: 'Scale of each frog and its lily pad.' },
    depth: { default: 1.01, min: 0.6, max: 1.36, about: 'Distance between the front and back rows.' },
    stagger: { default: 0.17, min: 0.07, max: 0.25, about: 'Delay in seconds between frogs joining a phrase.' },
    reach: { default: 1.05, min: 0.65, max: 1.55, about: 'How far the loudest croak travels above a frog.' },
    thickness: { default: 0.15, min: 0.09, max: 0.2, about: 'Weight of the sound arcs.' },
    breath: { default: 0.94, min: 0.35, max: 1, about: 'How fully a calling frog inflates its throat.' },
  },
  variants: {
    duet: { about: 'Two small tree frogs trade short, high calls.', params: { voices: 2, size: 0.62, reach: 0.76, stagger: 0.24 }, pitch: 1.32, colors: ['#99d852', '#24603d', '#ffe896'] },
    bullfrogs: { about: 'Deep, slow calls from heavy frogs carry a long way.', speed: 0.78, pitch: 0.73, params: { size: 0.88, thickness: 0.122, reach: 1.47 }, colors: ['#95b257', '#365545', '#ffba54'] },
    rainChoir: { about: 'Four bright voices call almost together after a shower.', params: { voices: 4, stagger: 0.08, depth: 1.3, spacing: 1.84 }, speed: 1.14, colors: ['#44d9b4', '#23518f', '#ecffac'] },
    throatWobble: {
      about: 'Throats swell up full and wobble through a slow second pulse as each frog calls in turn.',
      speed: 0.64, glow: 1.35, scale: 1.06,
      params: { size: 0.88, stagger: 0.24, reach: 0.88, thickness: 0.12, breath: 1 },
      colors: ['#78c962', '#214b42', '#ffd23f'],
    },
  },
  build(fx) {
    const { voices, spacing, size, depth, stagger, reach, thickness, breath } = fx.p as Record<
      'voices' | 'spacing' | 'size' | 'depth' | 'stagger' | 'reach' | 'thickness' | 'breath', number>;
    const n = Math.round(voices);
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const singers = Array.from({ length: n }, (_, i) => {
      const front = n === 3 ? i === 1 : i % 2 === 1;
      const x = (i - (n - 1) / 2) * spacing * (n === 4 ? 0.71 : 1.0) * k;
      const y = ((front ? -0.56 : 0.44) * depth - 0.28 + 0.14 * (fx.rand.next() - 0.5)) * k;
      const r = size * k * (front ? 1.08 : 0.9) * (0.96 + fx.rand.next() * 0.08) * (n === 4 ? 0.88 : 1);
      const blink = 0.23 + 0.53 * fx.rand.next();
      const pitch = (front ? 0.48 : 0.6) + 0.15 * fx.rand.next();
      const calls: { at: number; volume: number }[] = [];
      // The first voice starts softly. Everyone joins the crest; only the last singer answers the tail.
      for (let wave = 0; wave < 2; wave++) {
        const order = wave === 0 ? i : n - i - 1;
        const start = 0.36 + wave * 2.43 + 0.055 * fx.rand.next();
        if (order === 0) calls.push({ at: start, volume: 0.52 });
        calls.push({ at: start + 0.51 + stagger * order * Math.min(1, 2 / (n - 1)), volume: 1 - 0.06 * order });
        if (order >= n - 2) calls.push({ at: start + 1.32 + 0.17 * (order - n + 2), volume: order === n - 1 ? 0.5 : 0.74 });
      }
      return { x, y, r, blink, pitch, calls, front };
    }).sort((a, b) => b.y - a.y);

    for (const { x, y, r, blink, pitch, calls, front } of singers) {
      const voice = (u: number) => {
        let level = 0;
        for (const call of calls) level = Math.max(level, call.volume * phrase(clamp01((u * fx.duration - call.at) / 0.54)));
        return level * breath * (calm ? 0.45 : 1);
      };
      const zRow = (front ? 0.58 : -0.46) * depth * k;
      fx.shape(chorusLeaf, {
        name: 'pads', facing: [0, 0.85, 0.52], pos: [x, y - 0.62 * r, zRow], size: [u => 1.52 * r * appear(u), u => 0.52 * r * appear(u)],
        color: 'secondary', color2: 'primary', p: { slit: x < 0 ? 2.6 : 0.54 },
      });
      fx.shape(chorusFrog, {
        name: 'frogs', facing: 'upright', pos: u => [x, y - 0.62 * r * (1 - appear(u)), zRow], size: u => r * appear(u), color: 'primary', color2: 'secondary', color3: 'accent',
        p: { breath: voice, blink: u => calm ? 0 : ease.smooth(clamp01(1 - Math.abs(u - blink) * 54)) },
      });
      for (const { at, volume } of calls) {
        fx.sound('pop', { at: at + 0.105, volume: 0.43 * volume, pitch });
        fx.sound('hit', { at: at + 0.174, volume: 0.14 * volume, pitch: pitch * 0.82 });
      }
      // Each vocal sac launches a pair of curved fronts. The second follows the first at a smaller radius.
      for (const { at, volume: power } of calls) for (let echo = 0; echo < 2; echo++) {
        fx.ribbon({
          name: echo ? 'echoes' : 'calls', segments: 16, at: at + 0.08 + echo * 0.106, dur: 0.495,
          path: (s, age) => {
            const angle = (s - 0.5) * (1.04 + 0.56 * power) + (front ? 0 : Math.sign(x) * 0.11);
            const radius = 1.02 * r + reach * k * power * (calm ? 0.32 : ease.out(age)) * (echo ? 0.73 : 1);
            const span = front ? Math.min(0.84 * radius, spacing * k * (n === 4 ? 0.51 : 0.78)) : 0.85 * radius;
            return [x + Math.sin(angle) * span, y + Math.cos(angle) * radius, zRow + (echo ? -0.08 : 0.08)];
          },
          taper: s => Math.sin(Math.PI * s) ** 0.55,
          width: age => k * thickness * (echo ? 0.85 : 1.18) * Math.sqrt(power) * Math.sin(Math.PI * age) ** 0.6,
          color: echo ? 'primary' : ['accent', 'core', 'accent'], glow: 0.42,
        });
      }
    }
  },
});
