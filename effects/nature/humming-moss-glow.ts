import { clamp01, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { mossHummocks } from '../../shapes/nature-humming-moss-glow.ts';
import { solidRing } from '../../shapes/solid.ts';

type Params =
  | 'humSpeed'
  | 'ridgeWidth'
  | 'glowGain'
  | 'patchRadius'
  | 'ringCount'
  | 'waveWidth'
  | 'spores'
  | 'sporeRise';

const UP = Math.PI / 2;
// 5/3 s = exact whole frames in stepped themes (25 at 15 fps toon, 20 at 12 fps pixel).
const DUR = 5 / 3;
const ROOM = 1.22;

function make(fx: Fx<Params>, calm: boolean): void {
  const speed = fx.p.humSpeed;
  const ridgeW = fx.p.ridgeWidth;
  const gain = fx.p.glowGain;
  const patchR = fx.p.patchRadius;
  const ringN = calm ? Math.min(2, Math.round(fx.p.ringCount)) : Math.round(fx.p.ringCount);
  const waveW = fx.p.waveWidth;
  const rise = fx.p.sporeRise;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const seedPhase = fx.rand.next();

  // Rolling hum progress across the moss bog: synced 1:1 with the luminous humWave ribbon at every humSpeed.
  const mossDur = 1.54;
  const waveAt = 0.08;
  const waveDur = Math.max(0.48, Math.min(1.24, 1.15 / Math.max(0.45, speed)));
  const waveProg = (u: number): number => ease.inOut(clamp01((u * mossDur - waveAt) / waveDur));
  const mossEnv = (u: number): number => {
    if (u < 0.12) return 0.30 + 0.70 * ease.outBack(u / 0.12);
    if (u < 0.72) return 1;
    const c = 1 - ease.inOut(clamp01((u - 0.72) / 0.26));
    return flat && c < 0.08 ? 0 : c;
  };
  const mossQuad = patchR * 1.24 * k;

  // ---- 1. Sphagnum moss hummock cluster on the floor (`hummocks`, `space: 'ground'`).
  if (soft) {
    fx.shape(glow, {
      name: 'hummocks',
      at: 0.04,
      dur: 1.46,
      space: 'ground',
      size: (u) => mossQuad * (1.05 + 0.18 * gain) * mossEnv(u),
      color: 'secondary',
      color2: 'primary',
      glow: 0.75,
      alpha: (u) => (0.24 + 0.2 * gain) * fade(0.10, 0.26)(u),
      p: { power: 1.75 },
    });
  }
  fx.shape(mossHummocks, {
    name: 'hummocks',
    at: 0,
    dur: mossDur,
    space: 'ground',
    size: (u) => mossQuad * mossEnv(u),
    color: 'primary',
    color2: 'accent',
    color3: 'secondary',
    glow: 0.72,
    alpha: flat ? 1 : fade(0.08, 0.26),
    p: {
      wave: waveProg,
      ridge: ridgeW,
      gain,
      phase: seedPhase,
      solid: flat ? 1 : 0,
    },
  });

  // ---- 2. Rolling luminous acoustic hum-wave ribbon sweeping across the moss hummocks (`humWave`).
  const waveSpanX = patchR * 0.96 * k;
  const wavePath = (s: number, u: number): Vec2 => {
    const sw = ease.inOut(u);
    const x = -waveSpanX + 2 * waveSpanX * s;
    const yBase = patchR * 0.80 * k * (1 - 2 * sw);
    const ripple = (calm ? 0.03 : 0.11) * patchR * k * Math.sin(s * Math.PI * 3 - u * TAU * 1.5) * Math.sin(s * Math.PI);
    return [x, yBase + ripple];
  };
  const waveEnv = (u: number): number => {
    const e = Math.sin(u * Math.PI);
    return flat && e < 0.22 ? 0 : e;
  };
  const waveAlpha = (u: number): number => (waveEnv(u) > 0.005 ? 1 : 0);
  if (soft) {
    fx.ribbon({
      name: 'humWave',
      at: waveAt,
      dur: waveDur,
      space: 'ground',
      path: wavePath,
      width: (u) => waveW * (2.2 + 0.65 * gain) * k * waveEnv(u),
      taper: (s) => 0.35 + 0.65 * Math.sin(s * Math.PI),
      color: ['secondary', 'primary', 'accent'],
      alpha: (u) => (0.35 + 0.22 * gain) * waveEnv(u),
      glow: 1,
      segments: 20,
    });
  }
  fx.ribbon({
    name: 'humWave',
    at: waveAt,
    dur: waveDur,
    space: 'ground',
    path: wavePath,
    width: (u) => Math.max(waveW * (flat ? Math.max(1.15, chunk * 0.8) : 1), pix ? 0.11 : 0) * k * waveEnv(u),
    taper: (s) => 0.3 + 0.7 * Math.sin(s * Math.PI),
    color: ['accent', 'core', 'accent'],
    alpha: waveAlpha,
    glow: 0.95,
    segments: 20,
  });

  // ---- 3. Resonant acoustic sound rings pulsing out across the moss as the hum rolls (`rings`).
  for (let i = 0; i < ringN; i += 1) {
    const frac = ringN === 1 ? 0.5 : i / (ringN - 1);
    const rAt = 0.14 + frac * Math.min(0.74, waveDur * 0.72);
    const rDur = 0.50;
    const rPos: Vec2 = [
      (i % 2 === 0 ? -1 : 1) * patchR * 0.18 * frac,
      patchR * 0.45 * (1 - 2 * frac),
    ];
    const rPeak = patchR * (0.72 + 0.25 * gain) * k;
    if (flat) {
      fx.shape(solidRing, {
        name: 'rings',
        at: rAt,
        dur: rDur,
        space: 'ground',
        pos: rPos,
        size: rPeak,
        color: 'accent',
        color2: 'core',
        glow: 0,
        p: {
          radius: ramp(0.22, 0.92, ease.outCubic),
          width: keys([0, 0.09 * chunk], [0.28, 0.075 * chunk], [0.88, 0]),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'rings',
        at: rAt,
        dur: rDur,
        space: 'ground',
        pos: rPos,
        size: rPeak * ROOM,
        color: 'accent',
        color2: 'core',
        glow: 0.9,
        alpha: keys([0, 0], [0.18, 0.82], [1, 0]),
        p: {
          radius: ramp(0.22 / ROOM, 0.92 / ROOM, ease.outCubic),
          width: ramp(0.11 / ROOM, 0.025 / ROOM, ease.out),
          bloom: 0.85,
        },
      });
    }
  }

  // ---- 4. Buoyant glowing moss spores lifting into the woodland air (`spores`, real negative gravity).
  if (fx.p.spores > 0) {
    fx.sprites({
      name: 'spores',
      at: 0.12,
      sprite: 'mote',
      count: fx.p.spores * fx.intensity,
      emit: 0.76,
      life: [0.38, 0.64],
      from: { shape: 'disc', r: patchR * 0.82, at: [0, 0.06] },
      dir: UP,
      spread: 0.55,
      speed: [0.55 * rise, 1.15 * rise],
      gravity: -(1.25 + 0.65 * rise),
      drag: 1.45,
      size: [0.068, 0.125],
      sizeOver: pix
        ? keys([0, 0.35], [0.18, 1], [0.74, 0.75], [1, 0])
        : keys([0, 0.25], [0.18, 1], [0.76, 0.72], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.12, 0.34),
      wobble: calm ? undefined : { amp: 0.14, freq: 1.5 },
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });
  }

  // ---- 5. Sound-struck dew resonance glints sparkling off the brightened moss tufts (`glints`, always active).
  fx.sprites({
    name: 'glints',
    at: 0.14,
    sprite: 'spark',
    count: (8 + 4.5 * gain) * fx.intensity,
    emit: 0.72,
    life: [0.28, 0.52],
    from: { shape: 'disc', r: patchR * 0.78, at: [0, 0.04] },
    dir: UP,
    spread: 1.15,
    speed: [0.35, 1.05],
    gravity: -(0.95 + 0.35 * rise),
    drag: 2.0,
    size: [0.052, 0.088],
    aspect: [1.8, 3.0],
    sizeOver: pix ? keys([0, 0.4], [0.2, 1], [0.75, 0.68], [1, 0]) : fall(0.28),
    alphaOver: pix ? undefined : fade(0.1, 0.34),
    color: ['core', 'accent', 'secondary'],
    glow: 1,
  });

  // ---- 6. Rolling woodland floor glow light (`light`).
  fx.light({
    name: 'light',
    at: 0.04,
    dur: 1.48,
    pos: [0, 0.35],
    color: 'primary',
    intensity: (u) => (0.55 + 0.55 * gain) * keys([0, 0], [0.30, 1.15], [0.72, 0.88], [1, 0])(u),
    radius: patchR * 2.4 + 1,
  });

  fx.feel({ at: 0.14, zoom: 0.02, shake: 0.03 });
  fx.sound('heal', { at: 0.06, volume: 0.52, pitch: 0.88 });
  fx.sound('sparkle', { at: 0.54, volume: 0.42, pitch: 1.12 });
}

export default defineEffect({
  id: 'nature.humming-moss-glow',
  title: 'Humming Moss Glow',
  category: 'nature',
  kind: 'wave',
  objects: ['hummocks'],
  source: 'humming-moss-glow/hummock-ridge-brightening',
  use: 'A low magical hum rolls across a cluster of sphagnum moss hummocks, brightening each cushion in turn with acoustic ripples and lifting glowing spores before settling back into quiet dusk. Play it on forest ground.',
  find: {
    en: [
      'humming moss',
      'moss glow',
      'sphagnum bog',
      'hummock ridge',
      'woodland magic',
      'sound magic',
      'glowing spores',
      'forest hum',
      'moss wave',
    ],
    zh: ['嗡鸣苔藓', '苔藓微光', '沼泽藓丘', '音律魔法', '孢子升腾', '森林回响'],
  },
  events: ['debuff.clear', 'pickup.health'],
  timing: 'once',
  duration: DUR,
  extent: 2.5,
  center: [0, 0.35],
  // At max params (patchRadius 2.15, glowGain 1.5, sporeRise 1.9), the buoyant spores reach ~3.9 above origin
  // (~3.55 from center [0, 0.35]) and the ground moss/rings reach ~3.35 below origin (~3.7 from center).
  extentMax: 4.4,
  elemental: true,
  params: {
    humSpeed: {
      default: 1.0,
      min: 0.45,
      max: 1.85,
      about: 'How swiftly the acoustic hum wave rolls across the moss hummock cluster.',
    },
    ridgeWidth: {
      default: 0.42,
      min: 0.18,
      max: 0.78,
      about: 'Breadth of the glowing hum ridge brightening the moss cushions as it passes.',
    },
    glowGain: {
      default: 0.9,
      min: 0.25,
      max: 1.5,
      about: 'Brightness of the glowing moss crests, resonance rings and dew tips.',
    },
    patchRadius: {
      default: 1.55,
      min: 0.85,
      max: 2.15,
      about: 'Radius of the sphagnum moss hummock cluster on the forest floor, in units.',
    },
    ringCount: {
      default: 3,
      min: 1,
      max: 5,
      about: 'Number of resonant sound rings radiating across the moss as the hum rolls; rounded to a whole number.',
    },
    waveWidth: {
      default: 0.14,
      min: 0.06,
      max: 0.28,
      about: 'Thickness of the rolling luminous hum-wave ribbon sweeping across the moss, in units.',
    },
    spores: {
      default: 24,
      min: 0,
      max: 52,
      about: 'Buoyant glowing moss spores lifting into the air as the hum passes; 0 for none.',
    },
    sporeRise: {
      default: 1.15,
      min: 0.55,
      max: 1.9,
      about: 'How high the buoyant glowing spores climb above the moss cushions.',
    },
  },
  variants: {
    sphagnumBog: {
      about: 'A lush woodland emerald bog: broad glowing hum ridge, pale lime-gold crests and abundant lifting spores.',
      colors: ['#56f28a', '#175e42', '#d9ff70'],
      params: { ridgeWidth: 0.55, glowGain: 1.2, spores: 34 },
    },
    twilightChime: {
      about: 'A slow dreamy cyan-indigo twilight hum: wide moss patch, five harmonic rings and tall drifting spores.',
      colors: ['#52e6ff', '#262473', '#c88aff'],
      speed: 0.75,
      params: { ringCount: 5, sporeRise: 1.65, patchRadius: 1.75, humSpeed: 0.7 },
    },
    harpSnap: {
      about: 'A brisk golden-amber chord sweep across a compact moss bank with a narrow bright ridge and no lifting spores.',
      colors: ['#ffcf4a', '#7a3f12', '#fff4b8'],
      speed: 1.35,
      params: { humSpeed: 1.65, ridgeWidth: 0.22, patchRadius: 1.0, spores: 0 },
    },
    pureWave: {
      about: 'A magenta-rose acoustic hum wave and rising spores with the floor moss hummocks switched off.',
      colors: ['#ff5eb8', '#6b1854', '#ffe07a'],
      params: { waveWidth: 0.24, ringCount: 4, spores: 38 },
      parts: { hummocks: { off: true } },
    },
    shrinkingDarkMoss: {
      about: 'A dark green patch of moss settles on the ground, then shrinks inward until it disappears.',
      colors: ['#396337', '#1f3b24', '#536c37'],
      speed: 0.85,
      glow: 0,
      params: { patchRadius: 2, glowGain: 0.25, ridgeWidth: 0.22, spores: 0 },
      parts: { humWave: { off: true }, rings: { off: true }, light: { off: true } },
    },
    snowVeil: {
      about: 'A snow-covered moss patch pulsing softly through a cold white veil of filtered light, sound rings and frost spores.',
      colors: ['#e6f5ff', '#25486a', '#8ff0c0', '#ffffff'],
      speed: 0.85,
      glow: 0.75,
      params: { humSpeed: 0.8, ridgeWidth: 0.6, glowGain: 0.75, patchRadius: 1.9, ringCount: 4, waveWidth: 0.18, spores: 30, sporeRise: 1.1 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
