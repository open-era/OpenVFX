import { defineEffect, keys } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { stripeTiles } from '../../shapes/stripe-tiles.ts';

type P = 'columns' | 'stripes' | 'tile' | 'gap' | 'jitter' | 'pop' | 'fall' | 'spin' | 'depth' | 'chips' | 'flash';

export default defineEffect({
  id: 'destruction.stripes-into-tiles',
  title: 'Stripes breaking into square tiles',
  category: 'destruction',
  use: 'Play on a striped panel, sign or barrier as its stripes crack into square tiles that pop out, tumble and fall away.',
  find: {
    en: ['stripes breaking into square tiles', 'striped panel shattering into tiles', 'stripes splitting into squares', 'tiles breaking off stripes', 'striped barrier crumbling into blocks', 'colour stripes breaking apart'],
    zh: ['条纹裂成方块', '条纹碎成瓷砖', '条纹变成方形砖块', '彩条破裂成方块', '条纹分解成方块', '斑马线条纹碎裂'],
  },
  events: ['break.wood', 'break.glass', 'break.stone', 'hit.heavy'],
  timing: 'once',
  duration: 1.6,
  center: [0, -0.55],
  extent: 3,
  extentMax: 4.2,
  kind: 'debris',
  objects: [],
  params: {
    columns: { default: 7, min: 4, max: 8, about: 'Number of square tile columns across the panel, rounded to a whole number.' },
    stripes: { default: 5, min: 3, max: 6, about: 'Number of horizontal stripe rows, rounded to a whole number.' },
    tile: { default: 0.22, min: 0.15, max: 0.28, about: 'Half side of one square tile in units; the tile count and this set the panel size.' },
    gap: { default: 0.26, min: 0.08, max: 0.5, about: 'Space that opens between tiles as they break, as a share of a tile.' },
    jitter: { default: 0.4, min: 0, max: 1, about: 'Tilt and shuffle of each square tile as it breaks; 0 keeps a neat grid.' },
    pop: { default: 1, min: 0.3, max: 1.4, about: 'How hard the loose tiles and chips are thrown up and out of the panel.' },
    fall: { default: 4, min: 1.8, max: 5.5, about: 'Downward pull on the loose tiles and chips, in units per second squared.' },
    spin: { default: 1, min: 0.2, max: 2.4, about: 'How fast the loose tiles tumble as they fall.' },
    depth: { default: 0.5, min: 0, max: 1, about: 'How far the tiles fan out toward and away from the camera in 3D; 0 keeps them in the panel plane.' },
    chips: { default: 18, min: 4, max: 40, about: 'Number of little chips that fly off the breaking stripes.' },
    flash: { default: 0.7, min: 0, max: 1.2, about: 'Brightness of the glow where the stripes break; 0 for none.' },
  },
  variants: {
    narrow: {
      about: 'A tall, tight strip of narrow stripes snaps into slim columns of tiles that fall straight down.',
      params: { columns: 4, stripes: 6, tile: 0.19, gap: 0.32, pop: 0.7, fall: 5, depth: 0.35, jitter: 0.3 },
    },
    confetti: {
      about: 'A wide sheet of tiny square tiles flips high in a bright confetti burst that drifts down slowly.',
      params: { columns: 8, stripes: 6, tile: 0.15, gap: 0.4, jitter: 1, pop: 1.4, fall: 2.2, spin: 2.2, depth: 0.8, chips: 34 },
    },
    heavy: {
      about: 'A broad panel of thick stripes breaks into a few big heavy blocks that drop hard.',
      params: { columns: 5, stripes: 3, tile: 0.28, gap: 0.18, jitter: 0.2, pop: 0.45, fall: 5.5, spin: 0.6, depth: 0.2, chips: 8 },
    },
    slow: {
      about: 'A slow-motion break where the tiles hang and tumble lazily before settling.',
      speed: 0.55,
      params: { pop: 0.75, fall: 1.8, spin: 0.5, depth: 0.7 },
    },
  },
  build(fx) {
    const { columns, stripes, tile, gap, jitter, pop, fall, spin, depth, chips, flash } = fx.p as Record<P, number>;
    const cols = Math.max(1, Math.round(columns));
    const rows = Math.max(1, Math.round(stripes));
    const k = Math.sqrt(fx.intensity);
    const s = tile * k;
    const W = cols * s;
    const H = rows * s;
    const soft = fx.look.edge > 0.2;
    const seedF = fx.rand.range(0.13, 0.87);
    const dur = fx.duration;

    // 1. A quick starburst where the break starts, behind the panel.
    fx.shape(burst, {
      name: 'flash', at: 0.12, dur: 0.28, size: u => W * (0.36 + 0.38 * (1 - (1 - u) ** 3)),
      color: 'core', color2: 'primary',
      alpha: u => flash * keys([0, 0.9], [0.12, 0.9], [0.4, 0.5], [1, 0])(u),
      glow: 0.85, p: { radius: 0.82, spikes: 14, sharp: 3.2, inner: 0.05, jitter: 0.5 },
    });

    // 2. The striped panel itself: horizontal stripes that a break front sweeps into separate square tiles.
    fx.shape(stripeTiles, {
      name: 'stripes', dur, size: [W, H],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: soft ? 0.15 : 0.06,
      alpha: keys([0, 1], [0.74, 1], [0.88, 0], [1, 0]),
      p: {
        cols, rows,
        front: keys([0, 0], [0.10, 0], [0.36, 1], [1, 1]),
        soft: 0.8, gap, jitter,
        life: keys([0, 1], [0.46, 1], [0.72, 0], [1, 0]),
        bevel: 0.75, seed: seedF,
      },
    });

    // 3. The broken tiles lift off the panel in 3D, tumble and fall under gravity.
    fx.field({
      name: 'tiles', sprite: 'square',
      at: 0.18, emit: 0.3,
      count: Math.max(2, Math.round(cols * rows * fx.intensity)),
      from3d: { shape: 'box', at: [0, 0, 0], w: W * 1.9, h: H * 1.9, d: 0.08 + 0.26 * depth },
      tilt: 0.12 + 0.5 * depth,
      speed: [0.7 * pop * k, 2.2 * pop * k],
      life: [0.78, 1.08],
      gravity: fall, gravityZ: -(0.4 + 1.2 * depth),
      drag: 0.5, dragZ: 1.1,
      size: [s * 0.62, s * 0.84],
      sizeOver: keys([0, 0.5], [0.06, 1], [0.8, 0.95], [1, 0.3]),
      alphaOver: keys([0, 0], [0.05, 1], [0.75, 1], [1, 0]),
      rot: [-0.12, 0.12], spin: [-2.4 * spin, 2.4 * spin],
      color: ['primary', 'accent', 'secondary'], glow: soft ? 0.32 : 0.14,
    });

    // 4. Little chips of the stripe paint flick off the breaking panel.
    fx.sprites({
      name: 'chips', sprite: 'shard',
      at: 0.16, emit: 0.24,
      count: Math.max(2, Math.round(chips * fx.intensity)),
      from: { shape: 'box', w: W * 1.7, h: H * 1.7 },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: Math.max(W, H) * 0.62 }, tilt: 0.14 + 0.4 * depth, dragZ: 1.3 },
      dir: Math.PI / 2, spread: 2.4, speed: [0.7 * pop * k, 2.4 * pop * k],
      life: [0.42, 0.85], gravity: fall * 0.95, drag: 1.0,
      size: [s * 0.26, s * 0.46], aspect: [1.5, 2.8], spin: [-5 * spin, 5 * spin],
      sizeOver: keys([0, 0.5], [0.08, 1], [0.7, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.06, 1], [0.68, 1], [1, 0]),
      color: ['accent', 'primary', 'core'], glow: soft ? 0.85 : 0.3,
    });

    fx.feel({ at: 0.14, shake: 0.16 * pop, zoom: 0.025 });
    fx.sound('hit', { at: 0.14, volume: 0.45, pitch: 1.1 });
    fx.sound('click', { at: 0.3, volume: 0.3, pitch: 0.85 });
    fx.sound('sparkle', { at: 0.22, volume: 0.16, pitch: 1.35 });
  },
});
