import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { rollsignCloth, rollsignDrum, rollsignFrame } from '../../shapes/vehicle-bus-rollsign-unspool.ts';

type Params =
  | 'unwindSpeed'
  | 'clothSag'
  | 'rollRadius'
  | 'signWidth'
  | 'signHeight'
  | 'overturnBeat'
  | 'lintCount'
  | 'rattleSpark';

const DURATION = 1.55;
const ACTIVE_DUR = 1.44;
const EXIT_U = 0.76;

/** Shared builder for both normal and reduced-motion (`calm`) plays so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const pix = fx.look.theme.pixel > 0;
  const solidFlag = flat ? 1 : 0;
  const lightBg = fx.look.backdrop === 'light';

  const speed = fx.p.unwindSpeed;
  const sagAmt = fx.p.clothSag;
  const rollR = fx.p.rollRadius;
  const signW = fx.p.signWidth;
  const signH = fx.p.signHeight;
  const extraBeat = fx.p.overturnBeat;

  const halfW = signW * 0.5;
  const halfH = signH * 0.5;

  // Frame quad (0.72 vertical box inside quad -> pad by 1/0.72 so halos and ink never clip).
  const frameQuadH = (halfH + 0.12) / 0.72;
  const frameQuadW = halfW + 0.28 * frameQuadH;

  // Cloth quad: maxSpan = 0.96 inside quad with topY = 0.66, leaving >= 0.34 margin at bottom even at max sag!
  const clothHalfW = halfW - 0.14;
  const clothDropWorldMax = signH * 0.86;
  const clothQuadH = clothDropWorldMax / 0.96;
  const clothQuadW = clothHalfW + 0.3 * clothQuadH;
  const topY = halfH - 0.04;
  const clothCenterY = topY - 0.66 * clothQuadH;

  // Drum sits centered along the top edge of the destination box.
  const drumQuadH = Math.max(0.45, rollR / 0.46);
  const drumQuadW = halfW + 0.18 + 0.3 * drumQuadH;

  // Steady mechanical unwind rate (`ease.inOut`) so the printed cloth visibly feeds down across frames 0.15s..0.57s,
  // then the wooden drum keeps turning for `overturnBeat` while the blind settles into its gentle catenary sag!
  const unwindDur = Math.min(0.72, Math.max(0.3, 0.58 / speed));
  const unwindEndT = 0.06 + unwindDur;
  const settleEndT = Math.min(ACTIVE_DUR * EXIT_U - 0.06, unwindEndT + extraBeat);

  /** Blind drop progress 0..1 across [0.06, unwindEndT]. */
  const dropProg = (t: number): number => {
    if (t <= 0.06) return 0;
    if (t >= unwindEndT) return 1;
    return ease.inOut((t - 0.06) / (unwindEndT - 0.06));
  };

  /**
   * Drum rotation angle in radians: spins steadily during unwind, then KEEPS turning for `overturnBeat` after the
   * blind reaches full length before braking cleanly to a stop!
   */
  const drumSpin = (t: number): number => {
    if (calm) return 1.5 * dropProg(t);
    const base = 7.8 * dropProg(t);
    if (t <= unwindEndT) return base;
    const over = Math.min(1, (t - unwindEndT) / Math.max(0.08, settleEndT - unwindEndT));
    return base + 2.8 * ease.out(over);
  };

  /**
   * Catenary cloth sag depth in cloth uv units (capped well inside quad margin): rises softly during the drum's
   * over-turn beat with one small damped fabric settle bounce, then rests in a natural slack curve!
   */
  const currentSagUv = (t: number): number => {
    if (t <= unwindEndT * 0.88) return 0;
    const span = Math.max(0.1, settleEndT - unwindEndT * 0.88);
    const p = Math.min(1, (t - unwindEndT * 0.88) / span);
    const settle = ease.out(p) + (calm ? 0 : 0.15 * Math.sin(p * Math.PI * 2) * (1 - p));
    return Math.max(0, 0.56 * sagAmt * settle);
  };

  // Smooth exit: soft themes fade cleanly; flat themes collapse crisply to 0 at full alpha (zero ghosting).
  const exitScale = (u: number): number => {
    if (u < 0.06) return 0.88 + 0.12 * ease.outCubic(u / 0.06);
    if (flat && u > EXIT_U) {
      const s = 1 - ease.in((u - EXIT_U) / (1 - EXIT_U));
      return s < 0.35 ? 0 : s;
    }
    return 1;
  };
  const softAlpha = keys([0, 0.36], [0.06, 1], [EXIT_U, 1], [1, 0]);
  const layerAlpha = flat ? 1 : softAlpha;

  // ---- 1. Vintage bus destination window frame housing
  fx.shape(rollsignFrame, {
    name: 'frame',
    at: 0,
    dur: ACTIVE_DUR,
    pos: (u) => [0, -0.05 * exitScale(u)],
    size: [(u) => frameQuadW * exitScale(u), (u) => frameQuadH * exitScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.25 : 0,
    alpha: layerAlpha,
    p: {
      border: 0.1,
      solid: solidFlag,
    },
  });

  // ---- 2. Unspooling printed cloth destination blind feeding down off the top drum & settling into a gentle sag
  fx.shape(rollsignCloth, {
    name: 'cloth',
    at: 0,
    dur: ACTIVE_DUR,
    pos: (u) => [0, clothCenterY * exitScale(u)],
    size: [(u) => clothQuadW * exitScale(u), (u) => clothQuadH * exitScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.22 : 0,
    alpha: layerAlpha,
    p: {
      drop: (u) => 0.08 + 0.92 * dropProg(u * ACTIVE_DUR),
      sag: (u) => currentSagUv(u * ACTIVE_DUR),
      solid: solidFlag,
    },
  });

  // ---- 3. Weighted bottom hem ribbon riding the exact sliding printed edge and bowing into the cloth sag
  const hemAlpha = flat ? (u: number): number => (exitScale(u) > 0 ? 1 : 0) : softAlpha;
  fx.ribbon({
    name: 'hem',
    at: 0,
    dur: ACTIVE_DUR,
    segments: 20,
    path: (s, u) => {
      const t = u * ACTIVE_DUR;
      const ex = exitScale(u);
      const nx = s * 2 - 1;
      const x = nx * clothHalfW * ex;
      const drop = 0.08 + 0.92 * dropProg(t);
      const dropWorld = 0.96 * drop * clothQuadH;
      const sagWorld = currentSagUv(t) * clothQuadH * (1 - nx * nx);
      const y = (topY - dropWorld - sagWorld) * ex;
      return [x, y];
    },
    width: (u) => (pix ? 0.11 : 0.085) * exitScale(u),
    taper: (s) => 0.85 + 0.15 * Math.sin(s * Math.PI),
    color: lightBg ? ['primary', 'accent', 'primary'] : ['primary', 'core', 'accent'],
    alpha: hemAlpha,
    glow: soft ? 0.62 : 0,
  });

  // ---- 4. Rotating top wooden roller drum (keeps turning for `overturnBeat` while cloth settles, thinning slightly)
  fx.shape(rollsignDrum, {
    name: 'drum',
    at: 0,
    dur: ACTIVE_DUR,
    pos: (u) => [0, (topY + rollR * 0.35) * exitScale(u)],
    size: [(u) => drumQuadW * exitScale(u), (u) => drumQuadH * exitScale(u)],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    glow: soft ? 0.24 : 0,
    alpha: layerAlpha,
    p: {
      radius: (u) => 0.46 * (1 - 0.18 * dropProg(u * ACTIVE_DUR)),
      spin: (u) => drumSpin(u * ACTIVE_DUR),
      solid: solidFlag,
    },
  });

  // ---- 5. Subtle mechanical rattle ring popping at the roller end-spindle as the blind reaches full length
  const ringPos: [number, number] = [halfW + 0.12, topY + rollR * 0.35];
  if (flat) {
    fx.shape(solidRing, {
      name: 'rattleRing',
      at: unwindEndT,
      dur: 0.26,
      pos: ringPos,
      size: Math.max(0.45, rollR * 2.2),
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0,
      p: {
        radius: ramp(0.24, 0.92, ease.outCubic),
        width: keys([0, 0.2], [0.65, 0.11], [0.92, 0.04], [1, 0]),
      },
    });
  } else {
    fx.shape(ring, {
      name: 'rattleRing',
      at: unwindEndT,
      dur: 0.28,
      pos: ringPos,
      size: Math.max(0.5, rollR * 2.4),
      color: 'accent',
      color2: 'core',
      color3: 'primary',
      glow: 0.78,
      alpha: keys([0, 0.8], [0.22, 0.82], [1, 0]),
      p: {
        radius: ramp(0.24, 0.92, ease.outCubic),
        width: ramp(0.12, 0.025, ease.out),
        bloom: 0.72,
      },
    });
  }

  // ---- 6. Depot dust motes & fabric lint shaken loose from the rattling roller and settling downward under gravity
  const lintCount = fx.p.lintCount * k * (calm ? 0.45 : 1) * (pix ? 0.75 : 1);
  const lintSizeOver = flat
    ? keys([0, 0.35], [0.16, 1], [0.75, 0.8], [0.9, 0.45], [0.901, 0])
    : keys([0, 0.3], [0.18, 1], [0.75, 0.85], [1, 0.2]);
  fx.sprites({
    name: 'lint',
    at: 0.08,
    sprite: 'mote',
    count: lintCount,
    emit: Math.min(0.48, unwindDur * 0.9),
    life: [0.46, 0.74],
    from: { shape: 'line', from: [-halfW * 0.85, topY], to: [halfW * 0.85, topY] },
    dir: -Math.PI * 0.5,
    spread: calm ? 0.5 : 1.1,
    speed: calm ? [0.25, 0.6] : [0.45, 1.15],
    drag: 1.4,
    gravity: calm ? 1.0 : 2.1,
    size: pix ? [0.055, 0.09] : [0.06, 0.105],
    sizeOver: lintSizeOver,
    wobble: { amp: calm ? 0.04 : 0.14, freq: 2.2 },
    color: lightBg ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'],
    alphaOver: flat ? fade(0, 0) : fade(0.08, 0.36),
    glow: soft ? 0.75 : 0,
  });

  // ---- 7. Fine rattle specks & highlights snapping off the lower hem as the blind stops
  const sparkCount = fx.p.rattleSpark * k * (calm ? 0.45 : 1) * (pix ? 0.75 : 1);
  const sparkSizeOver = flat
    ? keys([0, 0.22], [0.28, 1], [0.72, 0.55], [0.721, 0])
    : bump(0.28);
  fx.sprites({
    name: 'sparks',
    at: unwindEndT - 0.02,
    sprite: 'flare',
    count: sparkCount,
    emit: 0.16,
    life: [0.26, 0.46],
    from: { shape: 'line', from: [-clothHalfW * 0.75, -halfH * 0.65], to: [clothHalfW * 0.75, -halfH * 0.65] },
    dir: Math.PI * 0.5,
    spread: 1.8,
    speed: calm ? [0.3, 0.65] : [0.65, 1.45],
    drag: 2.8,
    gravity: 1.4,
    size: pix ? [0.075, 0.12] : [0.1, 0.18],
    sizeOver: sparkSizeOver,
    rot: pix ? 0 : [0, 1.5],
    spin: pix ? 0 : [-2.6, 2.6],
    color: lightBg ? ['accent', 'primary', 'secondary'] : ['core', 'accent', 'primary'],
    alphaOver: flat ? fade(0, 0) : fade(0.06, 0.36),
    glow: soft ? 0.9 : 0,
  });

  // ---- 8. Warm destination-box backlit lamp lighting the unspooled blind
  fx.light({
    name: 'light',
    at: 0,
    dur: ACTIVE_DUR,
    pos: [0, 0],
    color: 'primary',
    intensity: keys([0, 0.25], [unwindEndT / ACTIVE_DUR, 1.3], [EXIT_U, 0.85], [1, 0]),
    radius: signW * 1.4,
  });

  // Soft mechanical drum-stop rattle feel.
  fx.feel({ at: unwindEndT, shake: 0.055, zoom: 0.01 });

  // Layered vintage rollsign audio: wooden drum rattle sweep, end-stop click pop, soft settling sparkle.
  fx.sound('sweep', { at: 0.06, volume: 0.58, pitch: 0.78 + 0.18 * speed });
  fx.sound('pop', { at: unwindEndT, volume: 0.72, pitch: 0.92 });
  fx.sound('sparkle', { at: settleEndT, volume: 0.42, pitch: 1.1 });
}

export default defineEffect({
  id: 'vehicle.bus-rollsign-unspool',
  title: 'Bus Rollsign Unspool',
  category: 'vehicle',
  kind: 'peel',
  objects: ['frame', 'cloth', 'hem', 'drum'],
  use: 'A bus, tram or depot destination blind rolls off its top wooden drum across the front window, over-turns for a beat, and settles into a gentle sag with drifting dust.',
  find: {
    en: [
      'bus rollsign',
      'rollsign unspool',
      'destination blind',
      'roller blind',
      'bus sign',
      'tram blind',
      'wooden drum unwind',
      'cloth sag',
    ],
    zh: ['巴士卷轴牌', '公交目的地牌', '布帘展开', '滚筒卷帘', '电车指示牌', '垂坠布幕'],
  },
  events: ['checkpoint', 'level.start', 'ui.select'],
  timing: 'once',
  duration: DURATION,
  extent: 2.55,
  // At signWidth 3.6, signHeight 1.75, rollRadius 0.38, clothSag 0.45, the drum and cloth quad reach x ~2.55
  // and falling lint & sagging hem reach y ~2.9 units.
  extentMax: 4.15,
  source: 'bus-rollsign-unspool/dulvane-blind-drum-unwind',
  params: {
    unwindSpeed: {
      default: 1,
      min: 0.55,
      max: 1.8,
      about: 'How fast the printed cloth blind rolls off the wooden drum across the window.',
    },
    clothSag: {
      default: 0.22,
      min: 0.04,
      max: 0.45,
      about: 'Depth of the gentle catenary cloth sag when the blind settles after the drum over-turns.',
    },
    rollRadius: {
      default: 0.24,
      min: 0.14,
      max: 0.38,
      about: 'Radius of the top wooden roller drum and wound cloth coil, in units.',
    },
    signWidth: {
      default: 2.75,
      min: 1.75,
      max: 3.6,
      about: 'Full width of the destination window frame and roller blind, in units.',
    },
    signHeight: {
      default: 1.25,
      min: 0.85,
      max: 1.75,
      about: 'Full vertical drop height of the destination window, in units.',
    },
    overturnBeat: {
      default: 0.22,
      min: 0.06,
      max: 0.42,
      about: 'Extra seconds the wooden drum keeps turning after full length before the cloth settles.',
    },
    lintCount: {
      default: 16,
      min: 0,
      max: 38,
      about: 'Depot dust motes and cloth lint specks shaken loose from the drum under gravity; 0 for none.',
    },
    rattleSpark: {
      default: 10,
      min: 0,
      max: 24,
      about: 'Bright rattle specks flicking off the lower hem as the blind stops; 0 for none.',
    },
  },
  variants: {
    nightRun: {
      about: 'Warm amber night-bus destination blind: deep midnight casing, bright amber print and softly glowing dust.',
      colors: ['#ffb838', '#1f2336', '#ffe680'],
      params: { signWidth: 3.1, clothSag: 0.28, lintCount: 24, rollRadius: 0.28 },
    },
    expressLine: {
      about: 'Brisk red-and-cream express route rollsign: fast taut unwind, minimal sag and crisp quick drum stop.',
      colors: ['#ff4747', '#381e24', '#fff0b3'],
      speed: 1.35,
      params: { unwindSpeed: 1.6, clothSag: 0.08, overturnBeat: 0.1, signWidth: 2.4, lintCount: 8 },
      volume: 0.85,
    },
    depotCoach: {
      about: 'Heavy vintage depot coach roller: wide thick wooden drum, slow rattling unwind, deep sag and dense lint.',
      colors: ['#74e08a', '#243b2e', '#ffd452'],
      speed: 0.82,
      params: { rollRadius: 0.36, signHeight: 1.6, clothSag: 0.42, unwindSpeed: 0.68, overturnBeat: 0.36, lintCount: 34 },
      volume: 1.2,
    },
    tramBanner: {
      about: 'Open tram destination blind with no outer window frame: wide cyan printed cloth rolling straight off the drum.',
      colors: ['#4be8ff', '#1b3554', '#ff70c8'],
      params: { signWidth: 3.25, rollRadius: 0.26, clothSag: 0.24 },
      parts: { frame: { off: true }, rattleRing: { off: true } },
    },
    cleanService: {
      about: 'A compact, freshly serviced rollsign with zero lint or specks, leaving only the blind unwind and hem settle.',
      params: { signWidth: 1.95, signHeight: 0.95, lintCount: 0, rattleSpark: 0, clothSag: 0.14 },
      parts: { rattleRing: { off: true } },
      volume: 0.6,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
