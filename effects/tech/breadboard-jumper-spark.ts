import { clamp01, defineEffect, ease, fade, keys, lerp, pulse } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { breadboardTieGrid } from '../../shapes/tech-breadboard-jumper-spark.ts';

type Params =
  | 'sweepSpeed'
  | 'rowWidth'
  | 'holeGlow'
  | 'boardHeight'
  | 'rowCount'
  | 'wireArch'
  | 'sparks'
  | 'benchDust';

// Two seconds: an exact whole number of drawings at both 15 fps (toon) and 12 fps (pixel) so the loop never stutters.
const PERIOD = 2;
const GROW = 0.28;
const RELEASE = 0.55;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

/** Power-down envelope over the release: active tie-bar dims cleanly to plain grey by 0.50 before the board closes. */
function dimPower(e: number): number {
  const v = 1 - ease.out(clamp01(e / 0.5));
  return v < 0.04 ? 0 : v;
}

/** Board closing curve: holds while the tie-bar dims down, then snaps cleanly shut before the release ends. */
function closeBoard(flat: boolean): (e: number) => number {
  return (e) => {
    const v = e < 0.5 ? 1 : 1 - ease.in(clamp01((e - 0.5) / 0.26));
    return flat && v < 0.22 ? 0 : v;
  };
}

/** Shared builder for standard and reduced-motion versions so both stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const speed = fx.p.sweepSpeed;
  const W = fx.p.rowWidth;
  const glowAmt = fx.p.holeGlow;
  const H = fx.p.boardHeight;
  const rows = Math.round(fx.p.rowCount);
  const arch = fx.p.wireArch;
  const k = Math.sqrt(fx.intensity);

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';

  const halfW = W * 0.56;
  const halfH = H * 0.58;
  const aspect = halfW / Math.max(0.25, halfH);
  // Whole sweep cycles per 2 s period keep the standing shader & ribbon loops 100% seamless.
  const cycles = calm ? 1 : Math.max(1, Math.min(3, Math.round(speed)));
  const powerGain = clamp01(0.74 + 0.16 * speed);

  const own = (part: string): boolean => fx.recoloured(part, true);
  const hot = (part: string): Role => (own(part) ? 'primary' : 'core');

  const closeFrame = { p: { power: dimPower }, size: closeBoard(flat) };
  const closeRibbon = { size: keys([0, 1], [0.36, 0]), alpha: keys([0, 1], [0.30, 1], [0.38, 0]) };
  const shrinkOut = { size: keys([0, 1], [0.32, 0]) };

  // Key socket x-coordinates on the left active tie-bar bank (outer pin at -0.74*halfW, centre gap edge at -0.18*halfW).
  const pinLeftX = -halfW * 0.74;
  const gapEdgeX = -halfW * 0.18;
  const rightPinX = halfW * 0.44;

  // ---- 1. Solderless plastic breadboard grid with power rails, centre canyon gap and sequential tie-bar light sweep.
  fx.shape(breadboardTieGrid, {
    name: 'boardGrid',
    loop: false,
    dur: GROW,
    size: [halfW, halfH],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft && !lightBg ? 0.34 : 0,
    alpha: (u) => (u < 1 ? 1 : 0),
    p: {
      rows,
      cycles: 1,
      holeGlow: glowAmt,
      power: (u) => 0.1 + 0.9 * ease.outCubic(u),
      aspect,
      calm: calm ? 1 : 0,
    },
  });
  fx.shape(breadboardTieGrid, {
    name: 'boardGrid',
    at: GROW,
    size: [halfW, halfH],
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    glow: soft && !lightBg ? 0.34 : 0,
    p: {
      rows,
      cycles,
      holeGlow: glowAmt,
      power: powerGain,
      aspect,
      calm: calm ? 1 : 0,
    },
    close: closeFrame,
  });

  // ---- 2. Arched insulated jumper wire plugged into the active left tie-bar pin and bridging over to the right bank.
  const wirePath = (s: number, u: number): [number, number] => {
    const t = clamp01(s);
    const x = lerp(pinLeftX, rightPinX, t);
    // Smooth parabolic jumper arch lifting above the board with a tiny subtle breath in non-reduced motion.
    const sway = calm ? 0 : 0.03 * Math.sin(u * Math.PI * 2 * cycles);
    const y = Math.sin(t * Math.PI) * (arch + sway);
    return [x, y];
  };
  const wireW = (0.095 + 0.028 * Math.min(arch, 1.2)) * Math.sqrt(W / 2.7);
  // Slightly flared jumper plug boots at both pin ends (s near 0 and 1).
  const wireTaper = (s: number): number => {
    const endBoot = Math.max(0, 1 - Math.min(s, 1 - s) * 10);
    return 0.8 + 0.25 * Math.sin(clamp01(s) * Math.PI) + 0.35 * endBoot;
  };
  fx.ribbon({
    name: 'jumperWire',
    loop: false,
    dur: GROW,
    path: wirePath,
    head: (u) => ease.outCubic(u),
    tail: 0,
    width: keys([0, wireW * 0.6], [0.4, wireW], [1, wireW]),
    taper: wireTaper,
    color: own('jumperWire') ? ['secondary', 'primary', 'primary'] : ['secondary', 'primary', 'accent'],
    alpha: (u) => (u < 1 ? 1 : 0),
    glow: soft ? (lightBg ? 0.2 : 0.62) : 0.1,
    segments: 28,
  });
  fx.ribbon({
    name: 'jumperWire',
    at: GROW,
    path: wirePath,
    head: 1,
    tail: 0,
    width: wireW,
    taper: wireTaper,
    color: own('jumperWire') ? ['secondary', 'primary', 'primary'] : ['secondary', 'primary', 'accent'],
    alpha: 1,
    glow: soft ? (lightBg ? 0.2 : 0.62) : 0.1,
    segments: 28,
    close: closeRibbon,
  });

  // ---- 3. Crawling tie-bar current light ribbon running along the 5 spring-clip holes and stopping at the centre gap.
  const sweepPath = (s: number, _u: number): [number, number] => [lerp(pinLeftX, gapEdgeX, clamp01(s)), 0];
  const sweepW = (0.088 + 0.052 * glowAmt) * Math.sqrt(H / 1.55) * (calm ? 0.72 : 1);
  // Runs over the first 68% of each cycle (matching the shader's crawl) and dims cleanly before the next cycle.
  const sweepCycle = (u: number): number => (u * cycles) % 1;
  fx.ribbon({
    name: 'sweepPulse',
    at: GROW,
    path: sweepPath,
    head: (u) => clamp01(sweepCycle(u) / 0.68),
    tail: (u) => clamp01((sweepCycle(u) - 0.16) / 0.68),
    width: (u) => {
      const c = sweepCycle(u);
      if (c < 0.04 || c > 0.88) return 0;
      const env = Math.min(clamp01((c - 0.04) / 0.1), clamp01((0.88 - c) / 0.22));
      return sweepW * env;
    },
    taper: (s) => Math.sin(clamp01(s) * Math.PI) ** 0.45,
    color: own('sweepPulse') ? ['secondary', 'primary', 'primary'] : ['primary', 'accent', hot('sweepPulse')],
    alpha: flat ? 1 : (u) => {
      const c = sweepCycle(u);
      return Math.min(clamp01(c / 0.1), clamp01((0.9 - c) / 0.2));
    },
    glow: soft ? (lightBg ? 0.28 : 0.96) : 0.2,
    segments: 22,
    close: closeRibbon,
  });

  // ---- 4. Tiny electrical contact sparks snapping off the jumper socket and centre-gap stopping point.
  const sparkRate = fx.p.sparks * (0.65 + 0.35 * speed) * fx.intensity;
  if (sparkRate > 0) {
    fx.sprites({
      name: 'contactSparks',
      sprite: 'spark',
      rate: sparkRate,
      // Longest life 0.5 divides PERIOD (2) cleanly and stays tight inside bounds under every element.
      life: [0.22, 0.5],
      from: { shape: 'line', from: [pinLeftX, 0], to: [gapEdgeX, 0] },
      dir: UP,
      spread: calm ? 0.45 : 1.35,
      speed: [0.55 * speed, 1.3 * speed],
      // Negative buoyant gravity so game gravity & wind options steer the rising contact sparks.
      gravity: -1.4,
      drag: 2.1,
      size: pix ? [0.05, 0.08] : [0.048, 0.085],
      aspect: pix ? 1 : [1.35, 2.3],
      sizeOver: pix ? keys([0, 0.5], [0.15, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.35], [0.15, 1], [0.76, 0.7], [1, 0]),
      alphaOver: pix ? undefined : fade(0.08, 0.4),
      color: own('contactSparks') ? ['primary', 'secondary'] : [hot('contactSparks'), 'accent', 'primary'],
      glow: soft ? (lightBg ? 0.26 : 0.96) : 0.2,
      close: shrinkOut,
    });
    // Crisp unplug snap burst when the game stops the effect.
    fx.sprites({
      name: 'contactSparks',
      when: 'stop',
      sprite: 'spark',
      count: Math.max(4, Math.round(fx.p.sparks * 0.45 * k)),
      emit: 0.08,
      life: [0.18, 0.28],
      from: { shape: 'point', at: [pinLeftX, 0] },
      dir: UP,
      spread: 1.8,
      speed: [0.8, 1.8],
      gravity: -1.1,
      drag: 2.6,
      size: pix ? [0.05, 0.08] : [0.048, 0.085],
      aspect: pix ? 1 : [1.3, 2.2],
      sizeOver: keys([0, 1], [0.68, 0.8], [1, 0]),
      alphaOver: pix ? undefined : fade(0.05, 0.35),
      color: own('contactSparks') ? ['primary', 'secondary'] : [hot('contactSparks'), 'accent', 'primary'],
      glow: soft ? (lightBg ? 0.25 : 0.92) : 0.18,
    });
  }

  // ---- 5. Fine bench-lamp dust specks drifting downward over the breadboard under real downward gravity.
  const dustRate = fx.p.benchDust * fx.intensity;
  if (dustRate > 0) {
    fx.sprites({
      name: 'benchDust',
      sprite: 'mote',
      rate: dustRate,
      life: [0.28, 0.5],
      from: { shape: 'box', w: W * 0.88, h: H * 0.5, at: [0, H * 0.18] },
      dir: DOWN,
      spread: 0.5,
      speed: [0.12, 0.36],
      // Real downward gravity so gravity: 0 and floor options visibly control the falling bench dust.
      gravity: 1.75,
      drag: 0.9,
      size: [0.05, 0.088],
      sizeOver: pix ? keys([0, 0.45], [0.16, 1], [0.74, 0.8], [1, 0]) : keys([0, 0.3], [0.16, 1], [0.78, 0.7], [1, 0]),
      alphaOver: pix ? undefined : fade(0.1, 0.38),
      color: own('benchDust') ? ['primary', 'secondary'] : ['secondary', 'accent'],
      glow: soft && !lightBg ? 0.42 : 0,
      close: shrinkOut,
    });
  }

  // ---- 6. Soft bench light pulsing over the active tie-bar sweep and dimming cleanly on close.
  const lightWave = pulse(cycles);
  fx.light({
    name: 'light',
    at: GROW,
    pos: [(pinLeftX + gapEdgeX) * 0.5, 0.1],
    color: 'accent',
    intensity: (u) => (0.4 + 0.5 * lightWave(u)) * clamp01(0.6 + 0.4 * glowAmt),
    radius: W * 0.9 + H,
    close: { alpha: keys([0, 1], [0.55, 0]) },
  });

  // ---- 7. Tactile jumper-pin seating click, quiet bench hum, subtle spark tick, and clean power-down sweep.
  fx.sound('pop', { volume: 0.42, pitch: 1.3 });
  fx.sound('portal', { loop: true, volume: 0.14, pitch: 1.62 });
  fx.sound('zap', { at: 0.65, volume: 0.26, pitch: 1.38 });
  fx.sound('sweep', { when: 'stop', volume: 0.38, pitch: 0.8 });
}

export default defineEffect({
  id: 'tech.breadboard-jumper-spark',
  title: 'Breadboard Jumper Spark',
  category: 'tech',
  kind: 'sweep',
  objects: ['boardGrid', 'jumperWire'],
  use: 'A soft light sweeps along one tie-bar row of a solderless breadboard, lighting each spring-clip hole up to the centre gap while a jumper wire sparks at its socket, then dims back when stopped.',
  find: {
    en: ['breadboard', 'jumper wire', 'tie bar', 'circuit spark', 'spring clip', 'electronics bench', 'row sweep', 'prototyping board'],
    zh: ['面包板', '跳线火花', '电路扫描', '插孔微光', '实验板', '电子电路'],
  },
  events: ['charge.gather', 'ui.target', 'objective'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: GROW,
  extent: 2.0,
  center: [0, 0.15],
  // At rowWidth 3.9, boardHeight 2.3, wireArch 1.25 and sweepSpeed 2.2 together, board, arched wire & sparks stay under 3.0 units.
  extentMax: 3.15,
  elemental: true,
  params: {
    sweepSpeed: { default: 1, min: 0.5, max: 2.2, about: 'How quickly the light sweeps across the tie-bar holes toward the centre gap.' },
    rowWidth: { default: 2.7, min: 1.6, max: 3.9, about: 'Horizontal width of the breadboard tie-bar section in units.' },
    holeGlow: { default: 1.1, min: 0.3, max: 2, about: 'Brightness and bloom of each spring-clip hole as the sweep lights it.' },
    boardHeight: { default: 1.55, min: 0.95, max: 2.3, about: 'Vertical height of the plastic breadboard section in units.' },
    rowCount: { default: 5, min: 3, max: 7, about: 'Number of tie-bar hole rows visible across the board; rounded to a whole number.' },
    wireArch: { default: 0.65, min: 0.2, max: 1.25, about: 'How high the plugged-in jumper wire arches above the active tie-bar row.' },
    sparks: { default: 14, min: 0, max: 36, about: 'Tiny contact sparks snapping off the jumper socket and gap edge per second; 0 for none.' },
    benchDust: { default: 10, min: 0, max: 28, about: 'Fine bench-lamp dust specks drifting down over the breadboard per second; 0 for none.' },
  },
  variants: {
    wrongRowZap: {
      about: 'A sharp misplaced-jumper short: fast cyan-white tie-bar sweeps, high arched wire and heavy crackling sparks.',
      colors: ['#47e8ff', '#27436e', '#ffe04a', '#ffffff'],
      params: { sweepSpeed: 2, holeGlow: 1.85, wireArch: 1.05, sparks: 34 },
    },
    amberBench: {
      about: 'A warm lamp-lit hobby bench: golden amber hole sweep crawling slowly across a broad seven-row board with drifting dust.',
      colors: ['#ffb84d', '#5c4636', '#ff6e3b', '#fff2cc'],
      speed: 0.78,
      params: { rowWidth: 3.4, rowCount: 7, sweepSpeed: 0.65, benchDust: 24, sparks: 6 },
    },
    logicProbe: {
      about: 'A crisp emerald logic-probe trace: narrow high-contrast green tie-bar sweep with no flying sparks.',
      colors: ['#38f27c', '#244d40', '#54c8ff', '#e8fff0'],
      params: { rowWidth: 2.2, rowCount: 3, holeGlow: 1.5, sparks: 0 },
      parts: { contactSparks: { off: true } },
    },
    faintHolePulse: {
      about: 'A faint amber pulse travels along five holes in a bare row and fades at the gap.',
      colors: ['#cc9144', '#634c38', '#a87846', '#e2c492'],
      speed: 0.8,
      glow: 0.32,
      params: { rowWidth: 3.5, boardHeight: 1.1, rowCount: 3, sweepSpeed: 0.65, holeGlow: 0.48, sparks: 0, benchDust: 0 },
      parts: { jumperWire: { off: true }, light: { off: true } },
    },
    hotBus: {
      about: 'An overloaded red-rail jumper test: wide board with a tall crimson jumper arch and intense pulsing sockets.',
      colors: ['#ff4757', '#522638', '#ff9f43', '#fff0d6'],
      params: { rowWidth: 3.5, boardHeight: 2.0, wireArch: 1.15, holeGlow: 1.8, sparks: 24 },
    },
    chargerPort: {
      about: 'A single charger socket that crackles with sparks at its contact and holds a bright steady blue-white glow, without the breadboard row.',
      colors: ['#4fb8ff', '#132a4a', '#8be6ff', '#ffffff'],
      scale: 1.15,
      glow: 2.2,
      light: 2,
      density: 1.3,
      params: { sweepSpeed: 0.5, rowWidth: 1.6, boardHeight: 0.95, rowCount: 3, holeGlow: 2, sparks: 34, benchDust: 0 },
      parts: {
        boardGrid: { size: 0.42 },
        jumperWire: { off: true },
        sweepPulse: { offset: [0.412, 0], size: 1.8 },
        contactSparks: { offset: [0.412, 0], size: 1.9 },
        light: { offset: [0.412, 0] },
      },
    },
  },
  source: 'breadboard-jumper-spark/tie-bar-row-light-sweep',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
