import { defineEffect, ease, TAU, type Fx } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { wobbleCoin } from '../../shapes/coin-wobble.ts';

type Param = 'radius' | 'thickness' | 'turns' | 'lean' | 'settle' | 'reeds' | 'stamp' | 'echo';

function spin(calm: boolean) {
  return function build(fx: Fx<Param>) {
    const { radius, thickness, turns, lean, settle, reeds, stamp, echo } = fx.p as Record<Param, number>;
    const start = fx.rand.range(-0.62, 0.62);
    const direction = fx.rand.sign();
    const die = fx.rand.range(0, TAU);
    const half = thickness * 0.5;
    const t = (u: number) => Math.min(1, u / settle);
    const run = (u: number) => 0.66 * t(u) + 0.34 * t(u) ** 4;
    const azimuth = (u: number) => start + direction * TAU * (calm ? 0.32 : turns) * run(u);
    const tilt = (u: number) => lean * (calm ? 0.31 : 1) * (1 - ease.smooth(t(u))) ** 0.78;
    const end = (u: number) => 1 - ease.smooth(Math.max(0, Math.min(1, (u - 0.865) / 0.115)));
    const size = (u: number) => radius * end(u);
    // Table coordinates: x across, y up, z toward the player. Project the
    // rotating axle onto a view elevated 30 degrees above the table.
    const up = Math.sqrt(0.75);
    const nx = (u: number) => Math.sin(tilt(u)) * Math.sin(azimuth(u));
    const nzWorld = (u: number) => Math.sin(tilt(u)) * Math.cos(azimuth(u));
    const ny = (u: number) => up * Math.cos(tilt(u)) - 0.5 * nzWorld(u);
    const nz = (u: number) => 0.5 * Math.cos(tilt(u)) + up * nzWorld(u);
    const phase = (u: number) => {
      const a = azimuth(u);
      // Convert a tangent to the die's local basis. Counter-rotate as the
      // lean decays so that the face stops turning before the last rim tap.
      const tangent = Math.atan2(up * Math.sin(a), up * Math.cos(tilt(u)) * Math.cos(a) - 0.5 * Math.sin(tilt(u)));
      return tangent - a + die + direction * (calm ? 0.3 : 1.7) * (1 - (1 - t(u)) ** 3);
    };
    const coin = {
      dur: fx.duration, size: (u: number) => 1.12 * size(u), glow: 0,
      pos: (u: number): [number, number] => [0, size(u) * up * (Math.sin(tilt(u)) + half * Math.cos(tilt(u)))],
      p: { nx, ny, nz, half, phase, reeds: Math.round(reeds), stamp },
    };
    // The lowest point travels around the rim, then broadens into a full
    // footprint. Follow that point most closely when the disc is edge on.
    const contact = (u: number) => size(u) * (Math.cos(tilt(u)) - half * Math.sin(tilt(u))) * Math.min(1, 2.6 * tilt(u));
    const shade = fx.recoloured('shadow', true) ? 'primary' : 'dark';
    fx.shape(disc, { name: 'shadow', space: 'ground', dur: fx.duration, color: shade, color2: shade, glow: 0,
      size: [u => size(u) * (1.2 - 0.63 * Math.sin(tilt(u))), u => size(u) * (0.58 - 0.39 * Math.sin(tilt(u)))],
      pos: u => [0.81 * contact(u) * Math.sin(azimuth(u)), -0.41 * contact(u) * Math.cos(azimuth(u))],
      p: { radius: 0.92, hole: -0.25, bloom: 0 }, alpha: 0.72 });
    fx.shape(wobbleCoin, { ...coin, name: 'coin', color: 'gold', color2: 'secondary', color3: 'core' });
    fx.shape(wobbleCoin, { ...coin, name: 'stamp', color: 'accent', color2: 'core', color3: 'secondary',
      p: { ...coin.p, relief: 1 } });
    const rest = fx.duration * settle;
    const spread = radius * (1.22 + echo * (calm ? 0.35 : 1) * Math.sqrt(fx.intensity));
    fx.shape(ring, { name: 'ripple', at: rest - 0.04, dur: 0.36, space: 'ground',
      size: [spread, spread * 0.56],
      color: 'primary', color2: 'accent', glow: 0.22,
      p: { radius: u => 0.59 + 0.32 * ease.outCubic(u), width: u => 0.091 * (1 - u ** 1.5), bloom: 0.18 },
      alpha: u => 1 - u * u });
    fx.sound('coin', { volume: 0.35, pitch: 0.86 });
    for (const lead of [0.48, 0.27, 0.13, 0.045, 0]) {
      fx.sound('hit', { at: rest - lead, pitch: 1.65 - lead, volume: lead === 0 ? 0.19 : 0.07 + lead * 0.12 });
    }
    fx.signal('settled', rest);
  };
}

export default defineEffect({
  id: 'ambient.coin-wobble', title: 'Spinning coin wobbles to rest', category: 'ambient',
  use: 'Play on the tabletop where a flicked coin spins in place, rattles around its rim and comes to rest face up.',
  find: {
    en: ['spinning coin wobbles to rest', 'coin spinning in place', 'coin rattles on its edge', 'coin settles flat on table', 'wobbling gold piece'],
    zh: ['旋转的硬币摇晃后停下', '硬币原地打转', '硬币在桌面上摇摆', '金币旋转后平躺'],
  },
  timing: 'once', duration: 3.6, events: ['hit.light'], kind: 'orbit', objects: ['coin', 'stamp'],
  center: [0, 0.49], extent: 1.91, extentMax: 2.95,
  params: {
    radius: { default: 1, min: 0.68, max: 1.28, about: 'Radius of the coin on the table.' },
    thickness: { default: 0.16, min: 0.09, max: 0.28, about: 'Thickness of the reeded edge in coin radii.' },
    turns: { default: 4.2, min: 2.1, max: 5.6, about: 'Number of circuits of the contact point before settling.' },
    lean: { default: 1.38, min: 0.78, max: 1.55, about: 'Initial angle of the coin above the table in radians.' },
    settle: { default: 0.7, min: 0.57, max: 0.77, about: 'Fraction of the play spent spinning before the flat hold.' },
    reeds: { default: 36, min: 16, max: 54, about: 'Number of milled grooves around the coin.' },
    stamp: { default: 0.57, min: 0.32, max: 0.68, about: 'Radius of the five-point mint mark relative to the face.' },
    echo: { default: 0.39, min: 0.18, max: 0.64, about: 'Extra reach of the ripple from the last tap.' },
  },
  variants: {
    penny: { about: 'A small copper penny gives a quick, low wobble.', colors: ['#e99155', '#742e26', '#ffda96'],
      speed: 1.24, params: { radius: 0.71, turns: 2.4, lean: 1.08, settle: 0.61 } },
    doubloon: { about: 'A heavy gold piece rocks slowly on a thick, coarsely cut rim.', colors: ['#ffbd39', '#9f440d', '#fff79a'],
      speed: 0.86, params: { radius: 1.21, thickness: 0.26, reeds: 18, stamp: 0.66, turns: 3.2 } },
    silver: { about: 'A thin silver coin spins high on its edge before a long rattle.', colors: ['#bddef8', '#435878', '#f3fcff'],
      params: { thickness: 0.1, turns: 5.3, lean: 1.51, settle: 0.76, stamp: 0.42, echo: 0.61 } },
  },
  build: spin(false), reduced: spin(true),
});
