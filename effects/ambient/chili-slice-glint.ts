import { defineEffect, keys, TAU } from '../../core/index.ts';
import { chiliSlice } from '../../shapes/chili-slice.ts';

const period = 4;
const shrink = (u: number) => Math.max(0, 1 - u * 1.45) ** 2;
const close = { size: shrink };

const keysOfParams = ['slices', 'size', 'spread', 'tumble', 'turn', 'rock', 'drift', 'shine', 'seeds', 'glints'] as const;
type P = (typeof keysOfParams)[number];

interface SliceDef {
  bx: number;
  by: number;
  sx: number;
  sy: number;
  px: number;
  py: number;
  r: number;
  rot0: number;
  rockPhase: number;
  theta0: number;
  thetaSign: number;
  sheen0: number;
  sheenSign: number;
  sheenTurns: number;
  open: number;
  thick: number;
  wobble: number;
  tone: number;
}

export default defineEffect({
  id: 'ambient.chili-slice-glint',
  title: 'Floating chili slices catching light',
  category: 'ambient',
  use: 'Place in a warm shaft of light above food, a market stall or a hearth to suspend glossy chili slices, loose seeds and glints in still air.',
  find: {
    en: ['floating chili slices catching light', 'chili rings glinting in sunbeam', 'sliced peppers floating', 'red pepper slices and seeds drifting', 'glossy chili slices suspended'],
    zh: ['漂浮的辣椒圈反光', '悬浮辣椒片', '辣椒切片闪烁', '辣椒圈与辣椒籽漂浮'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: period,
  release: 0.65,
  extent: 2.55,
  extentMax: 3.65,
  kind: 'motes',
  objects: [],
  elemental: true,
  params: {
    slices: { default: 6, min: 2, max: 10, about: 'Number of chili slices hanging in the air.' },
    size: { default: 0.52, min: 0.36, max: 0.68, about: 'Half-size of a chili slice in units.' },
    spread: { default: 1.5, min: 1, max: 2.1, about: 'Reach of the suspended cloud in units.' },
    tumble: { default: 0.85, min: 0.25, max: 1, about: 'How far each slice flattens toward edge-on as it tumbles.' },
    turn: { default: 1, min: 0, max: 2, about: 'End-over-end turns per loop, rounded to whole turns; 0 rocks gently without a full turn.' },
    rock: { default: 0.34, min: 0.05, max: 0.55, about: 'In-plane rocking of each slice in radians.' },
    drift: { default: 0.16, min: 0.04, max: 0.32, about: 'Distance each slice sways in the air in units.' },
    shine: { default: 1, min: 0.45, max: 1.4, about: 'Brilliance of the glossy rim streak and the loose glints.' },
    seeds: { default: 34, min: 8, max: 64, about: 'Loose chili seeds suspended around the slices.' },
    glints: { default: 24, min: 6, max: 44, about: 'Tiny points of light twinkling through the cloud.' },
  },
  variants: {
    tinyFlakes: { about: 'A crowded drift of small chili slices and many loose seeds.', params: { slices: 9, size: 0.4, spread: 1.85, seeds: 54, tumble: 0.66 }, speed: 1.12 },
    amberGlow: { about: 'Deep orange slices catching a strong low amber light.', colors: ['#ff8a3c', '#8f2f16', '#ffd27a', '#fff4d8'], params: { shine: 1.3, glints: 34 }, speed: 0.86 },
    stillAir: { about: 'Slices hanging almost motionless in still warm air.', params: { drift: 0.05, turn: 0, rock: 0.06, glints: 14 }, speed: 0.7 },
  },
  build(fx) {
    const { slices, size, spread, tumble, turn, rock, drift, shine, seeds, glints } = fx.p as Record<P, number>;
    const calm = fx.reduced ? 0.45 : 1;
    const n = Math.min(12, Math.max(1, Math.round(slices * fx.intensity)));
    const turnTurns = Math.max(0, Math.round(turn));
    const swayAmt = drift * calm;
    const k = Math.sqrt(fx.intensity);
    const golden = 2.399963229728653;
    const az0 = fx.rand.angle();

    // Each slice hangs at its own place in the cloud, swaying, rocking and tumbling end over end.
    const defs: SliceDef[] = [];
    for (let i = 0; i < n; i++) {
      const ang = az0 + i * golden + fx.rand.range(-0.14, 0.14);
      const rad = spread * Math.sqrt((i + 0.5) / n) * fx.rand.range(0.88, 1.02);
      const bx = rad * Math.cos(ang) * 0.96;
      const by = rad * Math.sin(ang) * 0.78;
      defs.push({
        bx, by,
        sx: swayAmt * fx.rand.range(0.62, 1),
        sy: swayAmt * fx.rand.range(0.5, 0.9),
        px: fx.rand.angle(), py: fx.rand.angle(),
        r: size * fx.rand.range(0.8, 1.16) * k,
        rot0: fx.rand.range(-0.7, 0.7),
        rockPhase: fx.rand.angle(),
        theta0: fx.rand.range(0, TAU),
        thetaSign: fx.rand.sign(),
        sheen0: fx.rand.angle(),
        sheenSign: fx.rand.sign(),
        sheenTurns: 1 + (fx.rand.next() < 0.35 ? 1 : 0),
        open: fx.rand.range(0.46, 0.6),
        thick: fx.rand.range(0.1, 0.16),
        wobble: fx.rand.range(0.25, 0.8),
        tone: fx.rand.next(),
      });
    }

    for (let i = 0; i < defs.length; i++) {
      const d = defs[i]!;
      const theta = (u: number) => d.theta0 + d.thetaSign * (turnTurns * TAU * u + (calm * 0.18 * Math.sin(TAU * u + d.rockPhase)));
      const face = (u: number) => Math.abs(Math.cos(theta(u)));
      fx.shape(chiliSlice, {
        name: 'chiliFlakes',
        dur: period,
        pos: u => [d.bx + d.sx * Math.sin(TAU * u + d.px), d.by + d.sy * Math.cos(TAU * u + d.py)],
        rot: u => d.rot0 + rock * calm * Math.sin(TAU * u + d.rockPhase),
        size: [
          u => d.r * (0.86 + 0.14 * face(u)),
          u => d.r * Math.max(0.26, 1 - 0.9 * tumble * (1 - face(u))),
        ],
        close,
        color: 'primary', color2: 'accent', color3: 'core', glow: 0.28,
        p: {
          sheen: u => d.sheen0 + d.sheenSign * d.sheenTurns * TAU * u,
          gloss: u => shine * (0.35 + 0.65 * face(u)) * (fx.reduced ? 0.75 : 1),
          seeds: 1,
          open: d.open,
          thick: d.thick,
          wobble: d.wobble,
        },
      });
    }

    fx.sprites({
      name: 'seeds',
      sprite: 'mote',
      rate: seeds * 1.3 * fx.intensity,
      life: [0.5, 1],
      from: { shape: 'disc', r: spread * 0.84 },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: spread * 0.84 }, tilt: 0.5, dragZ: 1.4, flowZ: 0.12 },
      speed: [0.04, 0.2],
      gravity: -0.08,
      drag: 1.4,
      size: [0.042, 0.088],
      aspect: [1.05, 1.5],
      sizeOver: keys([0, 0], [0.16, 1], [0.8, 1], [1, 0]),
      spin: [-1.3, 1.3],
      close: { size: shrink },
      color: ['core', 'accent', 'primary'],
      glow: 0.35,
    });

    fx.sprites({
      name: 'glints',
      sprite: 'flare',
      rate: glints * 1.3 * fx.intensity,
      life: [0.5, 1],
      from: { shape: 'disc', r: spread * 0.94 },
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: spread * 0.94 }, tilt: 0.55, dragZ: 1.1, flowZ: 0.1 },
      speed: [0.03, 0.12],
      gravity: -0.04,
      drag: 1.1,
      size: [0.045 * shine, 0.11 * shine],
      aspect: [1.1, 1.9],
      sizeOver: keys([0, 0], [0.16, 1], [0.4, 0.22], [0.62, 0.9], [0.84, 0.18], [1, 0]),
      spin: [-2.2, 2.2],
      close: { size: shrink },
      color: ['core', 'accent', 'primary'],
      glow: 0.9,
    });

    fx.sound('sparkle', { volume: 0.16, pitch: 1.14 });
  },
});
