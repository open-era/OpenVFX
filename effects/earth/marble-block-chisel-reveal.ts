import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { marbleSlab } from '../../shapes/earth-marble-block-chisel-reveal.ts';
import { solidRing } from '../../shapes/solid.ts';
import { ripple } from '../../shapes/warp.ts';

type Param =
  | 'blockSize'
  | 'knockPitch'
  | 'ringLength'
  | 'veinDensity'
  | 'ringCount'
  | 'blockAspect'
  | 'chips'
  | 'dust';

const DURATION = 1.38;
const ROOM = 1.24;
const UP = Math.PI / 2;

/**
 * Shared builder for normal and reduced-motion plays.
 * In calm (reduced motion), the air distortion warp, camera shake and brisk chip burst ease down into a steady
 * veined marble blank with a gentle resonant pulse and slow settling dust, preserving all audio and cues.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const B = fx.p.blockSize * k;
  const pitch = fx.p.knockPitch;
  const ringLen = fx.p.ringLength;
  const veins = fx.p.veinDensity;
  const ringCount = Math.round(fx.p.ringCount);
  const aspect = fx.p.blockAspect;
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Resonance duration scales cleanly with ringLength while filling the active window cleanly inside DURATION.
  const slabDur = Math.min(DURATION * 0.94, 1.24 * Math.pow(ringLen, 0.36));
  const waveDur = Math.min(slabDur * 0.94, (1.04 * Math.pow(ringLen, 0.4)) / Math.pow(pitch, 0.3));

  // ---- 1. Marble block: 3D-faceted veined marble blank carrying concentric internal knock rings and glowing veins.
  fx.shape(marbleSlab, {
    name: 'marbleBlock',
    dur: slabDur,
    size: B * ROOM,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.56 : 0.08,
    alpha: flat ? 1 : keys([0, 0.9], [0.06, 1], [0.78, 0.94], [1, 0]),
    p: {
      progress: (u) => u,
      wave: (u) => Math.min(1, 0.08 + (u * slabDur) / Math.max(waveDur, 0.25)),
      veins,
      rings: ringCount,
      pitch,
      aspect,
      bloom: soft ? 1.0 : 0,
      phase,
    },
  });

  // ---- 2. Knock pulse: crisp knuckle/chisel impact flash at the struck face plus outward acoustic ring & ripple.
  const flashSize = (0.36 + 0.12 / pitch) * k;
  const flashDur = Math.min(0.42, slabDur * 0.4);
  fx.shape(disc, {
    name: 'knockPulse',
    dur: flashDur,
    size: flat
      ? keys([0, 0.45 * flashSize], [0.16, flashSize], [0.8, 0.18 * flashSize], [0.94, 0], [1, 0])
      : keys([0, 0.4 * flashSize], [0.15, flashSize], [1, 0.08 * flashSize]),
    color: 'accent',
    color2: 'core',
    glow: soft ? 0.95 : 0.2,
    alpha: flat ? 1 : keys([0, 0.9], [0.14, 1], [0.7, 0.45], [1, 0]),
    p: { radius: 0.72, bloom: soft ? 1.05 : 0 },
  });

  // Expanding outer resonant sound ring extending beyond the marble block edges.
  // Generous quad size keeps bloom strictly inside the quad border on every frame.
  const pulseDur = Math.min(waveDur * 0.95, DURATION * 0.82);
  const outerRingR = B * (1.28 + 0.14 * Math.sqrt(ringLen));
  if (flat) {
    fx.shape(solidRing, {
      name: 'knockPulse',
      at: 0.015,
      dur: pulseDur,
      size: outerRingR,
      color: 'accent',
      color2: 'core',
      glow: 0,
      p: {
        radius: ramp(0.14, 0.82, ease.outCubic),
        width: keys([0, 0.13 * chunk], [0.22, 0.1 * chunk], [0.88, 0], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'knockPulse',
      at: 0.015,
      dur: pulseDur,
      size: outerRingR * 1.32,
      color: 'accent',
      color2: 'core',
      glow: 0.92,
      alpha: keys([0, 0.88], [0.14, calm ? 0.65 : 0.95], [0.74, 0.52], [1, 0]),
      p: {
        radius: ramp(0.1, 0.64, ease.outCubic),
        width: ramp(0.095 / Math.sqrt(pitch), 0.022 / Math.sqrt(pitch), ease.out),
        bloom: 0.9,
      },
    });
  }

  // Subtle acoustic shock ripple bending the background around the struck marble blank.
  if (!calm) {
    fx.post(ripple, {
      name: 'knockPulse',
      anchored: true,
      at: 0.02,
      dur: Math.min(pulseDur, 0.85),
      alpha: fall(0.24, ease.out),
      fallback: 'none',
      p: {
        radius: ramp(0.15 * B, 1.18 * B, ease.outCubic),
        width: ramp(0.26 * B, 0.42 * B),
        strength: 0.11 * Math.min(1.4, B / 1.4),
      },
    });
  }

  fx.light({
    name: 'knockPulse',
    dur: slabDur,
    color: 'accent',
    radius: B * 2.5,
    intensity: keys([0, 1.5], [0.2, calm ? 0.85 : 1.3], [0.75, 0.45], [1, 0]),
  });

  // ---- 3. Chisel glints: four raking crystalline fracture arcs flashing outward from the knock along stone veins.
  const glintCount = 4;
  const glintW = (0.095 + 0.035 / pitch) * (flat ? Math.sqrt(chunk) : 1) * k;
  const glintDur = Math.min(waveDur * 0.74, slabDur * 0.68);
  for (let i = 0; i < glintCount; i += 1) {
    const baseAngle = phase * TAU + (i * TAU) / glintCount + 0.35;
    const curveSign = i % 2 === 0 ? 1 : -1;
    const rayLen = B * (0.76 + 0.16 * (i % 2)) * (0.85 + 0.15 * Math.sqrt(aspect));
    fx.ribbon({
      name: 'chiselGlints',
      at: 0.02 + i * 0.035,
      dur: glintDur,
      segments: 18,
      path: (s, u): Vec2 => {
        const dist = (0.12 + 0.88 * s) * rayLen * (0.82 + 0.18 * u);
        const ang = baseAngle + curveSign * 0.24 * Math.sin(s * Math.PI * 1.15) + curveSign * 0.08 * u;
        return [Math.cos(ang) * dist, Math.sin(ang) * dist];
      },
      head: keys([0, 0.25], [0.35, 1], [1, 1]),
      tail: keys([0, 0], [0.28, 0.08], [0.92, 1], [1, 1]),
      width: keys([0, 0], [0.12, glintW], [0.72, glintW * 0.82], [0.95, 0], [1, 0]),
      taper: (s) => 0.15 + 0.85 * Math.sin(s * Math.PI),
      color: i % 2 === 0 ? ['core', 'accent', 'primary'] : ['accent', 'secondary', 'core'],
      alpha: 1,
      glow: soft ? 0.92 : 0.22,
    });
  }

  // ---- 4. Stone chips: crisp marble flakes shaken loose by the knock, tumbling downward under real gravity.
  if (fx.p.chips >= 1) {
    const chipLifeMax = Math.min(0.86, DURATION - 0.18);
    fx.sprites({
      name: 'stoneChips',
      sprite: 'shard',
      at: 0.02,
      count: fx.p.chips * n,
      emit: 0.14,
      life: [chipLifeMax * 0.55, chipLifeMax],
      from: { shape: 'ring', r: B * 0.58 },
      dir: UP,
      spread: 2.35,
      speed: calm ? [0.75, 1.45] : [1.45, 2.75],
      drag: 1.4,
      gravity: 6.4,
      spin: calm ? [-2.5, 2.5] : [-8.5, 8.5],
      size: [0.08, 0.142],
      aspect: [1.3, 2.3],
      sizeOver: pix
        ? keys([0, 0.6], [0.14, 1], [0.72, 0.85], [1, 0])
        : keys([0, 0.5], [0.12, 1], [0.76, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.04, 0.34),
      color: ['primary', 'secondary', 'core', 'accent'],
      glow: soft ? 0.64 : 0.14,
    });
  }

  // ---- 5. Marble dust: fine stone powder lifted off the struck face and settling slowly under real gravity.
  if (fx.p.dust >= 1) {
    const dustEmit = Math.min(0.32, slabDur * 0.3);
    const dustLifeMax = Math.min(slabDur * 0.78, DURATION - dustEmit - 0.08);
    fx.sprites({
      name: 'marbleDust',
      sprite: 'mote',
      at: 0.03,
      count: fx.p.dust * n,
      emit: dustEmit,
      life: [dustLifeMax * 0.56, dustLifeMax],
      from: { shape: 'disc', r: B * 0.72 },
      dir: UP,
      spread: 2.8,
      speed: calm ? [0.24, 0.58] : [0.5, 1.25],
      drag: 2.3,
      gravity: 1.6,
      size: [0.062, 0.115],
      sizeOver: pix
        ? keys([0, 0.45], [0.16, 1], [0.7, 0.85], [1, 0])
        : keys([0, 0.35], [0.16, 1], [0.74, 0.78], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.36),
      color: ['secondary', 'primary', 'core', 'accent'],
      glow: soft ? 0.72 : 0.16,
    });
  }

  // ---- Feel and sound: crisp stone knuckle knock followed by a resonant crystalline ring tail.
  fx.feel(calm ? { hitstop: 18 } : { shake: 0.18, zoom: 0.015 });
  fx.sound('hit', { volume: 0.68, pitch: 0.85 * pitch });
  fx.sound('sparkle', { at: 0.03, volume: 0.52, pitch: 0.92 * pitch });
  fx.sound('pop', { at: 0.08, volume: 0.34, pitch: 1.08 * pitch });
}

export default defineEffect({
  id: 'earth.marble-block-chisel-reveal',
  title: 'Marble Block Chisel Reveal',
  category: 'earth',
  kind: 'rings',
  objects: ['marbleBlock'],
  use: 'A knuckle or chisel raps a veined pale marble blank, sending concentric resonant rings and raking fracture glints across the stone while chips and fine dust settle. Play it on stone inspection, block selection or carved reveals.',
  find: {
    en: ['marble block', 'chisel reveal', 'stone knock', 'marble ring', 'sculptor stone', 'veined marble', 'stone test', 'masonry tap'],
    zh: ['大理石块', '凿刻显形', '敲石回响', '石纹共振', '雕石选料', '玉石脆响'],
  },
  events: ['break.stone', 'hit.blocked', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  center: [0, 0],
  // At blockSize 2.2, ringLength 1.6 and falling stone chips, furthest visible reach stays within ~4.1 units.
  extentMax: 4.3,
  elemental: true,
  needs: ['scene-image'],
  source: 'marble-block-chisel-reveal/marble-blank-knock-ring',
  params: {
    blockSize: {
      default: 1.55,
      min: 1.0,
      max: 2.2,
      about: 'Overall size of the chamfered marble blank and its outward knock ring, in units.',
    },
    knockPitch: {
      default: 1.0,
      min: 0.65,
      max: 1.65,
      about: 'Acoustic pitch of the stone knock: lower values send broad hollow waves, higher values send crisp fast rings.',
    },
    ringLength: {
      default: 1.0,
      min: 0.6,
      max: 1.6,
      about: 'How long the marble block and its glowing knock ring resonate before fading out.',
    },
    veinDensity: {
      default: 2.4,
      min: 1.2,
      max: 4.2,
      about: 'Frequency and intricacy of the natural mineral veins lit across the marble face.',
    },
    ringCount: {
      default: 2,
      min: 1,
      max: 3,
      about: 'Number of concentric resonant knock rings travelling across the marble blank; rounded to a whole number.',
    },
    blockAspect: {
      default: 0.92,
      min: 0.72,
      max: 1.38,
      about: 'Width-to-height proportion of the marble block: 0.72 tall stele, 1.38 wide lintel slab.',
    },
    chips: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Chiseled marble chips shaken loose from the face and tumbling down under gravity; 0 for none.',
    },
    dust: {
      default: 18,
      min: 0,
      max: 36,
      about: 'Fine marble dust motes lifted by the tap and drifting down through the air; 0 for none.',
    },
  },
  variants: {
    carraraTap: {
      about: 'A pale ivory-and-slate studio tap on a tall Carrara stele with gentle golden vein shimmer and lingering ring.',
      colors: ['#e8eef5', '#4c5e75', '#ffd88a', '#ffffff'],
      speed: 0.85,
      params: { blockAspect: 0.75, ringLength: 1.45, veinDensity: 3.1, chips: 6 },
    },
    obsidianSplit: {
      about: 'A heavy violet-crimson mallet blow on a broad volcanic block with triple crisp rings, heavy chips and strong shake.',
      colors: ['#b066ff', '#3a1b5c', '#ff5478', '#fff5f8'],
      speed: 1.25,
      shake: 2.0,
      params: { blockAspect: 1.32, knockPitch: 1.5, ringCount: 3, chips: 26 },
    },
    jadeStele: {
      about: 'A tall celadon-jade temple slab ringing with a deep single harmonic pulse, bright mint glints and no loose chips.',
      colors: ['#56e0a5', '#1d5948', '#b8ff6b', '#f2fff8'],
      params: { blockAspect: 0.74, knockPitch: 0.72, ringCount: 1, veinDensity: 3.6 },
      parts: { stoneChips: { off: true } },
    },
    quarryDust: {
      about: 'A compact sun-baked limestone blank releasing a thick sandstone dust puff with chisel glints switched off.',
      colors: ['#f0c078', '#7a4d2b', '#ffe8a8', '#fffaf0'],
      scale: 0.82,
      params: { blockSize: 1.28, dust: 34, chips: 18, ringLength: 0.78 },
      parts: { chiselGlints: { off: true } },
    },
    soapBlockTap: {
      about: 'A soft creamy soap bar tapped gently, sending pale aqua ripples outward with no chips or fracture glints.',
      colors: ['#f8f2e3', '#aed4e6', '#5fe0d8', '#ffffff'],
      speed: 0.9,
      glow: 1.15,
      params: {
        blockSize: 1.7,
        blockAspect: 1.34,
        knockPitch: 0.74,
        ringCount: 3,
        ringLength: 1.5,
        veinDensity: 1.5,
        chips: 0,
        dust: 8,
      },
      parts: { chiselGlints: { off: true }, stoneChips: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
