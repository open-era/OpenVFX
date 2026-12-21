import { defineEffect, ease, fall } from '../../core/index.ts';
import { disc, burst } from '../../shapes/basic.ts';
import { cageLamp, rollingTimber } from '../../shapes/lantern-log-rush.ts';

const smooth = (x: number) => ease.smooth(Math.min(1, Math.max(0, x)));

export default defineEffect({
  id: 'impact.lantern-log-rush',
  title: 'Swinging lantern releases a log rush',
  category: 'impact',
  use: 'Place at the centre of a timber trap when the swinging lantern trips the catch and logs roll to the right.',
  find: {
    en: ['swinging lantern releases log rush', 'hanging lamp triggers log trap', 'rolling timber avalanche', 'pendulum lantern and tumbling logs'],
    zh: ['摇摆的提灯触发滚木机关', '吊灯摆动放出滚木', '原木奔涌', '滚木陷阱'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 2.32, extent: 2.55, extentMax: 3.2,
  kind: 'sweep', objects: ['lantern', 'logs'], elemental: true,
  params: {
    swing: { default: 0.86, min: 0.48, max: 1.14, about: 'Starting angle of the lantern in radians.' },
    lampSize: { default: 0.66, min: 0.45, max: 0.83, about: 'Half-size of the swinging cage.' },
    count: { default: 4, min: 2, max: 6, about: 'Number of trunks sent down the chute.' },
    thickness: { default: 0.69, min: 0.48, max: 0.9, about: 'Scale of the trunks and their contact marks.' },
    reach: { default: 1.72, min: 1.2, max: 2.28, about: 'Half the distance rolled across the trap.' },
    transit: { default: 0.94, min: 0.68, max: 1.08, about: 'Seconds for each trunk to cross the trap.' },
    chips: { default: 9, min: 4, max: 18, about: 'Splinters thrown up by each rolling trunk.' },
  },
  variants: {
    sawmill: { about: 'A heavy pair of split cedar trunks under a brass lamp.', colors: ['#d68039', '#56271b', '#ffd581', '#fff4bc'], params: { count: 2, thickness: 0.9, transit: 1.06, lampSize: 0.78 } },
    stampede: { about: 'A close succession of six smaller logs showers the lane with chips.', params: { count: 6, thickness: 0.52, transit: 0.72, chips: 16, swing: 1.08 } },
    frostwood: { about: 'Ice-blue logs slide a short distance under a small pale lantern.', colors: ['#65c9ef', '#294277', '#adfff9'], params: { reach: 1.23, lampSize: 0.48, swing: 0.52, chips: 5 }, speed: 0.82 },
  },
  build(fx) {
    const { swing, lampSize, count, thickness, reach, transit, chips } = fx.p as Record<'swing' | 'lampSize' | 'count' | 'thickness' | 'reach' | 'transit' | 'chips', number>;
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const trip = 0.46;
    const hang = 1.85;
    const pivot = -0.41;
    const length = fx.rand.range(1.22, 1.34);
    const angle = (u: number) => swing * (calm ? 0.36 : 1) * Math.cos(Math.PI * u * hang / trip) * Math.exp(-1.42 * u);
    const visible = (u: number) => smooth(u / 0.09) * smooth((1 - u) / 0.26);
    const lamp = (u: number): [number, number] => [pivot + length * Math.sin(angle(u)), 2.06 - length * Math.cos(angle(u))];
    const heat = (u: number) => Math.exp(-((u * hang - trip) ** 2) / 0.012);
    const [latchX, latchY] = lamp(trip / hang);
    fx.ribbon({ name: 'lantern', dur: hang, width: u => 0.055 * visible(u), taper: () => 1, segments: 3,
      color: ['secondary', 'primary', 'accent'], path: (s, u) => {
        const [x, y] = lamp(u);
        return [pivot + (x - pivot) * s, 2.06 + (y - 2.06) * s];
      } });
    fx.shape(disc, { name: 'radiance', pos: lamp, dur: hang, size: u => lampSize * visible(u) * (1.18 + heat(u) * 0.58),
      p: { radius: 0.63, hole: -0.1 }, color: 'primary', color2: 'accent', glow: 0.9, alpha: u => 0.24 + 0.18 * heat(u) });
    fx.shape(cageLamp, { name: 'lantern', dur: hang, pos: lamp, rot: angle, size: u => lampSize * visible(u),
      color: 'primary', color2: 'secondary', color3: 'core', p: { heat } });
    fx.shape(burst, { name: 'catch', at: trip - 0.07, dur: 0.32, pos: [latchX, latchY - lampSize * 0.61],
      size: u => lampSize * (calm ? 0.5 : 0.91) * ease.outExpo(u), rot: fx.rand.angle(),
      color: 'accent', color2: 'core', p: { spikes: 7, radius: 0.89, inner: 0.3 }, alpha: fall(0.28), glow: 0.5 });
    fx.light({ name: 'catch', pos: [latchX, latchY], at: trip, dur: 0.38, color: 'accent', radius: lampSize * 2.2, intensity: fall(0.1) });
    fx.signal('release', trip);
    fx.sound('hit', { at: trip, pitch: 1.45, volume: 0.55 });

    // Lay consecutive trunks across the direction of travel, in staggered ground lanes.
    const n = Math.round(count);
    const run = reach * (calm ? 0.43 : 1);
    for (let i = 0; i < n; i++) {
      const at = trip + 0.62 * i / (n - 1);
      const radius = thickness * fx.rand.range(0.91, 1.09);
      const lane = (i % 2 === 0 ? -0.25 : 0.25) + fx.rand.range(-0.08, 0.08);
      const cant = fx.rand.range(0.49, 0.78);
      const start = fx.rand.angle();
      const travel = (u: number) => u * (0.67 + 0.33 * u);
      const track = (u: number): [number, number] => [run * (2 * travel(u) - 1) + lane, -0.16 + lane - (calm ? 0.53 : 1.28) * travel(u)];
      const size = (u: number) => radius * smooth(u / 0.16) * smooth((1 - u) / 0.22);
      if (i === 0) {
        const [entryX, entryY] = track(0.08);
        fx.ribbon({ name: 'catch', at: trip, dur: 0.24, segments: 9,
          path: s => [latchX + (entryX - latchX) * s - 0.12 * Math.sin(Math.PI * s),
            (latchY - lampSize * 0.59) * (1 - s) + entryY * s],
          head: u => ease.outCubic(Math.min(1, u * 2)), tail: u => smooth((u - 0.25) / 0.75),
          width: u => 0.095 * (1 - u * u), color: ['accent', 'core', 'primary'], glow: 0.46 });
      }
      fx.ribbon({ name: 'tracks', space: 'ground', at, dur: transit, segments: 8,
        path: (s, u) => {
          const [x, y] = track(Math.max(0, u - (1 - s) * 0.35));
          return [x - 0.23 * size(u), y - 0.27 * size(u)];
        }, width: u => size(u) * (calm ? 0.055 : 0.12), taper: s => s, color: ['secondary', 'primary', 'accent'] });
      fx.shape(rollingTimber, { name: 'logs', space: 'ground', at, dur: transit, pos: track, rot: cant, size,
        color: 'primary', color2: 'secondary', color3: 'accent', p: { roll: u => start + 2 * run * travel(u) / (0.43 * radius) } });
      const knock = at + 0.51 * transit;
      fx.sound('hit', { at: knock, pitch: 0.62 + 0.055 * i, volume: 0.42 });
    }
    // All lanes cross one splintering sill near the middle of the run.
    fx.field({ name: 'splinters', space: 'ground', at: trip + 0.51 * transit, count: Math.round(n * chips * fx.intensity), emit: 0.69,
      from3d: { shape: 'box', at: [-0.145 * run - 0.16, calm ? -0.39 : -0.71, 0.06], w: thickness * 1.42, h: thickness * 1.45, d: 0.12 },
      sprite: 'shard', life: [0.23, 0.45], size: [0.042, 0.083], aspect: [1.4, 2.7], sizeOver: fall(0.32),
      color: ['accent', 'primary', 'secondary'], dir: 2.9, spread: 2.18, tilt: 0.62, gravityZ: -8.5, drag: 1.8,
      speed: calm ? [0.5, 1.3] : [1.65, 3.65], spin: [-9, 9] });
    fx.feel({ at: trip + 0.51 * transit, shake: 0.14 * k });
  },
});
