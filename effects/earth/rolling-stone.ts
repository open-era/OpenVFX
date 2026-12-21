import { defineEffect, keys } from '../../core/index.ts';
import { rollingStone, skipDust, stoneShade } from '../../shapes/rolling-stone.ts';

type Fx = Parameters<Parameters<typeof defineEffect>[0]['build']>[0];

function roll(fx: Fx, calm: boolean) {
  const { radius, travel, bounce, count, dust, billow, linger, spin } = fx.p as Record<'radius' | 'travel' | 'bounce' | 'count' | 'dust' | 'billow' | 'linger' | 'spin', number>;
  const amount = Math.round(count);
  const k = Math.sqrt(fx.intensity);
  const range = travel * (calm ? 0.46 : 1);
  const dry = fx.look.solid > 0;
  const contacts = [0, 0.34, 0.57, 0.72];
  const ground = [0, -0.11, 0.055, -0.06];
  const heights = [1, 0.56, 1.12, 0.36];
  const distances = [1, 0.81, 0.69, 0.47];
  for (let i = 0; i < amount; ++i) {
    const delay = i * 0.064;
    const y = ground[i]!;
    const size = radius * k * (i === 0 ? 1 : 0.86 - 0.065 * i);
    const r = size / 0.84;
    const start = i * 1.83;
    const chip = Math.cos(i * 2.4);
    const run = range * distances[i]!;
    const x = (u: number) => run * u * (1.56 - 0.56 * u);
    const hop = (u: number) => {
      for (let j = 1; j < contacts.length; j++) {
        if (u <= contacts[j]!) {
          const v = (u - contacts[j-1]!) / (contacts[j]! - contacts[j-1]!);
          return bounce * (calm ? 0.18 : 1) * heights[i]! * 4 * v * (1 - v) * Math.pow(0.45, j - 1);
        }
      }
      return 0;
    };
    const dur = 1.48 - delay;
    const body = keys([0, 0.48], [0.06, 1], [0.85, 1], [0.93, 0.63], [1, 0]);
    fx.shape(stoneShade, {
      name: 'shadow', at: delay, dur, pos: u => [x(u), y], color: 'dark', glow: 0,
      size: u => r * 1.20 * body(u) / (1 + 0.70 * hop(u)), alpha: dry ? 1 : 0.66,
    });
    // The launch and each row of secondary impacts share a cloud, led by the largest stones.
    for (let j = 0; j < (i < 2 ? contacts.length : 0); j++) {
      const u = contacts[j]!;
      const at = delay + dur * u;
      const weight = (1 - j * 0.14) * (i === 0 ? 1 : 0.61);
      const scale = weight * billow * k;
      const site = x(u);
      if (i === 0) {
        fx.sound('hit', { at, volume: 0.54 * weight, pitch: 0.68 + j * 0.13 });
        fx.feel({ at, shake: 0.10 * weight });
      }
      const swell = keys([0, 0.16], [0.31, 1], [0.55, 0.85], [1, 0]);
      fx.shape(skipDust, {
        name: 'dust', at, dur: linger, color: 'secondary', color2: 'accent', color3: 'core', glow: 0,
        pos: v => [site - scale * (0.08 + 0.54 * v), y + scale * (0.08 + 0.34 * v)],
        size: v => scale * 0.65 * swell(v), alpha: dry ? 1 : 0.82, p: { curl: j % 2 },
      });
    }
    if (i === 0) {
      const scale = billow * k;
      fx.sprites({
        name: 'dust', sprite: 'puff', at: delay, count: dust * fx.intensity,
        life: [linger * 0.63, linger], emit: 0.048, dir: 2.73, spread: 0.84,
        speed: [1.15, 3.55], gravity: -1.25, drag: 3.6,
        size: [0.14 * scale, 0.30 * scale], sizeOver: keys([0, 0.26], [0.32, 1], [0.62, 0.89], [1, 0]),
        color: ['core', 'accent', 'secondary'], alpha: dry ? 0.85 : 0.76, glow: 0,
      });
      fx.sprites({
        name: 'grit', sprite: 'shard', at: delay, count: (2 + dust * 0.44) * fx.intensity,
        life: [0.16, 0.33], dir: 1.95, spread: 2.45, speed: [1.4, 3.8],
        gravity: 13, drag: 1.8, size: [0.035 * scale, 0.086 * scale], aspect: [1, 1.6],
        sizeOver: keys([0, 0.68], [0.25, 1], [1, 0]), color: ['primary', 'secondary'], glow: 0,
      });
    }
    fx.shape(rollingStone, {
      name: 'stone', at: delay, dur, pos: u => [x(u), y + size * body(u) + hop(u)],
      size: u => r * body(u), color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { turn: u => start + spin * x(u) / size * (calm ? 0.26 : 1), chip,
        shale: fx.recoloured('stone') ? 0 : 0.55 },
    });
  }
}

export default defineEffect({
  id: 'earth.rolling-stone', title: 'Rolling stone with dust puffs', category: 'earth',
  use: 'Place at the first ground contact of a loose stone that skips forward and rolls to a stop.',
  find: {
    en: ['rolling stone bouncing dust puffs', 'boulder skipping along ground', 'tumbling rock dust trail', 'rock ricochet', 'gravel bounce'],
    zh: ['滚石弹跳扬尘', '石头翻滚', '石块落地溅起灰尘', '碎石蹦跳'],
  },
  events: ['hit.heavy'], timing: 'once', duration: 1.82, kind: 'debris', objects: [],
  extent: 2.9, extentMax: 4.05, center: [1.62, 0.54],
  params: {
    radius: { default: 0.50, min: 0.19, max: 0.73, about: 'Radius of the leading stone.' },
    travel: { default: 3.45, min: 2.5, max: 4.6, about: 'Distance rolled from the first impact.' },
    bounce: { default: 0.94, min: 0.26, max: 1.42, about: 'Height of the first skip before the hops diminish.' },
    count: { default: 1, min: 1, max: 4, about: 'Number of stones rolling out in succession.' },
    dust: { default: 8, min: 4, max: 13, about: 'Number of dust curls kicked out at the first contact.' },
    billow: { default: 1, min: 0.58, max: 1.36, about: 'Size of the dust lobes and flying grit.' },
    linger: { default: 0.56, min: 0.36, max: 0.63, about: 'Seconds the longest dust puff hangs in the air.' },
    spin: { default: 1, min: 0.50, max: 1.45, about: 'Rotation per unit of travel relative to a free roll.' },
  },
  variants: {
    pebbles: { about: 'Small pebbles roll out of a shared puff and scatter across the ground.',
      colors: ['#bca58b', '#534456', '#e9c492', '#fff4d8'], params: { count: 4, radius: 0.34, bounce: 0.61, travel: 3.95, dust: 7, billow: 0.96, spin: 0.72 } },
    sandstone: { about: 'A heavy sandstone boulder thumps low through dense ochre dust.',
      colors: ['#d37e49', '#65383a', '#efb978', '#ffe5ad'], speed: 0.78, params: { radius: 0.70, bounce: 0.43, travel: 2.85, dust: 12, billow: 1.30 } },
    flint: { about: 'A hard blue flint skips high and fast with a sparse spray of chips.',
      colors: ['#8799bf', '#303051', '#aad7db', '#ebf4fc'], speed: 1.26, params: { radius: 0.36, bounce: 1.36, travel: 4.12, dust: 4, spin: 1.31 } },
    tumbleweed: { about: 'A pale dry tumbleweed bounces high and rolls fast, trailing airy straw dust on the wind.',
      colors: ['#cfa85f', '#96774a', '#ead5a4', '#fbf4e0'], speed: 1.12, intensity: 1.2, density: 1.4, particleSize: 1.5, gravity: 0.45, wind: 1.2,
      params: { radius: 0.56, travel: 4.15, bounce: 1.38, dust: 13, billow: 1.36, linger: 0.63, spin: 1.45 } },
    pebbleStreak: { about: 'A small pebble skids low with barely a bounce, dragging a long flattened dust streak down behind it.',
      colors: ['#bba98d', '#6b5b4a', '#e4d3ae', '#fff6e2'], speed: 1.0, intensity: 1.2, density: 1.6, particleSize: 1.4, gravity: 0.45, wind: 0.7,
      stretch: [1.35, 0.75],
      params: { radius: 0.26, travel: 2.5, bounce: 0.26, count: 1, dust: 13, billow: 1.36, linger: 0.63, spin: 0.55 } },
  },
  build(fx) { roll(fx, false); },
  reduced(fx) { roll(fx, true); },
});
