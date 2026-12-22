import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { iceSpark } from '../../shapes/frost-spark-sweep.ts';

type Params =
  | 'count'
  | 'reach'
  | 'spread'
  | 'trail'
  | 'width'
  | 'bend'
  | 'depth'
  | 'headSize'
  | 'stagger'
  | 'glitter';

// One shot that must finish inside its duration even with every range at its largest.
const DURATION = 1.75;

interface Spark {
  lane: number;
  arc: number;
  ripple: number;
  zBase: number;
  zSwing: number;
  flight: number;
  linger: number;
  delay: number;
  span: number;
  phase: number;
  seed: number;
  rot: number;
  twinkle: number;
}

/** Shared builder for the full play and the calm reduced-motion play. */
function sweep(fx: Fx<Params>, calm: boolean): void {
  const { count, reach, spread, trail, width, bend, depth, headSize, stagger, glitter } = fx.p;
  const n = Math.max(2, Math.round(count));
  const k = Math.sqrt(fx.intensity);
  const w = width * (calm ? 1.08 : 1) * (0.86 + 0.14 * k);
  const h = headSize * k * (calm ? 0.92 : 1);

  // Every spark starts a beat after the last and shares the time left, so the sweep fills the whole play.
  const worstLastDelay = (n - 1) * stagger + 0.016;
  const budget = DURATION - 0.08 - worstLastDelay;

  // Plan every spark in space: its lane across the fan, its arc up or down, and its own depth lane and swing.
  const sparks: Spark[] = [];
  for (let i = 0; i < n; i++) {
    const f = (i / (n - 1)) * 2 - 1;
    const dir = f === 0 ? (fx.rand.next() < 0.5 ? -1 : 1) : f > 0 ? 1 : -1;
    const flight = budget * (0.64 + 0.14 * fx.rand.next());
    sparks.push({
      lane: (f + fx.rand.range(-0.15, 0.15)) * spread,
      arc: bend * (0.55 + 0.45 * fx.rand.next()) * dir,
      ripple: 0.04 + 0.05 * fx.rand.next(),
      zBase: f * 0.42 + fx.rand.range(-0.22, 0.22),
      zSwing: depth * dir * (0.55 + 0.45 * fx.rand.next()),
      flight,
      linger: budget - flight,
      delay: calm ? 0 : i * stagger + (i > 0 ? fx.rand.range(0.004, 0.016) : 0),
      span: Math.min(0.88, trail * (0.86 + 0.28 * fx.rand.next())),
      phase: fx.rand.next() * TAU,
      seed: fx.rand.next(),
      rot: fx.rand.range(0, Math.PI / 2),
      twinkle: 1 + fx.rand.next() * 1.1,
    });
  }

  const progress = (q: number): number => {
    const t = clamp01(q);
    return calm ? ease.smooth(t) : 0.8 * t + 0.2 * ease.smooth(t);
  };

  // A spark's path in space: crosses the screen left to right, fans out from a tight bundle,
  // bows along its arc, and swings in depth toward or away from the viewer.
  const point = (sk: Spark, t: number): [number, number, number] => {
    const tc = clamp01(t);
    const bow = Math.sin(Math.PI * tc);
    return [
      -reach + 2 * reach * tc,
      sk.lane * (0.25 + 0.75 * tc) + sk.arc * bow + sk.ripple * Math.sin(TAU * 1.5 * tc + sk.phase) * bow,
      sk.zBase + sk.zSwing * bow,
    ];
  };
  // The projected view shows nearer sparks a little larger, so the depth swing reads in 2D too.
  const near = (z: number): number => 1 + 0.2 * z;

  // The travelling band of one spark: s from the tail end to the head, closing up during its linger.
  const sparkTrail = (sk: Spark): { dur: number; path: (s: number, u: number) => [number, number, number]; widthEnv: (u: number) => number } => {
    const dur = sk.flight + sk.linger;
    const headAt = (time: number): number => (time <= sk.flight ? progress(time / sk.flight) : 1);
    const path = (s: number, u: number): [number, number, number] => {
      const time = u * dur;
      const head = headAt(time);
      const len = time <= sk.flight ? sk.span : sk.span * (1 - ease.smooth(clamp01((time - sk.flight) / sk.linger)));
      const tail = Math.max(0, head - len);
      return point(sk, tail + (head - tail) * s);
    };
    const widthEnv = (u: number): number => {
      const time = u * dur;
      const grow = ease.outCubic(clamp01(time / 0.12));
      const melt = 1 - ease.smooth(clamp01((time - sk.flight * 0.86) / Math.max(0.05, dur - sk.flight * 0.86)));
      return grow * melt * near(path(1, u)[2]);
    };
    return { dur, path, widthEnv };
  };

  // ---- 1. Frost bands: one ribbon per spark, tail (cold) to head (hot).
  for (const sk of sparks) {
    const { dur, path, widthEnv } = sparkTrail(sk);
    fx.ribbon({
      name: 'trails', at: sk.delay, dur, segments: 22, path,
      width: (u) => w * widthEnv(u),
      taper: (s) => Math.pow(s, 0.55) * (0.86 + 0.14 * Math.sin(TAU * (s * 2.5 + sk.seed))) * (1 - 0.5 * Math.pow(s, 6)),
      color: ['secondary', 'primary', 'core'], glow: 0.68,
    });
  }

  // ---- 2. Hot cores: a narrow bright ribbon riding just inside each frost band.
  for (const sk of sparks) {
    const { dur, path, widthEnv } = sparkTrail(sk);
    fx.ribbon({
      name: 'trails', at: sk.delay, dur, segments: 22, path,
      width: (u) => w * 0.32 * widthEnv(u),
      taper: (s) => Math.pow(s, 1.7) * (0.78 + 0.22 * Math.cos(TAU * (s * 1.5 + sk.seed))) * (1 - 0.4 * Math.pow(s, 5)),
      color: ['primary', 'core'], glow: 0.95,
    });
  }

  // ---- 3. Star heads: a twinkling crystal glint riding the tip of every spark.
  for (const sk of sparks) {
    const env = keys([0, 0], [0.09, 1], [0.82, 0.96], [1, 0]);
    fx.shape(iceSpark, {
      name: 'sparks', at: sk.delay, dur: sk.flight,
      pos: (u) => point(sk, progress(clamp01(u))),
      size: (u) => {
        const t = progress(clamp01(u));
        const twinkle = 0.86 + 0.14 * Math.sin(TAU * sk.twinkle * t + sk.phase);
        return h * env(u) * twinkle * near(point(sk, t)[2]);
      },
      rot: sk.rot,
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0.85,
      p: { radius: 0.78, core: 0.34, halo: 0.55, bend: 0.68 },
    });
  }

  // ---- 4. Glitter: icy splinters shed through the whole screen volume as the sparks sweep past.
  fx.field({
    name: 'glitter',
    at: 0.03,
    emit: 1.02,
    sprite: 'spark',
    count: Math.round(glitter * fx.intensity * (calm ? 0.55 : 1)),
    life: [0.38, 0.66],
    from3d: { shape: 'box', at: [0, 0, 0], w: Math.max(1.2, 2 * reach - 1.3), h: Math.min(3.6, 2 * spread + 0.5), d: 2.4 },
    dir: 0, spread: 0.9, tilt: 0.18,
    speed: calm ? [0.25, 0.7] : [0.5, 1.4],
    gravity: 0.9, drag: 2.4,
    flow: { strength: calm ? 0.08 : 0.2, scale: 0.8, scroll: calm ? 0.3 : 0.9, z: 0.25 },
    size: [0.07 * k, 0.14 * k],
    sizeOver: keys([0, 0.5], [0.14, 1], [1, 0.1]),
    aspect: [1.3, 2.4],
    rot: 'velocity',
    color: ['core', 'primary', 'secondary'],
    alphaOver: keys([0, 0], [0.1, 1], [0.7, 1], [1, 0]),
    glow: 0.85,
  });

  fx.sound('sweep', { volume: 0.42, pitch: 1.32 });
  fx.sound('sparkle', { at: calm ? 0.1 : 0.14, volume: 0.52, pitch: 1.36 });
}

export default defineEffect({
  id: 'ice.frost-spark-sweep',
  title: 'Icy spark trails',
  category: 'ice',
  use: 'Play over the scene to send a fan of glittering icy sparks streaking across the whole screen, each dragging a frozen ribbon of frost.',
  find: {
    en: ['icy sparks screen trails', 'icy sparks trailing across the screen', 'frost spark streaks', 'ice meteor streaks', 'cold spark sweep'],
    zh: ['冰霜火花划过屏幕', '冰晶火星拖尾', '寒冰火花横扫', '冰流星轨迹'],
  },
  events: ['projectile.fire', 'spell.cast', 'dash'],
  timing: 'once',
  duration: DURATION,
  extent: 4.2,
  extentMax: 4.7,
  kind: 'trail',
  objects: [],
  elemental: true,
  params: {
    count: { default: 4, min: 2, max: 5, about: 'How many icy sparks sweep across the screen.' },
    reach: { default: 3.85, min: 2.9, max: 4.35, about: 'Half the width the sweep spans from the screen centre to either edge, in units.' },
    spread: { default: 1.55, min: 0.5, max: 2, about: 'Half the height the fan of sparks is spread across, in units.' },
    trail: { default: 0.42, min: 0.24, max: 0.62, about: 'Share of its path each frost trail keeps glowing behind the spark.' },
    width: { default: 0.4, min: 0.2, max: 0.56, about: 'Full width of a frost trail at its thickest, in units.' },
    bend: { default: 0.65, min: 0.05, max: 1.3, about: 'How far each spark arcs up or down from its lane, in units.' },
    depth: { default: 0.85, min: 0, max: 1.5, about: 'How far each spark swings toward or away from the viewer in depth, in units; 0 keeps it on its depth lane.' },
    headSize: { default: 0.46, min: 0.28, max: 0.6, about: 'Half-size of the bright star at each spark tip, in units.' },
    stagger: { default: 0.1, min: 0.02, max: 0.12, about: 'Seconds between one spark launching and the next.' },
    glitter: { default: 60, min: 24, max: 100, about: 'How many glittering ice flakes are shed across the screen.' },
  },
  variants: {
    deepFreeze: {
      about: 'A slow, heavy sweep of thick frost trails arcing deep toward the viewer.',
      speed: 0.8,
      params: { trail: 0.6, width: 0.52, bend: 1.15, depth: 1.4, headSize: 0.52, stagger: 0.12, glitter: 84 },
    },
    glitterSquall: {
      about: 'A quick flurry of five thin icy sparks trailing a dense storm of glitter.',
      speed: 1.2,
      params: { count: 5, trail: 0.3, width: 0.22, bend: 0.35, headSize: 0.36, stagger: 0.07, glitter: 100 },
    },
    amberMeteors: {
      about: 'A warm amber version of three broad meteor streaks for fire-lit scenes.',
      colors: ['#ff9a3c', '#b83c12', '#ffd76a'],
      params: { count: 3, trail: 0.5, width: 0.46, bend: 0.85, headSize: 0.54, glitter: 48, stagger: 0.11 },
    },
  },
  build(fx) { sweep(fx, false); },
  reduced(fx) { sweep(fx, true); },
});
