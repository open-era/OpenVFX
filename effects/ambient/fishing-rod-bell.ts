import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { BELL_QUAD, ROD_CENTER, ROD_QUAD, bellChime, fishingBell, fishingRod, rodTip } from '../../shapes/fishing-rod-bell.ts';

type Param = 'swings' | 'arc' | 'damping' | 'bellSize' | 'cord' | 'rodBend' | 'chimes' | 'sparks' | 'trail';

const DURATION = 2;
const SWING_START = 0.05;
const SWING_SPAN = 1.32;
const SETTLE = 0.34;
const SHRINK_AT = 1.78;
const SHRINK_END = 1.96;
const SHRINK_CENTER: readonly [number, number] = [0.40, 0.42];
/** Top of the bell's suspension eye in bell quad units. */
const BELL_EYE = 0.90;

function make(fx: Fx<Param>, calm: boolean): void {
  const swings = Math.max(1, Math.round(fx.p.swings));
  const arc = fx.p.arc * (calm ? 0.34 : 1);
  const damping = fx.p.damping;
  const bsize = BELL_QUAD * fx.p.bellSize * (calm ? 0.94 : 1);
  const cord = fx.p.cord;
  const period = SWING_SPAN / swings;
  const phase = fx.rand.range(-0.22, 0.22);
  const ringsPer = Math.max(0, Math.round(fx.p.chimes));
  const sparks = calm ? 0 : fx.p.sparks;
  const trailAmt = fx.p.trail * (calm ? 0.35 : 1);
  const baseTurn = 0.18 + 0.44 * fx.p.rodBend;
  const flat = fx.look.solid > 0;
  const chunk = fx.look.chunk;

  const vanishAt = (t: number): number => {
    if (t <= SHRINK_AT) return 1;
    if (t >= SHRINK_END) return 0;
    return 1 - ease.inOut((t - SHRINK_AT) / (SHRINK_END - SHRINK_AT));
  };
  const scaled = (p: readonly [number, number], k: number): [number, number] => [
    SHRINK_CENTER[0] + (p[0] - SHRINK_CENTER[0]) * k,
    SHRINK_CENTER[1] + (p[1] - SHRINK_CENTER[1]) * k,
  ];
  const holdAt = (tt: number): number => (tt <= SWING_SPAN ? 1 : 1 - ease.inOut(clamp01((tt - SWING_SPAN) / SETTLE)));
  const riseAt = (tt: number): number => (tt <= 0 ? 0 : ease.outCubic(clamp01(tt / 0.09)));
  const envAt = (tt: number): number => (tt <= 0 ? 0 : Math.exp(-damping * tt) * holdAt(tt) * riseAt(tt));
  const angleAt = (t: number): number => {
    const tt = t - SWING_START;
    if (tt <= 0) return 0;
    return arc * Math.sin((TAU * tt) / period + phase) * envAt(tt);
  };
  const clapperAt = (t: number): number => {
    const tt = t - SWING_START;
    if (tt <= 0) return 0;
    return 0.46 * Math.sin((TAU * tt) / period - 0.85) * envAt(tt);
  };
  const turnAt = (t: number): number => {
    const tt = t - SWING_START;
    const jolt = calm || tt <= 0 ? 0 : 0.07 * Math.exp(-tt * 13) * Math.sin(tt * 34);
    const flex = 0.045 * Math.abs(angleAt(t)) / Math.max(arc, 0.01);
    return baseTurn + jolt + flex;
  };
  const tipAt = (t: number): [number, number] => rodTip(turnAt(t));
  const hang = cord + BELL_EYE * bsize;
  const bellAt = (t: number): { pos: [number, number]; theta: number } => {
    const theta = angleAt(t);
    const tip = tipAt(t);
    return { pos: [tip[0] + hang * Math.sin(theta), tip[1] - hang * Math.cos(theta)], theta };
  };
  const speedAt = (t: number): number => {
    const tt = t - SWING_START;
    if (tt <= 0 || tt >= SWING_SPAN + SETTLE) return 0;
    return Math.abs(Math.cos((TAU * tt) / period + phase)) * envAt(tt);
  };

  // The curved rod held in the hand, arcing over under the bell and flexing as the tip is pulled.
  fx.shape(fishingRod, {
    name: 'rod', dur: DURATION,
    pos: (u) => scaled(ROD_CENTER, vanishAt(u * DURATION)),
    size: (u) => ROD_QUAD * vanishAt(u * DURATION),
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { turn: (u) => turnAt(u * DURATION) },
    glow: 0.22,
  });

  // Short cord from the rod tip to the bell's eye; it shares the bell's part so the two switch and restyle together.
  fx.ribbon({
    name: 'bell', dur: DURATION, segments: 2,
    path: (s, u) => {
      const t = u * DURATION;
      const k = vanishAt(t);
      const theta = angleAt(t);
      const tip = tipAt(t);
      const point: [number, number] = [tip[0] + cord * s * Math.sin(theta), tip[1] - cord * s * Math.cos(theta)];
      return scaled(point, k);
    },
    head: 1, tail: 0,
    width: (u) => 0.075 * (0.80 + 0.24 * Math.sqrt(chunk)) * vanishAt(u * DURATION),
    alpha: (u) => vanishAt(u * DURATION),
    taper: (s) => 0.82 + 0.18 * Math.sin(s * Math.PI),
    color: ['secondary', 'primary'], glow: 0.32,
  });

  // A glowing streak behind the bell's arc, thickest where the bell travels fastest, so the swing reads even still.
  if (trailAmt > 0.02) {
    const span = (0.09 + 0.08 * trailAmt) * (period / 0.66);
    fx.ribbon({
      name: 'swingTrail', dur: DURATION, segments: 18,
      path: (s, u) => {
        const t = u * DURATION;
        const ts = Math.max(0, t - span * (1 - s));
        return scaled(bellAt(ts).pos, vanishAt(t));
      },
      head: 1, tail: 0,
      width: (u) => {
        const t = u * DURATION;
        return 0.48 * trailAmt * bsize * speedAt(t) * vanishAt(t) * (0.82 + 0.22 * Math.sqrt(chunk));
      },
      alpha: (u) => vanishAt(u * DURATION),
      taper: (s) => 0.15 + 0.85 * s * s,
      color: ['secondary', 'primary', 'core'], glow: 0.62,
    });
  }

  // The bell itself swings twice from the tip, its clapper knocking inside the mouth.
  fx.shape(fishingBell, {
    name: 'bell', dur: DURATION,
    pos: (u) => {
      const t = u * DURATION;
      return scaled(bellAt(t).pos, vanishAt(t));
    },
    size: (u) => bsize * vanishAt(u * DURATION),
    rot: (u) => angleAt(u * DURATION),
    color: 'primary', color2: 'secondary', color3: 'core',
    p: { clapper: (u) => clapperAt(u * DURATION) },
    glow: 0.34,
  });

  // Every turn of the swing rings the bell: short flanking sound arcs and a scatter of sparks from the mouth.
  for (let k = 0; k < swings * 2; k += 1) {
    const tt = (period * (Math.PI / 2 - phase + k * Math.PI)) / TAU;
    const at = SWING_START + tt;
    if (at > 0 && at < SHRINK_AT) {
      const b = bellAt(at);
      const strength = envAt(tt);
      if (ringsPer > 0) {
        for (let i = 0; i < ringsPer; i += 1) {
          const waveAt = at + i * 0.075;
          const cs = bsize * (1.08 + 0.09 * i) * (0.88 + 0.16 * strength);
          fx.shape(bellChime, {
            name: 'chimes', at: waveAt, dur: 0.36, pos: b.pos, size: cs,
            color: 'accent', color2: 'primary',
            alpha: keys([0, 0], [0.12, 0.86], [1, 0]),
            glow: 0.62,
            p: {
              spread: (u) => ease.outCubic(u),
              width: (u) => (1 - 0.35 * ease.out(u)) * (flat ? 1.15 : 1),
            },
          });
        }
      }
      if (sparks > 0 && strength > 0.06) {
        const mouth: [number, number] = [
          b.pos[0] + 0.64 * bsize * Math.sin(b.theta),
          b.pos[1] - 0.64 * bsize * Math.cos(b.theta),
        ];
        fx.sprites({
          name: 'sparks', at, sprite: 'spark',
          count: sparks * (0.45 + 0.55 * strength) * fx.intensity,
          life: [0.22, 0.46], from: { shape: 'disc', r: 0.08 * bsize, at: mouth },
          spread: 2.6, speed: [0.35, 1.4], drag: 2.6, gravity: 4.2,
          size: [0.030, 0.065], aspect: [1.4, 2.8], rot: 'velocity',
          sizeOver: keys([0, 0.5], [0.12, 1], [0.6, 0.75], [1, 0]),
          color: ['core', 'accent', 'primary'], glow: 0.95,
        });
      }
      fx.sound('chime', { at, volume: 0.42 + 0.34 * strength, pitch: 1.16 - 0.045 * k });
    }
  }
  fx.sound('click', { at: 0.015, volume: calm ? 0.16 : 0.28, pitch: 0.82 });
}

export default defineEffect({
  id: 'ambient.fishing-rod-bell',
  title: 'Fishing rod bell',
  category: 'ambient',
  use: "Play it at a fishing rod's tip when a bite sets the hanging bell swinging and ringing.",
  find: {
    en: ['fishing rod bell swings twice', 'bell on a fishing rod', 'bite alarm bell', 'fishing bell jingle', 'rod tip bell'],
    zh: ['鱼竿铃铛摆动两次', '鱼竿上的铃铛', '咬钩铃响', '钓竿铃铛'],
  },
  events: ['hit.light', 'water.splash'],
  timing: 'once',
  duration: DURATION,
  extent: 2.25, extentMax: 3.10, center: [0.42, 0.38],
  kind: 'jolt', objects: ['rod', 'bell'],
  params: {
    swings: { default: 2, min: 1, max: 3, about: 'Complete swings before the bell settles, rounded to a whole number.' },
    arc: { default: 0.72, min: 0.34, max: 1.0, about: 'How far the bell swings from the rod tip at its widest, in radians.' },
    damping: { default: 0.55, min: 0.12, max: 1.5, about: 'How quickly the swings lose height: low values keep the second swing wide, high values die down fast.' },
    bellSize: { default: 1, min: 0.7, max: 1.3, about: 'Scale of the bell and its clapper.' },
    cord: { default: 0.36, min: 0.16, max: 0.60, about: 'Length of the cord between the rod tip and the bell.' },
    rodBend: { default: 0.65, min: 0, max: 1, about: 'How deeply the rod arcs over under the bell; 0 for an almost straight rod.' },
    chimes: { default: 2, min: 0, max: 3, about: 'Sound-wave ripples sent out at each turn of the swing; 0 for none.' },
    sparks: { default: 6, min: 0, max: 16, about: 'Sparkles knocked off the bell at each turn; 0 for none.' },
    trail: { default: 0.7, min: 0, max: 1.4, about: 'Length and weight of the glowing streak behind the swinging bell; 0 for none.' },
  },
  variants: {
    brassBoat: {
      about: 'A big warm brass bell on a short cord that swings slowly through heavy, deep arcs with extra ripples and sparks.',
      colors: ['#ffce5c', '#8a4b1e', '#fff2bd', '#fffbe9'],
      params: { bellSize: 1.3, cord: 0.24, arc: 0.86, damping: 0.9, chimes: 3, sparks: 12, trail: 1, rodBend: 0.8 },
      pitch: 0.72, shake: 1.2,
    },
    quickJingle: {
      about: 'A tiny bright bell jingling through three quick, light swings on a long cord.',
      colors: ['#8fe8ff', '#4668d8', '#d8f7ff', '#ffffff'],
      params: { swings: 3, arc: 0.78, damping: 0.3, bellSize: 0.74, cord: 0.44, chimes: 2, sparks: 8, trail: 1.25 },
      pitch: 1.38,
    },
    quietSway: {
      about: 'A single gentle sway with no chime ripples, sparks or streak, for a calm scene.',
      params: { swings: 1, arc: 0.42, damping: 0.35, bellSize: 1.08, cord: 0.34, chimes: 0, sparks: 0, trail: 0 },
      pitch: 0.9, speed: 0.9,
    },
    deepBend: {
      about: 'A long deeply bent rod holding a small bell far out, swinging wide above the water.',
      params: { rodBend: 1, cord: 0.5, arc: 0.94, bellSize: 0.78, damping: 0.24, swings: 2, chimes: 2, sparks: 10, trail: 1.1 },
      pitch: 1.05,
    },
    wallShadow: {
      about: 'A dark slate silhouette of the flared bell and its clapper swaying on an unseen wall, with no rod, chimes, sparks or streak.',
      colors: ['#3b4564', '#2e3550', '#4d5878', '#333b57'],
      params: { bellSize: 1.25, cord: 0.4, arc: 0.84, damping: 0.42, swings: 2, chimes: 0, sparks: 0, trail: 0 },
      parts: { rod: { off: true } },
      glow: 0.25,
    },
    blueStreak: {
      about: 'A bright cobalt-blue bell dragged through wide slow swings, its chime leaving a long glowing blue trail.',
      colors: ['#35a8ff', '#1538d8', '#a8e4ff', '#4ab8ff'],
      params: { swings: 2, arc: 0.96, damping: 0.18, bellSize: 1.2, cord: 0.38, rodBend: 0.62, chimes: 1, sparks: 4, trail: 1.4 },
      parts: { swingTrail: { size: 1.6, glow: 1.25, brightness: 1.25, saturation: 1.4 } },
      glow: 0.88, pitch: 1.12, shake: 1.1,
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
