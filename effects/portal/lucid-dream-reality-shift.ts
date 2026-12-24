import { defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { dreamCommandRing, dreamPlain, dreamSigil } from '../../shapes/portal-lucid-dream-reality-shift.ts';

type Params =
  | 'reach'
  | 'ringSpeed'
  | 'ochreStrength'
  | 'ringCount'
  | 'ringWidth'
  | 'grain'
  | 'motes'
  | 'wisps';

const DURATION = 1.25;
// Extra quad margin around ground rings so soft glow never clips into flat quad edges.
const ROOM = 1.12;

/** Shared builder for normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const reach = fx.p.reach;
  const speed = (calm ? 0.72 : 1) * fx.p.ringSpeed;
  const strength = fx.p.ochreStrength;
  const ringCount = calm ? 1 : Math.round(fx.p.ringCount);
  const ringW = fx.p.ringWidth;
  const grain = fx.p.grain;
  const k = Math.sqrt(fx.intensity);
  const phase = fx.rand.next();

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const onLight = fx.look.backdrop === 'light';

  // Effective wave travel duration: faster ringSpeed reaches the horizon earlier and lingers gently as it thins.
  const waveDur = Math.min(DURATION - 0.12, Math.max(0.56, 0.88 / speed));
  const plainQuad = reach * ROOM;

  // ---- 1. Awakened Dream Plain Wake (ground wash / painted grass brushstrokes behind the advancing ring) ----
  // Sweeps outward in lockstep with the lead command ring, then lifts away cleanly before the end with zero pop.
  const wakeDur = Math.min(DURATION - 0.08, waveDur + 0.18);
  fx.shape(dreamPlain, {
    name: 'wake',
    at: 0.03,
    dur: wakeDur,
    space: 'ground',
    size: plainQuad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.55 : 0,
    alpha: flat
      ? (u) => (u > 0.86 ? 0 : 1)
      : keys([0, 0], [0.1, Math.min(1, 0.74 + 0.20 * strength)], [0.64, Math.min(1, 0.62 + 0.16 * strength)], [0.94, 0]),
    p: {
      front: (u) => 0.12 + (0.86 / ROOM) * ease.outCubic(Math.min(1, u / 0.68)),
      inner: (u) => {
        if (u < 0.26) return 0;
        return (0.88 / ROOM) * ease.inCubic(Math.min(1, (u - 0.26) / 0.62));
      },
      strength,
      grain,
      fade: (u) => {
        if (u < 0.1) return ease.out(u / 0.1);
        if (u > 0.56) return Math.max(0, 1 - ease.in((u - 0.56) / 0.30));
        return 1;
      },
      solid: flat ? 1 : 0,
      phase,
    },
  });

  // ---- 2. Spoken Command Sigil underfoot at the moment the word is spoken ----
  const sigilCore: Role = onLight && !fx.recoloured('sigil') ? 'primary' : 'core';
  const sigilWidth = (0.072 * Math.max(0.85, Math.sqrt(chunk))) * (0.75 + 0.25 * ringW);
  fx.shape(dreamSigil, {
    name: 'sigil',
    at: 0,
    dur: Math.min(0.62, 0.54 / Math.sqrt(speed)),
    space: 'ground',
    size: (u) => reach * 0.44 * (0.28 + 0.72 * ease.outBack(Math.min(1, u / 0.38))),
    color: sigilCore,
    color2: 'accent',
    color3: 'primary',
    glow: soft ? 0.88 : 0.08,
    alpha: flat ? (u) => (u > 0.84 ? 0 : 1) : keys([0, 0], [0.14, 0.95], [0.65, 0.7], [0.94, 0]),
    p: {
      radius: 0.76,
      width: flat
        ? (u) => {
            if (u > 0.82) return 0;
            return sigilWidth * (1 - 0.70 * ease.in(Math.max(0, (u - 0.35) / 0.47)));
          }
        : keys([0, sigilWidth * 1.15], [0.4, sigilWidth], [0.94, 0]),
      spin: calm ? 0 : 0.75,
      solid: flat ? 1 : 0,
      phase,
    },
  });

  // ---- 3. Concentric Spoken Command Rings spreading outward and thinning away at the horizon ----
  // Well-staggered nested rings so multiple command ripples read distinctly across the plain as they thin out.
  const leadCore: Role = onLight ? 'accent' : 'core';
  const maxSpan = DURATION - 0.12;
  const gap = ringCount > 1 ? Math.min(0.115, Math.max(0.065, (maxSpan - waveDur * 0.72) / (ringCount - 1))) : 0;
  for (let i = 0; i < ringCount; i += 1) {
    const start = 0.02 + i * gap;
    const dur = Math.max(0.42, Math.min(DURATION - 0.06 - start, waveDur * (1 - i * 0.04)));
    const weight = 1 - i * 0.13;
    const rawW = (0.114 / ROOM) * ringW * weight * Math.max(0.9, chunk * 0.82);
    // Keep pixel-art rings wide enough to survive art-pixel quantization across the full plain before thinning at the horizon.
    const baseW = pix ? Math.max(rawW, 0.115 * weight) : rawW;
    // Nested target radii keep trailing ripples cleanly inside the lead wave instead of bunching at one edge.
    const maxR = (0.90 - i * 0.085) / ROOM;
    const ringPrimary: Role = i % 2 === 0 ? 'primary' : 'accent';
    const ringLead: Role = i === 0 ? leadCore : 'primary';
    const ringTrail: Role = 'secondary';

    fx.shape(dreamCommandRing, {
      name: 'rings',
      at: start,
      dur,
      space: 'ground',
      size: plainQuad,
      color: ringPrimary,
      color2: ringLead,
      color3: ringTrail,
      glow: soft ? 0.85 : 0,
      alpha: flat
        ? (u) => (u > 0.84 ? 0 : 1)
        : keys([0, 0], [0.08, Math.min(1, 0.84 + 0.14 * strength) * weight], [0.64, 0.56 * weight], [0.94, 0]),
      p: {
        radius: (u) => 0.09 / ROOM + (maxR - 0.09 / ROOM) * ease.outCubic(u),
        width: flat
          ? (u) => {
              if (u > 0.82) return 0;
              const w = baseW * (1.15 - 0.68 * ease.out(u / 0.82));
              return w < (pix ? 0.036 : 0.024) ? 0 : w;
            }
          : (u) => baseW * (1.15 - 0.98 * ease.out(Math.min(1, u / 0.92))),
        grain,
        solid: flat ? 1 : 0,
        phase: (phase + i * 0.31) % 1,
      },
    });
  }

  // ---- 4. Rising Warm Plain Motes (buoyant pollen/spores lifting off the shifted grass) ----
  // Real negative gravity (-1.5) provides upward lift so Styling.gravity & wind visibly reach them.
  const moteCount = Math.round(fx.p.motes * k);
  const motePaint: readonly Role[] = onLight
    ? ['accent', 'primary', 'secondary']
    : ['core', 'accent', 'primary', 'secondary'];
  const moteSizeOver = pix
    ? keys([0, 0.35], [0.16, 1], [0.72, 0.85], [1, 0])
    : keys([0, 0.2], [0.16, 1], [0.72, 0.78], [1, 0.1]);
  const moteAlphaOver = pix ? undefined : fade(0.12, 0.4);

  if (moteCount > 0) {
    fx.sprites({
      name: 'motes',
      at: 0.05,
      sprite: 'mote',
      count: moteCount,
      emit: Math.min(0.42, waveDur * 0.46),
      life: [0.42, 0.68],
      from: { shape: 'disc', r: reach * 0.64 },
      speed: [0.35 * speed, 0.85 * speed],
      gravity: -1.5,
      drag: 1.1,
      wobble: { amp: calm ? 0.01 : 0.09, freq: 1.3 },
      size: [0.072, 0.122],
      sizeOver: moteSizeOver,
      alphaOver: moteAlphaOver,
      color: motePaint,
      glow: 0.9,
    });
  }

  // ---- 5. Skimming Pigment Wisps racing just behind the command wave ----
  const wispCount = Math.round(fx.p.wisps * k);
  const wispPaint: readonly Role[] = ['accent', 'primary', 'secondary'];
  const wispSizeOver = pix
    ? keys([0, 0.4], [0.15, 1], [0.7, 0.8], [1, 0])
    : keys([0, 0.25], [0.15, 1], [0.7, 0.7], [1, 0.08]);

  if (wispCount > 0) {
    fx.sprites({
      name: 'wisps',
      at: 0.04,
      sprite: 'spark',
      count: wispCount,
      emit: Math.min(0.36, waveDur * 0.36),
      life: [0.32, 0.54],
      from: { shape: 'ring', r: reach * 0.34 },
      speed: [1.35 * speed, 2.25 * speed],
      gravity: -0.95,
      drag: 2.1,
      rot: 'velocity',
      size: [0.058, 0.09],
      aspect: [2.4, 3.8],
      sizeOver: wispSizeOver,
      alphaOver: pix ? undefined : fade(0.08, 0.42),
      color: wispPaint,
      glow: 0.95,
    });
  }

  // ---- 6. Expanding Warm Ground Light ----
  fx.light({
    name: 'light',
    at: 0.02,
    dur: Math.min(DURATION - 0.08, waveDur + 0.18),
    color: 'primary',
    intensity: keys([0, 0], [0.12, 1.45 * Math.min(1.4, strength)], [0.58, 0.65], [0.92, 0]),
    radius: reach * 2.4,
  });

  // Spoken command impact feel and shifting audio sweep.
  fx.feel({ at: 0.02, zoom: 0.028, shake: 0.07 });
  fx.sound('sweep', { at: 0.02, volume: 0.65, pitch: 0.88 });
  fx.sound('sparkle', { at: 0.14, volume: 0.42, pitch: 0.92 });
}

export default defineEffect({
  id: 'portal.lucid-dream-reality-shift',
  title: 'Lucid Dream Reality Shift',
  category: 'portal',
  kind: 'rings',
  objects: [],
  source: 'lucid-dream-reality-shift/sleeper-ochre-command-ring',
  use: 'A spoken command sends concentric rings of warm pigment sweeping outward across a dreamed plain, awakening textured ground behind the wave before thinning away at the horizon; place it at the dreamer\'s feet.',
  find: {
    en: [
      'lucid dream', 'reality shift', 'command ring', 'ochre ring', 'dream wave',
      'world repaint', 'ground wave', 'reality ripple', 'painted plain', 'dream pulse',
    ],
    zh: ['清醒梦', '现实切换', '梦境波纹', '指令光环', '大地染色', '梦境重构', '空间波动'],
  },
  events: ['spell.cast', 'teleport.in'],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  extentMax: 4.3,
  elemental: true,
  params: {
    reach: {
      default: 2.3, min: 1.3, max: 3.5,
      about: 'How far the command rings and painted ground wake spread outward across the plain, in units.',
    },
    ringSpeed: {
      default: 1, min: 0.55, max: 1.65,
      about: 'How swiftly the command rings rush outward toward the horizon before thinning away.',
    },
    ochreStrength: {
      default: 1, min: 0.3, max: 1.7,
      about: 'Strength and richness of the warm pigment wake left behind the spreading ring.',
    },
    ringCount: {
      default: 3, min: 1, max: 5,
      about: 'Number of concentric command rings spreading outward from the dreamer\'s feet; rounded to a whole number.',
    },
    ringWidth: {
      default: 1, min: 0.5, max: 1.8,
      about: 'Thickness of the spreading command rings before they thin away at the horizon.',
    },
    grain: {
      default: 1, min: 0.3, max: 2,
      about: 'Scale and liveliness of the painterly grass and brushstroke texture across the shifted plain.',
    },
    motes: {
      default: 20, min: 0, max: 48,
      about: 'Buoyant warm motes rising from the awakened plain behind the wave; 0 for none.',
    },
    wisps: {
      default: 14, min: 0, max: 34,
      about: 'Pigment streaks skimming outward just behind the command rings; 0 for none.',
    },
  },
  variants: {
    ochrePlain: {
      about: 'The classic golden-ochre command wave: rich sunlit amber pigment, three broad rings and lush rising pollen motes.',
      colors: ['#e8a030', '#9e4e18', '#ffe078'],
      params: { ochreStrength: 1.35, ringCount: 3, ringWidth: 1.25, motes: 28 },
    },
    twilight: {
      about: 'A slow, hushed twilight dream shift: five delicate violet-and-cyan rings gliding gently across a wide plain.',
      colors: ['#8c5cff', '#2b2478', '#5cf0ff'],
      speed: 0.78,
      params: { reach: 2.9, ringSpeed: 0.75, ringCount: 5, ringWidth: 0.65, wisps: 8 },
    },
    commandSnap: {
      about: 'A sharp single-word shockwave: one fast, heavy crimson-gold ring snapping outward with brisk streaks and no motes.',
      colors: ['#ff5a36', '#7d1b28', '#ffd24d'],
      params: { reach: 1.85, ringSpeed: 1.5, ringCount: 1, ringWidth: 1.5, motes: 0, wisps: 26 },
    },
    verdant: {
      about: 'An emerald spring awakening across the plain: lush textured grass wake, high grain and dense rising motes with no sigil.',
      colors: ['#4cd97b', '#1b6e4b', '#d9ff66'],
      params: { ochreStrength: 1.45, grain: 1.65, motes: 36 },
      parts: { sigil: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
