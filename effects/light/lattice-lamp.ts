import { defineEffect, keys, TAU } from '../../core/index.ts';
import { lampShaft, lampFootprint, lampGrille, lampHood, lampGlass } from '../../shapes/lattice-lamp.ts';

function projection(calm: boolean): Parameters<typeof defineEffect>[0]['build'] {
  return (fx) => {
    const { radius, depth, shade, count, bar, swing, flutter } = fx.p as Record<
      'radius' | 'depth' | 'shade' | 'count' | 'bar' | 'swing' | 'flutter', number
    >;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, TAU);
    const skew = fx.rand.range(-.16, .16);
    const aim = (u: number) => swing * (calm ? .09 : 1) * Math.sin(TAU * u + phase);
    const power = (u: number) => 1 - flutter * (calm ? .04 : .34) *
      (.5 + .32 * Math.sin(2 * TAU * u + phase) + .18 * Math.cos(5 * TAU * u));
    const close = { size: keys([0, 1], [.24, .79], [.72, 0], [1, 0]) };
    // All layers use the same projection frame so the light stays connected during release.
    const frame = { size: 1.25 * k, close };
    const pool = { aim, radius, depth };
    fx.shape(lampShaft, {
      ...frame, pos: [0, 0, -0.04], facing: 'upright', name: 'beam', glow: .36,
      color: fx.recoloured('beam') ? 'primary' : 'gold', color2: 'secondary', color3: fx.recoloured('beam') ? 'accent' : 'core',
      p: { aim, radius, shade, power },
    });
    fx.shape(lampFootprint, {
      ...frame, pos: [0, 0, 0], facing: 'upright', name: 'pool', color: fx.recoloured('pool') ? 'primary' : 'gold',
      color2: 'secondary', color3: fx.recoloured('pool') ? 'accent' : 'core', glow: .18,
      p: { ...pool, power, tinted: fx.recoloured('pool') ? 1 : 0 },
    });
    // The light travels farther than the projected bars, as if a grille stood between lamp and floor.
    fx.shape(lampGrille, {
      ...frame, pos: [0, 0, 0.055], facing: 'upright', name: 'lattice', color: 'secondary', color2: 'primary',
      p: { ...pool, count, bar, skew, shift: u => .68 * aim(u) / radius },
    });
    fx.shape(lampGlass, {
      ...frame, pos: [0, 0, 0.02], facing: 'upright', name: 'bulb', color: fx.recoloured('bulb') ? 'primary' : 'gold', color2: 'core', glow: .7, p: { shade, power },
    });
    fx.shape(lampHood, {
      ...frame, pos: [0, 0, 0.06], facing: 'upright', name: 'shade', color: fx.recoloured('shade') ? 'primary' : 'gold', color2: 'secondary', color3: 'accent', p: { shade },
    });
    fx.sound('click', { volume: .25, pitch: .84 });
  };
}

export default defineEffect({
  id: 'light.lattice-lamp', title: 'Warm lamp casting lattice shadows', category: 'light',
  use: 'Place halfway between a hanging lamp and the floor to cast a moving diamond pattern through a grille.',
  find: {
    en: ['warm lamp casting lattice shadow', 'pendant lamp', 'diamond grille shadow', 'patterned light pool'],
    zh: ['暖灯投下格栅阴影', '吊灯', '菱形格影', '网格投影'],
  },
  events: ['fire.burn'], timing: 'loop', duration: 4, release: .56,
  extent: 1.25, extentMax: 1.25, kind: 'lightcast', objects: ['bulb', 'shade'],
  params: {
    radius: { default: .79, min: .48, max: .85, about: 'Horizontal radius of the lit patch in units.' },
    depth: { default: .43, min: .28, max: .55, about: 'Depth of the foreshortened pool in units.' },
    shade: { default: .27, min: .18, max: .35, about: 'Radius of the bell shade and its reflector in units.' },
    count: { default: 3.4, min: 2, max: 5, about: 'Number of diamond repeats per radius.' },
    bar: { default: .115, min: .065, max: .18, about: 'Shadow half-width as a fraction of the grille spacing.' },
    swing: { default: .11, min: .02, max: .39, about: 'Distance the beam sweeps to each side in units.' },
    flutter: { default: .47, min: .08, max: 1, about: 'Depth of the irregular pulse in the bulb and its cast light.' },
  },
  variants: {
    sweepingBeam: { about: 'A narrow search beam sweeps back and forth across the diamond grille.',
      params: { swing: .39, radius: .5, count: 2.6, depth: .34, flutter: .13 }, speed: 1.45,
      colors: ['#d9f3ff', '#395187', '#6e9adb', '#fffdeb'] },
    nightMarket: { about: 'A large copper shade casts broad, slow red diamonds over a market stall.',
      params: { shade: .35, count: 2, bar: .16, depth: .53 }, speed: .72, colors: ['#ff8234', '#852039', '#ffcd51', '#fff4aa'] },
    fineMesh: { about: 'A small reading light shines through closely spaced fine wires.',
      params: { shade: .19, count: 5, bar: .073, radius: .67, swing: .035, depth: .33 } },
    wallpaperShadows: { about: 'Broad warm diamond shadows slide slowly across a paper-toned patch of lamplight for laying over a wall.',
      params: { radius: .85, depth: .55, count: 3.2, bar: .16, swing: .37, flutter: .2 },
      speed: .75, colors: ['#f1d9a6', '#3d314e', '#e4bd7c', '#fff6dc'],
      parts: { shade: { off: true }, bulb: { off: true }, beam: { off: true } } },
    derrickBraces: { about: 'Crisscross brace shadows slide up and down a tall derrick face as its lamp sways.',
      params: { radius: .85, depth: .55, count: 3.1, bar: .14, swing: .39, flutter: .12 },
      speed: .9, colors: ['#ffd99a', '#33271d', '#ff9a4a', '#fff6dc'],
      parts: {
        shade: { off: true }, bulb: { off: true }, beam: { off: true },
        pool: { rotation: Math.PI / 2, offset: [0, .25] },
        lattice: { rotation: Math.PI / 2, offset: [0, .25] },
      } },
    sieveSquares: { about: 'An overhead sieve casts a swaying grid of square patches of warm lamplight.',
      params: { radius: .85, depth: .55, count: 2.4, bar: .14, swing: .22, flutter: .2 },
      speed: .85, colors: ['#ffe2a8', '#3b2f24', '#ffb054', '#fff8e2'],
      parts: { lattice: { rotation: Math.PI / 4, offset: [-.194, -.15], size: .8 } } },
  },
  build: projection(false), reduced: projection(true),
});
