import { defineEffect, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { sunMistBank, sunShafts, thornBranch } from '../../shapes/sunlit-thorn-mist.ts';

type Controls =
  | 'span' | 'reach' | 'thornCount' | 'mist' | 'thickness' | 'drift' | 'curl' | 'wisp' | 'shafts' | 'lean' | 'motes';

interface BranchSlot {
  x: number;
  y: number;
  rot: number;
  halfW: number;
  halfH: number;
  seed: number;
  bend: number;
  thorns: number;
  spike: number;
  phase: number;
  back: boolean;
}

/** Both the full and the reduced-motion versions share this builder; `calm` stills the banks and thins the drift. */
function makeBuild(calm: boolean) {
  return function build(fx: Fx<Controls>) {
    const { span, reach, thornCount, mist, thickness, drift, curl, wisp, shafts, lean, motes } =
      fx.p as Record<Controls, number>;
    const k = Math.min(1.3, Math.sqrt(fx.intensity));
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const airy = flat ? 1 / fx.look.chunk : 1;
    const calmK = calm ? 0.55 : 1;
    const turns = calm ? 0 : Math.round(drift);
    const sway = (calm ? 0.05 : 0.13) * (0.7 + 0.3 * curl);
    const swayAmp = 0.055 * (calm ? 0.3 : 1);
    const phaseA = fx.rand.next();
    const phaseB = fx.rand.next();
    const seedA = fx.rand.next();
    const seedB = fx.rand.next();
    const slant = Math.round(shafts);
    const mistScale = 0.6 + 0.4 * Math.min(1.5, Math.sqrt(mist));
    const close = { size: keys([0, 1], [0.22, 0.94], [0.66, 0]) };

    // 1. Sun shafts: the broad fan behind the thicket, then a thinner brighter set in front of the mist.
    fx.shape(sunShafts, {
      name: 'sunbeams', size: [span * 1.05, span * 0.98],
      color: 'core', color2: 'primary', color3: 'secondary', glow: soft ? 0.24 : 0,
      p: { count: slant, lean, spread: 0.62, phase: phaseA, width: 1 },
      close: { size: keys([0, 1], [0.24, 0.92], [0.62, 0]) },
    });

    // 2. Thorn branches: slots are laid out in a fixed order and split into a back and a front row.
    const slots: BranchSlot[] = [];
    for (let i = 0; i < 5; i++) {
      const jx = fx.rand.next();
      const jy = fx.rand.next();
      const jr = fx.rand.next();
      const jl = fx.rand.next();
      const jh = fx.rand.next();
      const seed = fx.rand.next();
      const bend = (fx.rand.next() - 0.5) * 0.68;
      const spike = 0.85 + 0.4 * fx.rand.next();
      const thorns = 4 + Math.round(fx.rand.next() * 3);
      const phase = fx.rand.next();
      const back = i % 2 === 0;
      const depth = back ? 0.82 : 1;
      const ySlot = [-0.17, 0.15, -0.03, 0.21, -0.09][i] as number;
      slots.push({
        x: (-0.27 + 0.54 * i / 4) * span + (jx - 0.5) * 0.05 * span,
        y: (ySlot + (jy - 0.5) * 0.08) * span,
        rot: (back ? 1 : -1) * (0.18 + 0.4 * jr) * (i === 2 ? 0.55 : 1),
        halfW: span * 0.47 * reach * (0.86 + 0.26 * jl) * depth,
        halfH: span * 0.36 * reach * (0.86 + 0.24 * jh) * depth,
        seed, bend, thorns, spike, phase, back,
      });
    }
    const count = Math.max(2, Math.min(5, Math.round(thornCount)));
    const branch = (slot: BranchSlot) => {
      fx.shape(thornBranch, {
        name: 'thorns', pos: [slot.x, slot.y],
        rot: u => slot.rot + swayAmp * Math.sin(TAU * (u + slot.phase)),
        size: [slot.halfW, slot.halfH],
        color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
        p: {
          seed: slot.seed, bend: slot.bend, thorns: slot.thorns,
          width: slot.back ? 1.12 : 1, spike: slot.spike, glint: 0.9,
        },
        close,
      });
    };
    for (let i = 0; i < count; i++) {
      const slot = slots[i] as BranchSlot;
      if (slot.back) branch(slot);
    }

    // 3. Mist banks: two ray-marched volumes standing in the thicket, the upper one drifting a pass slower.
    fx.volume({
      name: 'highMist', material: 'steam', fallback: sunMistBank, dur: fx.duration,
      pos: u => [sway * Math.sin(TAU * (u + phaseA)), 0.72],
      size: [span * 0.82, thickness * 1.12 * mistScale],
      thickness: 0.72, density: u => Math.max(1, mist) * (1 + 0.14 * (0.5 + 0.5 * Math.sin(TAU * (u + phaseA)))),
      turbulence: 0.85 * curl, flow: 0.45 + 0.2 * curl,
      color: 'secondary', color2: 'accent', color3: 'core',
      p: { phase: phaseA, turns, curl, coverage: 0.82 * mist, depth: thickness, seed: seedA },
      close: { size: keys([0, 1], [0.24, 0.94], [0.64, 0]) },
    });
    fx.volume({
      name: 'lowMist', material: 'steam', fallback: sunMistBank, dur: fx.duration,
      pos: u => [-sway * Math.sin(TAU * (u + phaseB)), -0.56],
      size: [span * 0.88, thickness * 1.25 * mistScale],
      thickness: 0.85, density: u => Math.max(1, mist) * (1 + 0.12 * (0.5 + 0.5 * Math.sin(TAU * (u + phaseB)))),
      turbulence: 0.8 * curl, flow: 0.4 + 0.2 * curl,
      color: 'secondary', color2: 'accent', color3: 'core',
      p: {
        phase: phaseB, turns: calm ? 0 : turns + 1, curl: curl * 1.08,
        coverage: 0.86 * mist, depth: thickness * 1.08, seed: seedB,
      },
      close: { size: keys([0, 1], [0.28, 0.92], [0.66, 0]) },
    });

    // 4. Wisps: 3D puffs of mist threading between the branches from one side of the thicket to the other.
    fx.field({
      name: 'wisps', sprite: 'puff', material: 'steam',
      rate: wisp * k * calmK,
      life: [1.2, 2],
      from3d: { shape: 'box', w: span * 1.0, h: 2.3, d: 1.4, at: [-span * 0.9, -0.05, 0] },
      dir: 0.08, spread: 0.24, tilt: 0.12,
      speed: [span * 0.95, span * 1.45],
      drag: 0.5, dragZ: 0.5, gravity: -0.1, gravityZ: 0,
      size: [0.22 * airy, 0.4 * airy],
      sizeOver: keys([0, 0.24], [0.34, 0.94], [0.72, 1.06], [1, 0]),
      alpha: soft ? 0.56 : 1,
      alphaOver: keys([0, 0], [0.16, 1], [0.7, 0.82], [1, 0]),
      flow: { strength: 0.28 * curl * calmK, scale: 0.7, scroll: 0.8, z: 0.22 * calmK },
      color: ['secondary', 'primary', 'accent'],
      glow: soft ? 0.2 : 0,
      close: { size: keys([0, 1], [0.3, 0]) },
    });

    // 5. The near row of bramble branches crosses in front of the mist.
    for (let i = 0; i < count; i++) {
      const slot = slots[i] as BranchSlot;
      if (!slot.back) branch(slot);
    }

    // 6. A thin bright front fan of sun shafts in front of the mist.
    fx.shape(sunShafts, {
      name: 'sunbeams', size: [span * 0.82, span * 0.86],
      color: 'core', color2: 'primary', color3: 'secondary', glow: soft ? 0.28 : 0,
      p: { count: Math.max(2, Math.round(shafts * 0.5)), lean: lean * 0.92, spread: 0.42, phase: phaseA + 0.43, width: 0.68 },
      close: { size: keys([0, 1], [0.26, 0.9], [0.6, 0]) },
    });

    // 7. Sunlit motes floating in the shafts.
    fx.field({
      name: 'motes', sprite: 'mote',
      rate: motes * 0.33 * k * calmK,
      life: [2, 4],
      from3d: { shape: 'box', w: span * 1.48, h: 3.4, d: 1.8, at: [0, 0.15, 0] },
      dir: 0.1, spread: 1.0,
      speed: [0.05, 0.26],
      drag: 0.35, dragZ: 0.35, gravity: -0.05, gravityZ: 0,
      size: [0.052 * airy, 0.098 * airy],
      sizeOver: keys([0, 0.35], [0.24, 1], [0.72, 0.88], [1, 0]),
      alpha: soft ? 0.85 : 1,
      alphaOver: keys([0, 0], [0.18, 1], [0.72, 0.82], [1, 0]),
      flow: { strength: 0.2 * curl * calmK, scale: 0.55, scroll: 0.9, z: 0.14 * calmK },
      color: ['core', 'accent', 'primary'],
      glow: soft ? 0.55 : 0,
      close: { size: keys([0, 1], [0.3, 0]) },
    });

    fx.sound('wind', { loop: true, volume: 0.09, pitch: 0.62 });
  };
}

export default defineEffect({
  id: 'ambient.sunlit-thorn-mist',
  title: 'Sunlit mist through thorns',
  category: 'ambient',
  use: 'Place over a bramble thicket or thorny hedge to drift warm lit mist and sun shafts between the branches, or hide the thorns over existing foliage.',
  find: {
    en: ['sunlit mist drifting through thorns', 'mist threading between thorny branches', 'sunbeams in bramble fog', 'golden haze through briars', 'morning mist across a thorn thicket'],
    zh: ['阳光穿透荆棘间的薄雾', '荆棘丛中飘动的光雾', '带刺枝条间的晨雾', '林间光柱与薄雾', '荆棘间的阳光雾带'],
  },
  events: ['weather.fog'],
  timing: 'loop',
  duration: 8,
  release: 1,
  extent: 3.3,
  extentMax: 4.1,
  kind: 'fog',
  objects: ['thorns'],
  params: {
    span: { default: 3, min: 2.4, max: 3.8, about: 'Half the width of the thicket, the mist banks and the sun shafts.' },
    reach: { default: 1, min: 0.72, max: 1.35, about: 'Length of the bramble branches relative to the default.' },
    thornCount: { default: 4, min: 2, max: 5, about: 'Bramble branches crossing the mist, split between a far and a near row.' },
    mist: { default: 1, min: 0.35, max: 1.6, about: 'Density and breadth of the drifting mist banks.' },
    thickness: { default: 0.95, min: 0.55, max: 1.35, about: 'Vertical reach of each mist bank.' },
    drift: { default: 1, min: 1, max: 3, about: 'Whole passes of the upper mist bank per loop; the lower bank travels one pass faster.' },
    curl: { default: 0.9, min: 0.3, max: 1.6, about: 'How much the mist billows and the branches sway.' },
    wisp: { default: 7, min: 3, max: 12, about: 'Wisps of mist drifting through the thorns per second.' },
    shafts: { default: 4, min: 2, max: 6, about: 'Number of sun shafts in the fan.' },
    lean: { default: 0.46, min: 0.18, max: 0.72, about: 'Slant of the sunlight from upper left to lower right.' },
    motes: { default: 90, min: 35, max: 160, about: 'Sunlit motes floating in the shafts.' },
  },
  variants: {
    dawnDew: {
      about: 'Warm peach sunrise light catches thick mist around dew-wet thorns.',
      colors: ['#e08a52', '#6c4054', '#ffb56e', '#ffe2b0'],
      params: { mist: 1.25, shafts: 5, lean: 0.36, wisp: 9, curl: 1.2 },
      speed: 0.85,
    },
    thinVeil: {
      about: 'A sparse cold silver veil slips between tall bare brambles with a few narrow shafts.',
      colors: ['#7f9db4', '#2f3e52', '#a9c4d6', '#cfe6f2'],
      params: { mist: 0.6, thickness: 0.65, wisp: 4, motes: 45, thornCount: 5, reach: 1.2, shafts: 2, drift: 2 },
      speed: 1.1,
    },
    goldenGust: {
      about: 'A fast low golden gust rushes through the thorns with many motes and steep shafts.',
      colors: ['#f0b24a', '#7a4a24', '#ffd884', '#ffeab8'],
      params: { drift: 3, curl: 1.45, mist: 1.1, thickness: 0.75, wisp: 11, lean: 0.62, motes: 130, shafts: 5 },
      speed: 1.25,
    },
    brambleWall: {
      about: 'A dense green wall of brambles holds a low moss-tinted mist and only a few shafts.',
      colors: ['#86b070', '#2c4630', '#b8d890', '#e8f5d0'],
      params: { thornCount: 5, reach: 1.3, mist: 0.9, thickness: 0.72, shafts: 3, lean: 0.3, wisp: 6, curl: 0.7 },
    },
    berryGlint: {
      about: 'Round ruby berries glint among thick dark bramble branches through a thin plum haze.',
      colors: ['#9c1638', '#2f1026', '#f0355a', '#ffe2c2'],
      params: { thornCount: 5, reach: 1.22, mist: 0.36, thickness: 0.55, curl: 0.55, wisp: 3, shafts: 3, lean: 0.4, motes: 100 },
      speed: 0.8,
      parts: {
        thorns: { colors: { primary: '#7d9a4e', secondary: '#3d4c28', core: '#b5ab68' } },
        motes: { colors: { core: '#ffe2c2', accent: '#ff3654', primary: '#9b1030' }, size: 2.2, glow: 0.9, density: 0.85 },
        highMist: { colors: { secondary: '#2e1026', accent: '#c95872', core: '#f2d4cc' }, opacity: 0.52 },
        lowMist: { colors: { secondary: '#2e1026', accent: '#c95872', core: '#f2d4cc' }, opacity: 0.48 },
      },
    },
  },
  build: makeBuild(false),
  reduced: makeBuild(true),
});
