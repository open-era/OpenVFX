import { defineEffect, fade, fall, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import {
  winchFlangeGlint,
  winchGrassBase,
  winchSteelDrum,
} from '../../shapes/ambient-glider-winch-launch.ts';

type Params =
  | 'drumSpeed'
  | 'glintRate'
  | 'rustGain'
  | 'drumSize'
  | 'rimWear'
  | 'cableWidth'
  | 'dustRate';

// Two seconds: exact multiple of 1/3 s (30 drawings in toon at 15 fps, 24 in pixel at 12 fps).
const PERIOD = 2;
const RELEASE = 0.45;

/** Shared builder for full-motion and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const sc = fx.p.drumSize;
  const quad = 1.42 * sc;
  // Whole revolutions and whole glint pulses per 2 s loop guarantee exact seamless closure!
  const turns = calm ? 0 : Math.max(1, Math.round(fx.p.drumSpeed));
  const glints = Math.max(1, Math.round(fx.p.glintRate));
  const rust = fx.p.rustGain;
  const wear = fx.p.rimWear;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const solid = flat ? 1 : 0;

  // Per-part single-colour recolour handling for parts whose default main role is not `primary`.
  const grassMain = fx.recoloured('grassStrip', true) ? 'primary' : 'secondary';
  const glintMain = fx.recoloured('flangeGlint', true) ? 'primary' : 'accent';

  // Drum rotation angle (radians): steady clockwise rotation across each seamless 2 s period.
  const angleAt = (u: number): number => (calm ? 0.42 : -u * turns * TAU + 0.42);
  // Crisp low-sun rim glint flashes occurring `glints` whole times per 2 s period.
  const flashAt = (u: number): number => {
    if (calm) return 0.52;
    const phase = (u * glints + 0.18) % 1;
    const d = Math.min(phase, 1 - phase);
    return 0.14 + 0.86 * Math.exp(-d * d * 42);
  };

  // Clean release closing curves (everything shrinks/closes completely well before release ends).
  const closeSize = keys([0, 1], [0.12, 1.03], [0.54, 0], [1, 0]);
  const closeOpen = keys([0, 1], [0.48, 0], [1, 0]);
  const closeSoftAlpha = flat ? undefined : keys([0, 1], [0.26, 0.85], [0.5, 0], [1, 0]);
  const shapeClose = {
    size: closeSize,
    ...(closeSoftAlpha ? { alpha: closeSoftAlpha } : {}),
    p: { open: closeOpen },
  };

  // ---- 1. Airfield grass strip edge, steel mounting skid A-frame & low morning sunbeam
  fx.shape(winchGrassBase, {
    name: 'grassStrip',
    size: quad,
    color: grassMain,
    color2: 'accent',
    color3: 'primary',
    glow: flat ? 0 : 0.3,
    p: { open: 1, sun: (u) => 0.75 + 0.45 * flashAt(u), solid },
    close: shapeClose,
  });

  // ---- 2. Taut steel glider launch cable paying off the top of the drum toward the upper-right sky
  if (fx.p.cableWidth > 0) {
    const ribW = 0.088 * fx.p.cableWidth * (sc / 1.05) * (flat ? 1.2 : 1);
    // Tangent start right on the upper rear drum barrel, angling tautly upward-right!
    const p0: Vec2 = [0.08 * quad, 0.46 * quad];
    const p1: Vec2 = [0.92 * quad, 0.74 * quad];
    fx.ribbon({
      name: 'launchCable',
      path: (s, u): Vec2 => {
        const x = p0[0] + (p1[0] - p0[0]) * s;
        // Subtle catenary sag & taut vibration hum synchronized to the turning winch drum.
        const sag = -0.065 * quad * Math.sin(s * Math.PI);
        const hum = calm ? 0 : 0.018 * quad * Math.sin(s * Math.PI) * Math.sin(u * turns * TAU * 2);
        const y = p0[1] + (p1[1] - p0[1]) * s + sag + hum;
        return [x, y];
      },
      width: (u) => ribW * (0.85 + 0.15 * flashAt(u)),
      taper: (s) => 0.72 + 0.28 * (1 - s),
      color: ['secondary', 'accent', 'core'],
      alpha: flat ? 1 : 0.92,
      glow: flat ? 0.1 : 0.68,
      segments: 18,
      close: {
        size: keys([0, 1], [0.32, 0]),
        alpha: keys([0, 1], [0.32, 1], [0.34, 0]),
      },
    });
  }

  // ---- 3. Rotating bolted steel winch drum flange with bare-metal wear & spreading rust blooms
  fx.shape(winchSteelDrum, {
    name: 'winchDrum',
    size: quad,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: flat ? 0 : 0.28,
    p: {
      angle: angleAt,
      wear,
      rust,
      sun: (u) => 0.65 + 0.65 * flashAt(u),
      open: 1,
      solid,
    },
    close: shapeClose,
  });

  // ---- 4. Low-sun rim glint arc and 4-point optical star catching the turning steel flange (+ warm light)
  fx.shape(winchFlangeGlint, {
    name: 'flangeGlint',
    size: quad,
    color: glintMain,
    color2: 'core',
    color3: 'primary',
    glow: flat ? 0.12 : 0.9,
    p: { flash: flashAt, wear, open: 1, solid },
    close: shapeClose,
  });
  fx.light({
    name: 'flangeGlint',
    pos: [-0.32 * quad, 0.4 * quad],
    color: 'accent',
    intensity: (u) => (0.35 + 0.95 * flashAt(u)) * Math.sqrt(wear),
    radius: quad * 2.2,
    close: { alpha: keys([0, 1], [0.5, 0]) },
  });

  // ---- 5. Sunlit grass-strip dust motes & bare-metal glint flecks falling with real gravity & wind
  if (fx.p.dustRate > 0) {
    const scaleD = sc / 1.05;
    // Longest life 0.5 s divides PERIOD (2 s) cleanly for exact seamless loops.
    fx.sprites({
      name: 'fieldDust',
      sprite: 'mote',
      rate: fx.p.dustRate * fx.intensity * (calm ? 0.45 : 1),
      life: [0.28, 0.5],
      from: { shape: 'ring', r: 0.46 * quad, at: [0, 0.06 * quad] },
      dir: Math.PI * 0.25,
      spread: Math.PI * 1.1,
      speed: [0.35 * scaleD, 1.05 * scaleD],
      gravity: 1.9,
      drag: 1.8,
      size: [0.052 * scaleD, 0.092 * scaleD],
      sizeOver: pix ? keys([0, 0.5], [0.2, 1], [0.75, 0.7], [1, 0]) : keys([0, 0.2], [0.2, 1], [1, 0]),
      ...(flat ? {} : { alphaOver: fade(0.1, 0.35) }),
      color: ['core', 'accent', 'primary'],
      glow: flat ? 0.15 : 0.88,
      close: { size: keys([0, 1], [0.3, 0]) },
    });

    // Short closing puff of rust/dust flecks when the winch brakes to a stop.
    fx.sprites({
      name: 'fieldDust',
      when: 'stop',
      at: 0.02,
      sprite: 'spark',
      count: Math.max(3, Math.round(fx.p.dustRate * 0.85 * k)),
      life: [0.14, 0.25],
      from: { shape: 'ring', r: 0.46 * quad, at: [0, 0.06 * quad] },
      dir: Math.PI * 0.4,
      spread: Math.PI * 1.3,
      speed: [0.55 * scaleD, 1.55 * scaleD],
      gravity: 2.6,
      drag: 2.3,
      size: [0.048 * scaleD, 0.08 * scaleD],
      aspect: pix ? [1, 1.35] : [1.8, 3.0],
      sizeOver: fall(0.25),
      ...(flat ? {} : { alphaOver: fall(0.4) }),
      color: ['accent', 'secondary', 'primary'],
      glow: flat ? 0.1 : 0.82,
    });
  }

  // ---- Sound & camera feel
  fx.sound('charge', { loop: true, volume: 0.24, pitch: 0.72 });
  fx.sound('sparkle', { at: 0.45, volume: 0.38, pitch: 1.2 });
  fx.sound('pop', { when: 'stop', volume: 0.48, pitch: 0.85 });
  if (!calm) {
    fx.feel({ at: 0.05, shake: 0.018 });
    fx.feel({ when: 'stop', shake: 0.025 });
  }
}

export default defineEffect({
  id: 'ambient.glider-winch-launch',
  title: 'Glider Winch Launch',
  category: 'ambient',
  kind: 'orbit',
  objects: ['grassStrip', 'launchCable', 'winchDrum'],
  use: 'A turning steel ground-winch drum at the edge of an airfield grass strip: its worn bare-metal flanges catch low sun glints on every turn while rust blooms spread around the bolt heads and the launch cable pays out.',
  find: {
    en: [
      'glider winch',
      'winch drum',
      'steel drum',
      'flange glint',
      'launch cable',
      'airfield',
      'grass strip',
      'rust bloom',
      'cable reel',
    ],
    zh: ['滑翔机绞盘', '钢制绞筒', '轮缘反光', '牵引钢缆', '草地跑道', '螺栓锈迹', '地面绞车'],
  },
  events: ['ui.target', 'objective', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.14,
  extent: 2.1,
  // At drumSize 1.5 the drum quad (2.13) and falling field dust reach ~2.95 units.
  extentMax: 3.1,
  source: 'glider-winch-launch/drum-flange-glint-winch',
  params: {
    drumSpeed: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Whole revolutions the steel winch drum turns every 2 s loop; rounded to a whole number for seamless cycling.',
    },
    glintRate: {
      default: 2,
      min: 1,
      max: 4,
      about: 'Low-sun specular flashes catching the worn steel flange rim every 2 s; rounded to a whole number.',
    },
    rustGain: {
      default: 1,
      min: 0.25,
      max: 1.9,
      about: 'Spread and intensity of the weathered rust blooms radiating outward from the six flange bolt heads.',
    },
    drumSize: {
      default: 1.05,
      min: 0.68,
      max: 1.5,
      about: 'Overall scale of the bolted steel winch drum, mounting skid and airfield grass strip, in units.',
    },
    rimWear: {
      default: 1,
      min: 0.35,
      max: 1.85,
      about: 'Width and brightness of the bare-metal worn rim band along the edge of the painted steel flange.',
    },
    cableWidth: {
      default: 1,
      min: 0,
      max: 1.8,
      about: 'Thickness of the taut steel glider launch cable paying out toward the upper-right sky; 0 for none.',
    },
    dustRate: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Sunlit strip dust motes and steel rim flecks kicked off the turning drum per second; 0 for none.',
    },
  },
  variants: {
    dawnAirfield: {
      about: 'Warm golden sunrise over a weathered club winch with wide rust blooms, rapid rim glints and rich field dust.',
      colors: ['#e08e36', '#6b3a1e', '#ffe484'],
      params: { glintRate: 3, rustGain: 1.65, rimWear: 1.5, dustRate: 18 },
    },
    steelRewind: {
      about: 'Fast-spinning slate-and-cyan winch drum reeling briskly at triple speed with a bold taut launch cable.',
      colors: ['#38c4ff', '#284a8c', '#d8f6ff'],
      params: { drumSpeed: 3, glintRate: 4, cableWidth: 1.65, rustGain: 0.35 },
      pitch: 1.18,
    },
    meadowWinch: {
      about: 'A large weathered olive-and-ochre grass-strip winch turning slowly with heavy bolt-head rust and broad rim wear.',
      colors: ['#6abf59', '#8c4b23', '#ffd066'],
      params: { drumSize: 1.35, rustGain: 1.8, rimWear: 1.65, dustRate: 14 },
      speed: 0.8,
    },
    idleDrum: {
      about: 'A compact winch drum turning gently without a launch cable or loose field dust.',
      params: { drumSize: 0.78, cableWidth: 0, dustRate: 0, glintRate: 1 },
      volume: 0.55,
      shake: 0,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
