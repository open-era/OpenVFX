import { bump, defineEffect, ease, fade, keys, lerp, ramp } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

/** Seconds the spritz plays. Mist lives up to 1.4 x 1.4 s and starts within 0.2 s, so it is gone by then. */
const DURATION = 2.2;
// Where the shaft of light crosses the fan, as a share of how far the droplets carry, and its half-height in units.
const CROSS = 0.9;
const HALF = 2.2;

export default defineEffect({
  id: 'ambient.scent',
  title: 'Perfume spritz',
  category: 'ambient',
  kind: 'vapour',
  objects: ['nozzle'],
  source: 'scent/spritz-in-backlight',
  use: 'A bottle, atomizer or spray can is pressed once. Play it at the nozzle and point it the way it sprays; a shaft of sunlight crosses the fan so each droplet flashes as it passes.',
  find: {
    en: ['perfume spritz', 'perfume spray', 'atomizer', 'mist spray', 'fragrance', 'scent', 'spray bottle', 'droplets in sunlight', 'air freshener'],
    zh: ['香水喷雾', '喷雾', '香氛', '雾化', '逆光水雾', '香水'],
  },
  events: [],
  timing: 'once',
  duration: DURATION,
  // The fan and the shaft sit ahead of the nozzle, so the square that holds it all is centred out along the spray.
  center: [1.4, 0],
  extent: 2.8,
  // At reach 3.2 the droplets carry about 3.4 units on a wide fan, and the shaft crosses it further out still.
  extentMax: 4.4,
  params: {
    sprayAngle: { default: 1.1, min: 0.3, max: 2, about: 'Width of the fan of droplets, in radians: 0.3 a tight jet, 2 a wide cloud.' },
    reach: { default: 1.8, min: 1, max: 3.2, about: 'How far the droplets carry from the nozzle, in units; the shaft of light crosses the fan at the same distance.' },
    drops: { default: 46, min: 10, max: 100, about: 'How many fine droplets the press throws.' },
    dropSize: { default: 1, min: 0.5, max: 2, about: 'Size of each droplet, as a share of the usual: fine mist or fat drops.' },
    mist: { default: 14, min: 0, max: 40, about: 'Soft puffs of mist drifting in the fan once the droplets thin; 0 for none.' },
    beam: { default: 1.1, min: 0.5, max: 2.2, about: 'Width of the shaft of sunlight, in units.' },
    glints: { default: 10, min: 0, max: 30, about: 'White flares that twinkle where the drops cross the shaft; 0 for none.' },
    linger: { default: 1, min: 0.6, max: 1.4, about: 'How long the droplets and mist hang in the air, as a share of the usual: a quick puff or a slow drift.' },
  },
  variants: {
    rosewater: {
      about: 'A rose-water mist: pink droplets in a wide, soft cloud with plenty of mist.',
      colors: ['#ff8fb8', '#d94f86', '#ffd1e3', '#fff4f8'], params: { sprayAngle: 1.8, mist: 30, drops: 60, linger: 1.3 },
    },
    cologne: {
      about: 'A sharp cologne jet: a tight golden spray of big drops with little mist.',
      colors: ['#ffc94a', '#e0932a', '#fff0b0', '#ffffff'], params: { sprayAngle: 0.4, reach: 2.6, dropSize: 1.5, drops: 30, mist: 4, beam: 0.7 },
    },
    fine: {
      about: 'An ultra-fine atomizer: a dense haze of tiny droplets that hangs a long time, with no glints.',
      params: { drops: 100, dropSize: 0.55, mist: 36, linger: 1.4, sprayAngle: 1.5 }, parts: { glints: { off: true } },
    },
    quick: {
      about: 'A quick press: a short, fast puff that clears almost at once, with no shaft of light.',
      speed: 1.3, params: { reach: 1.5, mist: 14, linger: 0.7, drops: 70, dropSize: 1.4 }, parts: { shaft: { off: true } },
    },
    dusk: {
      about: 'Backlit by a low evening sun: a broad amber shaft, a warm mist and many bright glints.',
      colors: ['#ff9a4d', '#b8482a', '#ffd27a', '#fff3d6'], params: { beam: 2, glints: 26, mist: 20 },
    },
    goldToRose: {
      about: 'A fan of golden droplets slows and fades into a soft rose mist.',
      colors: ['#ff4799', '#ffbf38', '#ffac29', '#ffe684'],
      params: { sprayAngle: 1.45, reach: 2.1, drops: 84, dropSize: 1.5, mist: 32, glints: 0, linger: 1.35 },
      parts: {
        shaft: { off: true }, nozzle: { off: true }, light: { off: true },
        mist: { size: 1.6, colors: ['#ff57ae', '#ffab68', '#ffac29', '#ffe684'] },
      },
    },
    fountain: {
      about: 'Sunlit fountain spray: sparkling water droplets and fine mist flickering with bright glints across a shaft of sunlight.',
      colors: ['#4cd4ff', '#2196d4', '#fff0a6', '#ffffff'],
      params: { sprayAngle: 1.3, reach: 2.2, drops: 100, dropSize: 1.25, mist: 18, beam: 1.35, glints: 30, linger: 1.2 },
      parts: {
        nozzle: { off: true },
        droplets: { rotation: 0.16, colors: ['#4cd4ff', '#2196d4', '#d8f6ff', '#ffffff'] },
        mist: { rotation: 0.16, colors: ['#6cd8ff', '#2a9fd6', '#ccf2ff', '#ffffff'] },
        shaft: { speed: 1.25, colors: ['#fff4b8', '#ffe484', '#fff8d6', '#ffffff'] },
        glints: { size: 2, speed: 0.8, offset: [0, 0.22], colors: ['#fff0a6', '#ffd666', '#fff2a8', '#ffffff'] },
      },
    },
    paintWisps: {
      about: 'A broad pigment spray that hangs in the air and thins into long, soft drifting wisps, with no shaft of light or glints.',
      colors: ['#4a82e8', '#1d4aa0', '#aacbff', '#ffffff'],
      params: { sprayAngle: 1.8, reach: 2, drops: 80, dropSize: 0.5, mist: 38, beam: 0.5, glints: 0, linger: 1.4 },
      parts: {
        shaft: { off: true }, glints: { off: true }, light: { off: true },
        droplets: { colors: ['#4a82e8', '#1d4aa0', '#aacbff', '#ffffff'] },
        mist: { size: 2.2, rotation: 0.28, stretch: [2, 0.34], colors: ['#4a82e8', '#1d4aa0', '#aacbff', '#ffffff'] },
      },
    },
    driftingClouds: {
      about: 'Broad, soft clouds of rainbow-tinted fragrance that billow out and drift slowly past, with no droplets, glints or shaft of light.',
      colors: [
        { at: 0, color: '#ff85d8' }, { at: 0.22, color: '#ffb86b' }, { at: 0.34, color: '#ffe27a' },
        { at: 0.46, color: '#8ff2c0' }, { at: 0.58, color: '#6fd8ff' }, { at: 0.7, color: '#a88cff' },
        { at: 0.82, color: '#ff8ad8' }, { at: 1, color: '#ff8ad8' },
      ],
      speed: 0.85,
      params: { sprayAngle: 2, reach: 2.8, drops: 10, dropSize: 0.5, mist: 40, beam: 0.5, glints: 0, linger: 1.4 },
      parts: {
        droplets: { off: true }, nozzle: { off: true }, glints: { off: true }, shaft: { off: true }, light: { off: true },
        mist: {
          size: 2.2, rotation: 0.05, stretch: [1.8, 0.72],
          colors: [
            { at: 0, color: '#ff85d8' }, { at: 0.22, color: '#ffb86b' }, { at: 0.34, color: '#ffe27a' },
            { at: 0.46, color: '#8ff2c0' }, { at: 0.58, color: '#6fd8ff' }, { at: 0.7, color: '#a88cff' },
            { at: 0.82, color: '#ff8ad8' }, { at: 1, color: '#ff8ad8' },
          ],
        },
      },
    },
  },
  build(fx) {
    const n = fx.intensity;
    const R = fx.p.reach;
    const spread = fx.p.sprayAngle;
    const L = fx.p.linger;
    const soft = fx.look.edge > 0.2;
    const pix = fx.look.theme.pixel > 0;
    // Flat themes have no see-through paint: marks there leave by shrinking, and pixel art dithers a half-faded mark
    // into a checker, so pixel marks come and go by size alone.
    const fadeOut = pix ? undefined : fade(0.12, 0.55);
    // The droplets travel about a third of their launch speed (drag 2): a launch of 4.4 x reach carries them about as far as reach.
    const launch = 4.4 * R;

    // The shaft of sunlight: a pale band slanting across the fan, fading in and out. See-through, so soft styles only.
    const top: [number, number] = [CROSS * R - 0.15 * HALF, HALF];
    const bottom: [number, number] = [CROSS * R + 0.15 * HALF, -HALF];
    const along = (s: number): [number, number] => [lerp(top[0], bottom[0], s), lerp(top[1], bottom[1], s)];
    if (soft) {
      fx.ribbon({
        name: 'shaft', dur: 1.7 * L, path: (s) => along(s), head: ramp(0, 1, ease.outCubic), tail: keys([0, 0], [0.75, 0], [1, 1]),
        width: ramp(fx.p.beam, fx.p.beam * 1.15), taper: () => 1, color: ['accent', 'secondary'], alpha: keys([0, 0], [0.12, 0.3], [0.65, 0.3], [1, 0]),
        glow: 1, segments: 12,
      });
    }

    // The press: a small flash and pop of light at the nozzle.
    if (soft) {
      fx.shape(glow, {
        name: 'nozzle', dur: 0.16, size: 0.7 * Math.sqrt(n), color: 'primary', color2: 'core', glow: 1, alpha: ramp(0.8, 0, ease.out), p: { power: 1.3 },
      });
    }
    fx.sprites({
      name: 'nozzle', sprite: 'flare', count: 1, life: [0.14, 0.18], speed: 0, size: [0.22, 0.26], sizeOver: bump(0.3), color: ['core', 'primary'], glow: 1,
    });

    // The fan of droplets: each is born white, flashes the contrast colour, then settles to the main colour as it slows, so it flashes as it leaves,
    // then hangs and drifts down a little.
    fx.sprites({
      name: 'droplets', sprite: 'mote', count: fx.p.drops * n, emit: 0.1, life: [0.7 * L, 1.1 * L], dir: 0, spread,
      speed: [0.55 * launch, launch], drag: 2, gravity: 0.5,
      size: [0.06 * fx.p.dropSize, 0.11 * fx.p.dropSize], sizeOver: keys([0, 0.6], [0.1, 1], [0.7, 0.9], [1, 0.25]), alphaOver: fadeOut,
      color: ['core', 'accent', 'primary'], glow: 1,
    });

    // The mist: slow soft puffs behind the droplets that spread, rise a little and thin into the air.
    if (fx.p.mist >= 1) {
      fx.sprites({
        name: 'mist', sprite: 'puff', at: 0.04, count: fx.p.mist * n, emit: 0.2, life: [1 * L, 1.4 * L], dir: 0, spread: spread * 0.8,
        speed: [0.3 * launch, 0.7 * launch], drag: 2.5, gravity: -0.35,
        size: soft ? [0.22, 0.4] : [0.1, 0.2], sizeOver: keys([0, 0.4], [0.35, 1], [1, 1.25]), alphaOver: pix ? undefined : fade(0.15, 0.7), alpha: 0.55,
        color: ['secondary', 'primary'], glow: 0.6, wobble: { amp: 0.08, freq: 0.9 },
      });
    }

    // The twinkles where droplets cross the shaft: white flares along its middle, a moment each.
    if (fx.p.glints >= 1) {
      const a = along(0.28);
      const b = along(0.72);
      fx.sprites({
        name: 'glints', sprite: 'flare', at: 0.12, count: fx.p.glints * n, emit: 0.7, life: [0.2, 0.4],
        from: { shape: 'line', from: a, to: b }, speed: [0, 0.2], size: [0.07, 0.14], sizeOver: bump(0.4), alphaOver: pix ? undefined : bump(0.4),
        color: ['core', 'accent'], glow: 1,
      });
    }

    fx.light({ name: 'light', dur: 0.9, pos: [CROSS * R, 0], color: 'accent', intensity: keys([0, 0], [0.15, 0.7], [0.7, 0.5], [1, 0]), radius: 2.5 });
    fx.sound('whoosh', { volume: 0.35 });
    fx.sound('sparkle', { at: 0.2, volume: 0.3 });
  },
});
