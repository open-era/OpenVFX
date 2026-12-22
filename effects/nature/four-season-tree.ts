import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Role } from '../../core/index.ts';
import { seasonBed } from '../../shapes/season-bed.ts';

const DURATION = 8;

const frac = (x: number): number => x - Math.floor(x);

/** Scale of a leaf over its own staggered year: buds open in early spring, hold until late autumn, then bare. */
const crownScale = (pk: number): number =>
  ease.outCubic(clamp01(pk / 0.13)) * ease.smooth(clamp01((0.82 - pk) / 0.15));

/** Spring, summer, autumn and winter roles for each of the three leaf colour groups. */
const CROWN_ROLES: readonly (readonly [Role, Role, Role, Role])[] = [
  ['accent', 'primary', 'gold', 'core'],
  ['accent', 'secondary', 'secondary', 'core'],
  ['core', 'accent', 'accent', 'accent'],
];

interface CrownLeaf {
  x: number;
  y: number;
  z: number;
  size: number;
  rot: number;
  aspect: number;
  phase: number;
  group: number;
}

interface CrownState {
  leaves: CrownLeaf[];
}

export default defineEffect({
  id: 'nature.four-season-tree',
  title: 'Tree cycling through four seasons',
  category: 'nature',
  use: 'Place a tree at ground level as a living scene piece whose crown and ground turn from spring blossom through summer green, autumn fall and winter snow.',
  find: {
    en: ['tree cycling through four seasons', 'season changing tree', 'tree through spring summer autumn winter', 'four seasons tree', 'seasonal tree foliage cycle', 'blossom to snow tree'],
    zh: ['四季树', '树木经历春夏秋冬', '四季变化的树', '树循环四季', '春花秋叶冬雪之树'],
  },
  events: ['ambient.dust'],
  kind: 'motes',
  objects: ['trunk', 'crown'],
  timing: 'loop',
  duration: DURATION,
  release: 0.7,
  center: [0, 1.08],
  extent: 2.55,
  extentMax: 3.25,
  params: {
    height: { default: 3.3, min: 2.7, max: 3.9, about: 'Height of the tree above the ground.' },
    canopy: { default: 1, min: 0.78, max: 1.24, about: 'Spread of the crown relative to the trunk.' },
    clumps: { default: 170, min: 100, max: 230, about: 'Leaf clusters that make up the crown.' },
    petals: { default: 34, min: 8, max: 44, about: 'Blossom petals shed in spring.' },
    pollen: { default: 14, min: 4, max: 22, about: 'Pollen motes rising in summer.' },
    leaves: { default: 36, min: 8, max: 48, about: 'Leaves shed in autumn.' },
    snow: { default: 46, min: 12, max: 70, about: 'Snowflakes falling in winter.' },
    fall: { default: 1, min: 0.65, max: 1.3, about: 'Descent speed of falling petals, leaves and snow.' },
    breeze: { default: 0.04, min: 0.012, max: 0.08, about: 'Rustle of the crown and side drift of falling leaves.' },
  },
  variants: {
    fourSeasons: {
      about: 'A bright maple that turns from pink blossom to deep leaf green, amber gold and frost white.',
      colors: { primary: '#3f9b5e', secondary: '#1f5e3d', accent: '#ff9ec4', core: '#fff2f7', gold: '#ffb347' },
      params: { canopy: 1.08, petals: 30, leaves: 30, snow: 36 },
    },
    harvest: {
      about: 'A broad amber autumn tree that drops heavy leaf fall over a golden ground.',
      colors: { primary: '#c9701f', secondary: '#7a3410', accent: '#f0a53a', core: '#ffe9a8', gold: '#ffb02e' },
      params: { height: 3.6, canopy: 1.18, leaves: 42, petals: 12, breeze: 0.062 },
    },
    frost: {
      about: 'A pale frost tree with heavy snow and few petals, cool and slow.',
      colors: { primary: '#7db6e8', secondary: '#3c5f9c', accent: '#bfe4ff', core: '#ffffff', gold: '#d8ecff' },
      speed: 0.85,
      params: { canopy: 0.88, height: 3.05, snow: 58, petals: 10, pollen: 5, breeze: 0.022 },
    },
    orchard: {
      about: 'A compact orchard tree with a dense crown and modest seasonal shed.',
      scale: 0.84,
      params: { height: 2.95, canopy: 0.92, clumps: 128, petals: 16, leaves: 16, snow: 22 },
    },
  },
  build(fx) {
    const { height, canopy, clumps, petals, pollen, leaves, snow, fall, breeze } = fx.p as Record<
      'height' | 'canopy' | 'clumps' | 'petals' | 'pollen' | 'leaves' | 'snow' | 'fall' | 'breeze', number>;
    const k = Math.sqrt(fx.intensity);
    const H = height * k;
    const s = H / 3.3;
    const trunkH = 0.46 * H;
    const crownY = 0.64 * H;
    const crownR = 0.335 * H * canopy;
    const turn = fx.rand.angle();
    const clear = { size: keys([0, 1], [0.5, 1], [0.9, 0]) };

    // The trunk and its boughs are solid, standing on the floor at the effect origin.
    fx.mesh({
      name: 'trunk',
      geometry: {
        kind: 'lathe',
        segments: 12,
        profile: [
          [0.19, 0], [0.135, 0.09], [0.11, 0.34], [0.095, 0.64], [0.084, 0.84], [0.06, 1],
        ],
      },
      size: trunkH,
      pos: [0, 0, 0],
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      rim: 0.55,
      emissive: 0.12,
      fallback: 'none',
      close: clear,
    });
    fx.mesh({
      name: 'trunk',
      geometry: {
        kind: 'extrude',
        outline: [
          [-0.07, 0], [0.07, 0], [0.10, 0.25], [0.23, 0.52], [0.39, 0.74], [0.59, 0.88],
          [0.65, 0.97], [0.56, 0.95], [0.38, 0.84], [0.18, 0.64], [0.02, 0.38], [-0.08, 0.14],
        ],
        depth: 0.13,
        bevel: 0.02,
      },
      size: 1.02 * s,
      count: 6,
      pos: [0, 0, trunkH * 0.88],
      rot: turn,
      variation: 0.28,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      rim: 0.55,
      emissive: 0.1,
      fallback: 'none',
      close: clear,
    });
    fx.mesh({
      name: 'trunk',
      geometry: {
        kind: 'extrude',
        outline: [
          [-0.05, 0], [0.05, 0], [0.08, 0.22], [0.17, 0.48], [0.29, 0.72], [0.43, 0.9],
          [0.48, 0.98], [0.41, 0.95], [0.27, 0.8], [0.11, 0.58], [0, 0.32], [-0.07, 0.12],
        ],
        depth: 0.09,
        bevel: 0.015,
      },
      size: 0.82 * s,
      count: 5,
      pos: [0, 0, trunkH * 0.78],
      rot: turn + 0.7,
      variation: 0.32,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      rim: 0.55,
      emissive: 0.1,
      fallback: 'none',
      close: clear,
    });

    // The ground under the tree carries its own year: blossom litter, summer shade, autumn leaves, then snow.
    fx.shape(seasonBed, {
      name: 'ground',
      space: 'ground',
      size: 0.98 * crownR,
      color: 'accent',
      color2: 'secondary',
      color3: 'core',
      p: { petal: 1, grain: 1 },
      glow: 0,
      close: clear,
    });

    // The attached crown: spatial leaf marks on a 3D shell at the top of the trunk, swaying with the breeze and
    // changing role with the season. Drawn in a sim so the canopy stays anchored to the tree under wind and lift.
    const crownCount = Math.max(8, Math.round(clumps * fx.intensity));
    fx.sim<CrownState>({
      name: 'crown',
      init(rng) {
        const list: CrownLeaf[] = [];
        for (let i = 0; i < crownCount; i++) {
          const dir = rng.angle();
          const elev = Math.asin(rng.range(-1, 1));
          const rad = Math.cbrt(rng.next()) * crownR * 0.86;
          const ce = Math.cos(elev);
          const roll = rng.next();
          const group = roll < 0.62 ? 0 : roll < 0.92 ? 1 : 2;
          list.push({
            x: Math.cos(dir) * ce * rad,
            y: Math.sin(elev) * rad * 0.86,
            z: Math.sin(dir) * ce * rad,
            size: crownR * rng.range(0.13, 0.235),
            rot: rng.range(-Math.PI, Math.PI),
            aspect: rng.range(1.05, 1.55),
            phase: rng.next(),
            group,
          });
        }
        return { leaves: list };
      },
      step() {},
      draw(state, pen, t, io) {
        if (!(io.density > 0)) return;
        const p = frac(t / DURATION);
        const wave = TAU * 2 * p;
        const used = Math.min(state.leaves.length, Math.max(1, Math.round(state.leaves.length * io.density)));
        for (let i = 0; i < used; i++) {
          const leaf = state.leaves[i]!;
          const pk = frac(p - (leaf.phase - 0.5) * 0.14);
          const grow = crownScale(pk);
          const size = leaf.size * grow;
          if (size >= 0.005) {
            const season = Math.min(3, Math.floor(pk * 4));
            const roles = CROWN_ROLES[leaf.group]!;
            const swx = breeze * 2.6 * Math.sin(wave + leaf.phase * TAU);
            const swz = breeze * 1.8 * Math.cos(wave + leaf.phase * TAU * 1.4);
            const swy = breeze * 0.8 * Math.sin(wave * 2 + leaf.phase * TAU * 2);
            const rot = leaf.rot + breeze * 1.1 * Math.sin(wave + leaf.phase * TAU * 3);
            pen.mark({
              x: leaf.x + swx,
              y: crownY + leaf.y + swy,
              z: leaf.z + swz,
              size,
              sprite: 'shard',
              color: roles[season]!,
              rot,
              aspect: leaf.aspect,
              glow: 0.3,
            });
          }
        }
      },
    });

    // Spring blossom petals drift down from the crown.
    fx.sprites({
      name: 'petals',
      sprite: 'petal',
      at: 0.45,
      emit: 1.3,
      count: Math.max(1, Math.round(petals * fx.intensity)),
      life: [1.4, 1.9],
      from: { shape: 'disc', at: [0, crownY + crownR * 0.22], r: crownR * 0.68 },
      flight: { from3d: { shape: 'sphere', at: [0, crownY + crownR * 0.22, 0], r: crownR * 0.68 } },
      speed: [0.1 * s, (0.2 + breeze * 3.5) * s],
      drag: 1.5,
      gravity: 1.35 * fall * s,
      wobble: { amp: 0.14 * s, freq: 1.4 },
      rot: [-Math.PI, Math.PI],
      spin: [-2.4, 2.4],
      size: [0.085 * s, 0.14 * s],
      aspect: [1.15, 1.6],
      sizeOver: fade(0.14, 0.32),
      color: ['accent', 'core', 'primary'],
      glow: 0.3,
      close: clear,
    });

    // Summer pollen motes lift from the crowned leaves.
    fx.sprites({
      name: 'pollen',
      sprite: 'mote',
      at: 2.0,
      emit: 0.85,
      count: Math.max(1, Math.round(pollen * fx.intensity)),
      life: [1.2, 1.6],
      from: { shape: 'disc', at: [0, crownY], r: crownR * 0.7 },
      flight: { from3d: { shape: 'sphere', at: [0, crownY, 0], r: crownR * 0.7 } },
      speed: [0.1 * s, (0.22 + breeze * 2) * s],
      drag: 1,
      gravity: -0.18 * fall * s,
      wobble: { amp: 0.12 * s, freq: 1.8 },
      rot: [-Math.PI, Math.PI],
      spin: [-1.2, 1.2],
      size: [0.06 * s, 0.105 * s],
      aspect: [1, 1.2],
      sizeOver: fade(0.16, 0.34),
      color: ['primary', 'accent', 'core'],
      glow: 0.85,
      close: clear,
    });

    // Autumn leaves flutter down across the crown.
    fx.sprites({
      name: 'leaves',
      sprite: 'petal',
      at: 4.1,
      emit: 1.35,
      count: Math.max(1, Math.round(leaves * fx.intensity)),
      life: [1.6, 2],
      from: { shape: 'disc', at: [0, crownY + crownR * 0.22], r: crownR * 0.68 },
      flight: { from3d: { shape: 'sphere', at: [0, crownY + crownR * 0.22, 0], r: crownR * 0.68 } },
      speed: [0.14 * s, (0.28 + breeze * 3) * s],
      drag: 1.6,
      gravity: 1.4 * fall * s,
      wobble: { amp: 0.18 * s, freq: 1.15 },
      rot: [-Math.PI, Math.PI],
      spin: [-3.4, 3.4],
      size: [0.12 * s, 0.2 * s],
      aspect: [1.25, 1.75],
      sizeOver: fade(0.1, 0.28),
      color: ['gold', 'secondary', 'accent', 'core'],
      glow: 0.22,
      close: clear,
    });

    // Winter snow falls through the bare crown.
    fx.sprites({
      name: 'snow',
      sprite: 'mote',
      at: 5.9,
      emit: 1.55,
      count: Math.max(1, Math.round(snow * fx.intensity)),
      life: [1.5, 2],
      from: { shape: 'box', at: [0, crownY + crownR * 0.22], w: crownR * 1.8, h: 0.3 },
      flight: { from3d: { shape: 'sphere', at: [0, crownY + crownR * 0.22, 0], r: crownR * 0.68 } },
      speed: [0.1 * s, (0.22 + breeze * 2.2) * s],
      drag: 1.3,
      gravity: 1.3 * fall * s,
      wobble: { amp: 0.14 * s, freq: 2.1 },
      rot: [-Math.PI, Math.PI],
      spin: [-1.3, 1.3],
      size: [0.06 * s, 0.105 * s],
      aspect: [1, 1.15],
      sizeOver: fade(0.12, 0.3),
      color: ['core', 'primary', 'core'],
      glow: 0.65,
      close: clear,
    });

    fx.sound('wind', { loop: true, volume: 0.26 });
    fx.sound('shimmer', { at: 0.22, volume: 0.2, pitch: 1.08 });
  },
});
