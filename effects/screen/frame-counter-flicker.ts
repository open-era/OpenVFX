import { defineEffect, fade, hash01, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { filmFlicker, frameGate, leaderReticle } from '../../shapes/frame-counter.ts';

type Knob =
  | 'frameSize'
  | 'digitHeight'
  | 'echoes'
  | 'overlap'
  | 'sweepTurns'
  | 'flicker'
  | 'flickerRate'
  | 'bandWidth'
  | 'dust';

const PERIOD = 2;
const RELEASE = 0.42;
// The text renderer pads its glyph texture, so a layer size of 1 draws a cap height of about 0.49 units.
const GLYPH_CAP = 0.49;

/** Width of a label in cap-height units: a conservative fit for long numbers and wide scripts. */
function labelUnits(label: string): number {
  let units = 0;
  for (const ch of label) {
    const code = ch.codePointAt(0) ?? 0;
    if (code > 0x2e80) units += 1.45;
    else if (ch === ' ') units += 0.42;
    else units += 0.87;
  }
  return Math.max(0.8, units);
}

/** The neighbouring frame number for a numeric label (keeping zero padding); the label itself otherwise. */
function neighbour(label: string, delta: number): string {
  const m = /^(.*?)(\d+)(\D*)$/.exec(label);
  if (!m) return label;
  const pre = m[1] ?? '';
  const digits = m[2] ?? '';
  const post = m[3] ?? '';
  const value = Number(digits);
  if (!Number.isFinite(value)) return label;
  const next = Math.max(0, value + delta);
  let text = String(next);
  if (digits.length > 1 && digits.startsWith('0')) text = text.padStart(digits.length, '0');
  return pre + text + post;
}

// Overlapping frame echoes: offset, vertical offset and tilt sign, with the neighbour frame each one shows.
const GHOST_DIRS: readonly (readonly [number, number, number])[] = [
  [-0.92, 0.26, -1],
  [0.92, -0.28, 1],
  [-0.72, -0.5, 1],
  [0.72, 0.5, -1],
];
const GHOST_DELTAS: readonly number[] = [-1, 1, -2, 2];
const GHOST_COLORS: readonly Role[] = ['accent', 'secondary', 'accent', 'secondary'];

function make(fx: Fx<Knob>, calm: boolean): void {
  const p = fx.p;
  const flat = fx.look.solid > 0;
  const soft = !flat;
  const pix = fx.look.theme.pixel > 0;
  const k = Math.sqrt(fx.intensity);
  const G = p.frameSize * k;
  const reticleR = G * 0.93;
  const flickerR = G * 0.97;
  const ticks = Math.max(6, Math.round(p.flickerRate));
  // 0 flicker is the steady readout (every echo shown, nothing jumping); calm reduced motion uses the same rest.
  const flick = calm ? 0 : Math.max(0, p.flicker);
  const seed = Math.floor(fx.rand.next() * 1e9);
  const mainPhase = fx.rand.range(0.16, 0.84);
  const sweepPhase = fx.rand.range(0.16, 0.84);
  const flickerPhase = fx.rand.range(0.16, 0.84);
  const echoPhase = fx.rand.range(0.16, 0.84);
  const baseSweep = fx.rand.range(0, TAU);
  const label = fx.label.trim() || '0042';
  const units = labelUnits(label);
  const digitBase = Math.min(p.digitHeight * k, (G * 1.28 * 0.95) / units);
  const textSize = (cap: number): number => cap / GLYPH_CAP;

  // Stepped clock: phase inside (0.1, 0.9) keeps every step boundary away from the period seam.
  const stepOf = (u: number, phase: number): number => {
    const n = Math.floor(u * ticks + phase);
    return ((n % ticks) + ticks) % ticks;
  };
  const hashAt = (u: number, phase: number, salt: number): number => hash01(seed, stepOf(u, phase), salt);
  const jitter = (u: number, phase: number, salt: number, amp: number): number =>
    flick <= 0.001 ? 0 : (hashAt(u, phase, salt) * 2 - 1) * amp * flick;

  const closeShrink = { size: keys([0, 1], [0.16, 1.05], [0.58, 0], [1, 0]) };

  // ---- 1. Film-leader reticle behind the numbers: rings, spokes and a rotating wedge.
  // At rest the wedge spins smoothly; with flicker it strobes in stepped frames.
  const sweepAngle = (u: number): number => {
    const turns = Math.max(1, Math.round(p.sweepTurns));
    if (calm) return baseSweep + 0.9 * turns;
    if (flick <= 0.001) return baseSweep + TAU * turns * u;
    return baseSweep + (TAU * turns * stepOf(u, sweepPhase)) / ticks;
  };
  fx.shape(leaderReticle, {
    name: 'reticle',
    size: reticleR,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0,
    p: { outer: 0.84, inner: 0.56, sweep: sweepAngle, wedge: 0.85 },
    close: closeShrink,
  });

  // ---- 2. Film gate: corner brackets and sprocket notches around the readout.
  fx.shape(frameGate, {
    name: 'gate',
    size: G,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: 0,
    p: { corner: 0.86, arm: 0.22, thick: 0.075, sprocket: 0.62 },
    close: closeShrink,
  });
  // ---- 3. Projector flicker: the jumping scan band and two vertical scratches behind the numbers.
  const bandOn = (u: number): number => {
    if (flick <= 0.001) return 1;
    return hashAt(u, flickerPhase, 43) > 0.42 * flick - 0.02 ? 1 : 0;
  };
  const scratchL2 = (u: number): number => {
    if (flick <= 0.001) return 0.22;
    const h = hashAt(u, flickerPhase, 67);
    return h * 0.6 + 0.2 > 0.45 * flick ? 0.16 + 0.28 * hashAt(u, flickerPhase, 71) : 0;
  };
  fx.shape(filmFlicker, {
    name: 'flicker',
    size: flickerR,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0,
    p: {
      band: bandOn,
      bandY: (u) => jitter(u, flickerPhase, 41, 0.55),
      bandW: p.bandWidth * (0.78 + 0.32 * flick),
      x1: (u) => 0.42 + jitter(u, flickerPhase, 47, 0.36),
      y1: (u) => jitter(u, flickerPhase, 49, 0.42),
      l1: (u) => 0.3 + jitter(u, flickerPhase, 53, 0.16),
      x2: (u) => -0.46 + jitter(u, flickerPhase, 59, 0.34),
      y2: (u) => 0.1 + jitter(u, flickerPhase, 61, 0.4),
      l2: scratchL2,
    },
    close: closeShrink,
  });

  // ---- 4. Overlapping frame numbers: neighbour counter echoes. Flat styles overprint the echo on top
  // of the main number so its colour and outline stay visible; soft styles layer it behind as see-through light.
  const addEchoes = (): void => {
    const echoCount = Math.max(1, Math.min(GHOST_DIRS.length, Math.round(p.echoes)));
    // Flat styles paint solid glyphs with a heavy ink outline, so they show one echo at a time, stepping
    // from neighbour to neighbour; soft styles layer the echoes with see-through light.
    const echoSlot = (u: number): number => {
      if (flick <= 0.001) return 0;
      // One slot in (echoCount + 1) leaves the main number alone for a frame, so the readout breathes.
      return Math.floor(hashAt(u, echoPhase, 91) * (echoCount + 1));
    };
    for (let i = 0; i < echoCount; i += 1) {
      const dir = GHOST_DIRS[i] ?? GHOST_DIRS[0]!;
      const phase = fx.rand.range(0.16, 0.84);
      const salt = 31 + i * 17;
      const ghostText = neighbour(label, GHOST_DELTAS[i] ?? -1);
      const sizeMul = flat ? 0.72 - 0.04 * (i % 2) : 0.94 - 0.03 * (i % 2);
      const rot0 = dir[2] * p.overlap * 0.9;
      const on = (u: number): number => {
        if (flat) return echoSlot(u) === i ? 1 : 0;
        if (flick <= 0.001) return 1;
        return hashAt(u, phase, salt) > 0.62 * flick - 0.02 ? 1 : 0;
      };
      const level = (u: number): number => {
        if (flick <= 0.001) return 1;
        return 0.62 + 0.38 * hashAt(u, phase, salt + 211);
      };
      const reach = flat ? 1.8 : 1.12;
      fx.text({
        name: 'echoes',
        text: ghostText,
        pos: (u) => [
          dir[0] * p.overlap * k * reach + jitter(u, phase, salt + 3, 0.028),
          dir[1] * p.overlap * k * reach + jitter(u, phase, salt + 5, 0.026),
        ],
        size: () => textSize(digitBase * sizeMul),
        rot: (u) => rot0 + (flick <= 0.001 ? 0 : (hashAt(u, phase, salt + 7) * 2 - 1) * 0.06 * flick),
        color: GHOST_COLORS[i] ?? 'accent',
        alpha: (u) => {
          if (on(u) <= 0) return 0;
          // Flat styles have no half-transparent paint: an echo is either solid or gone.
          return flat ? 1 : 0.46 + 0.3 * level(u);
        },
        close: closeShrink,
      });
    }

  };
  // ---- 5. The live frame number: a soft backlight in soft styles, the crisp number in every style.
  if (soft) {
    addEchoes();
    fx.shape(glow, {
      name: 'counter',
      pos: [0, 0],
      size: [Math.max(0.7, 0.5 * units * digitBase * 1.35), digitBase * 1.15],
      color: 'primary',
      color2: 'core',
      glow: 0,
      alpha: (u) => 0.3 - 0.08 * (flick <= 0.001 ? 0 : hashAt(u, mainPhase, 3) * flick),
      p: { radius: 1, power: 2 },
      close: closeShrink,
    });
  }
  fx.text({
    name: 'counter',
    text: label,
    pos: (u) => [jitter(u, mainPhase, 13, 0.026), jitter(u, mainPhase, 17, 0.03)],
    size: (u) => textSize(digitBase * (1 + (flick <= 0.001 ? 0 : (hashAt(u, mainPhase, 19) - 0.5) * 0.05 * flick))),
    color: 'core',
    alpha: 1,
    close: closeShrink,
  });
  if (flat) addEchoes();

  // ---- 6. Film dust flecks drifting slowly down through the gate (lives divide the 2 s period).
  const dustRate = p.dust * fx.intensity;
  const dustClose = { size: keys([0, 1], [0.34, 0], [1, 0]) };
  const dustSizeOver = pix
    ? keys([0, 0.45], [0.2, 1], [0.75, 0.85], [1, 0])
    : keys([0, 0.22], [0.2, 1], [0.72, 0.8], [1, 0]);
  fx.sprites({
    name: 'dust',
    sprite: 'mote',
    rate: dustRate,
    life: [0.5, 1],
    from: { shape: 'disc', r: G * 0.78 },
    dir: -Math.PI / 2,
    spread: 1.2,
    speed: calm ? [0.02, 0.06] : [0.05, 0.16],
    gravity: 0.35,
    drag: 0.3,
    size: [0.045, 0.085],
    sizeOver: dustSizeOver,
    alphaOver: pix ? undefined : fade(0.12, 0.35),
    color: ['core', 'primary', 'accent'],
    glow: soft ? 0.75 : 0,
    close: dustClose,
  });
  fx.sprites({
    name: 'dust',
    sprite: 'spark',
    rate: dustRate * 0.45,
    life: [0.5, 1],
    from: { shape: 'disc', r: G * 0.72 },
    dir: -Math.PI / 2,
    spread: 1.4,
    speed: calm ? [0.03, 0.08] : [0.08, 0.22],
    gravity: 0.42,
    drag: 0.35,
    size: [0.035, 0.06],
    aspect: [1.6, 2.6],
    sizeOver: pix
      ? keys([0, 0.45], [0.18, 1], [0.75, 0.8], [1, 0])
      : keys([0, 0.25], [0.18, 1], [0.75, 0.78], [1, 0]),
    alphaOver: pix ? undefined : fade(0.12, 0.35),
    color: ['accent', 'core', 'secondary'],
    glow: soft ? 0.7 : 0,
    close: dustClose,
  });

  // ---- Sound and closing click: projector hum, a frame tick, and a shutter click when stopped.
  fx.sound('hum', { loop: true, pitch: 1.12, volume: 0.2 });
  fx.sound('tick', { at: 0.02, pitch: 1.3, volume: 0.22 });
  fx.sound('tick', { at: 1.0, pitch: 1.18, volume: 0.16 });
  fx.sound('click', { when: 'stop', at: 0.05, pitch: 0.92, volume: 0.32 });
}

export default defineEffect({
  id: 'screen.frame-counter-flicker',
  title: 'Flickering overlapping frame counter',
  category: 'screen',
  use: 'Play at a screen or HUD anchor while a frame counter readout is live: big digits tick over with overlapping flickering frame numbers inside a film-leader reticle and gate, then collapse when stopped.',
  find: {
    en: [
      'frame counter flicker',
      'overlapping frame numbers',
      'film leader counter',
      'flickering frame number',
      'hud frame counter',
      'double exposed numbers',
    ],
    zh: ['重叠帧数闪烁', '胶片片头帧计数', '闪烁帧号', 'HUD帧计数器', '重叠计数器'],
  },
  events: ['ui.target', 'objective'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0,
  release: RELEASE,
  extent: 2.1,
  extentMax: 2.34,
  kind: 'hud',
  objects: [],
  needs: ['text'],
  params: {
    frameSize: {
      default: 2,
      min: 1.68,
      max: 2.22,
      about: 'Half-size of the film gate frame in units; scales the gate, reticle and flicker band together.',
    },
    digitHeight: {
      default: 0.88,
      min: 0.56,
      max: 0.92,
      about: 'Cap height of the main frame number in units before long labels are fitted inside the gate.',
    },
    echoes: {
      default: 3,
      min: 2,
      max: 4,
      about: 'Overlapping neighbour frame numbers shown around the main number, rounded to a whole count.',
    },
    overlap: {
      default: 0.42,
      min: 0.12,
      max: 0.68,
      about: 'How far the echoed frame numbers are offset and tilted from the main number, in units.',
    },
    sweepTurns: {
      default: 1,
      min: 1,
      max: 3,
      about: 'Whole turns the leader reticle sweep makes per 2 s loop (a steady angle in reduced motion).',
    },
    flicker: {
      default: 0.7,
      min: 0,
      max: 1,
      about: 'Strength of the frame flicker across the echoes, scanning band, scratches and digit weave; 0 for a steady readout.',
    },
    flickerRate: {
      default: 12,
      min: 8,
      max: 20,
      about: 'Flicker frames per 2 s loop, rounded to a whole number: higher flickers faster.',
    },
    bandWidth: {
      default: 0.032,
      min: 0.018,
      max: 0.06,
      about: 'Half-thickness of the horizontal scan band across the film gate in frame units.',
    },
    dust: {
      default: 10,
      min: 4,
      max: 22,
      about: 'Film dust flecks released per second inside the gate.',
    },
  },
  variants: {
    filmLeader: {
      about: 'A warm amber 35mm film leader with four overlapping frame echoes, strong flicker and heavy dust.',
      colors: ['#ffcf7a', '#7c3f1d', '#ffe9b0', '#fff6dd'],
      params: { echoes: 4, overlap: 0.48, flicker: 0.85, sweepTurns: 2, dust: 16, digitHeight: 0.86 },
    },
    hudClean: {
      about: 'A cool cyan HUD readout with a single tight neighbour echo, a slow calm flicker and little dust.',
      colors: ['#4fe6ff', '#1c5470', '#b7ffe6', '#f2ffff'],
      params: { echoes: 2, overlap: 0.14, flicker: 0.25, flickerRate: 8, sweepTurns: 1, dust: 4, frameSize: 1.86, digitHeight: 0.9, bandWidth: 0.024 },
    },
    overprint: {
      about: 'A bold magenta double-exposed overprint with wide tilted echoes, fast harsh flicker and a thick band.',
      colors: ['#ff3d9a', '#5a1846', '#ffb347', '#fff0fa'],
      params: { echoes: 4, overlap: 0.68, flicker: 1, flickerRate: 20, sweepTurns: 3, bandWidth: 0.056, dust: 20, digitHeight: 0.92, frameSize: 2.1 },
    },
    pocket: {
      about: 'A compact green corner readout with smaller digits, two echoes, a narrow band and gentle flicker.',
      colors: ['#7dff9a', '#174c33', '#d4ffe1', '#f6fff9'],
      scale: 0.82,
      speed: 0.9,
      params: { frameSize: 1.72, digitHeight: 0.66, echoes: 2, overlap: 0.2, flicker: 0.4, flickerRate: 8, sweepTurns: 1, bandWidth: 0.024, dust: 6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
