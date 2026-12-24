import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { timingDialFace, timingNeedle, timingWindowArc } from '../../shapes/ui-counterstrike-timing-clock.ts';

type Params =
  | 'sweepSpeed'
  | 'needleLength'
  | 'zoneWidth'
  | 'dialRadius'
  | 'zoneAngle'
  | 'ticks'
  | 'bezelWidth'
  | 'sparks';

// Two seconds: an exact whole number of drawings in both 15 fps (toon: 30) and 12 fps (pixel: 24) themes.
const PERIOD = 2;
// Seconds for the dial to snap open before the steady sweep loop begins.
const OPEN = 0.25;
// Seconds for the dial to collapse cleanly shut after stop().
const RELEASE = 0.55;
// Dial bezel radius inside its quad, leaving clear room for the crown lug, ink outline and soft glow.
const DISC = 0.77;
// Needle starting position at u = 0 in clockwise turns from 12 o'clock (0.5 = 6 o'clock, opposite the default window).
const START_TURN = 0.5;
const TOP_ANGLE = Math.PI / 2;

/** Signed shortest angular distance between two clockwise turns in [-0.5, 0.5]. */
function turnDelta(a: number, b: number): number {
  return ((((a - b) % 1) + 1.5) % 1) - 0.5;
}

/** Smooth 0..1 pulse for the timing window: gently breathes while travelling, peaks bright when the needle crosses. */
function windowPulseAt(needleTurn: number, zoneTurn: number, halfWidth: number): number {
  const d = Math.abs(turnDelta(needleTurn, zoneTurn));
  const inside = d <= halfWidth ? 1 : 0;
  const approach = Math.max(0, 1 - Math.max(0, d - halfWidth) / 0.16);
  const breathe = 0.24 + 0.22 * (0.5 + 0.5 * Math.cos(TAU * (needleTurn - zoneTurn)));
  return Math.max(inside, Math.max(breathe, ease.out(approach)));
}

/** 0..1 flare on the needle tip right inside and near the timing window. */
function needleHotAt(needleTurn: number, zoneTurn: number, halfWidth: number): number {
  const d = Math.abs(turnDelta(needleTurn, zoneTurn));
  if (d <= halfWidth) return 1;
  return ease.out(Math.max(0, 1 - (d - halfWidth) / 0.07));
}

/** Closing size curve over the release: tiny spring-swell then crisp shrink to 0 well before the release ends. */
function closeDial(e: number): number {
  if (e < 0.14) return 1 + 0.08 * ease.out(e / 0.14);
  const x = Math.min(1, (e - 0.14) / 0.7);
  const s = 1.08 * (1 - x * x);
  return s < 0.06 ? 0 : s;
}

/** Shared builder for both normal and reduced-motion (`calm`) plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const R = fx.p.dialRadius;
  const quad = R / DISC;
  const k = Math.sqrt(fx.intensity);
  const turns = Math.max(1, Math.round(fx.p.sweepSpeed));
  const subPeriod = PERIOD / turns;
  const ticks = Math.round(fx.p.ticks);
  const zoneTurn = fx.p.zoneAngle;
  const halfZoneTurn = fx.p.zoneWidth * 0.5;
  const winMathCenter = TOP_ANGLE - TAU * zoneTurn;
  const halfZoneRad = halfZoneTurn * TAU;
  const bezel = 0.11 * fx.p.bezelWidth;
  const arcWidth = 0.13 * fx.p.bezelWidth;
  const needleLen = DISC * fx.p.needleLength;
  const needleTail = Math.min(DISC * 0.24, needleLen * 0.26);
  const needleW = 0.038 + 0.01 * fx.p.bezelWidth;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Colours by role so every theme and every game recolour (single colour, 3-colour list, or per-part) reaches all parts:
  // - Brass dial bezel uses 'gold' (main colour slot 1), recessed face uses 'secondary' (slot 2), ridge glint uses 'core'.
  // - Window arc uses 'good' (green) when unrecoloured and 'accent' (slot 3) when recoloured, with 'core' inner highlight.
  // - Needle uses 'core' on dark backdrops and 'gold' on light backdrops (where 'core' turns dark ink against the deep face),
  //   unless 'needle' itself is recoloured, plus 'accent' counterweight.
  const windowMain: Role = fx.recoloured('window') ? 'accent' : 'good';
  const needleMain: Role = fx.recoloured('needle', true)
    ? 'primary'
    : fx.look.backdrop === 'light'
      ? 'gold'
      : 'core';
  const sparkMid: Role = fx.recoloured('sparks') ? 'accent' : 'good';

  // Needle turn as a function of looping time u in [0, 1].
  // In reduced motion (`calm`), the needle settles gently near the window with a subtle breathing sway instead of spinning fast.
  const loopTurn = (u: number): number =>
    calm ? zoneTurn + 0.04 * Math.sin(TAU * u) : START_TURN + turns * u;

  // Pulse curve: in reduced motion breathe smoothly without pinning at full white-hot glare.
  const loopPulse = (u: number): number =>
    calm ? 0.3 + 0.42 * (0.5 + 0.5 * Math.sin(TAU * u)) : windowPulseAt(loopTurn(u), zoneTurn, halfZoneTurn);
  const loopHot = (u: number): number =>
    calm ? 0.2 + 0.35 * (0.5 + 0.5 * Math.sin(TAU * u)) : needleHotAt(loopTurn(u), zoneTurn, halfZoneTurn);

  // Opening needle angle meets the standing loop seamlessly at u = 1 (t = OPEN) with matching angular speed.
  const openTurn = (u: number): number =>
    calm
      ? zoneTurn - 0.12 * (1 - ease.outCubic(u))
      : START_TURN + turns * (u - 1) * (OPEN / PERIOD) - 0.08 * (1 - u) * (1 - u);

  const openSize = (u: number): number => quad * (0.28 + 0.72 * ease.outBack(u));
  const openAlpha = flat ? 1 : ramp(0.45, 1, ease.out);
  const shrinkSparks = { size: keys([0, 1], [0.32, 0]) };

  // ---- Opening snap-in (0..OPEN)
  fx.shape(timingDialFace, {
    name: 'dial', loop: false, dur: OPEN, size: openSize, color: 'gold', color2: 'secondary', color3: 'core',
    glow: soft ? 0.35 : 0, alpha: openAlpha,
    p: { radius: DISC, bezel: Math.max(bezel, pix ? 0.095 : 0), ticks, crown: 1, bloom: soft ? 1 : 0 },
  });
  fx.shape(timingWindowArc, {
    name: 'window', loop: false, dur: OPEN, size: openSize, color: windowMain, color2: 'core', color3: 'accent',
    glow: soft ? 0.85 : 0.1, alpha: openAlpha,
    p: {
      radius: DISC, width: Math.max(arcWidth, pix ? 0.11 : 0), center: winMathCenter, halfSpan: halfZoneRad,
      pulse: (u) => windowPulseAt(openTurn(u), zoneTurn, halfZoneTurn), bloom: soft ? 1 : 0,
    },
  });
  fx.shape(timingNeedle, {
    name: 'needle', loop: false, dur: OPEN, size: openSize, color: needleMain, color2: 'accent', color3: 'gold',
    glow: soft ? 0.75 : 0.05, alpha: openAlpha,
    p: {
      length: needleLen, tail: needleTail, width: needleW * Math.sqrt(chunk),
      angle: (u) => TOP_ANGLE - TAU * openTurn(u),
      hot: (u) => needleHotAt(openTurn(u), zoneTurn, halfZoneTurn),
    },
  });

  // Crisp opening pulse ring framing the dial appearance.
  if (flat) {
    fx.shape(solidRing, {
      name: 'dial', loop: false, dur: OPEN * 1.1, size: R * 1.32, color: 'gold', color2: 'core', glow: 0,
      p: { radius: ramp(0.45, 0.94, ease.outCubic), width: ramp(0.12, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'dial', loop: false, dur: OPEN * 1.1, size: R * 1.35, color: 'gold', color2: 'core', glow: 0.8,
      alpha: fall(0.1, ease.out),
      p: { radius: ramp(0.45, 0.94, ease.outCubic), width: ramp(0.11, 0.03, ease.out), bloom: 0.8 },
    });
  }

  // ---- Standing looping clock (at: OPEN, repeating every PERIOD = 2s)
  fx.shape(timingDialFace, {
    name: 'dial', at: OPEN, size: quad, color: 'gold', color2: 'secondary', color3: 'core',
    glow: soft ? 0.35 : 0,
    p: { radius: DISC, bezel: Math.max(bezel, pix ? 0.095 : 0), ticks, crown: 1, bloom: soft ? 1 : 0 },
    close: { size: closeDial },
  });

  // Soft back-glow on the active timing window in glowing themes (shares 'window' part name).
  if (soft) {
    const winX = Math.cos(winMathCenter) * R;
    const winY = Math.sin(winMathCenter) * R;
    fx.shape(glow, {
      name: 'window', at: OPEN, pos: [winX, winY], size: R * (0.34 + fx.p.zoneWidth * 0.6),
      color: windowMain, color2: 'core', glow: 1,
      alpha: (u) => 0.1 + 0.3 * loopPulse(u),
      p: { power: 2.0 },
      close: { size: closeDial, alpha: ramp(1, 0, ease.out) },
    });
  }

  // Trailing arc ribbon sweeping cleanly behind the needle tip inside the dial face.
  const sweepR = R * fx.p.needleLength * 0.68;
  const arcSpan = calm ? Math.max(halfZoneRad * 1.4, 0.42) : (0.18 + 0.035 * turns) * TAU;
  fx.ribbon({
    name: 'sweep', at: OPEN, segments: 24,
    path: (s, u) => {
      const headAng = TOP_ANGLE - TAU * loopTurn(u);
      const a = calm ? winMathCenter + (s - 0.5) * arcSpan : headAng + (1 - s) * arcSpan;
      return [Math.cos(a) * sweepR, Math.sin(a) * sweepR];
    },
    width: R * (0.14 + 0.1 * fx.p.needleLength) * (flat ? 0.66 : 0.92),
    taper: calm ? (s) => Math.sin(s * Math.PI) : (s) => s * s,
    color: ['accent', 'accent', 'core'],
    alpha: flat ? 0.92 : 0.65,
    glow: soft ? 0.8 : 0.1,
    close: { size: closeDial, alpha: keys([0, 1], [0.55, 0]) },
  });

  // The narrow glowing counter-timing arc on the rim.
  fx.shape(timingWindowArc, {
    name: 'window', at: OPEN, size: quad, color: windowMain, color2: 'core', color3: 'accent',
    glow: soft ? 0.85 : 0.1,
    p: {
      radius: DISC, width: Math.max(arcWidth, pix ? 0.11 : 0), center: winMathCenter, halfSpan: halfZoneRad,
      pulse: loopPulse, bloom: soft ? 1 : 0,
    },
    close: { size: closeDial },
  });

  // The thin precision pointer needle sweeping clockwise around the dial face.
  fx.shape(timingNeedle, {
    name: 'needle', at: OPEN, size: quad, color: needleMain, color2: 'accent', color3: 'gold',
    glow: soft ? 0.75 : 0.05,
    p: {
      length: needleLen, tail: needleTail, width: needleW * Math.sqrt(chunk),
      angle: (u) => TOP_ANGLE - TAU * loopTurn(u),
      hot: loopHot,
    },
    close: { size: closeDial },
  });

  // ---- Rim sparks struck as the needle sweeps through the timing window (real gravity + wind + floor bounce)
  const relPhase = (((zoneTurn - START_TURN) % 1) + 1) % 1;
  const firstHit = OPEN + (calm ? 0.25 : relPhase * subPeriod);
  const sparkSpeed: readonly [number, number] = [1.0 + 0.45 * R, 1.7 + 0.72 * R];
  const sparkSizeOver = pix ? keys([0, 0.65], [0.15, 1], [0.75, 0.8], [1, 0]) : fall(0.25);
  const sparkAlphaOver = pix ? undefined : fade(0.04, 0.35);

  // Opening spark kick from the rim once the dial snaps open (0 when sparks param is 0).
  fx.sprites({
    name: 'sparks', loop: false, at: 0.08, sprite: 'spark', count: fx.p.sparks * 0.55 * k, emit: 0.05,
    life: [0.24, 0.36], from: { shape: 'ring', r: R * 0.94 },
    speed: [0.9 + 0.35 * R, 1.5 + 0.55 * R], gravity: 6.2, drag: 2.0,
    size: [0.055, 0.085], aspect: [2.2, 3.6], rot: 'velocity',
    sizeOver: sparkSizeOver, alphaOver: sparkAlphaOver,
    color: ['core', sparkMid, 'gold'], glow: 1,
  });

  // Periodic strike sparks kicked off the green timing window each time the needle crosses it.
  fx.sprites({
    name: 'sparks', at: firstHit, dur: calm ? PERIOD : subPeriod, loop: true, sprite: 'spark',
    count: fx.p.sparks * k, emit: 0.07, life: [0.26, 0.42],
    from: { shape: 'arc', r: R * 0.94, a0: winMathCenter - halfZoneRad, a1: winMathCenter + halfZoneRad },
    speed: sparkSpeed, gravity: 6.5, drag: 1.8,
    size: [0.055, 0.09], aspect: [2.4, 3.8], rot: 'velocity',
    sizeOver: sparkSizeOver, alphaOver: sparkAlphaOver,
    color: ['core', sparkMid, 'gold'], glow: 1, close: shrinkSparks,
  });

  // Closing spark release on stop().
  fx.sprites({
    name: 'sparks', when: 'stop', sprite: 'spark', count: fx.p.sparks * 0.65 * k, emit: 0.06,
    life: [0.18, 0.3], from: { shape: 'ring', r: R * 0.85 },
    speed: [1.0 + 0.35 * R, 1.8 + 0.55 * R], gravity: 6.5, drag: 2.2,
    size: [0.05, 0.08], aspect: [2.2, 3.4], rot: 'velocity',
    sizeOver: keys([0, 1], [0.7, 0.85], [1, 0]), alphaOver: pix ? undefined : fade(0.05, 0.25),
    color: ['core', sparkMid, 'gold'], glow: 1,
  });

  // Dynamic light pulsing with the timing window.
  fx.light({
    name: 'light', at: OPEN, color: windowMain,
    intensity: (u) => 0.45 + 0.95 * windowPulseAt(loopTurn(u), zoneTurn, halfZoneTurn),
    radius: R * 3.0,
    close: { alpha: keys([0, 1], [0.75, 0]) },
  });

  // Timed sounds and subtle opening camera feel.
  fx.feel({ at: 0, zoom: 0.015 });
  fx.sound('shield', { at: 0, volume: 0.45, pitch: 1.25 });
  fx.sound('sparkle', { at: firstHit, volume: 0.6, pitch: 1.15 });
  fx.sound('whoosh', { when: 'stop', volume: 0.5, pitch: 1.2 });
}

export default defineEffect({
  id: 'ui.counterstrike-timing-clock',
  title: 'Counter Timing Clock',
  category: 'ui',
  kind: 'hud',
  objects: ['dial'],
  use: 'A round brass timing dial sits in front of a fighter with a sweeping needle and pulsing rim arc that shows the exact counter window.',
  find: {
    en: ['counter timing clock', 'parry dial', 'riposte gauge', 'timing window', 'brass dial', 'needle sweep', 'counter prompt', 'qte clock'],
    zh: ['反击计时盘', '弹反时钟', '格挡判定盘', '黄铜表盘', '指针扫盘'],
  },
  events: ['ui.target'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: OPEN,
  extent: 2.3,
  // At dialRadius 2.1 with max bezel and sparks falling under gravity, sparks reach ~3.45 units.
  extentMax: 3.7,
  elemental: false,
  params: {
    sweepSpeed: {
      default: 2, min: 1, max: 4,
      about: 'Full sweeps the needle makes per 2 s cycle; rounded to a whole number so the loop never jumps.',
    },
    needleLength: {
      default: 0.84, min: 0.48, max: 1.05,
      about: 'Length of the pointer needle as a share of the dial radius; 1.05 reaches just past the inner rim.',
    },
    zoneWidth: {
      default: 0.16, min: 0.06, max: 0.36,
      about: 'Angular width of the counter timing window as a share of the full circle; 0.06 is tight, 0.36 is generous.',
    },
    dialRadius: {
      default: 1.25, min: 0.65, max: 2.1,
      about: 'Radius of the round brass dial in units; 1.25 frames cleanly in front of a character.',
    },
    zoneAngle: {
      default: 0, min: -0.38, max: 0.38,
      about: 'Position of the timing window around the rim in turns clockwise from 12 o\'clock.',
    },
    ticks: {
      default: 12, min: 4, max: 24,
      about: 'Tick marks engraved around the dial rim; rounded to a whole number.',
    },
    bezelWidth: {
      default: 1, min: 0.55, max: 1.8,
      about: 'Thickness of the brass outer bezel and timing arc; 0.55 is a fine watch rim, 1.8 a heavy duelling dial.',
    },
    sparks: {
      default: 10, min: 0, max: 24,
      about: 'Sparks struck off the rim when the needle crosses the timing window; 0 for none.',
    },
  },
  variants: {
    justFrame: {
      about: 'A razor-tight parry clock: narrow cyan timing window, rapid four-turn sweep, slim bezel and sharp sparks.',
      colors: ['#5ce1ff', '#162844', '#ffffff'],
      params: { sweepSpeed: 4, zoneWidth: 0.07, bezelWidth: 0.7, ticks: 24, sparks: 18 },
    },
    heavyGuard: {
      about: 'A heavy iron-and-amber guard dial: wide forgiving window, slow deliberate sweep and thick armoured bezel.',
      colors: ['#ff9d2e', '#2e1a12', '#ffe066'],
      params: { sweepSpeed: 1, zoneWidth: 0.32, bezelWidth: 1.7, dialRadius: 1.55, ticks: 8 },
    },
    bloodRiposte: {
      about: 'A crimson duel dial: side-mounted timing window, long needle, glowing trail and fierce red-gold sparks.',
      colors: ['#ff2e4c', '#330b18', '#ffae33'],
      params: { zoneAngle: 0.25, needleLength: 1.02, zoneWidth: 0.14, sparks: 22 },
    },
    minimal: {
      about: 'A compact HUD clock with no spark shower or sweep smear, built for crowded fighting screens.',
      params: { dialRadius: 0.8, bezelWidth: 0.65, ticks: 4, sparks: 0 },
      parts: { sweep: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
