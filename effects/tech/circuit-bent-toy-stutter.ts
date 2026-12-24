import { defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, MarkShape, Role, Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { solderPad } from '../../shapes/tech-circuit-bent-toy-stutter.ts';

type Param =
  | 'sparkCount'
  | 'contactGlow'
  | 'padSize'
  | 'stutterAmp'
  | 'flashSize'
  | 'leadReach'
  | 'glitchBits';

/** Duration of the jumper lead contact, flash, stutter, and pad cooling in seconds. */
const DURATION = 0.7;
const UP = Math.PI / 2;
const PAD_ROOM = 1.48;
const RING_ROOM = 1.22;

/** How far each mark shape should stretch along velocity without smearing stars or crosses. */
const STRETCH: Partial<Record<MarkShape, number>> = {
  streak: 1, drop: 1, triangle: 1, diamond: 0.75, glow: 0.55, disc: 0.45, petal: 0.5, smoke: 0.25,
};

/** Shared builder for normal and reduced-motion plays. */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const glowAmt = fx.p.contactGlow;
  const padR = fx.p.padSize;
  const stutter = fx.p.stutterAmp * (calm ? 0.25 : 1);
  const flashR = fx.p.flashSize;
  const reach = fx.p.leadReach;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) || fx.look.backdrop === 'light' ? 'primary' : 'core');

  const hitAt = 0.06;
  const endAll = DURATION * 0.94;

  // ---- 1. Bare circular solder pad & PCB trace stubs heating on contact then cooling down (0.00s - 0.66s)
  const padQuad = padR * PAD_ROOM * k;
  const padScale = flat
    ? keys([0, 0.88], [0.08, 1], [0.85, 1], [0.92, 0])
    : keys([0, 0.92], [0.08, 1], [0.82, 1], [1, 0.96]);
  const padHeat = keys([0, 0.15], [0.08, 1.15 * glowAmt], [0.22, 0.95 * glowAmt], [0.58, 0.42 * glowAmt], [0.92, 0.05]);
  fx.shape(solderPad, {
    name: 'pad',
    dur: endAll,
    pos: [0, -0.02],
    size: (u) => padQuad * padScale(u),
    color: 'primary',
    color2: 'secondary',
    color3: own('pad') ? 'primary' : 'accent',
    alpha: flat ? 1 : keys([0, 0.3], [0.08, 1], [0.78, 0.96], [1, 0]),
    glow: 0.75,
    p: {
      radius: 0.44 / (PAD_ROOM / 1.4),
      hole: 0.14 / (PAD_ROOM / 1.4),
      heat: padHeat,
      bloom: 0.9 * Math.min(1.3, glowAmt),
    },
  });

  // ---- 2. Thin curved jumper lead pressing onto the bare pad with a slight tactile bounce (0.00s - 0.48s)
  const leadDur = 0.48;
  const leadW = Math.max(0.13 * (flat ? 1.15 : 1), pix ? 0.125 : 0);
  const leadWidth = flat
    ? keys([0, leadW], [0.82, leadW], [0.92, 0])
    : keys([0, leadW], [0.74, leadW * 0.92], [0.94, 0]);
  const leadAngle = 0.68 + fx.rand.range(-0.16, 0.16);
  const ca = Math.cos(leadAngle);
  const sa = Math.sin(leadAngle);
  const leadPath = (s: number, u: number): Vec2 => {
    // Press down quickly to contact at u ~ 0.12, hold with a tiny contact shiver, then lift cleanly off.
    const lift =
      u < 0.12
        ? 0.28 * (1 - ease.outCubic(u / 0.12))
        : u < 0.66
          ? (calm ? 0 : Math.sin(u * 42) * 0.025 * Math.max(0, 1 - u * 1.6))
          : 0.45 * ease.in((u - 0.66) / 0.34);
    const dist = s * reach;
    // Slight natural wire bend curving upward toward the handle end (s = 1).
    const arch = Math.sin(s * Math.PI) * 0.22 * reach;
    const x = dist * ca - arch * sa;
    const y = dist * sa + arch * ca + lift;
    return [x, y];
  };
  fx.ribbon({
    name: 'lead',
    dur: leadDur,
    path: leadPath,
    head: ramp(0.45, 1, ease.outCubic),
    tail: keys([0, 0], [0.68, 0], [0.9, 1]),
    width: leadWidth,
    taper: (s) => 0.42 + 0.58 * Math.min(1, s * 3.5),
    color: own('lead')
      ? ['primary', 'primary', 'secondary']
      : soft
        ? [hot('lead'), 'primary', 'primary', 'secondary']
        : 'primary',
    alpha: flat ? 1 : fall(0.76),
    glow: 0.65,
    segments: 20,
  });

  // ---- 3. Brief electric contact flash jumping from the probe tip and dying at once (0.06s - 0.21s)
  if (soft) {
    fx.shape(glow, {
      name: 'flash',
      at: hitAt,
      dur: 0.16,
      size: flashR * (0.85 + 0.35 * glowAmt) * k,
      color: 'primary',
      color2: hot('flash'),
      alpha: ramp(0.95, 0, ease.out),
      glow: 1,
      p: { power: 1.9 },
    });
  }
  fx.shape(burst, {
    name: 'flash',
    at: hitAt,
    dur: 0.14,
    size: ramp(flashR * 0.35 * k, flashR * k, ease.outExpo),
    rot: fx.rand.angle(),
    color: 'primary',
    color2: hot('flash'),
    alpha: flat ? keys([0, 1], [0.6, 1], [1, 0]) : fall(0.3),
    glow: 0.98,
    p: {
      spikes: calm ? 6 : 9,
      sharp: 2.5,
      inner: ramp(0.32, 0.1),
      jitter: calm ? 0.2 : 0.58,
    },
  });

  // ---- 4. Conductive contact-glow pulse ring expanding off the heated solder pad (0.07s - 0.44s)
  const ringDur = 0.36;
  const ringQuad = padR * (1.25 + 0.25 * glowAmt) * RING_ROOM * k;
  const baseRingW = Math.max((0.11 * (flat ? chunk * 0.9 : 1)) / RING_ROOM, pix ? 0.125 / Math.max(0.45, ringQuad) : 0);
  if (flat) {
    fx.shape(solidRing, {
      name: 'glowRing',
      at: hitAt + 0.01,
      dur: ringDur,
      pos: [0, -0.02],
      size: ringQuad,
      color: 'accent',
      color2: own('glowRing') ? 'secondary' : 'primary',
      glow: 0,
      p: {
        radius: ramp(0.2 / RING_ROOM, 0.92 / RING_ROOM, ease.outCubic),
        width: keys([0, baseRingW], [0.42, baseRingW * 0.8], [0.68, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'glowRing',
      at: hitAt + 0.01,
      dur: ringDur,
      pos: [0, -0.02],
      size: ringQuad,
      color: 'accent',
      color2: hot('glowRing'),
      alpha: keys([0, 0.9], [0.35, 0.72], [1, 0]),
      glow: 0.85,
      p: {
        radius: ramp(0.2 / RING_ROOM, 0.92 / RING_ROOM, ease.outCubic),
        width: ramp(baseRingW, baseRingW * 0.2, ease.out),
        bloom: 0.9,
      },
    });
  }

  // ---- 5. Circuit-bent jagged stutter arcs jumping across the pad & trace stubs (0.06s & 0.21s)
  const arcW = Math.max(0.085 * (flat ? 1.15 : 1), pix ? 0.105 : 0);
  const arcWidth = keys([0, arcW], [0.55, arcW * 0.78], [0.9, 0]);
  const arcAlpha = flat ? 1 : fall(0.7);
  const arcSeed = fx.rand.angle();
  const stutters = [
    { at: hitAt, dur: 0.18, ang: Math.PI + 0.25 + fx.rand.range(-0.25, 0.25), len: padR * 1.18, phase: arcSeed },
    { at: hitAt + 0.15, dur: 0.18, ang: -0.68 + fx.rand.range(-0.25, 0.25), len: padR * 1.05, phase: arcSeed + 2.1 },
  ] as const;

  for (const st of stutters) {
    const aca = Math.cos(st.ang);
    const asa = Math.sin(st.ang);
    fx.ribbon({
      name: 'stutterArc',
      at: st.at,
      dur: st.dur,
      path: (s, u): Vec2 => {
        const dist = s * st.len * (0.3 + 0.7 * ease.outQuint(u));
        // Stepped square-ish glitch zigzag representing a circuit-bent audio/signal stutter.
        const stepWave = Math.sign(Math.sin(s * 16 + Math.floor(u * 4) * 1.7 + st.phase));
        const env = Math.sin(s * Math.PI);
        const jag = stepWave * stutter * env * (0.55 + 0.45 * Math.sin(s * 29 + st.phase));
        return [dist * aca - jag * asa, dist * asa + jag * aca];
      },
      head: ramp(0.15, 1, ease.outQuint),
      tail: keys([0, 0], [0.42, 0.08], [0.94, 0.92], [1, 1]),
      width: arcWidth,
      taper: (s) => 0.4 + 0.6 * Math.sin(s * Math.PI),
      color: own('stutterArc')
        ? ['secondary', 'primary', 'primary']
        : soft
          ? ['secondary', 'accent', hot('stutterArc')]
          : 'accent',
      alpha: arcAlpha,
      glow: 0.95,
      segments: 20,
    });
  }

  // ---- 6. Crisp contact sparks jumping off the jumper tip with real gravity (0.06s - 0.56s)
  const stretch = pix ? 0 : (STRETCH[fx.look.sprites.spark] ?? 0) * (soft ? 1 : 0.45);
  const sparkSize: [number, number] = pix ? [0.055, 0.085] : soft ? [0.058, 0.095] : [0.065, 0.1];
  const sparkSizeOver = pix ? keys([0, 0.55], [0.15, 1], [0.7, 0.75], [1, 0]) : fall(0.32);
  fx.sprites({
    name: 'sparks',
    sprite: 'spark',
    at: hitAt,
    emit: 0.04,
    count: fx.p.sparkCount * n,
    life: pix ? [0.2, 0.36] : [0.24, 0.44],
    from: { shape: 'disc', r: 0.08 },
    dir: UP + 0.2,
    spread: 3.1,
    speed: calm ? [1.8, 3.8] : [2.8, 6.8],
    drag: 3.4,
    gravity: 7.5,
    size: sparkSize,
    aspect: [1 + 1.4 * stretch, 1 + 3.4 * stretch],
    sizeOver: sparkSizeOver,
    alphaOver: pix ? undefined : fade(0.04, 0.32),
    color: own('sparks')
      ? ['primary', 'primary', 'secondary']
      : soft
        ? [hot('sparks'), 'primary', 'secondary', 'secondary']
        : ['primary', 'secondary'],
    glow: 1,
  });

  // ---- 7. Hopping circuit-bent glitch flecks scattering off the pad (0.09s - 0.68s)
  if (fx.p.glitchBits >= 1) {
    const bitSize: [number, number] = soft ? [0.065, 0.11] : [0.06, 0.095];
    fx.sprites({
      name: 'glitchBits',
      sprite: 'shard',
      at: hitAt + 0.03,
      emit: 0.16,
      count: fx.p.glitchBits * n,
      life: pix ? [0.2, 0.36] : [0.26, 0.42],
      from: { shape: 'ring', r: padR * 0.42 },
      dir: UP,
      spread: 4.2,
      speed: [1.2, 3.4],
      drag: 2.8,
      gravity: 4.2,
      size: bitSize,
      sizeOver: pix
        ? keys([0, 0.55], [0.18, 1], [0.7, 0.78], [1, 0])
        : keys([0, 0.35], [0.18, 1], [0.75, 0.8], [1, 0.12]),
      alphaOver: pix ? undefined : fade(0.08, 0.35),
      color: own('glitchBits') ? ['primary', 'secondary'] : ['accent', 'secondary'],
      glow: 0.85,
    });
  }

  // ---- Contact flash light, subtle tactile jolt, and circuit-bent audio stutter
  fx.light({
    name: 'light',
    at: hitAt,
    dur: 0.48,
    color: 'primary',
    intensity: keys([0, 2.2 * Math.min(1.4, glowAmt)], [0.15, 1.3 * glowAmt], [0.5, 0.65 * glowAmt], [1, 0]),
    radius: (1.8 + padR * 1.4) * k,
  });
  fx.feel({ at: hitAt, shake: 0.1, hitstop: 20 });
  fx.sound('zap', { at: hitAt, volume: 0.65, pitch: 1.35 });
  fx.sound('pop', { at: hitAt + 0.15, volume: 0.42, pitch: 0.92 });
}

export default defineEffect({
  id: 'tech.circuit-bent-toy-stutter',
  title: 'Circuit-Bent Toy Stutter',
  category: 'tech',
  kind: 'branch',
  objects: ['pad', 'lead'],
  use: 'A thin jumper lead presses onto a bare circuit pad inside a rewired toy, throwing a sharp contact flash, jagged stutter arcs and sparks while the pad glows warm and cools. Place it on the contact pad.',
  find: {
    en: [
      'circuit bend',
      'jumper lead',
      'solder pad',
      'contact spark',
      'toy stutter',
      'short circuit',
      'electronic glitch',
      'probe spark',
    ],
    zh: ['电路改装', '跳线火花', '焊盘接触', '短路闪烁', '电子卡顿', '玩具电路'],
  },
  events: ['hit.light', 'ui.error', 'spell.lightning'],
  timing: 'once',
  duration: DURATION,
  extent: 1.95,
  center: [0.15, 0.15],
  extentMax: 3.3,
  elemental: true,
  source: 'circuit-bent-toy-stutter/jumper-lead-first-contact',
  params: {
    sparkCount: {
      default: 16,
      min: 4,
      max: 40,
      about: 'How many tiny electric contact sparks jump from the jumper lead tip on touch.',
    },
    contactGlow: {
      default: 1,
      min: 0.3,
      max: 1.8,
      about: 'Brightness and reach of the warm contact glow heating the bare solder pad before cooling.',
    },
    padSize: {
      default: 0.92,
      min: 0.5,
      max: 1.45,
      about: 'Radius of the circular bare solder pad and its radiating board trace stubs, in units.',
    },
    stutterAmp: {
      default: 0.24,
      min: 0.06,
      max: 0.55,
      about: 'Amplitude of the jagged circuit-bent stutter arc jumping across the pad.',
    },
    flashSize: {
      default: 0.72,
      min: 0.3,
      max: 1.35,
      about: 'Radius of the brief electric flash starburst jumping from the probe tip on first contact, in units.',
    },
    leadReach: {
      default: 1.35,
      min: 0.8,
      max: 2.0,
      about: 'Length of the thin curved jumper lead wire pressing onto the pad, in units.',
    },
    glitchBits: {
      default: 8,
      min: 0,
      max: 22,
      about: 'Small circuit-bent glitch flecks hopping off the pad during the stutter; 0 for none.',
    },
  },
  variants: {
    redJumper: {
      about: 'A classic red jumper lead touching a bare solder pad: brief white-red spark jump, warm orange pad afterglow cooling to grey.',
      colors: ['#ff473a', '#6e737a', '#ff9e2c'],
      params: { contactGlow: 1.25, sparkCount: 18, stutterAmp: 0.22 },
    },
    shortCircuit: {
      about: 'A heavy battery short: violent electric-blue arc stutter, oversized flash starburst and a dense spray of sparks.',
      colors: ['#4fd2ff', '#1e468a', '#fff066'],
      shake: 2,
      speed: 1.15,
      params: { sparkCount: 38, flashSize: 1.3, stutterAmp: 0.52, contactGlow: 1.65, glitchBits: 18 },
    },
    toyGlitch: {
      about: 'A weird neon toy bend: magenta-lime hopping glitch flecks and wild stutter arcs with a compact pad and soft contact glow.',
      colors: ['#ff3ec8', '#4c2678', '#8cff4a'],
      speed: 0.85,
      params: { padSize: 0.72, stutterAmp: 0.48, contactGlow: 0.65, glitchBits: 22, sparkCount: 10 },
    },
    coldTap: {
      about: 'A quick, low-voltage probe tap: fine sparks and a subtle warm pad pulse with no stutter arcs or hopping glitch bits.',
      colors: ['#ffb84d', '#5c5552', '#ffd996'],
      speed: 1.35,
      params: { sparkCount: 8, contactGlow: 0.55, flashSize: 0.48, glitchBits: 0 },
      parts: { stutterArc: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
