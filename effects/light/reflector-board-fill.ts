import { defineEffect, ease, fade, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  reflectorCaustic,
  reflectorDisc,
  reflectorGlints,
  reflectorWash,
} from '../../shapes/light-reflector-board-fill.ts';

type Params =
  | 'tiltAngle'
  | 'glintCount'
  | 'boardSize'
  | 'fillReach'
  | 'tiltSwing'
  | 'glintSize'
  | 'beamSpread'
  | 'dustRate';

// Two seconds: exact whole frames at 15 fps (30) and 12 fps (24), so stepped themes cycle cleanly.
const PERIOD = 2;
const OPEN = 0.25;
const RELEASE = 0.55;
const UP = Math.PI / 2;

/** Closing size multiplier over the release: shrinks cleanly to a pinpoint before vanishing. */
function closePinpoint(e: number): number {
  const t = Math.min(1, e / 0.8);
  return 1 - ease.in(t);
}

/** Shared builder for full and reduced-motion versions so both read as the same studio reflector fill. */
function make(fx: Fx<Params>, calm: boolean): void {
  const baseTilt = fx.p.tiltAngle;
  const swing = calm ? fx.p.tiltSwing * 0.2 : fx.p.tiltSwing;
  const glintCount = Math.round(fx.p.glintCount);
  const boardR = fx.p.boardSize;
  const reach = Math.max(fx.p.fillReach, boardR + 0.6);
  const glintMul = fx.p.glintSize;
  const spread = fx.p.beamSpread;
  const dustRate = fx.p.dustRate * fx.intensity;

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();

  // Reflector board sits slightly left so the bounced fill light and sliding glints sweep cleanly across +x.
  const boardX = -0.78;
  // Live tilt angle curve: responds to handle.set('tilt', rad) when driven by the game, plus smooth cyclic rocking.
  const liveTilt = (u: number): number => {
    const ext = fx.input('tilt', 0);
    return Math.max(-1.25, Math.min(1.25, baseTilt + ext + swing * Math.sin(u * TAU)));
  };

  // ---- 1. Directional bounced fill-light wash fan projected broadly forward from the silver board.
  const washQuad = reach * 0.68 + 0.28;
  const washX = boardX + washQuad * 0.72;
  const shutWash = flat
    ? { size: (e: number): number => (closePinpoint(e) < 0.42 ? 0 : closePinpoint(e)), p: { power: keys([0, 1], [0.46, 0]) } }
    : { size: closePinpoint, alpha: keys([0, 1], [0.76, 0]) };

  fx.shape(reflectorWash, {
    name: 'wash',
    at: OPEN,
    pos: [washX, 0, 0.02],
    facing: 'upright',
    size: washQuad,
    color: 'primary',
    color2: 'accent',
    color3: 'core',
    glow: 0.82,
    p: {
      spread,
      tilt: (u) => liveTilt(u) * 0.5,
      reach: 1.85,
      power: (u) => 0.92 + 0.26 * Math.cos(u * TAU),
      sweep: calm ? phase : (u) => phase + u,
    },
    close: shutWash,
  });

  // ---- 2. Round collapsible silver reflector board: opens into angle, then rocks smoothly with live specular sheen.
  const boardQuad = boardR / 0.78 + 0.16;
  const shutBoard = flat
    ? { size: (e: number): number => (closePinpoint(e) < 0.24 ? 0 : closePinpoint(e)) }
    : { size: closePinpoint };

  fx.shape(reflectorDisc, {
    name: 'board',
    loop: false,
    dur: OPEN,
    pos: [boardX, 0, -0.08],
    facing: [0.52, 0, 0.85],
    size: (u) => boardQuad * (0.5 + 0.5 * ease.outBack(u)),
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: 0.5,
    alpha: (u) => (u < 1 ? (flat ? 1 : 0.35 + 0.65 * ease.out(Math.min(1, u / 0.3))) : 0),
    p: {
      rx: 0.42,
      ry: 0.8,
      tilt: (u) => baseTilt + fx.input('tilt', 0) - 0.32 * (1 - ease.outCubic(u)),
      sheen: -0.42,
      rim: 0.12,
    },
  });

  fx.shape(reflectorDisc, {
    name: 'board',
    at: OPEN,
    pos: [boardX, 0, -0.08],
    facing: [0.52, 0, 0.85],
    size: boardQuad,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: 0.56,
    p: {
      // Foreshortening subtly narrows and widens as the crew tilts the round board.
      rx: (u) => 0.42 + 0.08 * Math.cos(u * TAU + 0.5),
      ry: 0.8,
      tilt: liveTilt,
      sheen: (u) => 0.65 * Math.sin(u * TAU) - 0.42 * Math.cos(u * TAU),
      rim: 0.12,
    },
    close: shutBoard,
  });

  // ---- 3. Curved specular catch-light arc sliding along the illuminated contour (cheekbone / jaw rim).
  const targetQuad = reach * 0.84 + 0.35;
  const targetX = boardX + reach * 0.56;
  const arcW = (0.105 * (flat ? 0.95 + 0.3 * chunk : 1)) / (targetQuad / 1.85);

  fx.shape(reflectorCaustic, {
    name: 'flare',
    at: OPEN,
    pos: [targetX, 0, 0.14],
    facing: [-0.42, 0, 0.91],
    size: targetQuad,
    color: 'accent',
    color2: 'core',
    color3: 'secondary',
    glow: 0.94,
    p: {
      radius: 0.62,
      span: 0.88 + 0.28 * spread,
      width: (u) => arcW * (0.76 + 0.36 * Math.sin(u * TAU) * Math.sin(u * TAU)),
      slide: (u) => (calm ? 0.1 : 0.44 * Math.sin(u * TAU)),
      tilt: (u) => liveTilt(u) * 0.5,
    },
    close: { size: closePinpoint, p: { width: keys([0, 1], [0.55, 0]) } },
  });

  // ---- 4. Hard specular four-point star glints: jump on, slide down the curve, and shrink to a pinpoint.
  const glintR = (0.3 * glintMul * (flat ? 0.95 + 0.25 * chunk : 1)) / (targetQuad / 1.85);
  fx.shape(reflectorGlints, {
    name: 'glints',
    at: OPEN,
    pos: [targetX, 0, 0.22],
    facing: 'upright',
    size: targetQuad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.98,
    p: {
      radius: 0.62,
      count: (u) => Math.max(1, Math.min(6, Math.round(fx.input('glints', glintCount) + 0 * u))),
      size: glintR,
      tilt: (u) => liveTilt(u) * 0.5,
      phase,
      motion: calm ? 0 : 1,
    },
    close: { size: closePinpoint, p: { size: keys([0, 1], [0.62, 0]) } },
  });

  // ---- 5. Sunlit studio dust motes and crisp micro-sparkles drifting gently through the fill beam.
  // Longest life 0.5 s divides PERIOD (2 s) cleanly so the stream loops seamlessly.
  const dustSizeOver = pix ? keys([0, 0.55], [0.18, 1], [0.75, 0.8], [1, 0]) : keys([0, 0.35], [0.18, 1], [1, 0.15]);
  const dustAlphaOver = pix ? undefined : fade(0.12, 0.38);

  fx.sprites({
    name: 'dust',
    sprite: 'mote',
    rate: dustRate * 0.6,
    life: [0.3, 0.5],
    from: { shape: 'line', from: [boardX + 0.25, -boardR * 0.55], to: [boardX + reach * 0.92, boardR * 0.55] },
    dir: 0,
    spread: 1.4,
    speed: calm ? [0.12, 0.35] : [0.28, 0.72],
    gravity: -0.95,
    drag: 1.6,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.15 * (0.25 + 0.75 * p.u),
    wobble: { amp: 0.06, freq: 1.3 },
    size: [0.06, 0.1],
    sizeOver: dustSizeOver,
    alphaOver: dustAlphaOver,
    color: ['core', 'primary', 'secondary'],
    glow: 0.9,
    close: { size: keys([0, 1], [0.28, 0]) },
  });

  fx.sprites({
    name: 'dust',
    sprite: 'spark',
    rate: dustRate * 0.4,
    life: [0.25, 0.5],
    from: { shape: 'line', from: [targetX + 0.15, -reach * 0.35], to: [targetX + reach * 0.4, reach * 0.35] },
    dir: UP,
    spread: 1.8,
    speed: calm ? [0.22, 0.48] : [0.48, 1.0],
    gravity: -1.35,
    drag: 2.0,
    depthOffset: (p) => (p.r[3] - 0.5) * 1.15 * (0.25 + 0.75 * p.u),
    size: [0.055, 0.092],
    aspect: [1.8, 3.2],
    rot: 'velocity',
    sizeOver: dustSizeOver,
    alphaOver: dustAlphaOver,
    color: ['core', 'accent', 'primary'],
    glow: 0.96,
    close: { size: keys([0, 1], [0.28, 0]) },
  });

  // ---- 6. Dynamic studio fill light following the bounce beam.
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [targetX * 0.6, 0],
    color: 'primary',
    intensity: (u) => 0.78 + 0.3 * Math.cos(u * TAU),
    radius: reach * 2.2,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  // ---- Stop: final pinpoint sparkle shrink and soft board-lower whoosh.
  fx.shape(reflectorGlints, {
    name: 'glints',
    when: 'stop',
    dur: RELEASE * 0.6,
    pos: [targetX, 0, 0.22],
    facing: 'upright',
    size: targetQuad,
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 0.98,
    alpha: flat ? 1 : keys([0, 0.9], [0.6, 0.5], [0.95, 0], [1, 0]),
    p: {
      radius: 0.62,
      count: 1,
      size: ramp(glintR * 1.15, 0, ease.in),
      tilt: baseTilt * 0.5,
      phase,
      motion: 0,
    },
  });

  fx.sound('sparkle', { at: 0.04, volume: 0.55, pitch: 1.2 });
  fx.sound('whoosh', { when: 'stop', volume: 0.38, pitch: 1.15 });
}

export default defineEffect({
  id: 'light.reflector-board-fill',
  title: 'Reflector Board Fill',
  category: 'light',
  kind: 'lightcast',
  objects: ['board'],
  use: 'A tilted round silver studio reflector board bounces fill light onto a subject with sliding hard specular glints; drive "tilt" live or let it rock smoothly, and stop when lowered.',
  find: {
    en: ['reflector board', 'silver reflector', 'studio fill light', 'bounce light', 'specular glint', 'cheekbone glint', 'photo shoot light', 'light fill'],
    zh: ['反光板补光', '银色反光板', '补光炫光', '高光闪烁', '摄影反光板'],
  },
  events: ['ambient.dust', 'objective'],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.2,
  center: [0.3, 0],
  extentMax: 3.6,
  elemental: true,
  source: 'reflector-board-fill/silver-board-tilt-sparkle',
  params: {
    tiltAngle: {
      default: 0.42,
      min: -1.0,
      max: 1.0,
      about: 'Base tilt angle of the round reflector board in radians; negative angles tilt the bounce light downward. Live input "tilt" offsets this.',
    },
    glintCount: {
      default: 3,
      min: 1,
      max: 6,
      about: 'Number of hard specular star glints jumping and sliding along the lit contour; rounded to a whole number. Live input "glints" overrides this.',
    },
    boardSize: {
      default: 0.92,
      min: 0.5,
      max: 1.35,
      about: 'Radius of the round collapsible reflector board in units.',
    },
    fillReach: {
      default: 1.95,
      min: 1.1,
      max: 2.8,
      about: 'How far forward the bounced fill-light wash and sliding glints reach along +x, in units.',
    },
    tiltSwing: {
      default: 0.38,
      min: 0.08,
      max: 0.85,
      about: 'How wide the reflector rocks back and forth over each 2 s cycle, in radians.',
    },
    glintSize: {
      default: 1.0,
      min: 0.4,
      max: 2.0,
      about: 'Peak size of the hard four-point specular glints before they shrink to a pinpoint.',
    },
    beamSpread: {
      default: 0.65,
      min: 0.25,
      max: 1.05,
      about: 'Angular width of the bounced light wash fan, in radians.',
    },
    dustRate: {
      default: 14,
      min: 0,
      max: 36,
      about: 'Sunlit studio dust motes and micro-sparkles drifting through the fill beam per second; 0 for none.',
    },
  },
  variants: {
    goldBounce: {
      about: 'A warm gold reflector board throwing honey-amber fill light, a broad soft wash and gentle drifting dust motes.',
      colors: ['#ffc247', '#b56e18', '#fff0a8'],
      speed: 0.75,
      params: { beamSpread: 0.9, tiltSwing: 0.26, glintCount: 2, glintSize: 1.2, dustRate: 26 },
    },
    hardSilver: {
      about: 'A crisp mirror-silver board snapped through a wide angle, throwing six sharp cyan-white glints down a tight narrow beam.',
      colors: ['#dff4ff', '#6287a8', '#7ce8ff'],
      speed: 1.25,
      params: { beamSpread: 0.34, glintCount: 6, glintSize: 1.75, tiltSwing: 0.72, fillReach: 2.4, dustRate: 8 },
    },
    sunFill: {
      about: 'A large outdoor silk-and-silver bounce board casting a wide warm daylight wash with floating dust and bright catch-lights.',
      colors: ['#ffe28a', '#7c9eb8', '#ffffff'],
      params: { boardSize: 1.2, fillReach: 2.45, beamSpread: 0.95, glintCount: 4, dustRate: 30 },
    },
    leatherFloodlight: {
      about: 'A broad white floodlight reflection slides across a curved patch of polished chestnut leather.',
      colors: ['#884829', '#2d1610', '#fff4df'],
      speed: 0.72,
      glow: 0.04,
      params: { tiltAngle: 0.85, tiltSwing: 0.1, boardSize: 1.3, dustRate: 0 },
      parts: { wash: { off: true }, flare: { off: true }, glints: { off: true }, light: { off: true } },
    },
    prismGel: {
      about: 'A studio reflector fitted with a magenta-violet fashion gel throwing vivid coloured catch-lights downward with no floating dust.',
      colors: ['#ff5ec4', '#5c2bff', '#6ef5ff'],
      params: { tiltAngle: -0.45, glintCount: 4, glintSize: 1.5, beamSpread: 0.55, dustRate: 0 },
    },
    rockingRed: {
      about: 'A fiery red reflector board rocking back and forth through a wide swing, flashing bright red star glints like a tipping seesaw.',
      colors: ['#ff3030', '#6d0d0d', '#ffe9df'],
      speed: 1.35,
      params: { tiltAngle: 0.12, tiltSwing: 0.85, glintCount: 4, glintSize: 1.7, beamSpread: 0.6, dustRate: 10 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
