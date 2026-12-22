import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { flashCog, toothGlint } from '../../shapes/gear-flash.ts';

function train(fx: Fx, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const unit = p.radius! * k;
  const arc = fx.rand.range(-0.24, 0.24);
  const teeth = Math.round(p.teeth!);
  const angle = Math.PI / 6;
  const gap = 0.83 * (2 - 4 / teeth);
  const start = 0.13;
  const life = 0.93;
  const settle = keys([0, 0.28], [0.12, 1], [0.73, 1], [0.84, 0.74], [0.96, 0], [1, 0]);
  const warm = !fx.recoloured('flashes');
  const rolls = calm ? 0 : p.turn!;
  for (const i of [-1, 0, 1]) {
    const x = i * Math.cos(angle) * gap * unit;
    const y = (Math.abs(i) * gap * Math.sin(angle) - 0.28) * unit;
    const n = i === 0 ? teeth : teeth - 4;
    const radius = unit * n / teeth;
    const contact = i === -1 ? Math.PI - angle : angle;
    const phase = i === 0 ? arc : contact + Math.PI + (Math.PI - (arc - contact) * teeth) / n;
    const peak = start + (i + 1) * p.interval!;
    fx.shape(flashCog, {
      name: 'gears', dur: life, pos: [x, y], size: u => radius * settle(u),
      color: 'secondary', color2: 'primary', color3: fx.recoloured('gears') ? 'accent' : 'gold', glow: 0,
      p: {
        teeth: n, spokes: i === 0 ? 6 : 4, rim: p.rim!,
        turn: u => phase + (i === 0 ? 1 : -teeth / n) * rolls * ease.out(u),
        stripe: u => (life * u - peak) * 8,
      },
    });
  }
  for (const i of [-1, 0, 1]) {
    const x = i * Math.cos(angle) * gap * unit;
    const y = (Math.abs(i) * gap * Math.sin(angle) - 0.28) * unit;
    const at = start + (i + 1) * p.interval!;
    const reach = (i === 0 ? 1 : 1 - 4 / teeth) * unit;
    const gy = y + reach * 0.22;
    const glint = p.flare! * k * (calm ? 0.6 : 1);
    const flash = keys([0, 0], [0.23, 1], [0.45, 0.76], [1, 0]);
    fx.shape(toothGlint, {
      name: 'flashes', at: at - 0.065, dur: 0.28, pos: [x, gy],
      size: u => glint * flash(u), rot: arc + 0.09, glow: 0.8,
      color: warm ? 'bad' : 'primary', color2: warm ? 'gold' : 'accent', color3: 'core', p: { width: 0.22 },
    });
    fx.shape(toothGlint, {
      name: 'streaks', at: at - 0.075, dur: 0.31, pos: [x, gy],
      size: [u => glint * 1.43 * flash(u), u => glint * 0.19 * flash(u)],
      color: fx.recoloured('streaks') ? 'primary' : 'bad', color2: fx.recoloured('streaks') ? 'accent' : 'gold', color3: 'core', glow: 0.5,
      p: { width: 0.24 },
    });
    fx.sprites({
      name: 'sparks', at, sprite: 'spark', count: p.count! * fx.intensity, emit: 0.06,
      from: { shape: 'ring', at: [x, gy], r: reach * 0.19 },
      speed: [p.speed! * 0.5, p.speed!], gravity: 5, drag: 4.5, life: [0.19, 0.375],
      size: [0.042, 0.078], sizeOver: fall(0.18), aspect: [1.8, 3.8],
      color: ['core', fx.recoloured('sparks') ? 'primary' : 'gold', 'secondary'], glow: 0.85,
    });
    fx.sound('hit', { at, pitch: 1.1 + i * 0.16, volume: 0.34 });
  }
}

export default defineEffect({
  id: 'tech.gear-flash', title: 'Gear flash', category: 'tech',
  use: 'Centre on a machine as it engages to send orange flashes across three meshing gears.',
  find: {
    en: ['orange flashes across gears', 'sparks on turning cogs', 'clockwork glint', 'gear train lighting up'],
    zh: ['齿轮上闪过橙光', '传动齿轮火花', '机械启动闪光'],
  },
  events: ['hit.light'], timing: 'once', duration: 1.06, extent: 2.35, extentMax: 3.15,
  kind: 'glints', objects: ['gears'], elemental: true,
  params: {
    radius: { default: 1, min: 0.72, max: 1.23, about: 'Size of the centre wheel and its two pinions.' },
    teeth: { default: 14, min: 12, max: 20, about: 'Number of teeth on the centre gear, four more than the pinions.' },
    turn: { default: 0.94, min: 0.24, max: 1.85, about: 'Radians the driving gear turns before it locks.' },
    rim: { default: 0.19, min: 0.12, max: 0.27, about: 'Thickness of the metal around the spokes.' },
    interval: { default: 0.18, min: 0.1, max: 0.23, about: 'Seconds between successive glints along the train.' },
    flare: { default: 0.72, min: 0.45, max: 1, about: 'Reach of the star points at each axle.' },
    count: { default: 8, min: 3, max: 16, about: 'Sparks thrown by each wheel as the flash passes.' },
    speed: { default: 4.2, min: 2.1, max: 5.6, about: 'Launch speed of sparks leaving the gear faces.' },
  },
  variants: {
    overload: { about: 'A fast copper flare showers sparks as a machine overloads.', colors: ['#ff821f', '#a93218', '#ffcc49', '#fff8ce'], params: { count: 16, speed: 5.3, interval: 0.11, flare: 0.95 } },
    precision: { about: 'A fine blue glint crosses closely cut teeth as an instrument calibrates.', colors: ['#519cdb', '#223d73', '#73e5ff'], params: { teeth: 20, count: 3, turn: 0.32, flare: 0.5, interval: 0.23 } },
    windUp: { about: 'Chunky brass wheels crank rapidly under a narrow gleam for a wind-up toy.', colors: ['#df922e', '#76341e', '#fff1a1'], params: { teeth: 12, turn: 1.82, rim: 0.26 }, parts: { sparks: { off: true } } },
    glowGears: {
      about: 'Three broad gears turn slowly under stacked cyan glints as a machine powers up.',
      colors: ['#3ff2ff', '#1b2c7a', '#b6fbff', '#ffffff'],
      glow: 1.5, speed: 0.6,
      params: { teeth: 16, turn: 1.85, rim: 0.14, interval: 0.1, flare: 0.8, count: 3, speed: 2.4 },
      parts: { flashes: { size: 1, glow: 1.4 }, streaks: { size: 1.3, glow: 1.5 }, sparks: { off: true } },
    },
  },
  build(fx) { train(fx, false); },
  reduced(fx) { train(fx, true); },
});
