import { defineEffect, ease, fade, fall, keys, pulse, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { tallowPaddle, wagonHubBox } from '../../shapes/ambient-wagon-axle-grease-drip.ts';

type Params =
  | 'fillLevel'
  | 'tallowWarmth'
  | 'pressDepth'
  | 'hubScale'
  | 'spokes'
  | 'dripRate'
  | 'wispRate'
  | 'smearWidth';

const PERIOD = 2;
const OPEN = 0.32;
const RELEASE = 0.55;
const UP = Math.PI / 2;
const DOWN = -Math.PI / 2;

/** Smooth closing scale for the hub box: holds briefly while paddle lifts away, then shrinks cleanly to 0. */
function closeHub(e: number): number {
  if (e < 0.18) return 1 + 0.03 * ease.out(e / 0.18);
  return 1.03 * (1 - ease.in(Math.min(1, (e - 0.18) / 0.56)));
}

/** Both normal and reduced-motion versions share one builder; `calm` holds paddle rock steady. */
function make(fx: Fx<Params>, calm: boolean): void {
  const fill = fx.p.fillLevel;
  const warmth = fx.p.tallowWarmth;
  const press = calm ? 0 : fx.p.pressDepth;
  const scale = fx.p.hubScale;
  const spokes = Math.round(fx.p.spokes);
  const dripRate = fx.p.dripRate;
  const wispRate = fx.p.wispRate;
  const smearW = fx.p.smearWidth;
  const k = Math.sqrt(fx.intensity);

  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const phase = fx.rand.next();

  // Hub box geometry in effect units, generously framed and balanced with the angled wooden paddle on the right.
  const hubX = -0.2 * scale;
  const hubY = 0.12 * scale;
  const hubQuad = 1.88 * scale;
  const gapR = 0.6 * scale;
  const hubBottomY = hubY - 0.82 * scale;

  // Flat wooden paddle geometry: angled into the upper-right rim of the hub box cavity.
  const paddleQuad = 1.44 * scale;
  const paddlePos = (u: number): Vec2 => {
    const beat = 0.5 - 0.5 * Math.cos(u * TAU);
    const dip = beat * 0.25 * press * scale;
    return [hubX + (1.12 * scale - dip * 0.75), hubY + (0.6 * scale - dip * 0.65)];
  };
  const paddleRot = (u: number): number => {
    const beat = 0.5 - 0.5 * Math.cos(u * TAU);
    return 0.42 + beat * 0.18 * press;
  };

  const hubParams = { fill, warmth, press, spokes, phase };
  const paddleParams = { fill, warmth };

  // ---- Opening: wooden hub box pops in while the flat paddle swings cleanly into position.
  const openStep = (u: number): number => (u < 1 ? 1 : 0);
  const openPop = (u: number): number => 0.34 + 0.66 * ease.outBack(u);

  fx.shape(wagonHubBox, {
    name: 'hubBox',
    loop: false,
    dur: OPEN,
    pos: [hubX, hubY],
    size: (u) => hubQuad * openPop(u),
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    alpha: openStep,
    glow: 0.14,
    p: hubParams,
  });

  const startPad = paddlePos(0);
  fx.shape(tallowPaddle, {
    name: 'paddle',
    loop: false,
    dur: OPEN,
    pos: (u) => {
      const s = openPop(u);
      return [hubX + (startPad[0] - hubX) * s, hubY + (startPad[1] - hubY) * s];
    },
    size: (u) => paddleQuad * openPop(u),
    rot: (u) => paddleRot(0) + (1 - ease.outCubic(u)) * 0.16,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    alpha: openStep,
    glow: 0.24,
    p: paddleParams,
  });

  // ---- Standing loop: packed wooden hub box, rocking greasing paddle, glossy smear ribbon,
  // heavy falling grease drips and warm rising tallow wisps.
  fx.shape(wagonHubBox, {
    name: 'hubBox',
    at: OPEN,
    pos: [hubX, hubY],
    size: hubQuad,
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: 0.14,
    p: hubParams,
    close: { size: closeHub },
  });

  fx.shape(tallowPaddle, {
    name: 'paddle',
    at: OPEN,
    pos: paddlePos,
    size: paddleQuad,
    rot: paddleRot,
    color: 'secondary',
    color2: 'primary',
    color3: 'core',
    glow: 0.24,
    p: paddleParams,
    close: { size: keys([0, 1], [0.34, 0]) },
  });

  // Glossy grease sheen ribbon tracing the packed annular gap around the axle end as the paddle presses.
  const ribW = (0.065 + 0.04 * smearW) * scale * (flat ? Math.min(1.3, chunk) : 1);
  const ribClose = { size: keys([0, 1], [0.32, 0]), alpha: keys([0, 1], [0.32, 1], [0.38, 0]) };
  const arcSpan = (0.55 + 1.45 * fill) * Math.PI;
  fx.ribbon({
    name: 'smearArc',
    at: OPEN,
    dur: PERIOD,
    path: (s: number, u: number): Vec2 => {
      const a = 0.55 - s * arcSpan - (calm ? 0 : Math.sin(u * TAU) * 0.18);
      return [hubX + Math.cos(a) * gapR, hubY + Math.sin(a) * gapR];
    },
    head: (u) => ease.outCubic(Math.min(1, u * 1.45)),
    tail: (u) => ease.in(Math.max(0, (u - 0.18) / 0.82)),
    width: (u) => ribW * keys([0, 0], [0.16, 1], [0.76, 0.9], [1, 0])(u),
    taper: (s) => Math.sin(s * Math.PI),
    color: ['core', 'primary', 'accent'],
    alpha: flat ? 1 : 0.78,
    glow: 0.65,
    segments: 22,
    close: ribClose,
  });

  // Heavy glossy grease beads oozing off the lower rim of the hub box and falling under real gravity.
  const shrinkOut = { size: keys([0, 1], [0.32, 0]) };
  if (dripRate > 0) {
    fx.sprites({
      name: 'greaseDrips',
      sprite: 'mote',
      rate: dripRate * fx.intensity,
      life: [0.55, 1],
      from: { shape: 'line', from: [hubX - 0.4 * scale, hubBottomY], to: [hubX + 0.4 * scale, hubBottomY] },
      dir: DOWN,
      spread: 0.25,
      speed: [0.25, 0.55],
      gravity: 3.3,
      drag: 0.3,
      size: [0.068 * Math.sqrt(scale), 0.118 * Math.sqrt(scale)],
      aspect: [1.6, 2.4],
      rot: 'velocity',
      sizeOver: pix ? keys([0, 0.5], [0.18, 1], [0.78, 0.75], [1, 0]) : keys([0, 0.5], [0.16, 1], [0.8, 0.8], [1, 0.2]),
      alphaOver: pix ? undefined : fade(0.08, 0.28),
      color: ['core', 'primary', 'secondary'],
      glow: 0.7,
      close: shrinkOut,
    });
  }

  // Warm tallow vapour wisps lifting gently off the freshly packed hub box (buoyant negative gravity).
  if (wispRate > 0) {
    fx.sprites({
      name: 'warmthWisps',
      sprite: 'puff',
      rate: wispRate * fx.intensity,
      life: [0.65, 1],
      from: { shape: 'box', w: 0.9 * scale, h: 0.35 * scale, at: [hubX + 0.1 * scale, hubY + 0.2 * scale] },
      dir: UP,
      spread: 0.45,
      speed: [calm ? 0.2 : 0.4, calm ? 0.45 : 0.85],
      gravity: calm ? -0.45 : -1.1,
      drag: 0.7,
      size: [0.08 * Math.sqrt(scale), 0.15 * Math.sqrt(scale)],
      sizeOver: pix ? keys([0, 0.3], [0.22, 1], [0.75, 0.75], [1, 0]) : keys([0, 0.3], [0.2, 1], [0.78, 0.85], [1, 0.15]),
      alphaOver: pix ? undefined : fade(0.14, 0.35),
      wobble: calm ? undefined : { amp: 0.12, freq: 1.3 },
      color: ['core', 'accent', 'primary'],
      glow: 0.55,
      close: shrinkOut,
    });
  }

  // Warm camp-lantern light gleaming off the hub box as the paddle presses.
  const breathe = pulse(1);
  fx.light({
    name: 'light',
    at: OPEN,
    pos: [hubX + 0.1 * scale, hubY + 0.1 * scale],
    color: 'primary',
    intensity: (u) => (0.55 + 0.35 * warmth) * (1 + 0.22 * press * breathe(u)),
    radius: 2.3 * scale + 1.0,
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });
  fx.light({
    name: 'light',
    loop: false,
    dur: OPEN,
    pos: [hubX + 0.1 * scale, hubY + 0.1 * scale],
    color: 'primary',
    intensity: ramp(0.15, 0.55 + 0.35 * warmth, ease.out),
    radius: 2.1 * scale + 1.0,
  });

  // Ending: final warm splash of grease beads dropping off as the paddle lifts away.
  if (dripRate > 0) {
    fx.sprites({
      name: 'greaseDrips',
      when: 'stop',
      sprite: 'mote',
      count: Math.max(4, dripRate * 0.45 * k),
      emit: 0.08,
      life: [0.18, 0.28],
      from: { shape: 'line', from: [hubX - 0.3 * scale, hubBottomY], to: [hubX + 0.3 * scale, hubBottomY] },
      dir: DOWN,
      spread: 0.5,
      speed: [0.4, 1.0],
      gravity: 3.0,
      drag: 0.8,
      size: [0.06, 0.1],
      aspect: [1.5, 2.1],
      rot: 'velocity',
      sizeOver: keys([0, 0.7], [0.25, 1], [0.72, 0.75], [1, 0]),
      ...(flat ? {} : { alphaOver: fall(0.35) }),
      color: ['core', 'primary', 'accent'],
      glow: 0.75,
    });
  }

  // Soft wooden hub creak/whoosh on open, quiet warm tallow simmer loop, and wipe-off pop on stop.
  fx.sound('whoosh', { volume: 0.45, pitch: 0.65 });
  fx.sound('rain', { loop: true, volume: 0.26, pitch: 0.7 });
  fx.sound('pop', { when: 'stop', volume: 0.46, pitch: 0.75 });
  if (!calm) {
    fx.feel({ shake: 0.025, zoom: 0.008 });
  }
}

export default defineEffect({
  id: 'ambient.wagon-axle-grease-drip',
  title: 'Wagon axle grease drip',
  category: 'ambient',
  kind: 'drops',
  objects: ['hubBox', 'paddle'],
  use: 'A trade wagon hub is serviced at camp: a flat wooden paddle packs soft glistening tallow paste into the gap around the axle end while heavy warm grease beads drip from the rim.',
  find: {
    en: [
      'wagon axle',
      'grease drip',
      'tallow hub',
      'hub box',
      'wheel grease',
      'wooden hub',
      'axle maintenance',
      'cart wheel',
      'tallow paddle',
    ],
    zh: ['马车车轴', '车轴滴油', '木轮毂', '牛脂润滑', '涂油刮板', '车轮保养', '油脂滴落'],
  },
  events: ['ambient.dust', 'buff.speed'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.8,
  // At hubScale 1.4, dripRate 26, falling grease drops reach ~3.7 below center and paddle reaches ~3.3 right.
  extentMax: 4.1,
  center: [0, -0.15],
  elemental: true,
  source: 'wagon-axle-grease-drip/tallow-hub-box-fill',
  params: {
    fillLevel: {
      default: 0.78,
      min: 0.25,
      max: 1,
      about: 'How full the hub box gap around the axle is packed with tallow paste; 0.25 is a thin dab, 1 brimming full.',
    },
    tallowWarmth: {
      default: 1,
      min: 0.3,
      max: 2,
      about: 'Warmth and glossy shine of the pressed tallow paste; 0.3 is cool dull tallow, 2 warm glistening grease.',
    },
    pressDepth: {
      default: 1,
      min: 0,
      max: 2,
      about: 'How deeply the flat wooden paddle rocks and presses paste into the hub gap each cycle; 0 holds it still.',
    },
    hubScale: {
      default: 1,
      min: 0.65,
      max: 1.4,
      about: 'Overall size of the iron-banded wooden wagon wheel hub and paddle, in units.',
    },
    spokes: {
      default: 6,
      min: 4,
      max: 10,
      about: 'Number of radial wagon spoke stubs framing the wooden hub; rounded to a whole number.',
    },
    dripRate: {
      default: 10,
      min: 0,
      max: 26,
      about: 'Heavy glossy grease beads oozing off the bottom rim of the hub per second; 0 for none.',
    },
    wispRate: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Warm tallow vapour wisps rising softly off the freshly packed hub per second; 0 for none.',
    },
    smearWidth: {
      default: 1,
      min: 0.4,
      max: 1.8,
      about: 'Thickness of the glossy grease sheen arc smeared around the axle collar.',
    },
  },
  variants: {
    hotTallow: {
      about: 'Freshly melted golden tallow pressed briskly into a warm walnut wheel hub with heavy dripping beads and rising vapour.',
      colors: ['#f2b84b', '#5c361e', '#fff0a8'],
      params: { fillLevel: 1, tallowWarmth: 1.85, dripRate: 22, wispRate: 20 },
      speed: 1.2,
    },
    pineTar: {
      about: 'Thick dark pine-tar axle pitch in a heavy iron-bound hub with slow paddle strokes and rich copper sheen.',
      colors: ['#b5612a', '#2e1d16', '#e8a85c'],
      params: { tallowWarmth: 0.65, pressDepth: 1.5, dripRate: 14, wispRate: 4 },
      speed: 0.75,
    },
    coldWax: {
      about: 'Cool pale beeswax packed neatly into a winter cart hub with steady shallow press and no drips or vapour.',
      colors: ['#d8e6f2', '#44586e', '#7fd4ff'],
      params: { fillLevel: 0.55, tallowWarmth: 0.4, pressDepth: 0.5 },
      parts: { greaseDrips: { off: true }, warmthWisps: { off: true } },
      volume: 0.55,
    },
    heavyWagon: {
      about: 'Broad ten-spoke trade-wagon hub brimming with tallow, a wide glossy smear arc and deep paddle presses.',
      params: { hubScale: 1.32, spokes: 10, fillLevel: 0.95, pressDepth: 1.75, smearWidth: 1.6, dripRate: 18 },
      pitch: 0.78,
    },
    handCart: {
      about: 'Compact four-spoke hand-cart hub with a light quick dab of tallow for a smaller wheel prop.',
      params: { hubScale: 0.7, spokes: 4, fillLevel: 0.45, dripRate: 5, wispRate: 4 },
      volume: 0.7,
    },
    pinSmear: {
      about: 'A glossy golden grease smear drawn out long and narrow like a fresh shiny dab left on a steel pin.',
      colors: ['#ffd24a', '#b8842a', '#fff7dc'],
      params: { hubScale: 0.9, fillLevel: 1, tallowWarmth: 2, pressDepth: 0.2, smearWidth: 1.8, dripRate: 0, wispRate: 0 },
      parts: {
        hubBox: { off: true },
        paddle: { off: true },
        greaseDrips: { off: true },
        warmthWisps: { off: true },
        smearArc: { size: 3.6, stretch: [0.6, 2.0], rotation: -0.08 },
      },
      speed: 0.85,
      glow: 2,
      brightness: 1.4,
      saturation: 1.15,
      intensity: 1.2,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
