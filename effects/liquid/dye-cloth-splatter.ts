import { defineEffect, ease, fall, keys } from '../../core/index.ts';
import { dyedCloth, dyeSplat } from '../../shapes/dye-cloth.ts';

type Params = 'clothWidth' | 'clothHeight' | 'swing' | 'spray' | 'droplets' | 'throwSpeed' | 'splatter' | 'wick' | 'drip';

const clamp = (v: number, a: number, b: number) => Math.min(b, Math.max(a, v));

export default defineEffect({
  id: 'liquid.dye-cloth-splatter',
  title: 'Dye splatter from cloth',
  category: 'liquid',
  use: 'Play on a hanging cloth soaked with dye when it is struck or snapped, flinging dye off the fabric onto the floor.',
  find: {
    en: ['red dye splattering from fabric', 'dye flung off wet cloth', 'struck wet cloth splashes dye', 'fabric squeeze splatter', 'dyed cloth shake drops'],
    zh: ['红染料从布上飞溅', '拍打湿布甩出染液', '布料溅出染液', '染布甩出颜料', '红染液飞溅'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration: 2.6,
  extent: 2.9,
  extentMax: 3.8,
  center: [0, 1.1],
  kind: 'spray',
  objects: ['cloth'],
  params: {
    clothWidth: { default: 0.86, min: 0.62, max: 1.18, about: 'Half-width of the hanging cloth in units.' },
    clothHeight: { default: 0.95, min: 0.68, max: 1.22, about: 'Half-height of the hanging cloth in units.' },
    swing: { default: 0.62, min: 0.2, max: 1, about: 'How hard the struck cloth ripples and sways.' },
    spray: { default: 850, min: 300, max: 2400, about: 'Number of fine dye mist droplets flung off the fabric.' },
    droplets: { default: 52, min: 16, max: 92, about: 'Number of large dye droplets flung off the fabric.' },
    throwSpeed: { default: 3.9, min: 2.2, max: 6.2, about: 'Speed of the flung dye in units per second.' },
    splatter: { default: 1.7, min: 1.15, max: 2.5, about: 'Half-size of the stain splattered on the floor.' },
    wick: { default: 0.78, min: 0.35, max: 1, about: 'How far the dye wicks up the cloth from the hem.' },
    drip: { default: 12, min: 4, max: 24, about: 'Number of dye runs and drips off the cloth.' },
  },
  variants: {
    crimson: {
      about: 'A heavy scarlet soak that wicks far up the cloth and leaves a broad deep stain on the floor.',
      colors: ['#e02a2a', '#7a1024', '#ff9a7a', '#ffe9dc'],
      params: { wick: 0.98, splatter: 2.05, throwSpeed: 3.1, droplets: 30, spray: 650, swing: 0.8 },
      speed: 0.9,
    },
    snap: {
      about: 'A violent snap flings a wide fast fan of fine spray and splatters the floor far out.',
      colors: ['#ff3b2f', '#8a1a0a', '#ffd05a', '#fff4e6'],
      params: { spray: 2200, droplets: 84, throwSpeed: 5.6, splatter: 2.4, swing: 1, wick: 0.55 },
      speed: 1.1,
    },
    smallRag: {
      about: 'A small damp rag gives a modest spatter of a few drops and a tight stain.',
      params: { clothWidth: 0.66, clothHeight: 0.74, splatter: 1.2, spray: 450, droplets: 22, throwSpeed: 2.6, wick: 0.5, drip: 6, swing: 0.4 },
      scale: 0.9,
    },
    inkWash: {
      about: 'A dark indigo wash creeps over the cloth while only a few slow heavy drops fall.',
      colors: ['#2b3a8a', '#101a46', '#7a9cff', '#e8eeff'],
      params: { wick: 1, splatter: 1.45, droplets: 18, spray: 380, throwSpeed: 2.4 },
      speed: 0.85,
    },
  },
  build(fx) {
    const { clothWidth, clothHeight, swing, spray, droplets, throwSpeed, splatter, wick, drip } = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const phase = fx.rand.range(0.5, 2.6);
    const gap = 0.09;
    const cy = gap + clothHeight;
    const widthF = clamp(clothWidth / 0.86, 0.72, 1.38);
    const sz = k * (0.75 + 0.25 * widthF);
    const ts = throwSpeed / 3.9;
    const runCount = clamp(Math.round(drip / 3), 1, 6);

    // 1. The hanging cloth itself: upright panel standing just above the floor, struck and wicking dye.
    const billow = keys([0, 0], [0.06, 0.72], [0.2, 1], [0.48, 0.34], [0.78, 0.15], [1, 0]);
    const flutter = (u: number) => 0.13 * Math.sin(9.0 * u + 1.0) * Math.max(0, 1 - 0.9 * u);
    const stain = keys([0, 0.08], [0.14, 0.52], [0.38, 0.9], [0.62, 1], [1, 1]);
    const runs = keys([0, 0], [0.24, 0], [0.72, 1], [1, 1]);
    fx.shape(dyedCloth, {
      name: 'cloth',
      pos: [0, cy],
      size: [clothWidth, clothHeight],
      dur: fx.duration,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: keys([0, 1], [0.88, 1], [0.96, 0]),
      glow: 0,
      p: {
        phase,
        billow: u => swing * (billow(u) + flutter(u)) * (calm ? 0.45 : 1),
        stain,
        blot: 0.42 + 0.06 * (clothWidth - 0.86),
        wick: u => wick * ease.outCubic(clamp((u - 0.03) / 0.55, 0, 1)),
        runs,
        runCount,
        weave: 0.72,
      },
    });

    // 2. Ragged dye stain spreading on the floor around the cloth's feet (space: 'ground').
    fx.shape(dyeSplat, {
      name: 'floorStain',
      space: 'ground',
      pos: [0, 0],
      size: splatter,
      dur: fx.duration,
      color: 'primary',
      color2: 'secondary',
      color3: 'accent',
      alpha: soft ? keys([0, 1], [0.82, 1], [0.98, 0]) : keys([0, 1], [0.9, 1], [0.96, 0]),
      glow: soft ? 0.2 : 0,
      p: {
        open: keys([0, 0.05], [0.04, 0.18], [0.15, 0.5], [0.38, 0.86], [0.62, 0.97], [0.8, 1], [1, 1]),
        lobes: 7,
        ragged: 1,
        dry: soft ? keys([0, 0], [0.85, 0], [1, 0.25]) : keys([0, 0], [0.86, 0], [0.95, 1], [1, 1]),
        sheen: 0.82,
      },
    });

    // 3. Fine dye mist flung off the fabric: one instanced field bursting in 3D from the cloth belly.
    fx.field({
      name: 'spray',
      sprite: 'mote',
      count: Math.round(spray * fx.intensity * (flat ? 0.5 : 1)),
      emit: flat ? 0.3 : 0.16,
      life: [0.4, 0.76],
      from3d: { shape: 'sphere', at: [0, cy, 0], r: 0.4 * widthF },
      speed: [0.8, 3.2 * ts],
      gravity: 4.5,
      drag: 1.8,
      dragZ: 1.3,
      flow: { strength: 0.12, z: 0.1, scale: 0.55 },
      size: [0.014 * sz, 0.032 * sz],
      sizeOver: fall(0.4),
      alphaOver: keys([0, 0], [0.05, 1], [0.6, 0.85], [1, 0]),
      color: ['accent', 'accent', 'accent', 'primary', 'secondary'],
      glow: 0.28,
    });

    // 4. Chunky flung dye droplets with real 3D depth off the cloth face.
    fx.sprites({
      name: 'droplets',
      sprite: 'drop',
      count: Math.max(1, Math.round(droplets * fx.intensity * (flat ? 0.6 : 1))),
      emit: flat ? 0.34 : 0.16,
      life: [0.46, 0.88],
      from: { shape: 'disc', at: [0, cy], r: 0.48 * widthF },
      flight: { from3d: { shape: 'sphere', at: [0, cy, 0], r: 0.42 * widthF }, tilt: 0.3, dragZ: 0.9 },
      dir: Math.PI / 2,
      spread: 2.2,
      speed: [1.5, 4.2 * ts],
      gravity: 8.5,
      drag: 1.25,
      size: [0.055 * sz, 0.115 * sz],
      aspect: [1.15, 1.7],
      rot: 'velocity',
      sizeOver: fall(0.5),
      alphaOver: keys([0, 0], [0.04, 1], [0.72, 0.9], [1, 0]),
      color: ['accent', 'accent', 'accent', 'primary', 'secondary'],
      glow: 0.14,
    });

    // 5. Heavy drips running off the soaked lower cloth and falling to the floor.
    fx.sprites({
      name: 'drips',
      sprite: 'drop',
      at: 0.42,
      count: Math.round(drip * fx.intensity),
      emit: 1.3,
      life: [0.38, 0.66],
      from: { shape: 'box', w: clothWidth * 1.5, h: clothHeight * 0.95, at: [0, gap + clothHeight * 1.1] },
      flight: { from3d: { shape: 'sphere', at: [0, cy, 0], r: 0.38 * widthF }, tilt: 0.12, dragZ: 0.9 },
      dir: -Math.PI / 2,
      spread: 0.9,
      speed: [0.18, 0.7],
      gravity: 9.5,
      drag: 0.8,
      size: [0.045 * sz, 0.082 * sz],
      aspect: [1.15, 1.5],
      rot: 'velocity',
      sizeOver: fall(0.5),
      alphaOver: keys([0, 0], [0.05, 1], [0.72, 0.85], [1, 0]),
      color: ['accent', 'accent', 'accent', 'primary', 'secondary'],
      glow: 0.08,
    });

    fx.sound('splash', { at: 0.02, pitch: 1.05, volume: 0.42 });
    fx.sound('drip', { at: 0.52, pitch: 1.12, volume: 0.24 });
    fx.sound('drip', { at: 1.12, pitch: 0.95, volume: 0.2 });
  },
});
