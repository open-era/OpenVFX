import { defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import {
  crackedHexFlagstone,
  fractureTickFlash,
  hexFootfallDustRing,
  sinkingHexSocket,
} from '../../shapes/debuff-weighted-sinking-tile-hex.ts';

type Param =
  | 'crackSpeed'
  | 'tileSize'
  | 'flashStrength'
  | 'sinkDepth'
  | 'crackWidth'
  | 'dustSpread'
  | 'chipCount'
  | 'burdenDrop';

const DURATION = 1.35;
const UP = Math.PI / 2;

function buildHexCrack(fx: Fx<Param>, calm: boolean): void {
  const { crackSpeed, tileSize, flashStrength, sinkDepth, crackWidth, dustSpread, chipCount, burdenDrop } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const px = fx.look.theme.pixel;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hiRole = (part: string): Role => (own(part) ? 'primary' : 'accent');

  // Timeline: burden presses down at 0.08 s -> single hairline fracture races edge-to-centre -> hits centre & forks
  // into 3 thinner lines at forkAt -> tile sinks cleanly into its socket -> settles and clears cleanly by 1.24 s.
  const crackStart = 0.16;
  const crackSpan = Math.max(0.24, Math.min(0.68, 0.42 / crackSpeed));
  const forkAt = crackStart + crackSpan * 0.46;
  const tileDur = 1.28;
  const sinkAmt = (0.11 + 0.14 * sinkDepth) * (calm ? 0.55 : 1);

  const hexHalfW = tileSize * 1.15;
  const hexHalfH = tileSize * 0.78;
  const exitStart = 0.77;
  const exitEnd = 0.89;
  const cleanScale = keys([0, 0.34], [0.08, 1], [exitStart, 1], [exitEnd, 0], [1, 0]);
  const cleanAlpha = flat ? 1 : keys([0, 0], [0.08, 1], [exitStart, 1], [exitEnd, 0], [1, 0]);

  const sinkProg = (t: number): number => {
    if (t <= crackStart) return 0;
    return ease.outCubic(Math.min(1, (t - crackStart) / Math.max(0.22, crackSpan * 0.9)));
  };

  // ---- 1) Recessed hexagonal floor socket framing the sinking flagstone
  fx.shape(sinkingHexSocket, {
    name: 'hexRim',
    at: 0,
    dur: tileDur,
    pos: [0, 0],
    size: [hexHalfW, hexHalfH],
    color: 'secondary',
    color2: 'primary',
    color3: hiRole('hexRim'),
    glow: 0.45,
    alpha: cleanAlpha,
    p: {
      scale: cleanScale,
      sink: (u) => sinkProg(u * tileDur) * Math.min(1.4, sinkDepth),
      px,
    },
  });

  // ---- 2) Expanding hexagonal dust & pressure ring pushed outward around the sinking tile
  if (dustSpread > 0) {
    const dustDur = 0.68;
    const dustScale = 0.95 + 0.35 * dustSpread;
    fx.shape(hexFootfallDustRing, {
      name: 'dustRing',
      at: crackStart + 0.02,
      dur: dustDur,
      pos: [0, -0.02],
      size: [tileSize * dustScale * 1.08, tileSize * dustScale * 0.74],
      color: 'primary',
      color2: hiRole('dustRing'),
      color3: 'secondary',
      glow: 0.75,
      alpha: flat ? 1 : fade(0.08, 0.32),
      p: {
        radius: ramp(0.46, 0.82, ease.outCubic),
        width: keys([0, 0.06], [0.18, 0.11 * (0.65 + 0.35 * dustSpread)], [0.84, 0], [1, 0]),
        px,
      },
    });
  }

  // ---- 3) 3D bevelled hexagonal flagstone sinking downward as the hairline fracture races and forks into three
  fx.shape(crackedHexFlagstone, {
    name: 'hexTile',
    at: 0,
    dur: tileDur,
    pos: (u) => [0, -sinkAmt * sinkProg(u * tileDur) * cleanScale(u)],
    size: [hexHalfW, hexHalfH],
    color: 'secondary',
    color2: 'primary',
    color3: hiRole('hexTile'),
    glow: 0.55 * Math.min(1.4, 0.6 + 0.4 * flashStrength),
    alpha: cleanAlpha,
    p: {
      scale: cleanScale,
      crack: (u) => {
        const t = u * tileDur;
        if (t <= crackStart) return 0;
        return ease.out(Math.min(1, (t - crackStart) / crackSpan));
      },
      width: crackWidth,
      flash: (u) => {
        const t = u * tileDur;
        const burst = Math.exp(-Math.pow((t - forkAt) / 0.18, 2)) * 0.65;
        return flashStrength * (0.65 + burst);
      },
      px,
    },
  });

  // ---- 4) Sharp tick of light popping at the hex centre the instant the main fracture forks into three
  const tickDur = Math.max(0.32, Math.min(0.56, 0.44));
  const tickSize = (0.34 + 0.24 * flashStrength) * Math.sqrt(tileSize);
  fx.shape(fractureTickFlash, {
    name: 'crackTick',
    at: Math.max(0.18, forkAt - 0.04),
    dur: tickDur,
    pos: (u) => [0, -sinkAmt * sinkProg(forkAt + u * tickDur) + 0.03 * hexHalfH],
    size: tickSize,
    color: hiRole('crackTick'),
    color2: 'primary',
    color3: 'secondary',
    glow: Math.min(1, 0.55 + 0.45 * flashStrength),
    alpha: flat ? 1 : fade(0.08, 0.35),
    p: {
      pulse: keys([0, 0.35], [0.16, 1], [0.84, 0], [1, 0]),
      px,
    },
  });

  // ---- 5) Heavy downward burden-curse pressure streak landing onto the hexagonal flagstone
  const dropDur = 0.36;
  const dropTop = (0.85 + 0.62 * burdenDrop) * Math.sqrt(tileSize);
  const dropW = (0.095 + 0.055 * burdenDrop) * (flat ? 1.2 : 1);
  const dropColor: Role | readonly Role[] = own('weightDrop')
    ? (soft ? ['secondary', 'primary'] : 'primary')
    : soft
      ? ['secondary', 'primary', 'accent']
      : 'accent';
  fx.ribbon({
    name: 'weightDrop',
    at: 0.02,
    dur: dropDur,
    path: (s) => [0, dropTop * (1 - s)],
    head: keys([0, 0.12], [0.42, 1], [1, 1]),
    tail: keys([0, 0], [0.34, 0], [0.92, 1], [1, 1]),
    width: keys([0, dropW * 0.5], [0.22, dropW], [0.76, dropW * 0.7], [0.94, 0], [1, 0]),
    taper: (s) => 0.25 + 0.75 * s,
    color: dropColor,
    alpha: flat ? keys([0, 1], [0.92, 1], [0.94, 0], [1, 0]) : fade(0.08, 0.25),
    glow: 0.88,
    segments: 14,
  });

  // ---- 6) Chipped stone splinters & dust flecks kicked upward from the fracture and falling under gravity
  const chips = chipCount > 0 ? Math.max(2, Math.round(chipCount * fx.intensity)) : 0;
  if (chips > 0) {
    fx.sprites({
      name: 'stoneChips',
      sprite: 'shard',
      at: crackStart + 0.04,
      emit: Math.max(0.14, crackSpan * 0.6),
      count: chips,
      life: [0.26, 0.48],
      from: { shape: 'disc', r: tileSize * 0.45, at: [0, 0] },
      dir: UP,
      spread: 1.55,
      speed: [1.15, 2.55],
      gravity: 5.4,
      drag: 1.15,
      size: px > 0 ? [0.055, 0.085] : [0.05, 0.095],
      aspect: px > 0 ? [1, 1.4] : [1.2, 2.0],
      rot: px > 0 ? 0 : [0, 6.283],
      spin: calm || px > 0 ? 0 : [-7, 7],
      sizeOver: keys([0, 0.4], [0.16, 1], [0.78, 0.78], [1, 0]),
      alphaOver: flat ? undefined : fade(0.08, 0.3),
      color: own('stoneChips') ? ['primary', 'secondary'] : [hiRole('stoneChips'), 'primary', 'secondary'],
      glow: 0.72,
    });
  }

  // ---- 7) Burden-curse seam glow light pulsing with the fracture tick and dimming cleanly
  fx.light({
    name: 'light',
    color: 'primary',
    pos: [0, 0],
    radius: tileSize * 2.1,
    intensity: keys([0, 0.15], [Math.min(0.65, forkAt / DURATION), 1.25 * Math.min(1.5, 0.55 + 0.45 * flashStrength)], [0.78, 0.7], [1, 0]),
  });

  if (!calm) {
    fx.feel({ at: forkAt, shake: 0.08 * Math.min(1.5, sinkDepth), zoom: 0.018 });
  }
  fx.sound('whoosh', { at: 0.02, pitch: 0.75, volume: 0.5 });
  fx.sound('pop', { at: crackStart + 0.02, pitch: 0.85, volume: 0.7 });
  fx.sound('sparkle', { at: forkAt, pitch: 1.35, volume: 0.62 });
}

export default defineEffect({
  id: 'debuff.weighted-sinking-tile-hex',
  title: 'Weighted Sinking Tile Hex',
  category: 'debuff',
  kind: 'branch',
  objects: ['hexRim', 'hexTile'],
  use: 'Play beneath a unit struck by a gravity or heavy-burden curse: a bevelled hexagonal flagstone sinks into its socket as a hairline fracture races to its centre and forks into three.',
  find: {
    en: ['weighted hex', 'sinking tile', 'hex flagstone', 'first crack', 'burden curse', 'heavy debuff', 'stone fracture', 'gravity hex'],
    zh: ['沉重地砖', '六角石板裂纹', '负重诅咒', '重力减益', '石板下沉', '分叉裂痕'],
  },
  events: ['land.heavy', 'break.stone'],
  timing: 'once',
  duration: DURATION,
  extent: 2.15,
  center: [0, 0.08],
  // At tileSize 1.8, dustSpread 1.8, burdenDrop 1.8: dustRing x reaches 3.07 and weightDrop top reaches 2.04.
  extentMax: 3.45,
  elemental: true,
  params: {
    crackSpeed: {
      default: 1, min: 0.45, max: 1.9,
      about: 'How fast the hairline fracture races from the hex edge to the centre and forks into three: 0.45 creeps, 1.9 snaps.',
    },
    tileSize: {
      default: 1.32, min: 0.75, max: 1.8,
      about: 'Radius of the sinking hexagonal flagstone and its recessed floor socket, in units.',
    },
    flashStrength: {
      default: 1, min: 0.3, max: 1.85,
      about: 'Intensity and size of the stress tick of light and glowing fracture seams as the stone splits.',
    },
    sinkDepth: {
      default: 1, min: 0.35, max: 1.8,
      about: 'How deeply the weighted hexagonal flagstone presses down into its floor socket.',
    },
    crackWidth: {
      default: 1, min: 0.5, max: 1.85,
      about: 'Width of the primary hairline fracture and its three thinner forked branches across the slab.',
    },
    dustSpread: {
      default: 1, min: 0, max: 1.8,
      about: 'Reach and thickness of the hexagonal dust ring pushed outward around the sinking tile: 0 for none.',
    },
    chipCount: {
      default: 20, min: 0, max: 44,
      about: 'Chipped stone splinters kicked upward from the fracture seam to fall back under gravity: 0 for none.',
    },
    burdenDrop: {
      default: 1, min: 0.4, max: 1.8,
      about: 'Height and weight of the downward curse-pressure streak landing onto the hexagonal flagstone.',
    },
  },
  variants: {
    amberCurse: {
      about: 'Heavy ochre-and-ember burden hex cracking wide with glowing molten seams and a dense shower of stone chips.',
      colors: ['#ff9e2c', '#4d3326', '#fff0a8'],
      params: { crackWidth: 1.65, flashStrength: 1.55, chipCount: 36, sinkDepth: 1.5 },
    },
    violetHex: {
      about: 'Arcane amethyst gravity curse snapping fast across a broad flagstone with a crisp stress tick and wide dust ring.',
      colors: ['#b25cff', '#2d1c59', '#f2d9ff'],
      speed: 1.25,
      params: { crackSpeed: 1.75, tileSize: 1.65, dustSpread: 1.6, flashStrength: 1.45 },
    },
    creepingLoad: {
      about: 'Slow ominous slate-and-cyan weight creeping across a deeply sinking slab before forking cleanly into three.',
      colors: ['#4fd8ff', '#22384d', '#e0faff'],
      speed: 0.85,
      params: { crackSpeed: 0.5, sinkDepth: 1.75, burdenDrop: 1.65, crackWidth: 1.25 },
    },
    quietCrack: {
      about: 'Subtle moss-stone hairline fracture with gentle tick light, fine seam, zero stone chips and no dust ring.',
      colors: ['#5ee6a8', '#22473b', '#dbfff0'],
      params: { flashStrength: 0.45, crackWidth: 0.6, chipCount: 0, dustSpread: 0 },
      parts: { weightDrop: { off: true } },
      volume: 0.5,
    },
    colossusStep: {
      about: 'Massive crimson-iron warden footfall slamming a wide flagstone deep into the floor with booming dust wave and chips.',
      colors: ['#ff4757', '#42202b', '#ffd166'],
      params: { tileSize: 1.75, sinkDepth: 1.7, dustSpread: 1.75, chipCount: 42, burdenDrop: 1.7 },
      shake: 1.8,
    },
    risenDough: {
      about: 'Pale risen proofing dough caving deep and splitting wide with a warm golden crust and a soft flour puff.',
      colors: ['#d4882f', '#f7ead0', '#6e3510'],
      speed: 0.7,
      glow: 0.15,
      params: { tileSize: 1.55, sinkDepth: 1.8, crackWidth: 1.85, flashStrength: 0.3, crackSpeed: 0.6, dustSpread: 1.6, chipCount: 0, burdenDrop: 0.4 },
      parts: {
        crackTick: { off: true },
        weightDrop: { off: true },
        dustRing: { colors: ['#fff7e8', '#edd3a4', '#f7ead0'], opacity: 0.78 },
      },
    },
  },
  source: 'weighted-sinking-tile-hex/hex-flagstone-first-crack',
  build(fx) {
    buildHexCrack(fx, false);
  },
  reduced(fx) {
    buildHexCrack(fx, true);
  },
});
