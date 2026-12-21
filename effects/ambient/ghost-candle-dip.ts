import { defineEffect, type Fx } from '../../core/index.ts';
import { vigilPillar, vigilSpirit, vigilTongue, vigilWax } from '../../shapes/ghost-candle-dip.ts';

type Controls = 'count' | 'span' | 'height' | 'flame' | 'dip' | 'passage' | 'spirit' | 'halo';

function step(a: number, b: number, x: number) {
  const f = Math.max(0, Math.min(1, (x - a) / (b - a)));
  return f * f * (3 - 2 * f);
}

function candleRow(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { count, span, height, flame, dip, passage, spirit, halo } = fx.p as Record<Controls, number>;
    const n = Math.round(count);
    const power = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, 6.28);
    const show = (u: number) => step(0, 0.09, u) * (1 - step(0.83, 0.98, u));
    const travel = (u: number) => (u - 0.46) / passage;
    const presence = (u: number) => step(-0.69, -0.43, travel(u)) * (1 - step(0.43, 0.69, travel(u)));
    const crossing = (u: number) => calm ? 0 : 2 * span * travel(u);
    const hover = (u: number) => height * 1.17 + flame + 0.24 + (calm ? 0 : 0.09 * Math.sin(17 * u + phase));

    fx.shape(vigilSpirit, {
      name: 'spirit', facing: 'upright',
      pos: u => [crossing(u) - 0.26 * spirit * presence(u), hover(u), -0.26 * spirit * presence(u)],
      size: [u => 1.4 * spirit * presence(u), u => 1.4 * spirit * 0.91 * presence(u)],
      color: 'accent', color2: 'secondary', color3: 'core', glow: 0.14,
      p: { wave: u => phase + (calm ? 0 : 13 * u), drift: calm ? 0.15 : 1 },
    });

    const candles = Array.from({ length: n }, (_, i) => {
      const place = i / (n - 1) - 0.5;
      const x = 2 * span * place;
      const h = height * (1 - 0.27 * Math.abs(place) + fx.rand.range(-0.1, 0.1));
      const w = Math.min(0.34, span * 0.99 / (n - 1)) * fx.rand.range(0.9, 1.04);
      const z = w * (0.12 - 0.96 * place * place);
      const flicker = fx.rand.range(0, 6.28);
      const run = fx.rand.range(0.24, 0.77);
      const at = 0.46 + place * passage * (calm ? 0.22 : 1);
      // The leading edge bowls the tip over. The cold pocket behind it pinches it to an ember.
      const chill = (u: number) => step(at - 0.083, at, u) * (1 - step(at + 0.016, at + 0.149, u));
      const heat = (u: number) => 1 - dip * chill(u) * (calm ? 0.65 : 1);
      const sway = (u: number) => calm ? 0 : 0.085 * Math.sin(flicker + 31 * u) + 0.57 * chill(u + 0.04) - 0.22 * chill(u - 0.09);
      const wick = (u: number) => h * show(u);
      const length = (u: number) => flame * show(u) * (heat(u) + (calm ? 0 : 0.13 * chill(u - 0.16) + 0.048 * Math.sin(51 * u + flicker)));
      const pool = (u: number) => halo * (0.8 + 0.2 * power) * heat(u) * show(u);
      return { x, z, w, h, flicker, run, heat, sway, wick, length, pool };
    });

    // Small fixed lights share a batch. Pull them to the altar before adding their wick offsets.
    const solid = fx.look.solid > 0;
    fx.sprites({
      name: 'candlelight', sprite: solid ? 'diamond' : 'glow', count: n * (solid ? 2 : 1),
      life: fx.duration, size: 1, color: 'primary', glow: solid ? 0 : 0.85, alphaOver: 1,
      pull: { to: [0, 0], over: 1 }, depthOffset: p => candles[p.i % n]!.z,
      each: p => {
        const { x, wick, length, pool, heat } = candles[p.i % n]!;
        const radius = pool(p.u), side = p.i < n ? -1 : 1;
        p.x += x + (solid ? side * 0.32 * radius : 0);
        p.y += wick(p.u) + length(p.u) * (solid ? 0.47 : 0.33) + (solid ? side * 0.14 * radius : 0);
        p.size *= radius * (solid ? 0.11 : 1);
        p.aspect = solid ? 0.56 : 1;
        if (!solid) p.alpha *= 0.47 * heat(p.u);
      },
    });
    for (const { x, z, w, h, flicker, run, heat, sway, wick, length } of candles) {
      fx.mesh({
        name: 'wax', geometry: vigilWax(w, h, run), pos: [x, -z, 0], size: show,
        color: 'secondary', color2: 'primary', color3: 'core', rim: 0.26, emissive: 0,
        fallback: { shape: vigilPillar, spec: {
          name: 'wax', pos: u => [x, 0.49 * wick(u)], size: [u => 1.45 * w * show(u), u => 1.45 * 0.57 * wick(u)],
          color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
          p: { heat, run },
        } },
      });
      fx.shape(vigilTongue, {
        name: 'flames', pos: u => [x - 0.117 * w * show(u), wick(u) + 0.485 * length(u) - 0.012 * wick(u), z],
        size: [u => 1.55 * flame * 0.58 * Math.sqrt(heat(u)) * show(u), u => 1.55 * 0.59 * length(u)],
        color: 'accent', color2: 'primary', color3: 'core', glow: 0.42,
        p: { lean: sway, curl: u => calm ? 0 : 0.13 * Math.sin(flicker + 44 * u) },
      });
    }
    // Glaze sits on the two raised runs, with a shadow in each wax pool and a dark wick.
    // These accents also detail the plain projected silhouette in flat hosts.
    for (const detail of ['reflection', 'runs', 'pool', 'wick'] as const) {
      fx.sprites({
        name: 'wax', sprite: detail === 'pool' ? 'disc' : 'square', count: n * (detail === 'runs' ? 2 : 1),
        life: fx.duration, size: 1, color: detail === 'runs' ? 'core' : detail === 'reflection' ? 'primary' : 'secondary', glow: 0,
        alphaOver: 1, pull: { to: [0, 0], over: 1 }, rot: 0,
        depthOffset: p => {
          const { z, w } = candles[p.i % n]!;
          const offset = detail === 'runs' ? (p.i < n ? 0.87 : 0.75) : detail === 'reflection' ? 0.71 : 0.08;
          return z + offset * w * show(p.u);
        },
        each: p => {
          const { x, w, h, wick, run, heat } = candles[p.i % n]!;
          const left = p.i < n;
          // Horizontal centre, height, half-width, half-height and opacity, in pillar units.
          const half = 0.057 + 0.285 * (left ? run : 0.19);
          const [dx, dy, radius, tall, opacity] = detail === 'runs'
            ? [left ? -0.37 : 0.49, 0.89 - half, left ? 0.16 : 0.119, half, 0.31 + 0.64 * heat(p.u)] as const
            : detail === 'reflection' ? [-0.31, 0.437, 0.41, 0.43, 0.32 + 0.23 * heat(p.u)] as const
            : detail === 'pool' ? [0, 0.862, 0.54, 0.036, 0.65] as const
            : [-0.08, 0.943, 0.07, 0.069, 1] as const;
          p.x += x + w * show(p.u) * dx;
          p.y += wick(p.u) * dy;
          p.size *= wick(p.u) * tall;
          p.aspect = radius * w / (tall * h);
          p.alpha *= opacity;
        },
      });
    }
    fx.sound('rise', { at: (0.46 - 0.53 * passage) * fx.duration, volume: 0.24, pitch: 0.69 });
  };
}

export default defineEffect({
  id: 'ambient.ghost-candle-dip',
  title: 'Candles dip as a ghost passes',
  category: 'ambient',
  use: 'Play at the foot of a row of altar candles when a passing spirit bows each flame low before it springs back.',
  find: {
    en: ['candles dipping as ghost passes', 'haunted candlelight', 'spectral draft', 'flames dim one by one', 'ghost glides over altar candles'],
    zh: ['幽灵经过烛火依次变暗', '烛光摇曳', '阴风掠过蜡烛', '祭坛鬼影', '烛火低伏后复燃'],
  },
  events: ['enemy.lost'],
  timing: 'once', duration: 3.2, center: [0, 1.4], extent: 2.65, extentMax: 3.45,
  kind: 'glow', objects: ['wax'],
  params: {
    count: { default: 5, min: 3, max: 5, about: 'Number of candles in the row.' },
    span: { default: 1.64, min: 1.25, max: 2.12, about: 'Distance from the middle to either outer wick.' },
    height: { default: 1.28, min: 0.85, max: 1.72, about: 'Height of the tallest pillars before wax variation.' },
    flame: { default: 0.87, min: 0.54, max: 1.12, about: 'Standing flame length before the draft arrives.' },
    dip: { default: 0.84, min: 0.37, max: 0.91, about: 'Share of each flame pinched away under the spirit.' },
    passage: { default: 0.46, min: 0.28, max: 0.56, about: 'Fraction of the play between the first and last dip.' },
    spirit: { default: 0.75, min: 0.48, max: 0.96, about: 'Size of the floating hood and its trailing shroud.' },
    halo: { default: 0.92, min: 0.52, max: 1.19, about: 'Radius of the light that contracts around each wick.' },
  },
  variants: {
    crypt: { about: 'A large cold shade drifts slowly over three thick blue tapers.',
      colors: ['#6991ec', '#342b75', '#affff3'], params: { count: 3, span: 1.32, spirit: 0.95, passage: 0.55 }, speed: 0.82 },
    vigil: { about: 'A long row of tall gold candles gutters almost to black in quick succession.',
      colors: ['#ffa53f', '#853145', '#ffe579'], params: { count: 5, height: 1.68, span: 2.05, dip: 0.91, passage: 0.32 } },
    unseen: { about: 'An invisible presence bends low violet flames over short votives.',
      colors: ['#ce82ff', '#5b2e93', '#80eaff'], parts: { spirit: { off: true } }, params: { height: 0.89, flame: 0.63, halo: 1.12 } },
  },
  build: candleRow(false),
  reduced: candleRow(true),
});
