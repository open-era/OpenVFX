import { clamp01, defineEffect, ease, fade, lerp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { stickyNotePeel } from '../../shapes/sticky-note-peel.ts';

type Knob = 'size' | 'curlRadius' | 'angle' | 'speed' | 'flutter' | 'sway' | 'drift' | 'bow' | 'lines' | 'bank';
const duration = 2.6;

/** Shared builder for the full play and the calm reduced-motion version. */
function buildNote(fx: Fx<Knob>, calm: boolean): void {
  const p = fx.p as Record<Knob, number>;
  const k = Math.sqrt(fx.intensity);
  const half = p.size * k;
  const quad = half / 0.82;
  const hand = fx.rand.sign();
  const driftRand = fx.rand.range(0.94, 1.06);
  const tilt = p.angle + fx.rand.range(-0.07, 0.07);
  const slant = fx.rand.range(-0.16, 0.16) * (calm ? 0.55 : 1);
  const wear = fx.rand.range(0.78, 1.12);
  const speed = p.speed * (calm ? 0.85 : 1);
  const release = Math.max(0.24, Math.min(0.72, 0.46 / speed));
  const cycles = p.flutter * driftRand * (calm ? 0.5 : 1);
  const sway = p.sway * (calm ? 0.55 : 1);
  const driftDist = p.drift * (calm ? 0.72 : 1);
  const bowAmp = p.bow * (calm ? 0.7 : 1);
  const bank = p.bank * (calm ? 0.5 : 1);
  const rise = 0.32 * driftDist + 0.18;
  const lines = Math.max(1, Math.min(5, Math.round(p.lines)));

  const front = (u: number): number => lerp(-1.05, 0.99, ease.inOut(clamp01(u / release)));
  const tau = (u: number): number => (u <= release ? 0 : clamp01((u - release) / (1 - release)));
  const phase = (u: number): number => TAU * cycles * tau(u);
  const glide = (u: number): number => {
    const t = tau(u);
    const s = Math.sin(phase(u));
    const env = 0.35 + 0.65 * ease.smooth(clamp01(t / 0.22));
    return (Math.asin(0.93 * s) / Math.asin(0.93)) * env * (1 - 0.25 * t);
  };
  const progress = (u: number): number => 1 - (1 - tau(u)) ** 1.75;
  const push = (u: number): number => {
    const t = u * duration;
    return 0.05 * (t - 0.05 * (1 - Math.exp(-t / 0.05)));
  };
  const exit = (u: number): number => 1 - ease.smooth(clamp01((tau(u) - 0.70) / 0.22));
  const unfurl = (u: number): number => 1 - 0.66 * (1 - ease.smooth(clamp01(tau(u) / 0.14)));
  const settle = (u: number): number => 0.42 * half * (1 - ease.smooth(clamp01(tau(u) / 0.24)));
  const pos = (u: number): Vec2 => {
    if (u < release) return [0, 0];
    const t = tau(u);
    const ph = phase(u);
    const x = driftDist * progress(u) + hand * sway * glide(u) + fx.look.wind * push(u);
    const bob = 0.11 * Math.sin(2 * ph + 0.7) * Math.sin(Math.PI * t);
    const y = rise * ease.smooth(t) + bob + settle(u) + fx.look.lift * push(u);
    return [x, y];
  };
  const rot = (u: number): number => {
    if (u < release) return tilt;
    return tilt + bank * Math.sin(phase(u)) * (1 - 0.28 * tau(u));
  };
  const sizeW = (u: number): number => {
    if (u < release) return quad;
    return quad * (1 - 0.16 * Math.abs(Math.sin(phase(u)))) * exit(u);
  };
  const sizeH = (u: number): number => {
    if (u < release) return quad;
    return quad * (1 + 0.05 * Math.cos(2 * phase(u))) * unfurl(u) * exit(u);
  };
  const bow = (u: number): number => {
    if (u < release) return 0;
    return bowAmp * (0.55 + 0.45 * Math.sin(phase(u) + 0.6));
  };
  const wave = (u: number): number => {
    if (u < release) return 0;
    return bowAmp * 0.55 * Math.sin(phase(u) + 1.2);
  };
  const residueSize = (u: number): number => {
    if (u <= release) return quad;
    return quad * (1 - ease.smooth(clamp01((u - release) / 0.22)));
  };

  fx.shape(stickyNotePeel, {
    name: 'residue', dur: duration, pos: [0, 0], rot: tilt, size: residueSize,
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { pass: 0, wear },
  });
  fx.shape(stickyNotePeel, {
    name: 'note', dur: duration, pos, rot, size: [sizeW, sizeH],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      pass: 1, front, slant, curl: p.curlRadius, free: (u: number) => (u < release ? 0 : 1),
      bow, wave, phase, lines, wear,
    },
  });
  fx.shape(stickyNotePeel, {
    name: 'curl', dur: duration, pos: [0, 0], rot: tilt, size: (u: number) => (u < release ? quad : 0),
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
    p: { pass: 2, front, slant, curl: p.curlRadius },
  });

  fx.sprites({
    name: 'flecks', sprite: 'shard',
    count: Math.max(5, Math.round(20 * fx.intensity)),
    at: 0.04 * duration, emit: Math.max(0.1, release * duration * 0.82),
    life: [0.4, 0.8],
    from: { shape: 'box', w: half * 1.55, h: half * 1.25, at: [0, -0.08 * half] },
    dir: 0.55, spread: 1.5,
    speed: [0.35, 1.75], gravity: 2.4, drag: 1.1,
    size: [0.048 * k, 0.09 * k], aspect: [1.15, 2.0],
    rot: [0, TAU], spin: [-7, 7],
    color: ['accent', 'primary', 'secondary'], glow: 0.35,
    alphaOver: fade(0.08, 0.55),
  });
  fx.sprites({
    name: 'breeze', sprite: 'spark',
    count: Math.max(4, Math.round(13 * fx.intensity)),
    at: release * duration, emit: Math.max(0.12, (1 - release) * duration * 0.45),
    life: [0.22, 0.36],
    from: { shape: 'box', w: half * 1.5, h: half * 1.1, at: [driftDist * 0.12, 0.05] },
    dir: 0.12, spread: 0.34,
    speed: [3.0, 5.2], drag: 0.5,
    size: [0.03 * k, 0.052 * k], aspect: [3.5, 6.5],
    rot: 'velocity',
    color: ['core', 'primary', 'accent'], glow: 0.55,
    alphaOver: fade(0.12, 0.5),
  });

  fx.sound('pop', { at: release * duration * 0.98, pitch: 1.5, volume: 0.22 });
  fx.sound('whoosh', { at: release * duration + (1 - release) * duration * 0.14, pitch: 1.35, volume: 0.16 });
}

export default defineEffect({
  id: 'ambient.sticky-note-peel',
  title: 'Peeling sticky note',
  category: 'ambient',
  use: 'Play over a stuck memo or note when its sticky edge lifts free and the whole paper flutters away on the wind.',
  find: {
    en: ['peeling sticky note edge', 'sticky note peeling off', 'memo fluttering away in wind', 'note lifting off a board', 'paper note blown away'],
    zh: ['便签卷边飘走', '便签剥落', '便签被风吹走', '撕下便签', '纸片飘走'],
  },
  events: ['ui.confirm', 'item.drop'],
  timing: 'once',
  duration,
  extent: 2.55,
  extentMax: 3.65,
  center: [1.2, 0.5],
  kind: 'peel',
  objects: [],
  params: {
    size: { default: 0.9, min: 0.64, max: 1.12, about: 'Half-width of the square note in units.' },
    curlRadius: { default: 0.16, min: 0.09, max: 0.26, about: 'Radius of the rolled paper as the sticky edge peels up.' },
    angle: { default: 0.1, min: -0.4, max: 0.5, about: 'Starting tilt of the stuck note in radians.' },
    speed: { default: 1, min: 0.7, max: 1.5, about: 'How quickly the sticky edge peels free before the note floats off.' },
    flutter: { default: 2.2, min: 1.2, max: 3.6, about: 'Number of side-to-side flutters as the note blows away.' },
    sway: { default: 0.5, min: 0.22, max: 0.85, about: 'Width of each flutter swing in units.' },
    drift: { default: 1.5, min: 0.7, max: 2.3, about: 'Distance the wind carries the note to the right.' },
    bow: { default: 0.3, min: 0.1, max: 0.45, about: 'How much the free sheet bends and ripples in the air.' },
    lines: { default: 3, min: 1, max: 5, about: 'Number of handwriting lines on the note.' },
    bank: { default: 0.45, min: 0.15, max: 0.85, about: 'Angle in radians the note rocks side to side while it flutters.' },
  },
  variants: {
    gust: {
      about: 'A hard gust snaps the note loose and sweeps it far in wide fast tumbles.',
      colors: ['#8fd3ff', '#2f5da8', '#eaf8ff'],
      params: { speed: 1.35, flutter: 1.6, sway: 0.78, drift: 2.1, bank: 0.72, curlRadius: 0.21 },
    },
    slowDrift: {
      about: 'A slow lazy peel rolls the paper up before it floats away in gentle arcs.',
      colors: ['#f5b7ff', '#6c3fa6', '#fff2c4'],
      params: { speed: 0.74, flutter: 2.9, sway: 0.36, drift: 0.95, bow: 0.4, bank: 0.28, curlRadius: 0.24 },
    },
    miniMemo: {
      about: 'A tiny short memo with two lines skitters off in quick tight flutters.',
      colors: ['#ffd166', '#a15b1f', '#fff4c2'],
      params: { size: 0.66, flutter: 3.3, sway: 0.3, drift: 1.1, bank: 0.6, lines: 2, curlRadius: 0.1, speed: 1.25 },
    },
    cleanPeel: {
      about: 'A plain peel with no tacky ghost or flecks leaves the note to flutter off on a light breeze.',
      parts: { residue: { off: true }, flecks: { off: true } },
      params: { bow: 0.43, flutter: 1.8, sway: 0.66, drift: 1.85, bank: 0.56 },
    },
  },
  build(fx) { buildNote(fx, false); },
  reduced(fx) { buildNote(fx, true); },
});
