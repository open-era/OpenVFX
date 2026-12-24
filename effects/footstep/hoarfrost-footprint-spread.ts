import {
  defineEffect,
  ease,
  fade,
  keys,
  ramp,
  type Role,
} from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import {
  heelPrintPlank,
  hoarfrostStar,
} from '../../shapes/footstep-hoarfrost-footprint-spread.ts';

const DUR = 1.9;
const ROOM = 1.38;

function rotPt(x: number, y: number, a: number): [number, number] {
  const c = Math.cos(a);
  const s = Math.sin(a);
  return [x * c - y * s, x * s + y * c];
}

export default defineEffect({
  id: 'footstep.hoarfrost-footprint-spread',
  title: 'Hoarfrost Footprint Spread',
  category: 'footstep',
  kind: 'creep',
  objects: ['bootPrint'],
  source: 'hoarfrost-footprint-spread/marrowfen-heel-rime',
  use: 'A cursed boot heel stamps into a damp floorboard plank and blooms into a six-pointed star of hoarfrost needles clipped neatly to the plank edges; place at the footstep contact point.',
  find: {
    en: ['hoarfrost', 'frost footprint', 'heel rime', 'ice star', 'cursed footstep', 'winter step', 'floorboard frost', 'rime needles'],
    zh: ['白霜足迹', '霜印', '寒霜脚步', '六芒冰花', '木板结霜', '诅咒足印'],
  },
  events: ['footstep', 'land'],
  timing: 'once',
  duration: DUR,
  extent: 1.75,
  extentMax: 2.85,
  params: {
    rimeSpread: {
      default: 1.0,
      min: 0.52,
      max: 1.48,
      about: 'How far the six-pointed hoarfrost star and branched needles spread from the heel.',
    },
    printDepth: {
      default: 1.0,
      min: 0.4,
      max: 1.75,
      about: 'Depth and tread contrast of the stamped boot footprint impressed into the plank.',
    },
    plankWidth: {
      default: 1.0,
      min: 0.62,
      max: 1.42,
      about: 'Width of the damp wooden floorboard plank clipping the spreading frost edge.',
    },
    needleCount: {
      default: 6,
      min: 4,
      max: 8,
      about: 'Number of primary frost-star crystal spines radiating from the heel stamp.',
    },
    branching: {
      default: 1.0,
      min: 0.35,
      max: 1.75,
      about: 'Density and length of fine fern-like side needles along each frost arm.',
    },
    stepAngle: {
      default: 0.22,
      min: -0.65,
      max: 0.65,
      about: 'Heading angle in radians rotating the stamped boot print and floorboard plank.',
    },
    iceChips: {
      default: 18,
      min: 0,
      max: 38,
      about: 'Brittle ice chips kicked up from the cursed heel strike; 0 for none.',
    },
    coldMist: {
      default: 14,
      min: 0,
      max: 32,
      about: 'Chilled frost-breath motes lifting gently off the freezing print; 0 for none.',
    },
  },
  variants: {
    marrowfenHeel: {
      about: 'Classic damp cellar plank stamped with pale white-blue six-pointed rime and crisp frost mist.',
      colors: ['#e6f8ff', '#3a5778', '#8ae6ff'],
      params: { rimeSpread: 1.15, printDepth: 1.25, coldMist: 20 },
    },
    glacialCurse: {
      about: 'Deep midnight-cobalt frost hex shooting eight long crystalline needles and heavy ice chips.',
      colors: ['#78d6ff', '#25357a', '#d8f4ff'],
      params: { rimeSpread: 1.4, needleCount: 8, branching: 1.55, iceChips: 34 },
    },
    hearthThaw: {
      about: 'Warm-rimmed silver-violet frost print lingering gently on a wide board with soft rising mist.',
      colors: ['#d8c4ff', '#6b4752', '#ffe0a8'],
      params: { plankWidth: 1.32, printDepth: 0.72, branching: 0.75, coldMist: 26, iceChips: 8 },
    },
    quietStep: {
      about: 'Compact understated boot print with tight four-point rime and no flying chips or mist.',
      scale: 0.84,
      params: { rimeSpread: 0.65, needleCount: 4, branching: 0.55, iceChips: 0, coldMist: 0 },
    },
    shatterStomp: {
      about: 'Heavy forceful boot stamp carving a deep tread print and bursting wide jagged ice needles.',
      intensity: 1.22,
      params: { rimeSpread: 1.44, printDepth: 1.7, branching: 1.6, iceChips: 36, coldMist: 22 },
    },
  },
  build(fx) {
    const spread = fx.p.rimeSpread;
    const depth = fx.p.printDepth;
    const plank = fx.p.plankWidth;
    const needles = Math.max(4, Math.round(fx.p.needleCount));
    const branch = fx.p.branching;
    const angle = fx.p.stepAngle;
    const chipCount = Math.round(fx.p.iceChips * fx.intensity);
    const mistCount = Math.round(fx.p.coldMist * fx.intensity);

    const own = (part: string) => fx.recoloured(part, true);
    const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

    // Shared ground-plate size so the rime star's plank-edge clip matches the damp wooden board pixel-for-pixel.
    const plateSize = 1.44 * (0.68 + 0.32 * spread);
    const starMaxSpread = Math.min(1, 0.54 + 0.34 * spread);
    const heelPos = rotPt(-0.26 * plateSize, 0, angle);

    // 1. Damp floorboard plank & deeply stamped two-part boot footprint.
    fx.shape(heelPrintPlank, {
      name: 'bootPrint',
      space: 'ground',
      at: 0,
      dur: 1.72,
      pos: [0, 0],
      size: [plateSize, plateSize],
      rot: angle,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: keys([0, 0.78], [0.06, 0.96], [0.76, 0.9], [0.95, 0]),
      glow: 0.32,
      p: {
        depth,
        plank,
        frost: keys([0, 0.08], [0.28, starMaxSpread], [0.74, starMaxSpread], [0.94, 0.04]),
        reveal: keys([0, 0.92], [0.08, 1], [0.76, 1], [0.95, 0]),
      },
    });

    // 2. Instant chill shock-ring snapping outward from the cursed heel strike.
    const snapSize = 0.92 * spread * ROOM;
    fx.shape(ring, {
      name: 'snapRing',
      space: 'ground',
      at: 0,
      dur: 0.58,
      pos: heelPos,
      size: [snapSize, snapSize],
      color: 'accent',
      color2: hot('snapRing'),
      alpha: keys([0, 0.95], [0.16, 0.92], [0.68, 0.36], [0.96, 0]),
      glow: 0.9,
      p: {
        radius: ramp(0.1 / ROOM, 0.9 / ROOM, ease.outCubic),
        width: ramp((0.085 + 0.025 * depth) / ROOM, 0.016 / ROOM, ease.out),
      },
    });

    // 3. Spreading six-pointed dendritic hoarfrost star stopping neatly at the plank's parallel seams.
    fx.shape(hoarfrostStar, {
      name: 'rimeStar',
      space: 'ground',
      at: 0.04,
      dur: 1.66,
      pos: [0, 0],
      size: [plateSize, plateSize],
      rot: angle,
      color: hot('rimeStar'),
      color2: 'primary',
      color3: 'accent',
      alpha: keys([0, 0], [0.08, 0.98], [0.74, 0.94], [0.94, 0]),
      glow: 0.78,
      p: {
        spread: (u) => starMaxSpread * keys([0, 0.06], [0.3, 1], [0.74, 1], [0.94, 0])(u),
        needles,
        branch,
        plank,
      },
    });

    // 4. Brittle ice chips kicked up off the heel stamp and falling under real gravity.
    if (chipCount > 0) {
      fx.sprites({
        name: 'iceChips',
        at: 0.02,
        dur: 1.05,
        sprite: 'shard',
        count: chipCount,
        emit: 0.14,
        life: [0.38, 0.72],
        from: { shape: 'disc', r: 0.18 * spread, at: heelPos },
        dir: Math.PI * 0.5,
        spread: 1.85,
        speed: [0.95 + 0.35 * depth, 1.85 + 0.55 * depth],
        gravity: 8.6,
        drag: 1.2,
        size: [0.052, 0.105],
        sizeOver: fade(0.08, 0.35),
        rot: [0, Math.PI * 2],
        spin: [-8, 8],
        color: ['secondary', 'primary', 'accent'],
        alpha: 0.95,
        alphaOver: fade(0.08, 0.35),
        glow: 0.45,
      });
    }

    // 5. Chilled frost-breath motes lifting gently above the freezing boot print.
    if (mistCount > 0) {
      fx.sprites({
        name: 'coldMist',
        at: 0.12,
        dur: 1.66,
        sprite: 'mote',
        count: mistCount,
        emit: 0.72,
        life: [0.48, 0.86],
        from: { shape: 'disc', r: 0.52 * spread, at: [0, 0] },
        dir: Math.PI * 0.5,
        spread: 0.95,
        speed: [0.28, 0.72],
        gravity: -1.1,
        drag: 1.6,
        wobble: { amp: 0.09, freq: 4.5 },
        size: [0.045, 0.095],
        sizeOver: fade(0.14, 0.42),
        color: [hot('coldMist'), 'accent', 'primary'],
        alpha: 0.88,
        alphaOver: fade(0.14, 0.42),
        glow: 0.85,
      });
    }

    // 6. Crisp chill glint illumination over the stamped heel.
    fx.light({
      name: 'light',
      at: 0,
      dur: 1.78,
      pos: heelPos,
      radius: 1.45 * spread,
      color: 'accent',
      intensity: (u) => keys([0, 0.65], [0.14, 0.52], [0.68, 0.36], [0.96, 0])(u) * fx.intensity,
    });

    // Audio & crisp boot-stamp feel.
    fx.sound('hit', { at: 0, volume: 0.38, pitch: 0.82 + 0.14 * depth });
    fx.sound('sparkle', { at: 0.08, volume: 0.42, pitch: 0.96 + 0.05 * needles });
    fx.feel({ shake: 0.12 * fx.intensity });
  },
  reduced(fx) {
    const spread = fx.p.rimeSpread;
    const depth = fx.p.printDepth;
    const plank = fx.p.plankWidth;
    const needles = Math.max(4, Math.round(fx.p.needleCount));
    const branch = fx.p.branching;
    const angle = fx.p.stepAngle;

    const own = (part: string) => fx.recoloured(part, true);
    const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

    const plateSize = 1.44 * (0.68 + 0.32 * spread);
    const starMaxSpread = Math.min(1, 0.54 + 0.34 * spread);
    const heelPos = rotPt(-0.26 * plateSize, 0, angle);

    fx.shape(heelPrintPlank, {
      name: 'bootPrint',
      space: 'ground',
      at: 0,
      dur: 1.72,
      pos: [0, 0],
      size: [plateSize, plateSize],
      rot: angle,
      color: 'secondary',
      color2: 'primary',
      color3: 'accent',
      alpha: keys([0, 0.78], [0.08, 0.94], [0.76, 0.88], [0.95, 0]),
      glow: 0.24,
      p: {
        depth,
        plank,
        frost: starMaxSpread,
        reveal: keys([0, 0.92], [0.08, 1], [0.76, 1], [0.95, 0]),
      },
    });

    fx.shape(ring, {
      name: 'snapRing',
      space: 'ground',
      at: 0,
      dur: 0.6,
      pos: heelPos,
      size: [0.86 * spread * ROOM, 0.86 * spread * ROOM],
      color: 'accent',
      color2: hot('snapRing'),
      alpha: keys([0, 0.6], [0.2, 0.55], [0.95, 0]),
      glow: 0.5,
      p: { radius: ramp(0.25 / ROOM, 0.8 / ROOM, ease.out), width: 0.045 / ROOM },
    });

    fx.shape(hoarfrostStar, {
      name: 'rimeStar',
      space: 'ground',
      at: 0.04,
      dur: 1.66,
      pos: [0, 0],
      size: [plateSize, plateSize],
      rot: angle,
      color: hot('rimeStar'),
      color2: 'primary',
      color3: 'accent',
      alpha: keys([0, 0], [0.1, 0.94], [0.74, 0.88], [0.94, 0]),
      glow: 0.55,
      p: {
        spread: (u) => starMaxSpread * keys([0, 0.15], [0.35, 1], [0.74, 1], [0.94, 0])(u),
        needles,
        branch,
        plank,
      },
    });

    if (fx.p.iceChips > 0) {
      fx.sprites({
        name: 'iceChips',
        at: 0.02,
        dur: 0.95,
        sprite: 'shard',
        count: Math.max(2, Math.round(fx.p.iceChips * 0.35 * fx.intensity)),
        emit: 0.14,
        life: [0.36, 0.62],
        from: { shape: 'disc', r: 0.18 * spread, at: heelPos },
        dir: Math.PI * 0.5,
        spread: 1.3,
        speed: [0.65, 1.2],
        gravity: 6.8,
        drag: 1.4,
        size: [0.048, 0.088],
        sizeOver: fade(0.1, 0.38),
        color: ['secondary', 'primary', 'accent'],
        alpha: 0.88,
        alphaOver: fade(0.1, 0.38),
        glow: 0.32,
      });
    }

    if (fx.p.coldMist > 0) {
      fx.sprites({
        name: 'coldMist',
        at: 0.12,
        dur: 1.6,
        sprite: 'mote',
        count: Math.max(2, Math.round(fx.p.coldMist * 0.35 * fx.intensity)),
        emit: 0.7,
        life: [0.45, 0.78],
        from: { shape: 'disc', r: 0.48 * spread, at: [0, 0] },
        dir: Math.PI * 0.5,
        spread: 0.7,
        speed: [0.22, 0.48],
        gravity: -0.85,
        drag: 1.7,
        size: [0.042, 0.08],
        sizeOver: fade(0.16, 0.42),
        color: [hot('coldMist'), 'accent', 'primary'],
        alpha: 0.8,
        alphaOver: fade(0.16, 0.42),
        glow: 0.6,
      });
    }

    fx.light({
      name: 'light',
      at: 0,
      dur: 1.74,
      pos: heelPos,
      radius: 1.35 * spread,
      color: 'accent',
      intensity: (u) => keys([0, 0.42], [0.2, 0.36], [0.7, 0.25], [0.95, 0])(u) * fx.intensity,
    });

    fx.sound('hit', { at: 0, volume: 0.26, pitch: 0.85 });
    fx.sound('sparkle', { at: 0.08, volume: 0.3, pitch: 1.0 });
  },
});
