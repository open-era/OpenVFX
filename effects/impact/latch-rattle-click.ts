import { clamp01, defineEffect, ease, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { clickStar, rattleMarks, slideBoltRig } from '../../shapes/latch-rattle-click.ts';

type Params = 'span' | 'bar' | 'gap' | 'rattle' | 'wobble' | 'snap' | 'burst' | 'star' | 'sparks';

const DURATION = 1.15;
const CLICK_X = 0.48;

/** Builds the full and the calm (reduced-motion) play from one set of layers so they never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p;
  const snap = p.snap;
  const after = Math.max(0.1, DURATION - snap);
  const uSnap = snap / DURATION;
  const cycles = Math.max(1, Math.round(p.rattle));
  const cyc = calm ? 1 : cycles;
  const gAmp = p.gap * (calm ? 0.45 : 1);
  const wAmp = p.wobble * (calm ? 0.35 : 1);
  const span = p.span;
  const k = Math.sqrt(fx.intensity);
  const clickPos: readonly [number, number] = [CLICK_X * span, 0];
  const jitterEnv = (t: number): number => 1 - 0.15 * t;
  const waneAt = (tsec: number): number => Math.max(0, 1 - tsec / after) ** 2;

  /** Slide of the bolt in shape units: rattling around the open stop, then seated with a tiny rebound. */
  const shiftAt = (u: number): number => {
    if (u < uSnap) {
      const t = u / uSnap;
      return -gAmp * (0.58 + 0.42 * Math.cos(TAU * cyc * t) * jitterEnv(t));
    }
    const tsec = (u - uSnap) * DURATION;
    return -gAmp * 0.2 * Math.exp(-tsec * 11) * Math.sin(tsec * 30) * waneAt(tsec);
  };
  /** Rocking of the bolt about the pivot so both ends shake as it knocks. */
  const tiltAt = (u: number): number => {
    if (u < uSnap) {
      const t = u / uSnap;
      return wAmp * Math.sin(TAU * cyc * t) * jitterEnv(t);
    }
    const tsec = (u - uSnap) * DURATION;
    return wAmp * 0.45 * Math.exp(-tsec * 12) * Math.cos(tsec * 36) * waneAt(tsec);
  };
  /** Small vertical bob of the bolt during the rattle. */
  const liftAt = (u: number): number => {
    if (u < uSnap) {
      const t = u / uSnap;
      return wAmp * 0.3 * Math.sin(TAU * cyc * t + 0.06) * jitterEnv(t);
    }
    const tsec = (u - uSnap) * DURATION;
    return wAmp * 0.2 * Math.exp(-tsec * 12) * Math.sin(tsec * 36) * waneAt(tsec);
  };
  /** Brightness of the click glint on the metal. */
  const gleamAt = (u: number): number => {
    if (u <= uSnap) return 0;
    const tsec = (u - uSnap) * DURATION;
    const spanT = Math.min(0.34, after * 0.78);
    return Math.max(0, 1 - tsec / spanT) ** 2;
  };
  /** Position of the glint band sweeping across the latch after the click. */
  const shineAt = (u: number): number => {
    if (u <= uSnap) return -2;
    const tsec = (u - uSnap) * DURATION;
    const sweep = Math.max(0.06, Math.min(0.24, after * 0.6));
    return -1.3 + 2.6 * ease.outCubic(clamp01(tsec / sweep));
  };
  /** The latch holds seated after the click, then shrinks cleanly away before the effect ends. */
  const outStart = snap + after * 0.52;
  const shrinkAt = (u: number): number => {
    const t = u * DURATION;
    if (t <= outStart) return 1;
    return 1 - ease.inOut(clamp01((t - outStart) / Math.max(0.05, DURATION - outStart)));
  };

  // The latch hardware and its sliding bolt: the prop the effect happens to.
  fx.shape(slideBoltRig, {
    name: 'latch', dur: DURATION, size: (u) => span * shrinkAt(u),
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
    p: {
      shift: shiftAt, lift: liftAt, tilt: tiltAt, bar: p.bar,
      gleam: gleamAt, shine: shineAt, band: 0.14,
    },
  });

  // Vibration arcs flickering above and below the knob and keeper while the bolt knocks.
  fx.shape(rattleMarks, {
    name: 'tremor', dur: snap, size: span,
    color: 'primary', color2: 'accent', glow: 0.25,
    p: {
      amount: (u) => (calm ? 0.7 : 1) * (1 - 0.55 * ease.inOut(clamp01((u - 0.84) / 0.16))),
      phase: (u) => cyc * u,
      shift: (u) => shiftAt(u * uSnap),
    },
  });

  const starDur = Math.max(0.12, Math.min(0.24, after * 0.62));
  fx.shape(clickStar, {
    name: 'click', at: snap, dur: starDur, pos: clickPos,
    size: p.star * (calm ? 0.82 : 1),
    color: 'core', color2: 'primary', color3: 'accent', glow: 0.85,
    alpha: keys([0, 1], [0.32, 0.95], [0.68, 0.6], [1, 0]),
    p: {
      reach: (u) => 0.5 + 0.5 * ease.outCubic(clamp01(u / 0.35)),
      slim: 0.15,
      core: (u) => 0.28 - 0.14 * u,
    },
  });

  const ringDur = Math.max(0.14, Math.min(0.28, after * 0.72));
  fx.shape(ring, {
    name: 'ring', at: snap, dur: ringDur, pos: clickPos, size: p.burst,
    color: 'primary', color2: 'accent', glow: 0.7,
    alpha: keys([0, 1], [0.35, 0.8], [1, 0]),
    p: {
      radius: ramp(0.16, 0.94, ease.outCubic),
      width: ramp(0.26, 0.05, ease.outCubic),
      bloom: 0.9,
    },
  });

  const sparkCount = Math.max(2, Math.round(p.sparks * fx.intensity));
  const lifeMax = Math.min(0.34, after * 0.82);
  const lifeMin = Math.max(0.09, lifeMax * 0.55);
  fx.sprites({
    name: 'sparks', at: snap, sprite: 'spark', count: sparkCount, emit: Math.min(0.05, after * 0.13),
    life: [lifeMin, lifeMax], from: { shape: 'point', at: clickPos },
    speed: [2.4 * k, 5.2 * k], drag: 5.2, gravity: 3.4,
    size: [0.036 * k, 0.072 * k], aspect: [2.2, 4.4], sizeOver: fall(0.26),
    color: ['core', 'accent', 'primary'], glow: 0.72,
  });

  for (let i = 0; i < cyc; i++) {
    fx.sound('tick', { at: snap * ((i + 0.5) / cyc), pitch: 1.15 + 0.1 * (i % 3), volume: 0.16 + 0.015 * (i % 4) });
  }
  fx.sound('click', { at: snap, pitch: 1.02, volume: 0.55 });
  fx.feel({ at: snap, shake: 0.12, hitstop: 16 });
}

export default defineEffect({
  id: 'impact.latch-rattle-click',
  title: 'Latch rattle and click',
  category: 'impact',
  use: 'Place on a door or chest latch that rattles against its keeper for a beat and clicks shut.',
  find: {
    en: ['latch jitters then clicks shut', 'bolt rattles then snaps shut', 'clasp rattles and clicks', 'door bolt jitter click'],
    zh: ['门闩抖动后咔哒扣上', '插销晃动后锁紧', '搭扣抖动着扣合', '锁扣咔哒关上'],
  },
  events: ['ui.confirm', 'chest.open'],
  timing: 'once',
  duration: DURATION,
  extent: 1.55,
  extentMax: 1.95,
  kind: 'jolt',
  objects: ['latch'],
  params: {
    span: { default: 1.35, min: 1.05, max: 1.65, about: 'Half width of the latch hardware in units.' },
    bar: { default: 0.09, min: 0.06, max: 0.125, about: 'Thickness of the sliding bolt bar.' },
    gap: { default: 0.2, min: 0.1, max: 0.24, about: 'How far the bolt sits open while it rattles.' },
    rattle: { default: 4, min: 2, max: 7, about: 'Back-and-forth knocks before the bolt snaps home.' },
    wobble: { default: 0.08, min: 0.035, max: 0.12, about: 'Sideways rock angle of the bolt while it rattles.' },
    snap: { default: 0.52, min: 0.3, max: 0.78, about: 'Seconds until the latch clicks shut.' },
    burst: { default: 0.72, min: 0.42, max: 1.05, about: 'Reach of the shock ring from the click.' },
    star: { default: 0.55, min: 0.34, max: 0.85, about: 'Half-size of the click sparkle.' },
    sparks: { default: 8, min: 4, max: 18, about: 'Metal flecks thrown from the click.' },
  },
  variants: {
    brass: {
      about: 'A warm brass latch on an old chest rattles briefly before it clicks.',
      colors: ['#f2b04c', '#8a4a22', '#ffe08a', '#fff7d6'],
      params: { span: 1.2, bar: 0.1, gap: 0.16, rattle: 3, snap: 0.44, burst: 0.62, star: 0.48, sparks: 5 },
    },
    heavy: {
      about: 'A big iron gate bolt knocks back and forth heavily, then slams shut with a wide ring.',
      colors: ['#9db4c8', '#3c4a5e', '#e8f6ff', '#ffffff'],
      scale: 1.12, speed: 0.82,
      params: { span: 1.58, bar: 0.122, gap: 0.23, rattle: 6, wobble: 0.1, snap: 0.72, burst: 1.0, star: 0.82, sparks: 16 },
    },
    quick: {
      about: 'A small nimble clasp shakes once, clicks home fast and throws only a few sparks.',
      colors: ['#8fe0ff', '#2b5a7a', '#ffffff', '#eaffff'],
      scale: 0.78, speed: 1.3,
      params: { span: 1.1, bar: 0.065, gap: 0.12, rattle: 2, wobble: 0.04, snap: 0.3, burst: 0.45, star: 0.36, sparks: 4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
