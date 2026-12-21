import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  beatRings,
  pendulumBalls,
  pendulumRail,
  pendulumStrings,
  pendulumTrails,
} from '../../shapes/ambient-pendulum-beat-sync.ts';

type Params =
  | 'balls' | 'swing' | 'length' | 'spacing' | 'ballSize' | 'beats' | 'fan' | 'trail' | 'sparks' | 'ringReach';

/** One loop of the row, in seconds. Four beats a loop is 120 BPM. */
const DURATION = 2;
/** Seconds the row takes to close down after the game stops it. */
const RELEASE = 0.4;
/** Height of the pivots above the effect origin, in units at intensity 1. */
const RAIL_Y = 1.5;
const RAIL_THICK = 0.18;
const STRING_THICK = 0.085;
const TRAIL_THICK = 0.2;
const RING_THICK = 0.22;
/** How much a ball swells on the beat. */
const BALL_GROW = 0.12;
/** Middle of the drawing, for previews and bounds: the rings hang lower than the rail rises. */
const CENTER_Y = -0.18;

const CLOSE_SHAPE = {
  alpha: (u: number) => Math.max(0, 1 - u),
  p: { shrink: (u: number) => Math.max(0, 1 - u) },
};
const CLOSE_SPARK = {
  size: keys([0, 1], [0.35, 1], [1, 0]),
  alpha: keys([0, 1], [0.5, 1], [1, 0]),
};

/** One builder for the full and the reduced-motion play. */
function buildFx(fx: Fx<Params>, calm: boolean): void {
  const { balls, swing, length, spacing, ballSize, beats, fan, trail, sparks, ringReach } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(1, Math.min(8, Math.round(balls)));
  const beatCount = Math.max(2, Math.min(8, Math.round(beats / 2) * 2));
  const beatInterval = DURATION / beatCount;
  const dir = fx.rand.sign();
  const ampJit = fx.rand.range(0.93, 1.07);
  const lenJit = fx.rand.range(0.95, 1.05);
  const effSwing = swing * ampJit * (calm ? 0.25 : 1);
  const effLength = length * lenJit * k;
  const effSpacing = spacing * k;
  const effRadius = ballSize * k;
  const effFan = Math.max(0, Math.min(0.5, fan));
  const railY = RAIL_Y * k;
  const railW = RAIL_THICK * k;
  const strW = STRING_THICK * k;
  const trW = TRAIL_THICK * k * (calm ? 0.8 : 1);
  const ringW = RING_THICK * k;
  const effTrail = Math.max(0, trail) * (calm ? 0.6 : 1);
  const effReach = ringReach * k * (calm ? 0.7 : 1);
  const pivotHalf = (n - 1) * 0.5 * effSpacing;
  const maxSin = Math.sin(Math.abs(effSwing));

  // Fit the shared quad around the whole row, its strings, trails, rings and soft halos, so nothing is clipped.
  const ballSpan = 2 * effRadius * 1.08 * (1 + BALL_GROW) + 0.04;
  const ringSpan = effReach + 1.6 * ringW + 0.05;
  let halfW = 0.4 * k;
  let lowest = railY - 0.5 * k;
  let highest = railY + railW * 0.5;
  for (let i = 0; i < n; i++) {
    const norm = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
    const x = norm * pivotHalf;
    const L = effLength * (1 - effFan * Math.abs(norm));
    halfW = Math.max(
      halfW,
      Math.abs(x) + L * maxSin + Math.max(ballSpan, trW * 0.5),
      Math.abs(x) + ringSpan,
    );
    lowest = Math.min(
      lowest,
      railY - L - Math.max(ballSpan, trW * 0.5),
      railY - L - ringSpan,
    );
    highest = Math.max(highest, railY - L + ballSpan);
  }
  const box: [number, number] = [Math.max(halfW, 0.5 * k) * 1.03, Math.max(highest, -lowest, 0.5 * k) * 1.03];

  // The fixed overhead rail with a knob over every string.
  fx.shape(pendulumRail, {
    name: 'rail', pos: [0, 0], size: box, color: 'secondary', color2: 'accent', color3: 'primary', glow: 0.3,
    close: CLOSE_SHAPE,
    p: { count: n, spacing: effSpacing, railY, width: railW, beats: beatCount, shrink: 1 },
  });

  // A beat ring spreading from each ball, restarted on every beat by this layer's period.
  fx.shape(beatRings, {
    name: 'beatRings', dur: beatInterval, pos: [0, 0], size: box, color: 'primary', color2: 'accent', color3: 'core',
    glow: 0.5, close: CLOSE_SHAPE,
    p: { count: n, spacing: effSpacing, length: effLength, fan: effFan, railY, reach: effReach, width: ringW, shrink: 1 },
  });

  // Thin strings from each pivot to its ball.
  fx.shape(pendulumStrings, {
    name: 'strings', pos: [0, 0], size: box, color: 'secondary', color2: 'accent', color3: 'core', glow: 0.4,
    close: CLOSE_SHAPE,
    p: {
      count: n, spacing: effSpacing, length: effLength, fan: effFan, swing: effSwing, beats: beatCount, dir,
      railY, width: strW, shrink: 1,
    },
  });

  // The arcs the balls sweep behind them as they swing.
  if (effTrail > 0) {
    fx.shape(pendulumTrails, {
      name: 'swingTrails', pos: [0, 0], size: box, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.6,
      close: CLOSE_SHAPE,
      p: {
        count: n, spacing: effSpacing, length: effLength, fan: effFan, swing: effSwing, beats: beatCount, dir,
        railY, width: trW, trail: effTrail, shrink: 1,
      },
    });
  }

  // The balls themselves, in front of the rings, flaring on the beat.
  fx.shape(pendulumBalls, {
    name: 'balls', pos: [0, 0], size: box, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.45,
    close: CLOSE_SHAPE,
    p: {
      count: n, spacing: effSpacing, length: effLength, fan: effFan, swing: effSwing, beats: beatCount, dir,
      railY, radius: effRadius, shrink: 1,
    },
  });

  // Sparks flung up from each ball on every beat.
  const totalSparks = Math.round(sparks * fx.intensity);
  if (!calm && totalSparks > 0) {
    const per = Math.max(1, Math.round(totalSparks / n));
    const life: [number, number] = [
      Math.max(0.08, Math.min(0.16, beatInterval * 0.28)),
      Math.max(0.14, Math.min(0.34, beatInterval * 0.62)),
    ];
    for (let i = 0; i < n; i++) {
      const norm = n > 1 ? (i / (n - 1)) * 2 - 1 : 0;
      const L = effLength * (1 - effFan * Math.abs(norm));
      fx.sprites({
        name: 'sparks', dur: beatInterval, sprite: 'spark', count: per, emit: Math.min(0.04, beatInterval * 0.12),
        life, from: { shape: 'point', at: [norm * pivotHalf, railY - L] },
        dir: Math.PI / 2, spread: 2.2, speed: [1.5 * k, 4.0 * k], gravity: 8.4 * k, drag: 2.4,
        size: [0.06 * k, 0.105 * k], aspect: [1.5, 3.0], rot: 'velocity',
        sizeOver: keys([0, 1], [1, 0.45]), alphaOver: keys([0, 1], [1, 0.25]),
        color: ['core', 'accent', 'primary'], glow: 0.95, close: CLOSE_SPARK,
      });
    }
  }

  // A soft hum while the row runs, and a tick on each of its beats.
  fx.sound('hum', { loop: true, volume: 0.22, pitch: 0.85 });
  for (let b = 0; b < beatCount; b++) {
    fx.sound('tick', { at: b * beatInterval, pitch: b % 2 === 0 ? 1.08 : 0.9, volume: 0.18 });
  }
}

export default defineEffect({
  id: 'ambient.pendulum-beat-sync',
  title: 'Pendulum balls syncing to beat',
  category: 'ambient',
  use: 'Play it as a looping background or stage prop where a row of hanging balls must swing together in time to a musical beat, centred on the row.',
  find: {
    en: ['pendulum balls syncing to beat', 'newton cradle beat', 'swinging balls on beat', 'metronome balls rhythm', 'music beat pendulum', 'synced pendulum row'],
    zh: ['钟摆球随节拍同步', '节拍摆球', '牛顿摆打拍子', '随音乐摆动的小球'],
  },
  events: ['ambient.dust'],
  timing: 'loop',
  duration: DURATION,
  release: RELEASE,
  attack: 0,
  extent: 3.5,
  extentMax: 6.6,
  center: [0, CENTER_Y],
  kind: 'jolt',
  objects: ['rail', 'strings', 'balls'],
  params: {
    balls: { default: 5, min: 3, max: 8, about: 'How many balls hang from the rail, rounded to a whole number.' },
    swing: { default: 0.42, min: 0.18, max: 0.68, about: 'How far each ball swings to either side of centre, in radians.' },
    length: { default: 2.55, min: 1.8, max: 3.05, about: 'Hanging length of the middle string, in units.' },
    spacing: { default: 0.78, min: 0.5, max: 1.1, about: 'Distance between neighbouring pivots, in units.' },
    ballSize: { default: 0.32, min: 0.18, max: 0.45, about: 'Radius of each ball, in units.' },
    beats: { default: 4, min: 2, max: 8, about: 'Beats in each two-second loop, rounded to an even number; 4 is 120 BPM.' },
    fan: { default: 0.12, min: 0, max: 0.35, about: 'How much shorter the outer strings are than the middle one, as a share; 0 for a straight row.' },
    trail: { default: 0.6, min: 0, max: 1, about: 'Length of the glowing arc each ball leaves behind it; 0 for none.' },
    sparks: { default: 10, min: 0, max: 22, about: 'Sparks flung from the row on every beat; 0 for none.' },
    ringReach: { default: 0.55, min: 0.35, max: 1.1, about: 'How far the beat rings spread out from each ball, in units.' },
  },
  variants: {
    bigBand: {
      about: 'A wide, tall row of eight long pendulums swinging heavily on two slow beats a loop.',
      params: { balls: 8, spacing: 1.02, length: 3, ballSize: 0.42, swing: 0.58, beats: 2, fan: 0.08, trail: 0.8, ringReach: 0.95, sparks: 14 },
    },
    disco: {
      about: 'Fast hot-pink and violet balls flashing on eight beats a loop with a shower of sparks.',
      colors: ['#ff2d95', '#7a00ff', '#fff36b'], glow: 1.6,
      params: { beats: 8, swing: 0.5, trail: 0.8, sparks: 20, ringReach: 0.7 },
    },
    lullaby: {
      about: 'A warm golden row on two slow beats a loop with a gentle sway and no sparks.',
      colors: { primary: '#ffcf6b', secondary: '#8a4b1c', accent: '#fff2c0', core: '#fffbe9' },
      params: { beats: 2, swing: 0.26, length: 2.8, trail: 0.35, ringReach: 0.45, sparks: 0 },
    },
    pocket: {
      about: 'Three small compact balls with short trails and no sparks, for a tight space.',
      params: { balls: 3, spacing: 0.62, length: 1.95, ballSize: 0.26, swing: 0.34, trail: 0.25, ringReach: 0.5, sparks: 0 },
    },
  },
  build(fx) {
    buildFx(fx, false);
  },
  reduced(fx) {
    buildFx(fx, true);
  },
});
