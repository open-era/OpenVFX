import { clamp01, defineEffect, ease, keys, lerp } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { wetBlade, wetBladeFilm, wetBladeSwath } from '../../shapes/wet-blade-clear.ts';

type Params = 'span' | 'depth' | 'speed' | 'gloss' | 'streaks' | 'mottle' | 'ridge' | 'spray' | 'beads';

const D = 2.25;
const SWEEP_START = 0.06;
const PASS = 1.05;
// How far the lip's leading edge sits ahead of the blade centre, in units.
const EDGE = 0.15;
// How far the rubber lip and the grip reach from the blade centre, in units.
const GRIP_REACH = 0.54;
// Half-width of the film quad as a share of the panel: the panel is the inner 0.92 x 0.86 of the quad.
const PAD_X = 0.92;
const PAD_Y = 0.86;

/** Shared builder for the normal and reduced-motion plays; calm slows the glide and thins the spray. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { span, depth, speed, gloss, streaks, mottle, ridge, spray, beads } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const calmK = calm ? 0.5 : 1;
  const soft = fx.look.edge > 0.2;
  const W = span * k;
  const H = depth * k;
  const PW = W / PAD_X;
  const PH = H / PAD_Y;
  const seed = fx.rand.range(1, 17);
  const sweepDur = PASS / speed;
  const x0 = -(W + EDGE);
  const x1 = W + 0.69;
  const easeShare = calm ? 0.12 : 0.4;
  const travelAt = (t: number): number => {
    const tt = clamp01((t - SWEEP_START) / sweepDur);
    const s = lerp(tt, ease.smooth(tt), easeShare);
    return x0 + (x1 - x0) * s;
  };
  const bladeX = (u: number): number => travelAt(u * D);
  const front = (u: number): number => travelAt(u * D) + 0.14;
  // Moment the whole blade has slid off the right edge of the panel.
  let exitT = SWEEP_START + sweepDur;
  let found = false;
  for (let i = 0; i <= 80; i++) {
    const t = SWEEP_START + (sweepDur * i) / 80;
    if (!found && travelAt(t) >= W + GRIP_REACH) { exitT = t; found = true; }
  }
  const exitU = exitT / D;
  // The cleared strip lingers, then dries away from the left edge to the right.
  const dryStart = Math.min(D - 0.42, exitT + 0.2);
  const dryDur = Math.max(0.2, D - 0.22 - dryStart);
  const swathFadeA = (D - 0.22) / D;
  const swathFadeB = (D - 0.03) / D;
  const rearAt = (t: number): number => {
    const q = clamp01((t - dryStart) / dryDur);
    return lerp(-W - 0.15, W + 0.45, q);
  };
  const rear = (u: number): number => rearAt(u * D);
  const inK = (u: number): number => 0.9 + 0.1 * ease.outCubic(clamp01((u * D) / 0.12));
  const passT = Math.max(0.2, exitT - SWEEP_START);

  // 1. The dark wet coating on the ground plane, pushed into a rolled ridge ahead of the blade.
  fx.shape(wetBladeFilm, {
    name: 'film', space: 'ground', dur: D,
    size: [(u: number) => PW * inK(u), (u: number) => PH * inK(u)],
    color: 'secondary', color2: 'primary', color3: 'accent',
    alpha: keys([0, 0], [0.022, 1], [exitU, 1], [Math.min(1, exitU + 0.03), 0]), glow: 0,
    p: { front, seed, ridge: ridge * k, gloss, mottle },
  });

  // 2. The cleared wet strip that opens behind the blade, then dries away left to right.
  fx.shape(wetBladeSwath, {
    name: 'swath', space: 'ground', dur: D,
    size: [(u: number) => PW * inK(u), (u: number) => PH * inK(u)],
    color: 'accent', color2: 'core', color3: 'primary',
    alpha: keys([0, 0], [0.022, 1], [swathFadeA, 1], [swathFadeB, 0]), glow: soft ? 0.16 : 0,
    p: { front, rear, seed: seed * 1.7, streaks, gloss, beads },
  });

  // 3. The wet blade prop, sliding across the panel from left to right.
  fx.shape(wetBlade, {
    name: 'blade', space: 'ground', dur: D,
    pos: (u: number) => [bladeX(u), 0],
    size: [0.7, (H + 0.11) / 0.9],
    color: 'secondary', color2: 'accent', color3: 'core',
    alpha: keys([0, 0], [0.018, 1], [exitU, 1], [Math.min(1, exitU + 0.022), 0]),
    glow: soft ? 0.1 : 0,
    p: { seed },
  });

  // 4. Water droplets flung off the blade edge along the pass, hopping up and falling back under gravity.
  const nDrop = 6;
  const dropCount = Math.max(1, Math.round((spray * k * calmK) / nDrop));
  for (let i = 0; i < nDrop; i++) {
    const f = (i + 0.5) / nDrop;
    const tc = SWEEP_START + passT * f;
    const e = Math.min(0.14, passT / nDrop);
    const ta = Math.max(0, tc - e / 2);
    const xa = travelAt(ta) + 0.08;
    const xb = travelAt(ta + e) + 0.08;
    fx.field({
      name: 'drops', space: 'ground', sprite: 'mote', at: ta, count: dropCount, emit: e,
      life: [0.34, 0.54],
      from3d: { shape: 'box', w: Math.abs(xb - xa) + 0.22, h: 2 * H * 0.86, d: 0.04, at: [(xa + xb) / 2, 0, 0.04] },
      tilt: 1.15, speed: [0.7 * k, 1.75 * k], gravityZ: -7.5, drag: 0.7,
      size: [0.05 * k, 0.1 * k], aspect: [1, 1.3], rot: [0, 6.2831853],
      sizeOver: keys([0, 0.2], [0.14, 1], [0.7, 0.9], [1, 0]),
      alphaOver: keys([0, 0], [0.08, 1], [0.68, 0.9], [1, 0]),
      color: ['accent', 'core', 'primary'], glow: 0.75,
    });
  }

  // 5. Wet glints twinkling on the freshly wiped strip during the pass and its wet hold.
  const glint = (ta: number, cx: number, w: number, e: number, lo: number, hi: number): void => {
    fx.field({
      name: 'glints', space: 'ground', sprite: 'flare', at: ta, count: Math.max(1, Math.round(5 * k * calmK)), emit: e,
      life: [lo, hi],
      from3d: { shape: 'box', w, h: 2 * H * 0.78, d: 0.03, at: [cx, 0, 0.04] },
      tilt: 0.55, speed: [0.1 * k, 0.45 * k], gravityZ: -1.2, drag: 1.2,
      size: [0.06 * k, 0.115 * k], rot: [0, 6.2831853],
      sizeOver: keys([0, 0.2], [0.25, 1], [0.7, 0.75], [1, 0]),
      alphaOver: keys([0, 0], [0.25, 1], [0.65, 0.85], [1, 0]),
      color: ['core', 'accent'], glow: 0.9,
    });
  };
  for (let j = 0; j < 4; j++) {
    const ta = SWEEP_START + passT * ((j + 0.4) / 4) + 0.05;
    const e = 0.14;
    const xa = travelAt(ta) + 0.06;
    const xb = travelAt(ta + e) + 0.06;
    glint(ta, (xa + xb) / 2, Math.abs(xb - xa) + 0.3, e, 0.28, 0.48);
  }
  if (dryDur >= 0.7) {
    for (let q = 0; q < 2; q++) {
      const ta = dryStart + 0.04 + q * 0.2;
      glint(ta, lerp(-W, W, 0.86 + 0.07 * q), 0.2 * W, 0.1, 0.24, 0.32);
    }
  }

  fx.sound('sweep', { at: SWEEP_START, volume: 0.42, pitch: 1.06 });
  fx.sound('water', { at: Math.max(SWEEP_START, exitT * 0.55), volume: 0.26, pitch: 1.12 });
  fx.sound('drip', { at: Math.min(D - 0.3, exitT + 0.18), volume: 0.3, pitch: 0.94 });
}

export default defineEffect({
  id: 'liquid.wet-blade-clear',
  title: 'Wet blade clearing dark film',
  category: 'liquid',
  use: 'Place on a dark filmed pane or wet floor as a wet blade sweeps the coating aside in one pass, leaving a clear glistening strip.',
  find: {
    en: ['wet blade clearing dark film', 'squeegee wiping dark film', 'blade sweeping coating clear', 'wipe dark film off a pane', 'wet wiper clears film', 'floor scraper clearing sludge'],
    zh: ['湿刮板刮除暗膜', '刮水刀清理暗膜', '刮净深色水膜', '刮板扫开污膜'],
  },
  events: ['hit.light', 'spell.cast', 'ui.confirm'],
  timing: 'once', duration: D, extent: 3.15, extentMax: 3.6,
  kind: 'sweep', objects: ['blade'], elemental: true,
  params: {
    span: { default: 1.75, min: 1.25, max: 2.15, about: 'Half-width of the filmed surface the blade sweeps across.' },
    depth: { default: 1.15, min: 0.85, max: 1.42, about: 'Half-height of the filmed surface and the reach of the blade bar.' },
    speed: { default: 1, min: 0.7, max: 1.5, about: 'Speed of the wiping pass; a slower pass leaves droplets up longer.' },
    gloss: { default: 0.75, min: 0.2, max: 1.1, about: 'Strength of the wet sheen on the dark film, ridge and fresh strip.' },
    streaks: { default: 6, min: 3, max: 11, about: 'Density of the drag lines left in the cleared wet strip.' },
    mottle: { default: 0.8, min: 0.2, max: 1.2, about: 'Blotchiness of the dark coating ahead of the blade.' },
    ridge: { default: 0.16, min: 0.06, max: 0.24, about: 'Width of the rolled bead of pushed film ahead of the cutting edge.' },
    spray: { default: 22, min: 6, max: 34, about: 'Number of water droplets flung off the blade edge during the pass.' },
    beads: { default: 0.6, min: 0, max: 1, about: 'Size of stray water beads left on the cleared strip; 0 for none.' },
  },
  variants: {
    wiper: {
      about: 'A fast light pass across a narrow pane with a thin ridge and only a few flying drops.',
      speed: 1.35,
      params: { span: 1.45, depth: 1.0, ridge: 0.07, spray: 9, gloss: 0.95, mottle: 0.45, beads: 0.35 },
    },
    sludge: {
      about: 'A slow heavy drag through thick muck that rolls up a fat ridge and throws heavy drops.',
      speed: 0.74,
      params: { ridge: 0.24, mottle: 1.2, spray: 34, gloss: 0.55, streaks: 4, beads: 1 },
    },
    frost: {
      about: 'A cold pale film of frost and meltwater cleared by a brisk blade.',
      colors: ['#d7ecff', '#7fb6e6', '#ffffff'],
      params: { mottle: 1.0, gloss: 1.0, beads: 0.85, spray: 26 },
    },
    tall: {
      about: 'A tall deep panel with broad streaks wiped across it by a steady blade.',
      params: { span: 1.3, depth: 1.42, streaks: 10, gloss: 0.65, speed: 1.1, mottle: 0.65 },
    },
  },
  build(fx) { make(fx, false); },
  reduced(fx) { make(fx, true); },
});
