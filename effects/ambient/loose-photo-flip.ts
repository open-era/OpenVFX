import { clamp01, defineEffect, ease, fade, fall } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { photoPrint } from '../../shapes/loose-photo-flip.ts';

type Knob = 'size' | 'rise' | 'drift' | 'flips' | 'flipAt' | 'flipTime' | 'curl' | 'tilt' | 'motes';

function make(fx: Fx<Knob>, calm: boolean): void {
  const { size, rise, drift, flips, flipAt, flipTime, curl, tilt, motes } = fx.p;
  const D = fx.duration;
  const k = Math.sqrt(fx.intensity);
  const r = size * k;
  const flipsN = Math.max(1, Math.round(flips));
  const liftStart = 0.1;
  const liftEnd = D * 0.9;
  const lift = (t: number) => ease.out(clamp01((t - liftStart) / Math.max(0.1, liftEnd - liftStart)));
  const driftAmt = drift * (calm ? 0.35 : 1);
  const riseAmt = rise * (calm ? 0.42 : 1);
  const lean = fx.rand.range(-0.09, 0.09);
  const phase = fx.rand.range(0, Math.PI * 2);

  const at = (t: number): [number, number] => {
    const p = lift(t);
    const sway = calm ? 0 : 0.05 * size * Math.sin(p * Math.PI * 2.4 + phase) * (1 - 0.4 * p);
    return [driftAmt * Math.pow(p, 1.25) + sway, riseAmt * p];
  };
  const rotAt = (t: number): number => {
    const p = lift(t);
    const wob = calm ? 0 : 0.07 * tilt * Math.sin(p * Math.PI * 1.5 + phase);
    return lean * (1 - 0.5 * p) + tilt * (0.5 - 1.1 * p) + wob;
  };

  const flipStart = flipAt * D;
  const flipDur = flipTime;
  const turnAt = (t: number) => flipsN * ease.inOut(clamp01((t - flipStart) / flipDur));
  // The first moment the print is edge-on: where the light catches the paper edge.
  const edgeShare = 0.5 / flipsN;
  const edgeTurn = edgeShare < 0.5 ? Math.sqrt(edgeShare / 2) : 1 - Math.sqrt((1 - edgeShare) / 2);
  const tGlint = flipStart + flipDur * edgeTurn;

  const outAmount = (u: number) => ease.smooth(clamp01((u - 0.82) / 0.13));
  const outFade = (u: number) => 1 - outAmount(u);
  const cardPos = (u: number) => at(u * D);
  const cardSize = (u: number) => r * (1 - 0.08 * outAmount(u));
  const cardRot = (u: number) => rotAt(u * D);
  const turn = (u: number) => turnAt(u * D);
  const gloss = (u: number) => -1.35 + 2.7 * ease.inOut(clamp01(u));

  // ---- The print itself: front face and plain back face share the part name "photo".
  const card = { name: 'photo', dur: D, pos: cardPos, size: cardSize, rot: cardRot, alpha: outFade, glow: 0 };
  fx.shape(photoPrint, {
    ...card, color: 'core', color2: 'primary', color3: 'accent',
    p: { turn, back: 0, bend: curl, gloss },
  });
  fx.shape(photoPrint, {
    ...card, color: 'core', color2: 'secondary', color3: 'primary',
    p: { turn, back: 1, bend: curl, gloss },
  });

  // ---- Two thin air wisps stream up beside the lifting print.
  for (const side of [-1, 1]) {
    const path = (s: number, _u: number): [number, number] => {
      const x = driftAmt * Math.pow(s, 1.25) + side * size * (0.92 + 0.22 * s + 0.16 * Math.sin(s * Math.PI * 1.6 + (side > 0 ? 0.3 : 1.2)));
      const y = riseAmt * s + size * 0.18 * Math.sin(s * Math.PI * 2.2 + (side > 0 ? 0.4 : 1.5)) * (1 - 0.2 * s);
      return [x, y];
    };
    const head = (u: number) => {
      const liftP = lift(u * D);
      const swell = Math.sin(Math.PI * clamp01((u - 0.02) / 0.9));
      return clamp01(liftP + 0.07 * swell);
    };
    fx.ribbon({
      name: 'breeze', dur: D, path, head,
      tail: (u: number) => {
        const h = head(u);
        const gap = 0.55 * Math.sin(Math.PI * clamp01((u - 0.01) / 0.86));
        return Math.max(0, h - gap);
      },
      width: (u: number) => 0.13 * r * Math.sin(Math.PI * clamp01((u - 0.015) / 0.9)),
      taper: (s: number) => 0.15 + 0.85 * s,
      color: side < 0 ? ['secondary', 'primary', 'accent'] : ['primary', 'accent', 'core'],
      glow: 0.7, segments: 20,
    });
  }

  // ---- Small paper flecks and dust peeled off as the print comes free, drifting up on their own buoyancy.
  fx.sprites({
    name: 'motes', sprite: 'shard', at: 0.05, emit: 0.55, count: Math.max(1, Math.round(motes * fx.intensity)),
    from: { shape: 'box', w: r * 1.55, h: r * 1.0, at: [0, 0.02] },
    dir: Math.PI / 2, spread: 2.1,
    speed: [0.16 * (calm ? 0.55 : 1), 0.55 * (calm ? 0.55 : 1)],
    gravity: calm ? -0.3 : -0.7, drag: 0.65,
    life: [0.72, 1.22],
    size: [0.045 * k, 0.085 * k],
    aspect: [1, 1.25],
    sizeOver: fall(0.42),
    alphaOver: fade(0.12, 0.52),
    rot: [-0.7, 0.7], spin: [-1.1, 1.1],
    color: ['core', 'accent', 'secondary'], glow: 0.85,
  });

  // ---- A four-point glint where the turning paper edge catches the light, and a smaller one as it peels free.
  const glintSize = r * (calm ? 0.4 : 0.8);
  fx.shape(burst, {
    name: 'glint', at: tGlint, dur: 0.42, pos: at(tGlint),
    size: (u: number) => glintSize * Math.sin(Math.PI * Math.pow(u, 0.55)),
    rot: (u: number) => rotAt(tGlint) + u * 0.9,
    color: 'accent', color2: 'core',
    p: { radius: 0.9, spikes: 4, sharp: 2.4, inner: 0.09, jitter: 0 },
    glow: 0.9,
  });
  const earlyT = 0.16;
  const p0 = at(earlyT);
  const cr = rotAt(earlyT);
  const ch = 0.8 * r;
  const earlyPos: [number, number] = [
    p0[0] + ch * (Math.cos(cr) - Math.sin(cr)),
    p0[1] + ch * (Math.sin(cr) + Math.cos(cr)),
  ];
  fx.shape(burst, {
    name: 'glint', at: earlyT, dur: 0.3, pos: earlyPos,
    size: (u: number) => glintSize * 0.55 * Math.sin(Math.PI * Math.pow(u, 0.5)),
    rot: (u: number) => cr + u * 0.8,
    color: 'accent', color2: 'core',
    p: { radius: 0.9, spikes: 4, sharp: 2.6, inner: 0.09, jitter: 0 },
    glow: 0.9,
  });

  fx.sound('whoosh', { at: 0.06, volume: 0.5, pitch: calm ? 1.1 : 1.25 });
  fx.sound('whoosh', { at: flipStart, volume: 0.32, pitch: 1.6 });
  fx.sound('sparkle', { at: tGlint, volume: 0.34, pitch: 1.35 });
  fx.signal('flipped', flipStart + flipDur);
}

export default defineEffect({
  id: 'ambient.loose-photo-flip',
  title: 'Loose photo floats free and flips',
  category: 'ambient',
  use: 'Play at a pinned photograph when it comes loose and floats away, turning over to show its plain back.',
  find: {
    en: ['photo floats free and flips', 'loose photograph lifts off', 'floating photo print flip', 'photo turns over in the air', 'print drifts up and flips'],
    zh: ['照片飘起翻转', '相片浮起翻面', '照片脱落飘走', '相纸翻面', '漂浮的照片'],
  },
  events: ['pickup.item', 'ui.select'],
  timing: 'once',
  duration: 2.3,
  extent: 1.6,
  extentMax: 2.3,
  center: [0.25, 0.72],
  kind: 'debris',
  objects: ['photo'],
  elemental: true,
  params: {
    size: { default: 0.72, min: 0.5, max: 0.85, about: 'Half-size of the loose photographic print.' },
    rise: { default: 1.15, min: 0.6, max: 1.8, about: 'How high the print floats above where it was pinned.' },
    drift: { default: 0.42, min: 0.1, max: 0.9, about: 'How far sideways the print drifts as it floats.' },
    flips: { default: 1, min: 1, max: 3, about: 'Number of half turns it makes, rounded to a whole (1 shows its plain back).' },
    flipAt: { default: 0.27, min: 0.1, max: 0.4, about: 'When in the run the flip begins, as a share of its length.' },
    flipTime: { default: 0.7, min: 0.4, max: 0.9, about: 'Seconds the print takes to turn over.' },
    curl: { default: 0.5, min: 0, max: 1, about: 'How much the paper bows and curls; 0 leaves the print perfectly flat.' },
    tilt: { default: 0.24, min: 0.05, max: 0.5, about: 'How far the print tips in the plane as it floats.' },
    motes: { default: 18, min: 6, max: 30, about: 'Number of paper flecks and dust motes peeled off as the print lifts.' },
  },
  variants: {
    snapshot: {
      about: 'A small quick print lifts a short way and flips over in a beat with only a few dust motes.',
      speed: 1.35,
      params: { size: 0.55, rise: 0.75, drift: 0.3, flipTime: 0.42, flipAt: 0.2, curl: 0.2, motes: 6 },
      parts: { breeze: { off: true } },
    },
    doubleTake: {
      about: 'A larger print makes a full slow turn, showing its plain back before its picture again high in the air.',
      speed: 0.9,
      params: { flips: 2, size: 0.78, rise: 1.5, drift: 0.5, flipTime: 0.9, flipAt: 0.3, curl: 0.65, tilt: 0.34, motes: 22 },
    },
    longDrift: {
      about: 'A sepia print sails far to the side and curls as it turns, trailing a thick cloud of dust.',
      colors: ['#d79a4e', '#5b3a22', '#fff0cc'],
      speed: 0.85,
      params: { size: 0.82, rise: 1.75, drift: 0.85, flipTime: 0.88, flipAt: 0.38, curl: 0.85, tilt: 0.42, motes: 28 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
