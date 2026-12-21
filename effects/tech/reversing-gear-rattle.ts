import { defineEffect, ease } from '../../core/index.ts';
import { backlashWheel } from '../../shapes/backlash-wheel.ts';

type Controls = Record<'radius' | 'teeth' | 'spokes' | 'turn' | 'backlash' | 'beat' | 'count' | 'throw' | 'boss', number>;
const duration = 1.65;
const clamp = (x: number) => Math.max(0, Math.min(1, x));

function transmission(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return fx => {
    const { radius, teeth, spokes, turn, backlash, beat, count, throw: reach, boss } = fx.p as Controls;
    const driver = Math.round(teeth);
    const pinion = Math.round(driver * 0.73);
    const pitch = 2 * Math.PI / driver;
    const phase = fx.rand.range(-0.48, 0.48) * pitch;
    const axis = 0.38 + fx.rand.range(-0.08, 0.08);
    const k = Math.sqrt(fx.intensity);
    const size = radius * (0.78 + 0.22 * k);
    const shift = 0.54;
    const travel = turn * (calm ? 0.22 : 1);
    const envelope = (u: number) => ease.outCubic(clamp(u / 0.105)) * (1 - ease.inOut(clamp((u - 0.76) / 0.218)));
    const impact = (u: number) => {
      const b = (u * duration - shift) / beat;
      return b < 0 || b >= 3 ? 0 : (1 - Math.floor(b) * 0.23) * (1 - clamp((b % 1) * 1.25)) ** 2;
    };
    // Advance, transfer the load across the clearance, then run back past the original index.
    const drive = (t: number) => {
      const run = clamp(t / shift);
      const back = clamp((t - shift) / (duration * 0.91 - shift));
      return phase + travel * (run * (1.55 - 0.55 * run) - 1.54 * back * back * (2 - back));
    };
    const play = (t: number) => {
      const b = (t - shift) / beat;
      if (b < 0 || b >= 3 || calm) return 0;
      return pitch * backlash * Math.sin(2 * Math.PI * b) * (1 - b / 3);
    };
    const wheels = [
      { name: 'driver', n: driver, side: -1, paint: 'primary', trim: 'accent' },
      { name: 'pinion', n: pinion, side: 1, paint: 'accent', trim: 'core' },
    ] as const;
    for (const face of [0, 1]) {
      for (const w of wheels) {
        const ratio = w.n / driver;
        const r = size * ratio;
        const wheelPhase = (u: number) => {
          const t = u * duration;
          const angle = drive(t);
          return axis + (w.side < 0 ? angle + play(t) : Math.PI + Math.PI / w.n - (angle + 0.38 * play(t)) / ratio);
        };
        fx.shape(backlashWheel, {
          name: w.name, space: 'ground', dur: duration,
          pos: u => {
            const separation = w.side * (r * 0.79 + (calm ? 0 : size * backlash * 0.28 * impact(u))) * envelope(u);
            return [separation * Math.cos(axis), separation * Math.sin(axis) - (1 - face) * 0.065 * size * envelope(u)];
          },
          size: u => r * envelope(u), color: w.paint, color2: 'secondary', color3: w.trim, glow: 0,
          p: { teeth: w.n, phase: wheelPhase, spokes: Math.round(spokes), boss, face, knock: u => (calm ? 0 : 0.74 * impact(u)) },
        });
      }
    }

    // Short paired score marks follow the tangent at the pitch point, alternating flanks on each knock.
    for (let i = 0; i < 3; i++) {
      const at = shift + i * beat;
      const strength = (1 - 0.19 * i) * (calm ? 0.58 : 1);
      const direction = axis + (i === 1 ? -1 : 1) * Math.PI * 0.5;
      for (const side of [-1, 1]) {
        const a = direction + side * 0.22;
        fx.ribbon({
          name: 'clacks', space: 'ground', at, dur: beat * 1.33, segments: 6,
          path: (s, u) => {
            const d = size * strength * (0.1 + reach * (0.63 * ease.outCubic(u) + 0.46 * s));
            const bend = side * size * 0.056 * Math.sin(Math.PI * s);
            return [Math.cos(a) * d - Math.sin(a) * bend, Math.sin(a) * d + Math.cos(a) * bend];
          },
          width: u => size * 0.145 * strength * (1 - u * u), taper: s => Math.sin(Math.PI * s) ** 0.6,
          color: ['accent', 'core', 'primary'], glow: 0.45,
        });
      }
      fx.field({
        name: 'filings', at, emit: 0.035, count: Math.round(count * fx.intensity * strength),
        from3d: { shape: 'cone', at: [0, 0, 0.02], h: 0.1 * size, r: 0.055 * size },
        dir: direction, tilt: 0.24, sprite: 'spark', size: [0.034 * size, 0.067 * size], aspect: [1.5, 3.1],
        speed: [3.6 * reach * size * strength, 6.4 * reach * size * strength], drag: 3.6, gravity: 5.4 * size,
        life: [0.16, 0.34], sizeOver: u => (1 - u) ** 0.7, color: ['core', 'accent', 'primary'], glow: 0.72,
      });
      fx.sound('hit', { at, volume: 0.36 - i * 0.075, pitch: i === 1 ? 1.72 : 1.34 + i * 0.08 });
    }
  };
}

export default defineEffect({
  id: 'tech.reversing-gear-rattle', title: 'Reversing gear rattle', category: 'tech',
  use: 'Place at the meshing point when a gearbox changes direction and the loose teeth clatter into reverse.',
  find: {
    en: ['reversing gear teeth rattle', 'gearbox backlash', 'cogs chatter on direction change', 'pinion clacks into reverse'],
    zh: ['齿轮反转抖动', '齿轮换向撞齿', '倒挡齿轮咔哒响', '齿隙振动'],
  },
  events: ['hit.light'], timing: 'once', duration, extent: 2.12, extentMax: 2.86,
  kind: 'sweep', objects: ['driver', 'pinion'],
  params: {
    radius: { default: 1.12, min: 0.8, max: 1.43, about: 'Size of the drive wheel and matching pinion.' },
    teeth: { default: 14, min: 11, max: 19, about: 'Teeth on the larger gear, with matching pitch on the smaller one.' },
    spokes: { default: 5, min: 3, max: 7, about: 'Number of spokes joining each rim to its hub.' },
    boss: { default: 0.26, min: 0.19, max: 0.34, about: 'Hub radius as a fraction of the wheel size.' },
    turn: { default: 1.78, min: 0.85, max: 2.65, about: 'Radians the driver turns before reversing.' },
    backlash: { default: 0.19, min: 0.06, max: 0.3, about: 'Fraction of a tooth pitch rocked loose during the changeover.' },
    beat: { default: 0.14, min: 0.1, max: 0.2, about: 'Seconds between successive tooth strikes.' },
    count: { default: 11, min: 5, max: 22, about: 'Filings thrown from the first contact.' },
    throw: { default: 1, min: 0.6, max: 1.27, about: 'Length of the tangent streaks and speed of the filings.' },
  },
  variants: {
    watch: { about: 'Fine brass watch gears tick back with a tight clearance.', colors: ['#da9334', '#704331', '#ffe4a0'], scale: 0.78, params: { teeth: 19, spokes: 6, count: 5, backlash: 0.08, beat: 0.1 } },
    worn: { about: 'A worn three-spoke gearset kicks hard and sheds a shower of filings.', params: { teeth: 11, spokes: 3, boss: 0.33, backlash: 0.3, beat: 0.19, count: 21, throw: 1.23 }, speed: 0.85 },
    servo: { about: 'A compact blue servo snaps into reverse without throwing filings.', colors: ['#398cfa', '#23376b', '#62ffe5'], params: { turn: 2.6, spokes: 7, boss: 0.2, beat: 0.11 }, parts: { filings: { off: true } }, speed: 1.26 },
  },
  build: transmission(false), reduced: transmission(true),
});
