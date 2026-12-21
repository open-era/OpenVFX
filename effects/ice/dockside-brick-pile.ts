import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { dockDeck, dockPost, frostRing, iceBrick, iceGlint } from '../../shapes/dockside-brick-pile.ts';

type Params = 'bricks' | 'brickSize' | 'courses' | 'drop' | 'lean' | 'build' | 'frost' | 'mist' | 'planks';

const DURATION = 2.9;
const FALL = 0.3;
const LAND0 = 0.34;
const FADE0 = 2.42;
const FADE1 = 2.84;
const RING_DUR = 0.3;

interface Brick {
  x: number;
  base: number;
  z: number;
  row: number;
  land: number;
  tilt: number;
  spin: number;
  sway: number;
  chip: number;
  seed: number;
  face: Role;
}

/** Shared builder for the ordinary and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(6, Math.min(9, Math.round(p.bricks)));
  const rows = Math.max(3, Math.min(4, Math.round(p.courses)));
  const L = p.brickSize * k;
  const Hq = L * 0.66;
  const step = 1.02 * Hq;
  const sx = 1.44 * L * 1.03;
  const lean = p.lean;
  const buildSpan = p.build;
  const grav = Math.max(0, fx.look.gravity);
  const drop = p.drop * k * grav * (calm ? 0.16 : 1);

  // A settled heap: lower courses take more bricks, each row centred and alternate rows offset by half a brick.
  const weights: number[] = [];
  let total = 0;
  for (let r = 0; r < rows; r++) {
    const w = rows - r + 1.5;
    weights.push(w);
    total += w;
  }
  const rem = n - rows;
  const extras = weights.map((w) => Math.floor(rem * w / total));
  let left = rem - extras.reduce((a, b) => a + b, 0);
  for (let r = 0; r < rows && left > 0; r++, left--) extras[r] = (extras[r] ?? 0) + 1;

  const list: Brick[] = [];
  let order = 0;
  for (let r = 0; r < rows; r++) {
    const c = 1 + (extras[r] ?? 0);
    const shift = (r % 2 ? 0.5 : 0) * sx;
    const xs: number[] = [];
    for (let i = 0; i < c; i++) xs.push((i - (c - 1) / 2) * sx + shift);
    if (r % 2) xs.reverse();
    for (const x of xs) {
      const top = r === rows - 1 ? 1.45 : 1;
      list.push({
        x: x + fx.rand.range(-1, 1) * 0.10 * lean * sx,
        base: r * step + fx.rand.range(-1, 1) * 0.02 * Hq * lean,
        z: fx.rand.range(-0.12, 0.42) * (L / 0.56),
        row: r,
        land: 0,
        tilt: fx.rand.range(-1, 1) * 0.15 * lean * top,
        spin: fx.rand.range(-1, 1) * (0.12 + 0.5 * lean),
        sway: fx.rand.range(-1, 1) * 0.09 * L * (0.4 + lean),
        chip: fx.rand.range(0.06, 0.86),
        seed: fx.rand.next() * 17,
        face: 'accent',
      });
      order++;
    }
  }
  const meanX = list.reduce((s, b) => s + b.x, 0) / list.length;
  list.forEach((b, i) => {
    b.x -= meanX;
    b.land = LAND0 + buildSpan * (i / (list.length - 1));
  });
  const reach = list.reduce((m, b) => Math.max(m, Math.abs(b.x + b.z * 0.34)), 0);
  const edge = reach + 0.85 * L;
  const deckHalfW = Math.max(1.55 * k, edge + 0.18 * k);
  const deckHalfD = 0.56;
  const halfDq = deckHalfD / 0.86;
  const halfWq = deckHalfW / 0.94;
  const out = (tt: number): number => 1 - ease.inCubic(clamp01((tt - FADE0) / (FADE1 - FADE0)));
  const mat = (tt: number): number => ease.outCubic(clamp01((tt - 0.2) / buildSpan));

  // The timber dock lies flat on the ground plane; the frost mat spreads under the pile as it grows.
  fx.shape(dockDeck, {
    name: 'dock',
    space: 'ground',
    size: [u => halfWq * out(u * DURATION), u => halfDq * out(u * DURATION)],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.02,
    p: { planks: Math.round(p.planks), frost: 0.6, spread: u => mat(u * DURATION), seed: fx.rand.next() },
  });

  // Corner pilings stand in the ground as 3D columns; the ordinary dockPost shape draws them on Canvas 2D.
  const postH = 1.3 * k;
  const postX = deckHalfW - 0.36 * k;
  const away = 0.4;
  const postBase = 0.26;
  fx.mesh({
    name: 'dock',
    geometry: 'column',
    count: 2,
    radius: postX,
    pos: [0, away, 0],
    size: u => postH * out(u * DURATION),
    variation: 0,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    rim: 0.45,
    emissive: 0.08,
    fallback: {
      shape: dockPost,
      spec: {
        at: 0,
        dur: DURATION,
        pos: u => [postX, postBase + 0.5625 * postH * out(u * DURATION)],
        size: [u => 0.5 * k * out(u * DURATION), u => 0.625 * postH * out(u * DURATION)],
        color: 'secondary',
        color2: 'primary',
        color3: 'core',
        glow: 0.05,
        p: { cap: 1, grain: 0.5, seed: fx.rand.next() },
      },
    },
  });

  // A cracked frost ring spreads over the deck where each brick lands.
  const ringR = Math.max(1.2, L * 1.9) * k;
  const ringSize = keys([0, 0.18], [0.32, 1], [0.68, 1], [1, 0]);
  for (let i = 0; i < list.length; i++) {
    const b = list[i]!;
    const show = (!calm || i === list.length - 1) && (i % 2 === 0 || i === list.length - 1);
    if (show) {
      fx.shape(frostRing, {
        name: 'frost',
        space: 'ground',
        at: b.land,
        dur: RING_DUR,
        pos: [b.x + b.z * 0.34, 0.03],
        size: u => ringR * ringSize(u),
        color: 'accent',
        color2: 'secondary',
        color3: 'core',
        glow: 0.25,
        p: { breaks: 0.45, seed: b.seed * 0.37, width: 0.55 },
      });
    }
  }

  // The bricks stack in 3D (x, height, depth), drawn far to near and bottom course to top.
  const draw = [...list].sort((a, b) => (a.row - b.row) || (b.z - a.z));
  for (const b of draw) {
    const at = Math.max(0, b.land - FALL);
    const dur = DURATION - at;
    const bx = b.x + b.z * 0.34;
    const by = b.base + b.z * 0.17;
    const grow = (tt: number): number => 0.72 + 0.28 * ease.outCubic(clamp01((tt - at) / 0.1));
    const squash = (tt: number): number => Math.max(0, Math.sin(Math.PI * clamp01((tt - at - FALL) / 0.16)));
    fx.shape(iceBrick, {
      name: 'bricks',
      at,
      dur,
      pos: (u): [number, number] => {
        const tt = at + u * dur;
        const e = out(tt);
        const q = clamp01((tt - at) / FALL);
        return [(bx + b.sway * (1 - q) * (1 - q)) * e, (by + drop * (1 - q * q)) * e];
      },
      rot: (u) => {
        const q = clamp01(u * dur / FALL);
        return b.tilt + b.spin * (1 - q) * (1 - q);
      },
      size: [
        (u) => {
          const tt = at + u * dur;
          return L * out(tt) * grow(tt) * (1 + 0.07 * squash(tt));
        },
        (u) => {
          const tt = at + u * dur;
          return Hq * out(tt) * grow(tt) * (1 - 0.11 * squash(tt));
        },
      ],
      color: b.face,
      color2: 'secondary',
      color3: 'core',
      glow: 0.08,
      p: {
        bevel: 0.036,
        chip: b.chip,
        facet: 0.65,
        rind: 0.55,
        seed: b.seed,
        sheen: (u) => {
          const tt = at + u * dur;
          return -1.6 + 2.9 * clamp01((tt - b.land) / 0.34);
        },
      },
    });
  }

  // Snow flecks and frost dust kicked off the growing pile in three dimensions.
  const baseX = Math.max(0.9, reach + 0.25 * L);
  fx.field({
    name: 'snow',
    sprite: 'mote',
    count: Math.max(1, Math.round(p.frost * fx.intensity)),
    at: 0.28,
    emit: buildSpan * 0.92,
    from3d: { shape: 'box', at: [0, 0.26 * k, 0.12 * k], w: baseX * 1.6, h: 0.42 * k, d: 0.55 * k },
    dir: Math.PI / 2,
    spread: 2.9,
    speed: [0.45 * k, 1.9 * k],
    life: [0.3, 0.55],
    gravity: 5.6,
    drag: 2.1,
    size: [0.035 * k, 0.085 * k],
    sizeOver: u => 1 - u * u,
    aspect: [1, 1.5],
    spin: [-4, 4],
    color: ['core', 'core', 'primary'],
    glow: 0.35,
  });

  // Cold mist curls off the blocks from a 3D box around the pile.
  const flat = fx.look.solid > 0;
  fx.field({
    name: 'mist',
    sprite: flat ? 'mote' : 'puff',
    count: Math.max(1, Math.round(p.mist * fx.intensity)),
    at: 0.24,
    emit: buildSpan * 0.8,
    from3d: { shape: 'box', at: [0, 0.42 * k, 0.2 * k], w: Math.max(1.4 * k, (reach + L) * 1.9), h: 0.75 * k, d: 0.7 * k },
    dir: Math.PI / 2,
    spread: 1.6,
    speed: [0.25 * k, 0.8 * k],
    life: [0.5, 0.85],
    gravity: -0.45,
    drag: 1.3,
    size: [0.11 * k, 0.22 * k],
    sizeOver: keys([0, 0.4], [0.32, 1], [1, 1.5]),
    alphaOver: keys([0, 0], [0.2, 0.55], [0.62, 0.4], [1, 0]),
    color: ['core', 'core', 'primary'],
    glow: 0.2,
  });

  // Each landing thuds onto the deck; the crown sets the pile and throws a chime and glints.
  list.forEach((b, i) => {
    fx.sound('hit', { at: b.land, pitch: 0.62 + b.row * 0.08 + (b.seed % 1) * 0.1, volume: 0.2 + 0.025 * b.row });
    fx.feel({ at: b.land, shake: i === list.length - 1 ? 0.11 : 0.03 });
  });
  const crown = list[list.length - 1]!;
  const glintAt = Math.min(crown.land + 0.06, 2.34);
  fx.sound('sparkle', { at: glintAt + 0.02, pitch: 1.1, volume: 0.2 });
  fx.signal('stacked', crown.land);
  const glintPos: [number, number][] = [
    [0, 0.12 * L],
    [-0.4 * L, 0.02],
  ];
  const glintSize = [0.62, 0.4];
  const glintDur = [0.36, 0.3];
  const glintGap = [0, 0.16];
  for (let i = 0; i < glintPos.length; i++) {
    const [dx, dy] = glintPos[i]!;
    const at = glintAt + glintGap[i]!;
    const dur = glintDur[i]!;
    const gs = glintSize[i]! * L;
    const px = crown.x + crown.z * 0.34 + dx;
    const py = crown.base + crown.z * 0.17 + 1.12 * Hq + dy;
    fx.shape(iceGlint, {
      name: 'glints',
      at,
      dur,
      pos: (u): [number, number] => {
        const e = out(at + u * dur);
        return [px * e, py * e];
      },
      size: keys([0, 0], [0.34, gs], [1, 0]),
      color: 'core',
      color2: 'accent',
      color3: 'primary',
      glow: 0.5,
    });
  }
}

export default defineEffect({
  id: 'ice.dockside-brick-pile',
  title: 'Ice bricks piling on a dockside',
  category: 'ice',
  use: 'Place at the centre of a timber dock when cut ice blocks are dropped and stack into a frosty pile.',
  find: {
    en: ['ice bricks piling up dockside', 'ice blocks stacked on a dock', 'frozen bricks piling on a pier', 'wharf ice block pile', 'cargo of ice bricks stacking'],
    zh: ['码头冰砖堆叠', '冰砖堆在码头上', '码头堆冰块', '冰块越堆越高', '冰砖垒成堆'],
  },
  events: ['spawn', 'spell.cast'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.85],
  extent: 2.1,
  extentMax: 3.0,
  elemental: true,
  kind: 'debris',
  objects: ['dock'],
  params: {
    bricks: { default: 7, min: 6, max: 8, about: 'Intact ice bricks stacked into the pile.' },
    brickSize: { default: 0.58, min: 0.48, max: 0.68, about: 'Half-length of one ice brick along the dock.' },
    courses: { default: 4, min: 3, max: 4, about: 'Number of courses from the deck up to the crown.' },
    drop: { default: 0.9, min: 0.35, max: 1.5, about: 'Height each brick falls before it lands in the pile.' },
    lean: { default: 0.18, min: 0, max: 0.35, about: 'How askew the bricks sit and tumble as they stack.' },
    build: { default: 1.5, min: 0.95, max: 1.95, about: 'Seconds from the first landing to the crown landing.' },
    frost: { default: 16, min: 5, max: 28, about: 'Snow flecks and frost dust kicked off the pile.' },
    mist: { default: 9, min: 4, max: 16, about: 'Cold mist puffs curling off the blocks.' },
    planks: { default: 9, min: 6, max: 14, about: 'Number of timber planks across the dock deck.' },
  },
  variants: {
    freight: {
      about: 'A heavy cargo of larger blocks stacks taller and lands harder.',
      params: { bricks: 8, brickSize: 0.66, courses: 4, drop: 1.2, lean: 0.14, build: 1.72, frost: 26, mist: 12, planks: 11 },
    },
    flurry: {
      about: 'A quick light stack goes up in a flurry of snow and cold mist.',
      speed: 1.3,
      params: { bricks: 6, brickSize: 0.5, courses: 3, drop: 0.5, lean: 0.24, build: 0.98, frost: 28, mist: 16, planks: 8 },
    },
    moonlit: {
      about: 'Deep blue and warm lantern-gold bricks stack on a shadowed night dock.',
      colors: ['#9fe4ff', '#2c4a8f', '#ffd88a'],
      glow: 0.18,
      params: { bricks: 8, brickSize: 0.62, courses: 4, lean: 0.26, build: 1.8, mist: 14, frost: 20 },
    },
    slabs: {
      about: 'A few huge slabs lean askew on a broad dock.',
      params: { bricks: 6, brickSize: 0.68, courses: 3, drop: 0.75, lean: 0.34, build: 1.3, frost: 11, mist: 6, planks: 14 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
