import { defineEffect, keys } from '../../core/index.ts';
import { flashWick } from '../../shapes/flash-wick.ts';

export default defineEffect({
  id: 'fire.blue-flame-crimson-flash', title: 'Blue flame flashes crimson', category: 'fire',
  use: 'Place at the foot of a warning flame that burns blue, flashes crimson from base to tip and cools back to blue.',
  find: {
    en: ['blue flame flashes crimson', 'blue fire turns red then back', 'warning flame color change', 'scarlet flash through a burning wick'],
    zh: ['蓝色火焰闪变深红', '蓝火突然变红又恢复', '火苗变色预警', '赤红火光上窜'],
  },
  events: ['hit.heavy'], kind: 'flame', objects: [], timing: 'once', duration: 1.6,
  extent: 1.24, extentMax: 1.94, center: [0, 0.88],
  params: {
    height: { default: 1, min: 0.72, max: 1.22, about: 'Height of the upright flame before it flares.' },
    breadth: { default: 0.83, min: 0.56, max: 1.1, about: 'Width of the fire at its shoulders.' },
    curl: { default: 0.88, min: 0.25, max: 1.15, about: 'Sideways swing of the twisting tip.' },
    hold: { default: 0.24, min: 0.12, max: 0.43, about: 'Seconds between the hot front and the first returning cool colour.' },
    surge: { default: 0.19, min: 0.06, max: 0.31, about: 'Extra height at the instant the flame changes colour.' },
    count: { default: 13, min: 4, max: 26, about: 'Sparks thrown free by the hot front.' },
    spread: { default: 1.05, min: 0.48, max: 1.8, about: 'Opening angle of the rising sparks in radians.' },
  },
  variants: {
    blueToCrimson: { about: 'A sapphire pilot light flares blood red and settles to a thin blue point.',
      colors: ['#168dff', '#193ada', '#dc143c', '#cbfaff'],
      params: { breadth: 0.66, height: 1.12, hold: 0.3, surge: 0.23 } },
    candle: { about: 'A small still candle with just a few flecks of gold at the change.',
      scale: 0.72, params: { count: 4, curl: 0.27, breadth: 0.58, surge: 0.08 }, colors: ['#ff8838', '#dc3825', '#ffd652'] },
    witchfire: { about: 'A broad green flame twists into violet and scatters a fan of cinders.',
      colors: ['#29ed99', '#008797', '#bc36fa'], params: { breadth: 1.06, curl: 1.14, count: 24, spread: 1.7, hold: 0.42 } },
  },
  build(fx) {
    const { height, breadth, curl, hold, surge, count, spread } = fx.p as Record<
      'height' | 'breadth' | 'curl' | 'hold' | 'surge' | 'count' | 'spread', number>;
    const quiet = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.angle();
    const rise = quiet ? 0.25 : 0.13;
    const start = 0.51;
    const cool = start + rise + hold;
    const envelope = keys([0, 0], [0.045, 0.82], [0.1, 1], [0.8, 1], [0.89, 0.77], [0.965, 0]);
    const flare = keys([0, 0], [start / 1.6, 0], [(start + rise) / 1.6, 1], [cool / 1.6, 0.55], [(cool + 0.28) / 1.6, 0]);
    const size = (u: number) => k * envelope(u) * (1 + surge * flare(u) * (quiet ? 0.3 : 1));
    const padded = (u: number) => 1.12 * size(u);
    const phaseAt = (u: number) => phase + u * (quiet ? 3 : 18);
    const front = (u: number) => (u * 1.6 - start) * 1.4 / rise;
    const back = (u: number) => (u * 1.6 - cool) * 1.4 / 0.27;
    const flat = fx.look.solid > 0;
    const coolFlame = flat && !fx.recoloured('flame');
    const coolHeart = flat && !fx.recoloured('heart');
    fx.shape(flashWick, {
      name: 'flame', size: [u => breadth * padded(u), u => height * padded(u)],
      pos: u => [0, 0.86 * height * size(u)], color: coolFlame ? 'accent' : 'primary', color2: coolFlame ? 'accent' : 'secondary',
      color3: fx.recoloured('flame') ? 'accent' : 'bad', glow: 0.38,
      p: { phase: phaseAt, bend: curl * (quiet ? 0.3 : 1), split: 1, front, back },
    });
    fx.shape(flashWick, {
      name: 'heart', size: [u => 0.5 * breadth * padded(u), u => 0.54 * height * padded(u)],
      pos: u => [0, 0.5 * height * size(u)], color: 'core', color2: coolHeart ? 'accent' : 'primary',
      color3: fx.recoloured('heart') ? 'accent' : 'bad', glow: 0.55,
      p: { phase: u => phaseAt(u) + 0.55, bend: curl * (quiet ? 0.25 : 0.7), split: 0.78,
        front: u => front(u) * 1.8, back: u => back(u) * 1.8 },
    });
    fx.sprites({
      name: 'cinders', at: start + 0.04, emit: 0.18, count: count * fx.intensity, life: [0.31, 0.6],
      sprite: 'spark', from: { shape: 'disc', at: [0, 0.77 * height * k], r: 0.44 * breadth * k },
      dir: Math.PI / 2, spread, speed: [0.9 * k, (quiet ? 1.2 : 2.25) * k], gravity: -1.1 * k, drag: 0.85,
      size: [0.032 * k, 0.063 * k], aspect: [1.35, 2.4], sizeOver: keys([0, 0], [0.14, 1], [0.59, 0.7], [1, 0]),
      color: ['core', 'accent', 'secondary'], glow: 0.82,
    });
    fx.sound('hit', { at: start + 0.04, volume: 0.34, pitch: 1.3 });
  },
});
