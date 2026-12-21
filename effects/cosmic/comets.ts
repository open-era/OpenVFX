import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';

/** One period. 2 s is a whole number of drawings at 12 fps (pixel) and 15 fps (toon), and the longest grain lives all of it. */
const PERIOD = 2;
/** Seconds the ending takes after stop(). */
const RELEASE = 0.6;
/** Seconds the comet takes to wake: the coma swells and the first dust peels off. */
const WAKE = 0.4;
/** The way the tail points: straight back from the head, away from the sun on the right. */
const BACK = Math.PI;

export default defineEffect({
  id: 'cosmic.comets',
  title: 'Comet dust fan',
  category: 'cosmic',
  kind: 'trail',
  objects: [],
  use: 'A comet, or any glowing body shedding a trail, near a sun. Play it on the head and stop it when it moves on; the curved fan of dust streams away to the left. Turn it round with the effect\'s rotation.',
  find: {
    en: ['comet', 'dust fan', 'comet tail', 'meteor', 'shooting star', 'space dust', 'dust tail', 'icy body', 'asteroid trail', 'sunlit dust'],
    zh: ['彗星', '尘埃扇', '彗尾', '流星', '太空尘埃', '尘埃尾巴', '小行星拖尾'],
  },
  events: ['ambient.dust', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: WAKE,
  extent: 2.8,
  center: [-1.3, -0.2],
  // At the longest reach the fan flies about two and a half times as far; the gas tail and the coma add their own.
  extentMax: 6,
  params: {
    fanCurve: {
      default: 1, min: -1.5, max: 1.5,
      about: 'How far the fan of dust bends as it drifts back: 0 is straight, positive bends it down, negative bends it up.',
    },
    grain: { default: 1, min: 0.5, max: 2, about: 'Size of the dust grains; 2 is twice as big and a little slower.' },
    sunward: { default: 0.4, min: 0, max: 1, about: 'How far the fan peels off toward the sun before it is swept back: 0 streams straight back, 1 leaves almost sideways.' },
    amount: { default: 20, min: 8, max: 70, about: 'Dust grains shed per second.' },
    width: { default: 1.1, min: 0.4, max: 2, about: 'How wide the fan opens, in radians: 0.4 a narrow plume, 2 a broad fan.' },
    reach: { default: 1, min: 0.6, max: 1.8, about: 'How fast the dust drifts back, so how long the fan grows; 1.8 is nearly twice the length.' },
    nucleus: { default: 1, min: 0.5, max: 2, about: 'Size of the bright head and the soft coma round it.' },
    tail: { default: 1.6, min: 0.4, max: 3, about: 'Length of the thin straight gas tail behind the fan, in units.' },
    glints: { default: 5, min: 0, max: 14, about: 'Grains that catch the sunlight and twinkle, per second; 0 for none.' },
  },
  variants: {
    ice: {
      about: 'A cold blue-white comet with a long gas tail and a narrow, straight fan.',
      colors: ['#bfe8ff', '#6aa8ff', '#e6f7ff', '#ffffff'], params: { fanCurve: 0.3, width: 0.6, tail: 2.6, sunward: 0.1 },
    },
    ember: {
      about: 'A burning red-orange body shedding a broad, heavy fan of big grains.',
      colors: ['#ff7a1a', '#b32a0a', '#ffd070', '#fff0c0'], params: { grain: 1.6, width: 1.7, amount: 44, tail: 0.6, glints: 10 },
    },
    drift: {
      about: 'A slow lazy comet whose fan curls far round, for a calm sky.',
      speed: 0.6, params: { fanCurve: 1.5, reach: 0.8, sunward: 0.8, glints: 8 },
    },
    swarm: {
      about: 'A dense plume of fine grains with a huge head, for a comet close to the sun.',
      params: { amount: 65, grain: 0.6, nucleus: 1.6, width: 1.6, reach: 1.4 },
    },
    bare: {
      about: 'The bare nucleus and its gas tail, with no dust fan.',
      params: { tail: 2.2, nucleus: 1.2 }, parts: { grains: { off: true }, dust: { off: true }, glints: { off: true } },
    },
    starThread: {
      about: 'Twinkling stars follow a glowing blue thread between two points of light.',
      colors: ['#537cff', '#2954e8', '#488bff', '#b4f7ff'], speed: 0.45, glow: 1.1,
      params: { fanCurve: 0, sunward: 0, width: 0.4, reach: 0.7, grain: 1.8, nucleus: 1.15, tail: 2.8, glints: 9 },
      parts: {
        fan: { off: true }, dust: { off: true }, grains: { off: true }, light: { off: true },
        nucleus: { offset: [-2.65, 0], size: 0.85 }, coma: { offset: [-0.1, 0], size: 0.5 },
        glints: { offset: [-0.8, 0], colors: ['#ffeab8', '#ffc478', '#ffd585', '#fffcdb'] },
      },
    },
    iceFlyby: {
      about: 'Blue-white ice grains sweep left past a steady probe beacon, flashing as they catch the light.',
      colors: ['#95dcff', '#4799e4', '#b5efff', '#f5feff'], speed: 1.55, glow: 0.5, intensity: 1.5,
      params: { fanCurve: 0, sunward: 0, amount: 68, width: 0.85, reach: 1.45, grain: 1, nucleus: 2, glints: 9 },
      parts: {
        grains: { offset: [1.2, 0] }, glints: { offset: [0.55, 0] },
        nucleus: { size: 0.48, colors: ['#ff9c45', '#ff7c26', '#ffb85b', '#ffdf91'] },
        coma: { off: true }, light: { off: true }, tail: { off: true },
        fan: { off: true }, dust: { off: true },
      },
    },
    slowMeteor: {
      about: 'A slow meteor with a bright pale head dragging a straight trail that widens as it falls behind.',
      colors: ['#e8d9ff', '#8f7bff', '#f3e8ff', '#ffffff'], speed: 0.5, glow: 1.15, intensity: 1.1,
      params: { fanCurve: 0, sunward: 0, width: 0.42, reach: 1.6, amount: 52, grain: 0.85, nucleus: 1.1, tail: 0.5, glints: 2 },
      parts: { fan: { size: 1.6 }, tail: { off: true } },
    },
  },
  build(fx) {
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const chunk = fx.look.chunk;
    const n = fx.intensity;
    const R = fx.p.nucleus;
    const curve = fx.p.fanCurve;
    const lean = 1.1 * fx.p.sunward;
    const fan = fx.p.width;
    const go = fx.p.reach;
    const g = fx.p.grain;

    // Grains leave the head, centred straight back but tipped toward the sun by `sunward`, and spread across the fan.
    // Each turns about the head as it flies (`orbit`), faster the more `fanCurve` asks, so its path bends; the coarse
    // dust is slower and turns less, so the fan opens into an arc of three bands, as real dust sorts itself by size.
    const dir = BACK - lean;
    const turn = 0.5 * curve;
    // Everything that stands is gone a little before the release ends, so the last drawing is empty.
    const gone = keys([0, 1], [0.85, 0], [1, 0]);
    const shrinkOut = { size: keys([0, 1], [0.4, 0]) };
    // Flat themes cannot fade: grains shrink to nothing instead, and are gone at half their size.
    const away = flat ? keys([0, 0.5], [0.12, 1], [0.7, 0.55], [0.701, 0]) : keys([0, 0.5], [0.12, 1], [1, 0.3]);
    const dim = flat ? undefined : fade(0.1, 0.55);

    // ---- the gas tail: a thin straight band, shimmering, behind everything.
    const L = fx.p.tail;
    fx.ribbon({
      name: 'tail', path: (s, u) => [-(1 - s) * L - 0.1, 0.06 * Math.sin(6.2831853 * (s * 1.5 + u)) * (1 - s)],
      head: 1, tail: 0, width: 0.3 * R * (flat ? chunk : 1), taper: (s) => s ** 0.9,
      color: ['accent', 'secondary', 'core'], alpha: 0.75, glow: 0.8, segments: 28, close: { size: gone, alpha: gone },
    });

    // ---- the fan: three sheets of dust, each a curved band that leaves the head at its own angle and bends as it
    // goes, the finest bending most. The grains below drift inside them. A band is a ribbon, so the game's wind never
    // tears the fan off its head. It breathes once per period.
    const sheets = [-1, 0, 1] as const;
    for (const k of sheets) {
      const reachK = 2.7 * go * (1 - 0.16 * Math.abs(k));
      const angle = dir + 0.42 * fan * k;
      const bend = (0.6 + 0.2 * k) * curve;
      fx.ribbon({
        name: 'fan', path: (s, u) => {
          const q = 1 - s;
          return [reachK * q * Math.cos(angle + bend * q ** 1.4 + 0.05 * Math.sin(6.2831853 * (1.5 * q + u))),
            reachK * q * Math.sin(angle + bend * q ** 1.4 + 0.05 * Math.sin(6.2831853 * (1.5 * q + u)))];
        },
        head: 1, tail: 0, width: (u) => (0.55 + 0.06 * Math.sin(6.2831853 * u)) * g * (flat ? 0.55 : 1),
        taper: (s) => (0.12 + 0.88 * (1 - s) ** 0.7) * Math.min(1, s * 8),
        color: k === 0 ? ['gold', 'gold', 'core'] : k < 0 ? ['secondary', 'gold', 'core'] : [fx.recoloured('fan') ? 'accent' : 'gold', 'secondary', 'core'],
        alpha: soft ? 0.5 : 1, glow: 0.8, segments: 30, close: { size: gone, alpha: gone },
      });
    }

    // ---- the soft coma round the head.
    if (soft) {
      fx.shape(glow, {
        name: 'coma', size: (u) => R * (1.0 + 0.1 * Math.sin(6.2831853 * u)), color: 'accent', color2: 'core', alpha: 0.5, glow: 1, p: { power: 1.8 },
        close: { size: ramp(1, 0, ease.in) },
      });
    }

    // ---- the dust: coarse dust in bands behind, fine grains in front, and a few that catch the light.
    fx.sprites({
      name: 'dust', sprite: 'puff', rate: 0.35 * fx.p.amount * n, life: [1.4, PERIOD], from: { shape: 'disc', r: 0.12 * R },
      dir, spread: fan, speed: [1.1 * go, 2.2 * go], drag: 0.5, orbit: [0.7 * turn, 1.1 * turn],
      size: [0.2 * g, 0.34 * g], sizeOver: away, alphaOver: dim, alpha: soft ? 0.7 : 1, color: 'secondary', glow: 0.5, close: shrinkOut,
    });
    fx.sprites({
      name: 'grains', sprite: 'mote', rate: 0.65 * fx.p.amount * n, life: [1, PERIOD], from: { shape: 'disc', r: 0.1 * R },
      dir, spread: fan, speed: [1.6 * go, 3.2 * go], drag: 0.5, orbit: [0.9 * turn, 1.4 * turn],
      size: [0.09 * g * (pix ? 1.2 : 1), 0.16 * g], sizeOver: away, alphaOver: dim, color: ['core', 'gold', 'accent', 'gold'], glow: 1, close: shrinkOut,
    });
    if (fx.p.glints > 0) {
      fx.sprites({
        name: 'glints', sprite: 'flare', rate: fx.p.glints * n, life: [0.8, 1.6], from: { shape: 'disc', r: 0.15 * R },
        dir, spread: fan, speed: [1.4 * go, 2.8 * go], drag: 0.5, orbit: [0.8 * turn, 1.3 * turn],
        size: [0.14 * g, 0.24 * g], sizeOver: flat ? keys([0, 0.4], [0.3, 1], [0.7, 0.7], [0.701, 0]) : bump(0.4), color: ['core', 'accent'], glow: 1, close: shrinkOut,
      });
    }

    // ---- the head: a bright nucleus on top.
    const throb = (u: number): number => 1 + 0.06 * Math.sin(6.2831853 * u * 2);
    fx.shape(disc, {
      name: 'nucleus', size: (u) => (R * 0.17 * chunk ** 0.5 * throb(u)) / 0.8, color: 'core', color2: 'core', glow: 0.9,
      p: { radius: 0.8, hole: -1, bloom: 0 }, close: { size: ramp(1, 0, ease.in) },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'nucleus', size: (u) => R * 0.55 * throb(u), color: 'accent', color2: 'core', alpha: 0.85, glow: 1, p: { power: 2.2 },
        close: { size: ramp(1, 0, ease.in) },
      });
    }

    // ---- the waking: a first thick peel of dust as it comes alive, and a last puff as it goes out.
    fx.sprites({
      name: 'grains', loop: false, sprite: 'mote', count: 14 * n, emit: 0.25, life: [0.7, 1.2], from: { shape: 'disc', r: 0.1 * R },
      dir, spread: fan, speed: [1.4 * go, 2.6 * go], drag: 1.2, orbit: [0.9 * turn, 1.4 * turn],
      size: [0.06 * g, 0.11 * g], sizeOver: away, alphaOver: dim, color: ['core', 'gold', 'accent'], glow: 1,
    });
    fx.sprites({
      name: 'dust', when: 'stop', sprite: 'puff', count: 8 * n, emit: 0.12, life: [0.3, 0.45], from: { shape: 'disc', r: 0.15 * R },
      dir, spread: fan * 1.2, speed: [2 * go, 3.4 * go], drag: 1.4, size: [0.12 * g, 0.2 * g],
      sizeOver: keys([0, 1], [0.7, 0.9], [1, 0]), alphaOver: undefined, color: 'secondary', glow: 0.5,
    });

    fx.light({
      name: 'light', pos: [0, 0], color: 'gold', intensity: (u) => 0.7 + 0.1 * Math.sin(6.2831853 * u), radius: 3 + 1.5 * R,
      close: { alpha: ramp(1, 0, ease.in) },
    });
    fx.sound('rise', { volume: 0.4 });
    fx.sound('sweep', { when: 'stop', volume: 0.4 });
  },
});
