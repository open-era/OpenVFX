import { defineEffect, ease, fall } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { jumper } from '../../shapes/silk-jumper.ts';

const clamp = (x: number) => Math.max(0, Math.min(1, x));

function jump(fx: Fx, calm: boolean) {
  const { distance, height, dots, bead, spiderSize, airtime, splash } = fx.p as Record<'distance' | 'height' | 'dots' | 'bead' | 'spiderSize' | 'airtime' | 'splash', number>;
  const k = Math.sqrt(fx.intensity);
  const start = 0.19;
  const land = start + airtime;
  const end = land + 0.34;
  const size = spiderSize * (0.8 + 0.2 * k);
  const bow = fx.rand.range(0.55, 0.85) * fx.rand.sign();
  const point = (s: number): [number, number, number] => [distance * s, size * 0.59 + height * 4 * s * (1 - s), bow * 4 * s * (1 - s)];
  const flight = (u: number) => calm ? 0.5 : clamp((u * end - start) / airtime);
  const n = Math.round(dots);
  const flat = fx.look.solid > 0;

  // Bunch the samples horizontally on the steep stretches to keep the gaps even along the path.
  for (let i = 1; i <= n; i++) {
    const t = i / (n + 1);
    const s = t - 0.048 * Math.sin(2 * Math.PI * t);
    const radius = bead * (i % 3 === 0 ? 1.22 : 0.94) * (0.65 + 0.35 * k);
    const envelope = (u: number) => {
      const time = u * end;
      const enter = ease.outCubic(clamp((time - (calm ? 0 : s * 0.15)) / 0.11));
      return enter * clamp((land + 0.19 * s - time) / 0.24);
    };
    fx.shape(disc, {
      name: 'dots', facing: 'upright', dur: end, pos: point(s),
      size: u => {
        const pulse = calm ? 0 : clamp(1 - Math.abs(flight(u) - s) * 6);
        return 1.7 * radius * (1 + pulse * 0.56) * (flat ? envelope(u) : 0.7 + 0.3 * envelope(u));
      },
      alpha: flat ? 1 : envelope,
      color: i % 3 === 0 ? 'secondary' : 'accent', color2: i % 3 === 0 ? 'primary' : 'core',
      glow: 0.4, p: { radius: 0.5, hole: -0.1, bloom: 0.65 },
    });
  }

  // The destination stays fixed, even if wind carries the loose silk flecks away.
  const pixel = fx.look.theme.pixel > 0;
  const ringBox = splash * 1.5;
  fx.shape(ring, {
    name: 'landing', space: 'ground', dur: end, pos: [distance, 0],
    size: ringBox, color: 'secondary', color2: 'accent',
    p: {
      bloom: 0.35,
      radius: u => (0.52 + 0.33 * ease.outCubic(clamp((u * end - land) / 0.27))) / 1.5,
      width: u => ((pixel ? 0.29 : 0.18) + 0.13 * clamp(1 - Math.abs(u * end - land) * 7)) * clamp((end - u * end) / 0.25) / 1.5,
    }, alpha: u => clamp(u * end / 0.12) * clamp((end - u * end) / 0.16),
  });
  const visible = (u: number) => size * ease.outCubic(clamp(u * end / 0.1)) * clamp((end - u * end) / 0.19);
  const squat = (u: number) => calm ? 0 : Math.max(clamp(1 - Math.abs(u * end - 0.13) * 10), clamp(1 - Math.abs(u * end - land) * 9));
  fx.shape(jumper, {
    name: 'spider', facing: 'upright', dur: end, pos: u => {
      const [x, y, z] = point(flight(u));
      return [x, y - (size - visible(u)) * 0.59 - visible(u) * 0.16 * squat(u), z];
    },
    size: [u => visible(u) * (1 + 0.09 * squat(u)), u => visible(u) * (1 - 0.28 * squat(u))],
    rot: u => calm ? 0 : 0.32 * Math.sin(2 * Math.PI * flight(u)),
    color: 'primary', color2: 'secondary', color3: 'core',
    p: { reach: 1, tuck: u => Math.sin(Math.PI * flight(u)) },
  });
  fx.sprites({
    name: 'flecks', at: land, from: { shape: 'point', at: [distance, 0] },
    depthOffset: p => (p.r[3] - 0.5) * 1.15 * splash * p.u,
    count: 10 * fx.intensity,
    sprite: 'spark', life: [0.16, 0.31], dir: Math.PI * 0.5,
    spread: 1.9, gravity: 13, speed: [splash * 3.4, splash * 5.2], drag: 3,
    size: [0.055, 0.084], sizeOver: fall(0.18), aspect: [1.3, 2.6],
    color: ['core', 'accent', 'primary'], glow: 0.5,
  });
  fx.signal('land', land);
  fx.sound('whoosh', { at: start });
  fx.sound('pop', { at: land });
}

export default defineEffect({
  id: 'trail.spider-jump-arc',
  title: 'Spider jump dotted arc',
  category: 'trail',
  use: 'Place at the takeoff point to show a jumping spider following a dotted arc to its landing on the right.',
  find: {
    en: ['spider jump dotted arc', 'jumping spider pounce', 'dotted leap trajectory', 'arachnid hop telegraph'],
    zh: ['蜘蛛跳跃虚线弧', '跳蛛扑击', '蜘蛛跳跃轨迹', '点状抛物线'],
  },
  events: ['jump'], timing: 'once', duration: 1.42, elemental: true,
  extent: 3.15, extentMax: 4.3, center: [2.2, 1.15],
  kind: 'trail', objects: ['spider'],
  params: {
    distance: { default: 4.4, min: 3.3, max: 5.4, about: 'Distance from takeoff to the landing ring.' },
    height: { default: 2.24, min: 1.25, max: 3.1, about: 'Height of the leap above the resting spider.' },
    dots: { default: 11, min: 6, max: 13, about: 'Number of beads marking the trajectory.' },
    bead: { default: 0.14, min: 0.1, max: 0.18, about: 'Size of each bead on the arc.' },
    spiderSize: { default: 0.76, min: 0.5, max: 0.96, about: 'Half span of the spider with its legs extended.' },
    airtime: { default: 0.74, min: 0.5, max: 0.87, about: 'Seconds between takeoff and touchdown.' },
    splash: { default: 0.76, min: 0.46, max: 1, about: 'Reach of the landing ripple and loose silk flecks.' },
  },
  variants: {
    skitter: { about: 'A quick low hop with chunky green dots for a nimble hunter.', colors: ['#16af85', '#164b64', '#39b554'], params: { height: 1.29, dots: 9, bead: 0.175, spiderSize: 0.78, airtime: 0.58 } },
    widow: { about: 'A large crimson spider vaults high and lands hard.', colors: ['#fd5067', '#62244e', '#ffa954'], params: { height: 3, spiderSize: 0.95, airtime: 0.86, splash: 1 } },
    aimGuide: { about: 'A dense dotted landing guide for a game that draws its own jumper.', parts: { spider: { off: true }, flecks: { off: true } }, params: { dots: 13, bead: 0.18, distance: 5.2 } },
    ballTrail: { about: 'A fading dotted trail of warm beads for a kicked ball the game draws itself.', colors: ['#d94b16', '#ff9d2e', '#ffe066'], parts: { spider: { off: true }, landing: { off: true }, flecks: { off: true } }, params: { distance: 5, height: 1.6, dots: 11, bead: 0.17, airtime: 0.87 } },
  },
  build(fx) { jump(fx, false); },
  reduced(fx) { jump(fx, true); },
});
