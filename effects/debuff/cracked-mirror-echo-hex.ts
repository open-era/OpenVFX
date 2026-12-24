import { clamp01, defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { crackedHandMirror, mirrorShardsRing } from '../../shapes/debuff-cracked-mirror-echo-hex.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'crackCount'
  | 'echoLag'
  | 'edgeGlow'
  | 'mirrorSize'
  | 'shardScale'
  | 'trailWidth'
  | 'splinterRate'
  | 'glintRate';

const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;
// Two seconds: whole frame count at both 12 fps (pixel) and 15 fps (toon), so stepped loops never stutter.
const PERIOD = 2;
// Opening handoff duration.
const OPEN = 0.38;
// Release duration after stop().
const RELEASE = 0.65;
// Close curve reaches zero cleanly before stepped themes quantize the final frames.
const GONE = 0.78;
// Extra quad margin for soft glow rings so nothing clips.
const RING_ROOM = 1.24;

/** Clean shrink-shut close curve (0 at stop, 1 at end of release) with flat-theme zero cutoff. */
function closeScale(flat: boolean): (e: number) => number {
  return (e) => {
    const s = e < 0.14
      ? 1 + 0.08 * ease.out(e / 0.14)
      : 1.08 * (1 - ease.inCubic(clamp01((e - 0.14) / (GONE - 0.14))));
    return flat && s < 0.30 ? 0 : s;
  };
}

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const cracks = Math.round(fx.p.crackCount);
  const lag = fx.p.echoLag;
  const eGlow = fx.p.edgeGlow;
  const R = fx.p.mirrorSize;
  const shardS = fx.p.shardScale;
  const trailW = fx.p.trailWidth;
  const k = fx.intensity;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onLight = fx.look.backdrop === 'light';
  const chunk = fx.look.chunk;

  const hot: Role = onLight ? 'accent' : 'core';
  const ribbonPaint: readonly Role[] = onLight ? ['accent', 'primary', 'secondary'] : ['accent', 'core', 'primary'];
  const splinterPaint: readonly Role[] = ['primary', 'accent', 'secondary'];
  const glintPaint: readonly Role[] = onLight ? ['accent', 'primary'] : ['core', 'accent', 'primary'];

  const shut = closeScale(flat);
  const introAlpha = flat ? 1 : fade(0.16, 0);
  const shrinkSprites = { size: keys([0, 1], [0.35, 0]) };

  // Main mirror gently sways in a figure-8; the lagging double reflection trails behind by `lag` in both offset and phase.
  const swayAmp = (calm ? 0.03 : 0.11) * R;
  const echoSepX = (0.19 + 0.26 * lag) * R;
  const echoSepY = (0.06 + 0.08 * lag) * R;
  const lagPhase = 0.22 * lag;

  const mainPos = (u: number): readonly [number, number] => [
    Math.sin(u * TAU) * swayAmp,
    0.04 + Math.sin(u * TAU * 2) * swayAmp * 0.4,
  ];
  const echoPos = (u: number): readonly [number, number] => [
    -echoSepX + Math.sin((u - lagPhase) * TAU) * swayAmp * 1.15,
    0.04 + echoSepY + Math.sin((u - lagPhase) * TAU * 2) * swayAmp * 0.5,
  ];

  // Starting position at u=0 for seamless opening handoff.
  const m0 = mainPos(0);
  const e0 = echoPos(0);

  // ---- 1. Lagging doubled-reflection echo mirror trailing out of step behind the true mirror ----
  const echoSize = R * 1.04;
  fx.shape(crackedHandMirror, {
    name: 'echoGhost', loop: false, dur: OPEN,
    pos: (u) => [m0[0] + (e0[0] - m0[0]) * ease.outCubic(u), m0[1] + (e0[1] - m0[1]) * ease.outCubic(u)],
    size: (u) => echoSize * (0.35 + 0.65 * ease.outCubic(u)),
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.45 : 0,
    alpha: flat ? 1 : ramp(0, 0.72, ease.out),
    p: { cracks, edgeGlow: eGlow, phase: 0, ghost: 1, bloom: soft ? 0.75 : 0 },
  });
  fx.shape(crackedHandMirror, {
    name: 'echoGhost', at: OPEN,
    pos: echoPos,
    size: echoSize,
    color: 'secondary', color2: 'primary', color3: 'accent',
    glow: soft ? 0.45 : 0,
    alpha: flat ? 1 : 0.72,
    p: {
      cracks,
      edgeGlow: eGlow,
      phase: (u) => (calm ? 0 : (u - lagPhase) * TAU),
      ghost: 1,
      bloom: soft ? 0.75 : 0,
    },
    close: { size: shut },
  });

  // ---- 2. Lagging echo-pulse rings radiating from the cursed looking glass twice per loop ----
  const ringSize = R * 1.38;
  const flatRingW = Math.max(0.068 * chunk, pix ? 0.11 / Math.max(ringSize, 0.4) : 0);
  const pulsePhase = (u: number): number => {
    const raw = (u * 2) % 1;
    return raw < 0 ? raw + 1 : raw;
  };
  if (flat) {
    fx.shape(solidRing, {
      name: 'echoRings', at: OPEN, pos: [e0[0] * 0.5, 0.15],
      size: ringSize, color: 'accent', color2: 'primary', color3: 'secondary', glow: 0,
      p: {
        radius: (u) => 0.30 + 0.58 * ease.outCubic(pulsePhase(u)),
        width: (u) => {
          const t = pulsePhase(u);
          return t > 0.78 ? 0 : flatRingW * (1 - t * 0.75) * (0.7 + 0.3 * Math.min(1.5, eGlow));
        },
      },
      close: { size: shut },
    });
  } else {
    fx.shape(ring, {
      name: 'echoRings', at: OPEN, pos: [e0[0] * 0.5, 0.15],
      size: ringSize * RING_ROOM, color: 'accent', color2: hot, color3: 'secondary', glow: 0.85,
      alpha: (u) => {
        const t = pulsePhase(u);
        return 0.65 * Math.sin(t * Math.PI) * (1 - t * 0.45) * Math.min(1.4, 0.6 + 0.4 * eGlow);
      },
      p: {
        radius: (u) => (0.30 + 0.60 * ease.outCubic(pulsePhase(u))) / RING_ROOM,
        width: (u) => (0.10 - 0.065 * pulsePhase(u)) / RING_ROOM,
        bloom: 0.8,
      },
      close: { size: shut },
    });
  }

  // ---- 3. Hero ornate silver-backed cracked hand mirror ----
  const mSize = R * 1.22;
  fx.shape(crackedHandMirror, {
    name: 'handMirror', loop: false, dur: OPEN, pos: m0,
    size: (u) => mSize * (0.28 + 0.72 * ease.outBack(u)),
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.34 + 0.12 * Math.min(1.5, eGlow) : 0,
    alpha: introAlpha,
    p: { cracks, edgeGlow: eGlow, phase: 0, ghost: 0, bloom: soft ? 0.85 : 0 },
  });
  fx.shape(crackedHandMirror, {
    name: 'handMirror', at: OPEN, pos: mainPos,
    size: mSize,
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.34 + 0.12 * Math.min(1.5, eGlow) : 0,
    p: {
      cracks,
      edgeGlow: eGlow,
      phase: (u) => (calm ? 0 : u * TAU),
      ghost: 0,
      bloom: soft ? 0.85 : 0,
    },
    close: { size: shut },
  });

  // ---- 4. Five sharp silver mirror shards hanging mid-fall around the cracked mirror ----
  if (shardS > 0) {
    const shSize = R * 1.24 * shardS;
    fx.shape(mirrorShardsRing, {
      name: 'hoverShards', loop: false, dur: OPEN, pos: [0, 0.12],
      size: (u) => shSize * (0.32 + 0.68 * ease.outBack(u)),
      color: 'accent', color2: 'primary', color3: 'secondary',
      glow: soft ? 0.55 : 0, alpha: introAlpha,
      p: { phase: 0, edgeGlow: eGlow, bloom: soft ? 0.8 : 0 },
    });
    fx.shape(mirrorShardsRing, {
      name: 'hoverShards', at: OPEN, pos: [0, 0.12],
      size: shSize,
      color: 'accent', color2: 'primary', color3: 'secondary',
      glow: soft ? 0.55 : 0,
      p: { phase: (u) => (calm ? 0 : u * TAU), edgeGlow: eGlow, bloom: soft ? 0.8 : 0 },
      close: { size: shut },
    });
  }

  // ---- 5. Twin curling prism echo ribbons linking the lagging reflection to the true mirror ----
  if (trailW > 0) {
    const yOffs = [0.46, -0.18] as const;
    for (let i = 0; i < yOffs.length; i++) {
      const yO = yOffs[i]! * R;
      fx.ribbon({
        name: 'prismRibbons', at: OPEN,
        path: (s, u) => {
          const mp = mainPos(u);
          const ep = echoPos(u);
          const uSpan = s * 1.6 - 0.3;
          const x = ep[0] + (mp[0] - ep[0]) * uSpan;
          const baseY = ep[1] + (mp[1] - ep[1]) * uSpan + yO;
          const arc = Math.sin(s * Math.PI) * (0.24 + 0.12 * lag) * R * (i === 0 ? 1 : -1);
          const shimmer = Math.sin(s * 6.0 - u * TAU * 2 + i * 2.2) * (calm ? 0.02 : 0.07) * R * Math.sin(s * Math.PI);
          return [x, baseY + arc + shimmer];
        },
        head: (u) => ease.outCubic(clamp01(pulsePhase(u) / 0.5)),
        tail: (u) => ease.inCubic(clamp01((pulsePhase(u) - 0.42) / 0.52)),
        width: (u) => {
          const t = pulsePhase(u);
          const env = Math.sin(clamp01((t - 0.06) / 0.88) * Math.PI);
          return (pix ? 0.14 : 0.105) * trailW * env;
        },
        taper: (s) => Math.sin(s * Math.PI),
        color: ribbonPaint,
        alpha: 0.9,
        glow: soft ? 0.88 : 0,
        segments: 16,
        close: { size: keys([0, 1], [0.36, 0]), alpha: keys([0, 1], [0.32, 1], [0.38, 0]) },
      });
    }
  }

  // ---- 6. Broken silver mirror splinters slipping downward under real positive gravity ----
  // Uses real downward gravity so a game's gravity/wind/floor options steer the falling shards naturally.
  const splinterN = fx.p.splinterRate * k;
  if (splinterN > 0) {
    fx.sprites({
      name: 'fallingSplinters', at: OPEN * 0.5, sprite: 'shard', rate: splinterN,
      life: [0.55, 0.92],
      from: { shape: 'ring', r: R * 0.55, at: [0, 0.12] },
      dir: DOWN, spread: 0.85, speed: [0.35, 0.95],
      gravity: 3.4, drag: 0.65,
      rot: [0, TAU], spin: calm ? 0 : [-4, 4],
      size: [0.065, 0.12],
      sizeOver: pix ? keys([0, 0.5], [0.18, 1], [0.76, 0.8], [1, 0]) : keys([0, 0.4], [0.18, 1], [0.8, 0.85], [1, 0]),
      alpha: pix ? 1 : 0.92, alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: splinterPaint, glow: soft ? 0.72 : 0,
      close: shrinkSprites,
    });
    // Closing splinter scatter when the mirror hex shatters away on stop().
    fx.sprites({
      name: 'fallingSplinters', when: 'stop', sprite: 'shard', count: Math.min(18, Math.round(splinterN * 0.65 + 4)), emit: 0.08,
      life: [0.22, 0.34],
      from: { shape: 'ring', r: R * 0.5, at: [0, 0.12] },
      speed: [1.1, 2.2], gravity: 3.2, drag: 1.4,
      rot: [0, TAU], spin: calm ? 0 : [-6, 6],
      size: [0.06, 0.11],
      sizeOver: keys([0, 0.6], [0.25, 1], [0.78, 0.7], [1, 0]),
      alpha: pix ? 1 : 0.9, alphaOver: pix ? undefined : fade(0.05, 0.3),
      color: splinterPaint, glow: soft ? 0.75 : 0,
    });
  }

  // ---- 7. Eerie curse-lit reflection glints lifting lazily from the glowing cracks ----
  const glintN = fx.p.glintRate * k;
  if (glintN > 0) {
    fx.sprites({
      name: 'glintMotes', at: OPEN * 0.45, sprite: 'mote', rate: glintN,
      life: [0.55, 0.94],
      from: { shape: 'disc', r: R * 0.62, at: [0, 0.15] },
      dir: UP, spread: 0.9, speed: [0.35, 0.85],
      gravity: -0.85, drag: 0.95,
      wobble: calm ? undefined : { amp: 0.14, freq: 1.8 },
      size: [0.052, 0.095],
      sizeOver: pix ? keys([0, 0.45], [0.2, 1], [0.76, 0.8], [1, 0]) : keys([0, 0.35], [0.2, 1], [0.8, 0.78], [1, 0]),
      alpha: pix ? 1 : 0.92, alphaOver: pix ? undefined : fade(0.1, 0.38),
      color: glintPaint, glow: soft ? 0.88 : 0,
      close: shrinkSprites,
    });
  }

  // ---- 8. Eerie breathing curse light and crystalline chime audio ----
  fx.light({
    name: 'light', loop: false, dur: OPEN, pos: [0, 0.15], color: 'accent',
    intensity: ramp(0, 0.85 * Math.min(1.5, eGlow), ease.out), radius: R * 2.5 + 0.8,
  });
  fx.light({
    name: 'light', at: OPEN, pos: [0, 0.15], color: 'accent',
    intensity: (u) => (0.72 + 0.32 * Math.sin(u * TAU)) * Math.min(1.5, eGlow),
    radius: R * 2.5 + 0.8,
    close: { alpha: keys([0, 1], [GONE, 0]) },
  });

  fx.sound('portal', { loop: true, volume: 0.3 });
  fx.sound('sparkle', { at: 0.06, volume: 0.5 });
  fx.sound('whoosh', { when: 'stop', volume: 0.5 });
  fx.feel({ shake: 0.04 * Math.min(1.5, eGlow) });
}

export default defineEffect({
  id: 'debuff.cracked-mirror-echo-hex',
  title: 'Cracked Mirror Echo Hex',
  category: 'debuff',
  kind: 'echo',
  objects: ['echoGhost', 'handMirror'],
  source: 'cracked-mirror-echo-hex/silver-backed-hand-mirror-hex',
  use: 'An ornate silver-backed hand mirror crazed with glowing curse cracks hovers beside its lagging doubled reflection while broken glass shards hang mid-fall. Sustain on cursed, confused or hexed targets.',
  find: {
    en: [
      'cracked mirror', 'mirror hex', 'broken glass', 'echo curse', 'double reflection', 'mirror debuff',
      'hand mirror', 'silver shards', 'hexed glass', 'confusion curse', 'reflection lag',
    ],
    zh: ['裂镜诅咒', '碎镜幻影', '魔镜诅咒', '延迟倒影', '玻璃碎片', '混乱减益', '镜面咒印'],
  },
  events: ['debuff.curse', 'debuff.confuse', 'debuff.blind'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.35,
  center: [-0.12, 0.02],
  extentMax: 3.9,
  elemental: true,
  params: {
    crackCount: { default: 5, min: 3, max: 8, about: 'Number of glowing radial spider-web cracks crazing the hand mirror glass; rounded to a whole number.' },
    echoLag: { default: 1, min: 0.25, max: 1.8, about: 'Separation distance and phase delay of the lagging doubled mirror reflection behind the main glass.' },
    edgeGlow: { default: 1, min: 0.3, max: 1.8, about: 'Brightness and thickness of the eerie curse light running along every crack and inner bevel.' },
    mirrorSize: { default: 1.25, min: 0.7, max: 1.75, about: 'Overall scale radius of the cursed hand mirror and its echo reflection, in units.' },
    shardScale: { default: 1, min: 0, max: 1.5, about: 'Scale of the five sharp mirror splinters suspended mid-fall around the glass; 0 for none.' },
    trailWidth: { default: 1, min: 0, max: 1.8, about: 'Width of the curling prism echo ribbons linking the mirror to its lagging reflection; 0 for none.' },
    splinterRate: { default: 14, min: 0, max: 36, about: 'Falling silver glass splinters slipping downward off the cracked mirror per second; 0 for none.' },
    glintRate: { default: 16, min: 0, max: 40, about: 'Eerie curse-lit reflection motes drifting upward from the cracks per second; 0 for none.' },
  },
  variants: {
    emeraldHex: {
      about: 'Classic silver-backed hand mirror crazed with glowing jade-green cracks and lagging emerald echoes.',
      colors: ['#d8e6f2', '#3a485e', '#4aff88'],
      params: { crackCount: 7, edgeGlow: 1.5, echoLag: 1.35 },
    },
    phantomDouble: {
      about: 'Wide violet-and-cyan double-vision curse with dramatic echo separation and broad prism ribbons.',
      colors: ['#c4d4ff', '#4b2a85', '#42f5e6'],
      speed: 0.82,
      params: { echoLag: 1.75, trailWidth: 1.65, shardScale: 1.35 },
    },
    gildedShatter: {
      about: 'Antique gold heirloom mirror crazed with eight fractures shedding a brisk shower of glass splinters.',
      colors: ['#ffe6a8', '#6b4218', '#fff4cc'],
      speed: 1.2,
      params: { crackCount: 8, splinterRate: 34, glintRate: 30 },
    },
    crimsonOmen: {
      about: 'Deep ruby-lit cursed looking glass pulsing slowly with intense crimson seams and no prism ribbons.',
      colors: ['#ffd6e0', '#5e1428', '#ff3864'],
      glow: 1.25,
      params: { edgeGlow: 1.75, trailWidth: 0, crackCount: 6 },
    },
    pocketGlass: {
      about: 'Compact pocket mirror hex with three fine cracks, tight echo lag and no suspended shard ring.',
      params: { mirrorSize: 0.78, crackCount: 3, echoLag: 0.45, shardScale: 0, splinterRate: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
