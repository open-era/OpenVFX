import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { clarinetBody, clarinetGlow, clarinetHalo, clarinetNote, clarinetRipple } from '../../shapes/clarinet-glow-notes.ts';

type Params = 'notes' | 'size' | 'glow' | 'ripple' | 'drift' | 'sway' | 'motes' | 'hold';

const DURATION = 3;
const HOLE_COUNT = 7;
const BODY_W = 0.8;
const BODY_QH = 1.62;
const BODY_H = 1.42;
const BODY_Y = 0.1;
const BELL_Y = -0.9;
const HALO_QUAD = 1.58;
const RIPPLE_QUAD = 1.3;

// Per-note characters, cycling through the bar: open tone holes, glow strength, pitch, glyph shape and drift side.
const OPEN = [5, 2, 6, 3, 4, 1] as const;
const STRENGTH = [1, 0.84, 0.96, 0.88, 1, 0.82] as const;
const PITCH = [0.78, 0.98, 1.14, 0.9, 1.04, 0.86] as const;
const PAIR = [0, 1, 0, 0, 1, 0] as const;
const SIDE = [-1, 1, -1, 1, -1, 1] as const;

const smooth = (a: number, b: number, x: number): number => {
  const t = clamp01((x - a) / (b - a));
  return t * t * (3 - 2 * t);
};

/** Both builds share this: `calm` is the reduced-motion version, a gentler glow and slower, lower notes. */
function make(fx: Fx<Params>, calm: boolean): void {
  const notes = Math.max(2, Math.min(6, Math.round(fx.p.notes)));
  const size = fx.p.size;
  const glow = fx.p.glow;
  const ripple = fx.p.ripple;
  const drift = fx.p.drift;
  const sway = fx.p.sway;
  const motes = fx.p.motes;
  const hold = fx.p.hold;

  const s = size * Math.pow(fx.intensity, 0.14);
  const Tb = DURATION / notes;
  const calmK = calm ? 0.5 : 1;

  const flip = fx.rand.next() < 0.5 ? -1 : 1;

  const beatAt = (u: number): { i: number; p: number } => {
    const x = clamp01(u) * notes;
    const i = Math.min(notes - 1, Math.max(0, Math.floor(x)));
    return { i, p: x - i };
  };
  const strengthOf = (i: number): number => STRENGTH[i % STRENGTH.length] ?? 1;
  const openOf = (i: number): number => OPEN[i % OPEN.length] ?? 4;
  const pairOf = (i: number): number => PAIR[i % PAIR.length] ?? 0;
  const sideOf = (i: number): number => (SIDE[i % SIDE.length] ?? 1) * flip;
  const pitchOf = (i: number): number => PITCH[i % PITCH.length] ?? 1;

  // Envelope of one note, in seconds `t` since its beat began; `delay` shifts its onset. It rises fast and is back
  // at zero before the next beat starts, so every layer closes across the loop seam.
  const noteEnv = (t: number, delay: number): number => {
    const tt = t - delay;
    if (!(tt > 0) || tt >= Tb) return 0;
    const end = Math.min(hold * Tb, Tb - delay - 0.012);
    if (!(end > 0.06) || tt >= end) return 0;
    const up = Math.min(0.05, end * 0.4);
    const rise = ease.out(tt / up);
    const q = clamp01((tt - up) / Math.max(0.02, end - up));
    return rise * (1 - q) ** 1.8;
  };
  const pulseAt = (u: number): number => {
    const { i, p } = beatAt(u);
    return clamp01(noteEnv(p * Tb, 0) * strengthOf(i) * (0.75 + 0.25 * glow) * calmK);
  };
  const heatAt = (u: number): number => {
    const { i, p } = beatAt(u);
    return clamp01(noteEnv(p * Tb, 0) * strengthOf(i) * (0.45 + 0.55 * glow) * calmK);
  };
  const openAt = (u: number): number => openOf(beatAt(u).i);
  const frontAt = (u: number): number => {
    const { p } = beatAt(u);
    return clamp01((p / 0.6) * (calm ? 0.85 : 1));
  };
  const frontAAt = (u: number): number => {
    const { i, p } = beatAt(u);
    return clamp01(Math.min(1, p * 14) * (1 - clamp01(p / 0.62)) ** 1.3 * strengthOf(i) * (0.6 + 0.4 * glow) * calmK);
  };
  const bellAt = (u: number): number => {
    const { i, p } = beatAt(u);
    return clamp01(noteEnv(p * Tb, 0.05) * strengthOf(i) * (0.6 + 0.4 * glow) * calmK);
  };

  const bodyPos: readonly [number, number] = [0, BODY_Y * s];
  const midY = BODY_Y * s;
  const bellY = (BODY_Y + BELL_Y * BODY_H) * s;

  // 1. Aura behind the clarinet, swelling with each note.
  const haloScale = (u: number): number => (0.86 + 0.14 * glow) * s * (0.90 + 0.12 * pulseAt(u));
  fx.shape(clarinetHalo, {
    name: 'halo',
    at: 0,
    dur: DURATION,
    pos: bodyPos,
    size: [(u: number) => HALO_QUAD * haloScale(u), (u: number) => HALO_QUAD * haloScale(u)],
    color: 'accent',
    color2: 'secondary',
    color3: 'primary',
    glow: 0.5,
    alpha: (u: number) => clamp01(0.32 + 0.68 * pulseAt(u)),
    p: { rx: 0.52, ry: 0.9 },
  });

  // 2. Ripples that pulse out from the clarinet centre, one per note, behind the instrument.
  const ringLife = Math.min(0.95, Math.max(0.55, 1.4 * Tb));
  const ringSize = RIPPLE_QUAD * ripple * s;
  const calmTravel = calm ? 0.55 : 1;
  for (let i = 0; i < notes; i++) {
    const at = i * Tb;
    fx.shape(clarinetRipple, {
      name: 'ripples',
      at,
      dur: DURATION,
      pos: [0, midY] as readonly [number, number],
      size: [ringSize, ringSize],
      color: 'secondary',
      color2: 'core',
      color3: 'primary',
      glow: 0.62,
      alpha: (u: number) => {
        const t = u * DURATION;
        if (!(t > 0) || t >= ringLife) return 0;
        const q = t / ringLife;
        return clamp01(Math.min(1, q / 0.07) * (1 - smooth(0.7, 1, q)));
      },
      p: {
        radius: (u: number) => 0.3 + 0.68 * calmTravel * ease.outCubic(clamp01((u * DURATION) / ringLife)),
        width: (u: number) => (0.11 - 0.07 * clamp01((u * DURATION) / ringLife)) * (calm ? 0.85 : 1),
        glow: (u: number) => 0.65 + 0.45 * (1 - clamp01((u * DURATION) / ringLife)),
      },
    });
  }

  // 3. The clarinet itself (object part): body, keys, tone-hole rings and bell.
  fx.shape(clarinetBody, {
    name: 'clarinet',
    at: 0,
    dur: DURATION,
    pos: bodyPos,
    size: [BODY_W * s, BODY_QH * s],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: 0.08,
    alpha: 1,
  });

  // 4. The light of each note on the clarinet: the wave front, lit tone holes, bell flare and lit rim.
  fx.shape(clarinetGlow, {
    name: 'tubeGlow',
    at: 0,
    dur: DURATION,
    pos: bodyPos,
    size: [BODY_W * s, BODY_QH * s],
    color: 'core',
    color2: 'accent',
    color3: 'primary',
    glow: 0.86,
    p: { open: openAt, heat: heatAt, front: frontAt, frontA: frontAAt, bell: bellAt },
  });

  // 5. One glowing music note per note, floating up from the bell and fanning out either side.
  const glyphLife = Math.max(0.62, Math.min(1.25, 1.5 * Tb));
  const calmDrift = calm ? 0.5 : 1;
  for (let i = 0; i < notes; i++) {
    const at = i * Tb;
    const pair = pairOf(i);
    const side = sideOf(i);
    const baseSize = 0.35 * s * (pair ? 1.08 : 1) * (calm ? 0.9 : 1);
    const xJit = fx.rand.range(-0.1, 0.1) * s;
    const phaseN = fx.rand.range(0, Math.PI * 2);
    const sizeOf = (u: number): number => {
      const t = u * DURATION;
      if (!(t > 0) || t >= glyphLife) return 0;
      const g = t / glyphLife;
      return baseSize * (0.7 + 0.3 * ease.out(Math.min(1, g / 0.18)));
    };
    const alphaOf = (u: number): number => {
      const t = u * DURATION;
      if (!(t > 0) || t >= glyphLife) return 0;
      const g = t / glyphLife;
      return clamp01(Math.min(1, g / 0.1) * (1 - smooth(0.85, 1, g)));
    };
    const posOf = (u: number): readonly [number, number] => {
      const t = u * DURATION;
      const g = t <= 0 ? 0 : t >= glyphLife ? 1 : t / glyphLife;
      const rise = (1 - (1 - g) ** 2.2) * drift * s * calmDrift;
      const fan = sway * s * side * ease.out(g);
      const wob = 0.06 * s * Math.sin(g * 6.14 + phaseN) * (calm ? 0.4 : 1);
      return [xJit + fan + wob, bellY + 0.48 * s + rise];
    };
    const rotOf = (u: number): number => {
      const t = u * DURATION;
      const g = t <= 0 ? 0 : t >= glyphLife ? 1 : t / glyphLife;
      return side * (0.14 + 0.2 * Math.sin(g * 2.8 + phaseN)) * (calm ? 0.35 : 1);
    };
    fx.shape(clarinetNote, {
      name: 'notes',
      at,
      dur: DURATION,
      pos: posOf,
      size: sizeOf,
      rot: rotOf,
      color: i % 2 === 0 ? 'core' : 'accent',
      color2: i % 2 === 0 ? 'accent' : 'core',
      color3: 'primary',
      glow: 0.68,
      alpha: alphaOf,
      p: { pair },
    });
  }

  // 6. Little glowing sparks shaken from the bell with every note; buoyant, so the game's gravity moves them.
  fx.sprites({
    name: 'motes',
    sprite: 'mote',
    count: motes * fx.intensity,
    dur: Tb,
    at: 0,
    life: [Math.min(0.55, Tb * 0.75), Tb],
    from: { shape: 'disc', r: 0.055 * s, at: [0, bellY + 0.02 * s] },
    dir: Math.PI / 2,
    spread: 0.85,
    speed: [0.05 * s, 0.32 * s],
    gravity: -1.9 * s * (calm ? 0.6 : 1),
    drag: 0.7,
    size: [0.05 * s, 0.1 * s],
    sizeOver: (u: number) => Math.sin(Math.PI * clamp01(u)) ** 0.6,
    alphaOver: fade(0.12, 0.5),
    spin: [-1.2, 1.2],
    color: ['core', 'accent', 'primary'],
    glow: 0.86,
  });

  // One chime per note.
  for (let i = 0; i < notes; i++) {
    fx.sound('chime', { at: i * Tb, pitch: pitchOf(i), volume: 0.34 });
  }
}

export default defineEffect({
  id: 'ambient.clarinet-glow-notes',
  title: 'Clarinet note glow',
  category: 'ambient',
  use: 'Place at a standing clarinet in a music scene while it plays: each note sends a wave of light down its tube, lights its tone holes and floats a glowing note up from the bell.',
  find: {
    en: [
      'clarinet glows with each note',
      'clarinet glowing notes',
      'clarinet note light',
      'musical instrument glows per note',
      'clarinet playing light',
      'glowing clarinet bell',
    ],
    zh: ['单簧管随音符发光', '单簧管', '乐器随音符亮起', '吹奏时管身发光', '黑管发光'],
  },
  events: ['buff.luck'],
  timing: 'loop',
  duration: DURATION,
  release: 0.5,
  attack: 0.2,
  extent: 2.3,
  extentMax: 2.85,
  center: [0, 0.2],
  kind: 'glow',
  objects: ['clarinet'],
  elemental: true,
  params: {
    notes: { default: 4, min: 2, max: 6, about: 'How many notes are played in each bar; each note lights the clarinet and sheds its own ripple and music note. Rounded to a whole number.' },
    size: { default: 1, min: 0.8, max: 1.25, about: 'Scale of the clarinet and everything it sheds.' },
    glow: { default: 1, min: 0.45, max: 1.7, about: 'Strength and spread of the light the clarinet gives off with each note.' },
    ripple: { default: 1, min: 0.6, max: 1.35, about: 'Reach of the ripples that pulse out from the clarinet with each note.' },
    drift: { default: 2.6, min: 1, max: 3.1, about: 'How far above the bell each music note floats before it fades, in units.' },
    sway: { default: 0.55, min: 0.15, max: 1.05, about: 'How wide the music notes fan out to either side of the clarinet, in units.' },
    motes: { default: 6, min: 2, max: 12, about: 'Little sparks shaken from the bell with every note.' },
    hold: { default: 0.72, min: 0.38, max: 0.9, about: 'Share of the beat each note stays lit before it fades.' },
  },
  variants: {
    softBallad: {
      about: 'A slow, warm ballad with fewer notes, a bigger softer glow and notes that linger above the bell.',
      speed: 0.78,
      colors: ['#ff9ad5', '#8a5cff', '#fff0d0'],
      params: { notes: 2, size: 1.08, glow: 1.35, ripple: 1.2, drift: 2.9, sway: 0.7, motes: 8, hold: 0.88 },
    },
    jazzRiff: {
      about: 'A quick bright riff of many short notes, small tight ripples and a flurry of sparks.',
      speed: 1.3,
      colors: ['#ffd84a', '#ff7a2f', '#fff7d6'],
      params: { notes: 6, size: 0.92, glow: 1.15, ripple: 0.75, drift: 2.2, sway: 0.4, motes: 12, hold: 0.45 },
    },
    moonlit: {
      about: 'A cool moonlit solo in deep blues, with a wide slow halo, big lazy ripples and few sparks.',
      colors: ['#7d9bff', '#3b2fa8', '#cfe0ff'],
      params: { notes: 3, size: 1.12, glow: 1.25, ripple: 1.3, drift: 2.8, sway: 0.85, motes: 3, hold: 0.82 },
    },
    miniature: {
      about: 'A tiny, quiet clarinet for a distant player, with short ripples and three quick notes.',
      speed: 1.1,
      scale: 0.7,
      params: { notes: 3, size: 0.85, glow: 0.7, ripple: 0.7, drift: 1.6, sway: 0.3, motes: 3, hold: 0.55 },
    },
  },
  build: (fx) => make(fx, false),
  reduced: (fx) => make(fx, true),
});
