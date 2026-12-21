import { bump, defineEffect, ease, fade, keys } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';

/** Seconds the whole exhale takes: the tube leaves the mouth, the cloud opens and thins, the last wisps drift off. */
const DURATION = 3;
/** Speed lost per second by the cloud: the breath leaves fast and hangs in the air. */
const DRAG = 1.7;

export default defineEffect({
  id: 'ambient.breath',
  title: 'Breath plume',
  category: 'ambient',
  kind: 'vapour',
  objects: [],
  use: 'A character exhales in cold air, a dragon snorts or a runner pants. Place it at the mouth and point it the way they face; the breath leaves along +x and drifts up.',
  find: {
    en: ['breath', 'exhale', 'cold breath', 'frosty breath', 'steam breath', 'vapor', 'vapour', 'breathing', 'snort', 'winter air', 'plume'],
    zh: ['呼吸', '哈气', '呼气', '白气', '寒气', '冷空气', '喷鼻息'],
  },
  events: ['dash', 'enemy.alert', 'spawn'],
  timing: 'once',
  duration: DURATION,
  extent: 2.7,
  // The mouth is at the origin and the breath goes along +x: the square that holds it sits ahead of the face.
  center: [1.9, 0.5],
  // At length 5 the cloud reaches 5.4 units and its largest puffs, flared and lifted, a little past it.
  extentMax: 4.8,
  params: {
    length: { default: 3, min: 1.5, max: 5, about: 'How far the exhale reaches, in units: 1.5 a short huff, 5 a long breath out.' },
    puffs: { default: 16, min: 5, max: 32, about: 'Puffs of vapour in the cloud.' },
    flare: { default: 0.5, min: 0.15, max: 1, about: 'Width of the cone the breath opens into, in radians: 0.15 a narrow jet, 1 a wide loose cloud.' },
    puffSize: { default: 1, min: 0.6, max: 1.8, about: 'Size of the puffs: 0.6 fine vapour, 1.8 fat billows.' },
    rise: { default: 0.8, min: 0, max: 2, about: 'How buoyantly the vapour drifts up as it warms; 0 for none, which leaves it hanging level.' },
    chill: { default: 1, min: 0.3, max: 2, about: 'How cold the air is: the colder, the longer the cloud hangs and the more ice glints twinkle in it.' },
    lamp: { default: 1, min: 0.3, max: 2, about: 'Strength of the streetlamp behind the cloud: its glow, and the bright rim lit along the far edge of the puffs.' },
    tube: { default: 0.5, min: 0.15, max: 1, about: 'Width of the pale tube the breath leaves the mouth as, in units, at its widest.' },
  },
  variants: {
    huff: {
      about: 'A short, quick huff: a stubby cloud of a few puffs that clears fast.',
      speed: 1.3, params: { length: 1.7, puffs: 7, tube: 0.3, chill: 0.5 },
    },
    frozen: {
      about: 'Deep winter: a long, dense, slow cloud in icy blue, full of twinkling crystals.',
      colors: ['#bfe9ff', '#5fb4ff', '#ffffff'], speed: 0.8, params: { length: 4.2, puffs: 26, chill: 2, puffSize: 1.4, rise: 0.4, lamp: 1.5 },
    },
    dragon: {
      about: 'A dragon\'s snort: a wide, hot, orange cloud of fat billows that boils upward.',
      colors: ['#ffb347', '#ff6a1f', '#fff1b8'], scale: 1.4, params: { flare: 0.9, puffSize: 1.6, puffs: 22, rise: 1.8, chill: 0.4, tube: 0.9 },
    },
    steam: {
      about: 'A soft pipe of steam: a narrow grey-white jet with no lamp glow and no ice glints.',
      colors: ['#e8eef2', '#aab6bf', '#ffffff'], params: { flare: 0.25, rise: 1.4, lamp: 0.3 }, parts: { crystals: { off: true }, lamp: { off: true } },
    },
    lampVeil: {
      about: 'A dense blue-grey exhale rolls across a warm streetlamp, dimming its glow under a veil of frost.',
      colors: ['#94cce5', '#c6eaff', '#f6fcff'],
      params: { length: 3.4, puffs: 30, flare: 0.54, puffSize: 1.65, rise: 0.65, chill: 1.6, lamp: 2, tube: 0.32 },
      parts: {
        lamp: { colors: ['#ff9f21', '#ff8b16', '#ffd562'], offset: [-0.87, -0.38], size: 0.85, speed: 1.16 },
        tube: { stretch: [0.62, 1.3], brightness: 0.7 },
        cloud: { colors: ['#51799b', '#86adc2', '#c4e5f9'], blend: 'normal', delay: 0.18 },
        rim: { off: true },
      },
    },
    ghost: {
      about: 'A ghost\'s cold exhale: a thin violet wisp with no tube and a few slow motes.',
      colors: ['#b9a8ff', '#6a4dff', '#ffffff'], opacity: 0.8, speed: 0.7, params: { puffs: 8, rise: 1.2 }, parts: { tube: { off: true } },
    },
    firelit: {
      about: 'A slow warm breath rolls upward over the shoulder, lit from below by flickering firelight with no icy glints.',
      colors: ['#ffc88a', '#f07a30', '#fff0d0'], speed: 0.68,
      params: { length: 2.6, puffs: 20, flare: 1, puffSize: 1.45, rise: 2, chill: 1.8, lamp: 1.5, tube: 0.26 },
      parts: {
        crystals: { off: true },
        lamp: { colors: ['#ff6a12', '#ffb030', '#ffe6a0'], offset: [-0.3, 0.2], size: 1.25, speed: 1.35 },
        tube: { stretch: [0.45, 0.65], brightness: 0.6 },
        cloud: { colors: ['#c8a488', '#9c5226', '#ffe8c4'], blend: 'normal' },
        rim: { colors: ['#ffc078', '#ff6a1e'], brightness: 0.75 },
        wisps: { colors: ['#c47a3c', '#ffc98a'], brightness: 0.7 },
      },
    },
    sunDogs: {
      about: 'Frosty breath lit from behind by low sun-dog light, its cloud, rim and ice glints glowing warm gold, rose and icy cyan.',
      colors: ['#ffb45e', '#ff7fb5', '#8fe8ff', '#fff4cc'],
      speed: 0.85,
      params: { length: 3.4, puffs: 26, flare: 0.68, puffSize: 1.25, rise: 0.55, chill: 2, lamp: 2, tube: 0.36 },
      parts: {
        lamp: { colors: ['#ffd66b', '#8fe8ff'], offset: [-0.1, 0.45], size: 1.3, stretch: [1.25, 0.6], brightness: 1.05, glow: 1.2, opacity: 1 },
        rim: { colors: ['#ff6fc8', '#7fe4ff'], size: 1.9, density: 1.6, glow: 1.1, brightness: 1.1 },
        cloud: { colors: ['#ffbf5e', '#ff6fae', '#7fe0ff'], brightness: 0.92, opacity: 0.88, glow: 0.5 },
        crystals: { colors: ['#9fecff', '#ffe89a'], size: 2.2, density: 1.8, glow: 1.4, brightness: 1.1 },
        tube: { colors: ['#ffd0dc', '#fff2cc'], brightness: 0.7 },
        wisps: { colors: ['#ffc09a', '#a8ecff'], brightness: 0.95 },
      },
    },
    sleepyPuffs: {
      about: 'Sleepy bedtime puffs: soft lilac billows that drift slowly upward in a loose cloud instead of a fast sideways jet, with no tube, lamp or frost glints.',
      colors: ['#d7d0ff', '#9f93e8', '#fffaff'], speed: 0.55, opacity: 0.92,
      params: { length: 1.5, puffs: 20, flare: 0.95, puffSize: 1.65, rise: 2, chill: 1.8, lamp: 0.3, tube: 0.15 },
      parts: {
        tube: { off: true },
        crystals: { off: true },
        lamp: { off: true },
        rim: { off: true },
        wisps: { colors: ['#e8e0ff', '#fffaff'], size: 1.4 },
      },
    },
  },
  build(fx) {
    const L = fx.p.length;
    const k = Math.sqrt(fx.intensity);
    const big = Math.sqrt(L / 3);
    const flat = fx.look.solid > 0;
    const pix = fx.look.theme.pixel > 0;
    const soft = fx.look.edge > 0.2;
    // How long the cloud hangs: colder air keeps it longer. Every life stays under the effect's three seconds.
    const hang = 0.75 + 0.25 * fx.p.chill;
    const lamp = fx.p.lamp;
    const lift = -0.8 * fx.p.rise;
    // The speeds that carry a puff to between a third and nine tenths of the reach in its life at this drag.
    const v0 = (L * DRAG) / 0.85;
    const half = fx.p.flare / 2;

    // ---- The tube: a pale band that leaves the mouth, flaring as it goes, and thins away as the cloud takes over. Its
    // end sweeps out fast and its start follows, so it is gone before the cloud is.
    const bend = (s: number, u: number): number => 0.1 * L * s * s * (0.4 + 0.6 * u) * fx.p.rise;
    fx.ribbon({
      name: 'tube', dur: 0.8, path: (s: number, u: number): [number, number] => [s * L * 0.85, bend(s, u)],
      head: keys([0, 0], [0.45, 1]), tail: (u: number): number => ease.in(Math.max(0, (u - 0.25) / 0.75)) * 0.98,
      width: (u: number): number => fx.p.tube * (0.4 + 0.6 * ease.out(Math.min(1, u * 3))) * (1 - 0.5 * u),
      taper: (s: number): number => 0.55 + 0.8 * s, color: ['core', 'secondary'], alpha: soft ? 0.6 : 1, glow: 0.6,
    });

    // ---- The streetlamp behind the cloud: a pool of light that comes up as the cloud opens and goes with it, and a
    // real light for the hosts that have one.
    if (soft) {
      fx.shape(glow, {
        name: 'lamp', at: 0.15, dur: 2.2, pos: [L * 0.75, 0.35 + 0.3 * fx.p.rise], size: [0.5 * L + 0.8, 0.36 * L + 0.7], color: 'secondary', color2: 'accent', glow: 1,
        alpha: (u: number): number => 0.42 * Math.min(1, lamp) * bump(0.35)(u) * (0.6 + 0.4 * lamp), p: { power: 1.7 },
      });
    }
    fx.light({
      name: 'lamp', at: 0.15, dur: 2.2, pos: [L * 0.95, 0.4], color: 'accent', intensity: (u: number): number => 0.7 * lamp * bump(0.35)(u), radius: 1.2 * L + 1.5,
    });

    // ---- The cloud: loose puffs that leave fast, slow in the air, open as they go, drift up and thin away.
    // They swell, and fade by shrinking in the flat themes, where a faded puff is a grey patch (toon) or a checker (pixel).
    const swell = keys([0, 0.35], [0.5, 1.05], [1, flat ? 0.3 : 1.3]);
    fx.sprites({
      name: 'cloud', sprite: 'puff', count: fx.p.puffs * k, emit: 0.3, at: 0.05, life: [1.2 * hang, 1.9 * hang],
      from: { shape: 'disc', r: 0.08 }, dir: 0, spread: fx.p.flare, speed: [0.3 * v0, 0.85 * v0], drag: DRAG, gravity: lift,
      size: [0.34 * fx.p.puffSize * big, 0.6 * fx.p.puffSize * big], sizeOver: swell, rot: [0, 6.28], spin: [-0.5, 0.5],
      alphaOver: pix ? undefined : fade(0.12, 0.6), alpha: 0.85, color: ['primary', 'secondary', 'core'], glow: 0.35, wobble: { amp: 0.12 * half + 0.03, freq: 0.9 },
    });
    // The lit rim: smaller, brighter puffs that run a little ahead of the cloud, the edge the lamp lights from behind.
    const rimCount = Math.round(7 * lamp * k);
    if (rimCount > 0) {
      fx.sprites({
        name: 'rim', sprite: 'puff', count: rimCount, emit: 0.3, at: 0.08, life: [1 * hang, 1.6 * hang],
        from: { shape: 'disc', r: 0.08 }, dir: 0, spread: fx.p.flare * 1.1, speed: [0.55 * v0, 1 * v0], drag: DRAG, gravity: lift * 1.1,
        size: [0.16 * big * fx.p.puffSize, 0.3 * big * fx.p.puffSize], sizeOver: keys([0, 0.4], [0.5, 1], [1, flat ? 0.2 : 1]), rot: [0, 6.28],
        alphaOver: pix ? undefined : fade(0.1, 0.55), color: ['core', 'accent'], glow: 1,
      });
    }

    // ---- Wisps: fine vapour that peels off the cloud and drifts up in the cold, hanging the longest.
    fx.sprites({
      name: 'wisps', sprite: 'mote', count: Math.round(10 * k * big), emit: 0.8, at: 0.3, life: [1.2 * hang, 2 * hang],
      from: { shape: 'box', w: L * 0.7, h: 0.5 * L * Math.tan(half) + 0.2, at: [L * 0.6, 0.1] }, dir: Math.PI / 2, spread: 1.2, speed: [0.05, 0.25], drag: 0.8, gravity: lift * 0.8,
      size: [0.07, 0.13], sizeOver: bump(0.35), alphaOver: pix ? undefined : bump(0.4), color: ['secondary', 'core'], glow: 0.8, wobble: { amp: 0.1, freq: 1.2 },
    });

    // ---- Ice glints: crystals of frost catching the lamp light in the cloud; the colder the air, the more.
    fx.sprites({
      name: 'crystals', sprite: 'flare', count: Math.round(10 * fx.p.chill * k), emit: 1.1, at: 0.35, life: [0.4, 0.9],
      from: { shape: 'box', w: L * 0.7, h: 0.5 * L * Math.tan(half) + 0.3, at: [L * 0.6, 0.15] }, speed: [0, 0.15], gravity: lift * 0.3,
      size: [0.06, 0.12 * big], sizeOver: bump(0.4), alphaOver: pix ? undefined : bump(0.4), spin: [-2, 2], color: ['core', 'primary'], glow: 1,
    });

    fx.sound('whoosh', { volume: 0.35, pitch: 0.7 });
  },
});
