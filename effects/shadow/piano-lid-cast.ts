import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import {
  grandPiano, lidCastPenumbra, lidCastShadow, proppedLid, stageFloor,
} from '../../shapes/piano-lid-cast.ts';

const DURATION = 3.6;
const CENTER = [-0.45, 0.42] as const;
const EXTENT = 2.7;
const EXTENT_MAX = 4.6;
const TAU = Math.PI * 2;

type Control = 'length' | 'angle' | 'spread' | 'open' | 'softness' | 'sweep' | 'motes';

const params = {
  length: { default: 4.4, min: 3.1, max: 5.2, about: 'Reach of the cast shadow from the piano footprint to the lid tip in units.' },
  angle: { default: 0.46, min: 0.16, max: 0.62, about: 'Angle the shadow falls below horizontal in radians.' },
  spread: { default: 1, min: 0.72, max: 1.32, about: 'Breadth of the broad opened-lid profile in the shadow.' },
  open: { default: 0.72, min: 0.28, max: 0.95, about: 'How high the grand lid is propped open.' },
  softness: { default: 0.55, min: 0.18, max: 0.95, about: 'Width and diffuseness of the soft penumbra around the shadow.' },
  sweep: { default: 0.5, min: 0.28, max: 0.72, about: 'Share of the play over which the lid opens and the shadow stretches out.' },
  motes: { default: 12, min: 0, max: 28, about: 'Dust motes drifting in the low light; 0 for none.' },
};

function scene(fx: Fx<keyof typeof params>, calm: boolean): void {
  const { length, angle, spread, open, softness, sweep, motes } = fx.p as Record<Control, number>;
  const k = Math.sqrt(fx.intensity);
  const jitter = fx.rand.range(-0.028, 0.028);
  const phase = fx.rand.range(0, TAU);
  const a = angle + jitter;
  const ca = Math.cos(a), sa = Math.sin(a);
  const d: [number, number] = [ca, -sa];
  const perp: [number, number] = [sa, ca];

  // Piano, lid and shadow footprint anchored on the stage floor at the left.
  const px = -1.45;
  const yFoot = 0.06;
  const Wp = 1.38 * k, Hp = 1.50 * k;
  const pianoPos: [number, number] = [px, yFoot + 0.88 * Hp];
  const Wl = 1.34 * k, Hl = 1.20 * k;
  const hingeY = yFoot + 0.84 * Hp;
  const lidPos: [number, number] = [px - 0.945 * (Wp - Wl), hingeY + 0.805 * Hl];
  const B: [number, number] = [px - 0.70 * Wp, yFoot + 0.14 * k];

  // Timeline: the lid opens while the long shadow sweeps out across the boards. At the end the whole scene zooms
  // smoothly down into the piano footprint, which reads cleanly in soft and flat themes alike. In reduced motion the
  // lid stays open and that same gentle collapse takes most of the play instead of sweeping out.
  const startEnd = calm ? 0.12 : 0.78;
  const endSpan = calm ? 0.86 : 0.21;
  const env = (u: number): number => 1 - ease.smooth(clamp01((u - startEnd) / endSpan));
  const openSpan = Math.max(sweep + 0.06, 0.16);
  const openCurve = (u: number): number => (calm ? open : open * (0.22 + 0.78 * ease.outCubic(clamp01(u / openSpan))));
  const reachCurve = (u: number): number => (calm ? 1 : ease.outCubic(clamp01((u - 0.04) / sweep)));

  // Shadow quad fitted tightly around the full stretched silhouette at these parameter values.
  const back = 0.60;
  const pad = 0.35 + softness * 0.62;
  const sHi = length + pad;
  const Sx_d = (sHi + back) * 0.5;
  const Sx = Sx_d * k;
  const Cs = Sx - back * k;
  const uPk = 0.4667;
  const spinePk = -0.34 + (0.58 * spread + 0.16 * open) * uPk;
  const Wmax = 1.40 * spread * (0.72 + 0.34 * open);
  // The full penumbra falloff reaches 1.85 times the grow radius at its farthest; sample the silhouette to bound it.
  const outer = (dist: number): number => 1.85 * (softness * (0.10 + 0.34 * dist) + 0.04);
  let vHi = spinePk + Wmax + 0.10;
  let vLo = -0.50 - outer(0.4);
  for (let i = 0; i <= 24; i++) {
    const s = (length + 0.3) * (i / 24);
    const dist = clamp01(s / Math.max(length, 1));
    const o = outer(dist);
    if (s <= 1.84) {
      vHi = Math.max(vHi, 0.52 + o);
      vLo = Math.min(vLo, -0.52 - o);
    }
    if (s > 0.95) {
      const u = clamp01((s - 1.0) / Math.max(length - 1.0, 0.05));
      const prof = Math.sqrt(Math.max(0, Math.sin(Math.PI * clamp01(0.08 + 0.90 * u))));
      const spine = -0.34 + (0.58 * spread + 0.16 * open) * u;
      const W = 1.40 * spread * (0.72 + 0.34 * open) * prof;
      vHi = Math.max(vHi, spine + W + o);
      vLo = Math.min(vLo, spine - o);
    }
  }
  const vMax = vHi + 0.10;
  const vMin = vLo - 0.10;
  const vc = (vMax + vMin) * 0.5;
  const Sy_d = (vMax - vMin) * 0.5 + 0.02;
  const Sy = Sy_d * k;
  const shadowPos: [number, number] = [
    B[0] + d[0] * Cs + perp[0] * vc * k,
    B[1] + d[1] * Cs + perp[1] * vc * k,
  ];
  // Common zoom pivot in the piano footprint for the ending collapse.
  const Pw: [number, number] = [px - 0.20, yFoot + 0.10];
  const castPaint = {
    len: length, spread, open: openCurve, soft: softness, reach: reachCurve, vc, tone: 0.40, back, sxd: Sx_d, sy: Sy_d,
  };
  const zoomPos = (at: [number, number], u: number): [number, number] => {
    const s = env(u);
    return [Pw[0] + (at[0] - Pw[0]) * s, Pw[1] + (at[1] - Pw[1]) * s];
  };

  // 1. The boarded stage floor catches the shadow.
  fx.shape(stageFloor, {
    name: 'floor', pos: (u) => zoomPos([CENTER[0], CENTER[1]], u), size: (u) => EXTENT * k * env(u), rot: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { boards: 8, grain: 1 },
  });
  // 2. Soft diffuse penumbra, widest at the far tip.
  fx.shape(lidCastPenumbra, {
    name: 'penumbra', pos: (u) => zoomPos(shadowPos, u), size: [(u) => Sx * env(u), (u) => Sy * env(u)], rot: -a,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: castPaint,
  });
  // 3. The deep umbra of the piano body and the broad angled lid blade.
  fx.shape(lidCastShadow, {
    name: 'shadow', pos: (u) => zoomPos(shadowPos, u), size: [(u) => Sx * env(u), (u) => Sy * env(u)], rot: -a,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: castPaint,
  });
  // 4. The grand piano body standing on the boards.
  fx.shape(grandPiano, {
    name: 'piano', pos: (u) => zoomPos(pianoPos, u), size: [(u) => Wp * 1.05 * env(u), (u) => Hp * env(u)], rot: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { sheen: 0.45, grain: 1 },
  });
  // 5. The propped-open wing lid and its stick.
  fx.shape(proppedLid, {
    name: 'lid', pos: (u) => zoomPos(lidPos, u), size: [(u) => Wl * 1.05 * env(u), (u) => Hl * env(u)], rot: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { open: openCurve, sheen: 0.5 },
  });
  // 6. Dust motes drifting through the low lamp light.
  fx.sprites({
    name: 'motes', sprite: 'mote', count: Math.round(motes * fx.intensity), at: 0.16, emit: 1.5,
    from: { shape: 'box', w: 3.6 * k, h: 1.8 * k, at: [-0.85, 1.15] },
    dir: -0.38 + 0.3 * Math.sin(phase), spread: 1.0, speed: [0.06, 0.26], gravity: -0.05, drag: 0.5,
    life: [0.8, 1.35], size: [0.03, 0.07], sizeOver: (u) => 1 - 0.3 * u, alphaOver: fade(0.18, 0.72),
    color: ['core', 'accent', 'primary'], glow: 0.6,
  });
  // Sounds: the lid lift and the soft gleam of the dust.
  fx.sound('whoosh', { at: calm ? 0.1 : 0.16 + sweep * 0.62, volume: 0.15, pitch: 0.58 });
  fx.sound('shimmer', { at: 0.78, volume: 0.08, pitch: 0.5 });
}

export default defineEffect({
  id: 'shadow.piano-lid-cast',
  title: 'Long soft piano lid shadow',
  category: 'shadow',
  use: 'Place over a stage floor when a grand piano with its lid propped open throws a long, soft angled shadow across the boards under a low lamp.',
  find: {
    en: ['long soft piano lid shadow', 'open grand piano cast shadow', 'piano lid shadow across stage', 'soft diffuse piano shadow', 'long piano lid shadow on floor'],
    zh: ['钢琴掀盖长影', '大钢琴打开的琴盖投影', '柔和的钢琴长影', '舞台上的钢琴盖影子'],
  },
  events: ['checkpoint'],
  timing: 'once',
  duration: DURATION,
  center: [CENTER[0], CENTER[1]],
  extent: EXTENT,
  extentMax: EXTENT_MAX,
  kind: 'shadow',
  objects: ['floor', 'piano', 'lid'],
  params,
  variants: {
    moonlit: {
      about: 'A cool moonlit shadow stretches long and feathered with almost no dust in the air.',
      colors: ['#a8cdff', '#2a356b', '#e6f2ff'],
      speed: 0.85,
      params: { length: 5, angle: 0.34, spread: 1.12, open: 0.86, softness: 0.92, motes: 3 },
    },
    noon: {
      about: 'A short crisp shadow lies under a high warm sun with the lid barely raised and no dust.',
      colors: ['#ffe3a8', '#b06a32', '#fff7da'],
      speed: 1.15,
      params: { length: 3.1, angle: 0.22, spread: 0.76, open: 0.32, softness: 0.18, motes: 0, sweep: 0.3 },
    },
    recital: {
      about: 'A broad violet recital lamp throws a wide soft shadow far across the boards through drifting dust.',
      colors: ['#d6a4ff', '#4a2a72', '#ffd9c7'],
      speed: 0.92,
      params: { length: 4.9, angle: 0.54, spread: 1.3, open: 0.92, softness: 0.72, motes: 22, sweep: 0.62 },
    },
    spotlight: {
      about: 'A crisp cool-white spotlight sweeps fast across the boards, throwing a long hard piano shadow through bright dust.',
      colors: ['#f4f9ff', '#0d1731', '#ffffff'],
      speed: 1.15,
      params: { length: 5, angle: 0.42, spread: 0.95, open: 0.9, softness: 0.18, sweep: 0.3, motes: 28 },
      parts: { motes: { size: 1.25, glow: 1.4 } },
    },
  },
  build(fx) { scene(fx, false); },
  reduced(fx) { scene(fx, true); },
});
