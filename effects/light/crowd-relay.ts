import { defineEffect, keys, TAU, type Fx } from '../../core/index.ts';
import { relayTier } from '../../shapes/light-crowd-relay.ts';

function build(fx: Fx) {
  const { span, count, spacing, size, cable, bulb, wake, lag, bow } = fx.p as Record<
    'span' | 'count' | 'spacing' | 'size' | 'cable' | 'bulb' | 'wake' | 'lag' | 'bow', number>;
  const calm = fx.reduced;
  const close = { size: keys([0, 1], [0.14, 0.93], [0.36, 0.56], [0.51, 0], [1, 0]) };
  const start = fx.rand.range(-0.045, 0.045);
  const frame = 1.16;
  const radius = frame * span * Math.sqrt(fx.intensity);
  for (let row = 0; row < 3; row++) {
    const seats = Math.round(count) + (row === 1 ? 1 : 0);
    const depth = 0.9 + row * 0.05;
    const step = (row === 1 ? 1.72 : 1.54) / (seats - 1) / frame;
    const unit = Math.min(step * 0.61, spacing * 0.53 / frame) * depth;
    const phase = start - lag * row;
    // Track the leading edge and the last lit seat along the same strand.
    const beat = (u: number) => TAU * (u + phase);
    const front = (u: number) => (seats - 1) * (0.5 - (calm ? 0.07 : 0.5) * Math.cos(beat(u)));
    const shared = {
      seats, step, level: spacing * (1 - row) / frame, unit, side: row === 1 ? -1 : 1,
      size, seed: fx.rand.range(0, TAU), cable, bulb, calm: calm ? 1 : 0, beat, front,
      tail: (u: number) => front(u - wake),
      bow: (u: number) => bow * (1 + (calm ? 0.02 : 0.16) * Math.sin(beat(u))),
    };
    const tierZ = (row - 1) * 0.92 * (span / 3.2);
    fx.shape(relayTier, {
      name: 'crowd', pos: [0, 0, tierZ - 0.06], facing: 'upright', size: radius, close, color: 'secondary', color2: 'primary', color3: 'accent',
      p: { ...shared, pass: 0 },
    });
    fx.shape(relayTier, {
      name: 'links', pos: [0, 0, tierZ], facing: 'upright', size: radius, close, color: 'primary', color2: 'accent', glow: 0.42,
      p: { ...shared, pass: 1 },
    });
    fx.shape(relayTier, {
      name: 'wristbands', pos: [0, 0, tierZ + 0.05], facing: 'upright', size: radius, close, color: 'accent', color2: 'primary', color3: 'core', glow: 0.34,
      p: { ...shared, pass: 2 },
    });
    fx.shape(relayTier, {
      name: 'chase', pos: [0, 0, tierZ + 0.08], facing: 'upright', size: radius, close, color: 'primary', color2: 'accent', color3: 'core', glow: 0.86,
      p: { ...shared, pass: 3 },
    });
  }
  fx.sound('whoosh', { loop: true, volume: 0.08, pitch: 1.25 });
}

export default defineEffect({
  id: 'light.crowd-relay', category: 'light', title: 'Crowd light relay',
  use: 'Centre on a cheering section to send a wave of light along the links between raised wristbands.',
  find: {
    en: ['lights chasing through connected crowd', 'concert wristband wave', 'person to person light relay', 'linked audience lights', 'stadium crowd light chase'],
    zh: ['灯光沿人群连线追逐', '演唱会手环灯浪', '观众传递光点', '看台应援灯联动'],
  },
  events: ['ambient.fireflies'], timing: 'loop', duration: 3, release: 0.52,
  extent: 3.72, extentMax: 4.9, kind: 'glow', objects: ['crowd'], elemental: true,
  params: {
    span: { default: 3.2, min: 2.2, max: 4.2, about: 'Half-width of the cheering section in world units.' },
    count: { default: 5, min: 4, max: 7, about: 'People per tier, with one additional seat in the middle tier.' },
    spacing: { default: 0.42, min: 0.34, max: 0.54, about: 'Vertical distance between tiers as a fraction of the span.' },
    size: { default: 1, min: 0.76, max: 1.08, about: 'Size of each spectator relative to the space around their seat.' },
    cable: { default: 0.12, min: 0.078, max: 0.18, about: 'Thickness of the links and their travelling streaks in seat units.' },
    bulb: { default: 0.63, min: 0.42, max: 0.85, about: 'Radius of the wrist lights and their star points in seat units.' },
    wake: { default: 0.112, min: 0.048, max: 0.21, about: 'Fraction of one circuit left glowing behind each light.' },
    lag: { default: 0.123, min: 0.025, max: 0.29, about: 'Delay from tier to tier as a fraction of one circuit.' },
    bow: { default: 0.14, min: 0.03, max: 0.31, about: 'How far the strand sags between raised hands in seat units.' },
  },
  variants: {
    encore: { about: 'Tightly packed pink and gold lights race across the stands in near unison.',
      colors: ['#ee4797', '#641f74', '#ffcb55'], params: { count: 7, lag: 0.026, wake: 0.17, cable: 0.13 }, speed: 1.32 },
    lanterns: { about: 'A small gathering passes oversized amber lights along deep hanging loops.',
      colors: ['#fb8739', '#73334e', '#ffdc74'], params: { count: 4, bow: 0.31, bulb: 0.84, spacing: 0.52 }, speed: 0.66 },
    counterwave: { about: 'The upper and lower tiers answer each other with short icy streaks.',
      colors: ['#2c99de', '#24376a', '#73ffdd'], params: { lag: 0.25, wake: 0.058, spacing: 0.36, cable: 0.14, size: 0.82 } },
  },
  build, reduced: build,
});
