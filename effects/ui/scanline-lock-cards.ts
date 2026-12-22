import { defineEffect, clamp01 } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { cardRow, lockRow, scanBeam } from '../../shapes/scanline-lock-cards.ts';

const D = 1.9;
const EXIT_START = 1.6;
const EXIT_DUR = 0.28;

type Control =
  | 'count' | 'cardWidth' | 'cardHeight' | 'gap' | 'stripes'
  | 'beamWidth' | 'trail' | 'sweepTime' | 'lockSize' | 'glintCount';

function cardsRow(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { count, cardWidth, cardHeight, gap, stripes, beamWidth, trail, sweepTime, lockSize, glintCount } =
      fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const n = Math.max(3, Math.min(7, Math.round(count)));
    const w = cardWidth * k;
    const h = cardHeight * k;
    const g = gap * k;
    const pitch = w + g;
    const rowHalf = (n * w + (n - 1) * g) / 2;
    const lockK = lockSize * k;
    const beamK = beamWidth * k;
    const coreK = beamK * 0.5;
    const haloK = beamK * 1.6 + 0.10 * k;
    const trailK = trail * k;
    const xStart = -(rowHalf + coreK + 0.04 * k);
    const xEnd = rowHalf + coreK + 0.04 * k;
    const t0 = calm ? 0.42 : 0.12;
    const sweep = calm ? 0 : sweepTime;

    // One quad for the row of cards, kept wide enough for the pop overshoot and tilt so its border stays empty.
    const cardHalfW = rowHalf * 1.05 + w * 0.15 + 0.08 * k;
    const cardHalfH = h * 0.58 + 0.06 * k;
    const lockHalfW = rowHalf * 1.05 + lockK * 1.12 + 0.06 * k + 0.03;
    const lockHalfH = lockK * 1.12 + 0.05 * k + 0.022;
    const exitAlpha = (u: number) => 1 - clamp01((u * D - EXIT_START) / EXIT_DUR);
    const exitShrink = (u: number) => {
      const x = clamp01((u * D - EXIT_START) / (EXIT_DUR * 0.55));
      return (1 - x) * (1 - x);
    };

    // Upright row of thick cards with proud padlock badges and a hovering scanline beam.
    for (const z of [-0.1, -0.05, 0]) {
      fx.shape(cardRow, {
        name: 'cards', dur: D,
        pos: [0, 0, z], facing: 'upright',
        size: [cardHalfW, cardHalfH],
        alpha: exitAlpha,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: z === 0 ? 0.12 : 0,
        p: {
          count: n, pitch, w, h, halfW: cardHalfW, halfH: cardHalfH,
          t0, sweep, xs: xStart, xe: xEnd, stagger: calm ? 0 : 0.012,
          fade: exitShrink, stripes, weight: 0.2,
        },
      });
    }

    const beamStart = 0.10;
    const beamLead = 0.02;
    const beamDur = beamLead + sweepTime + 0.16;
    const beamHalfW = Math.max(trailK, coreK + haloK) + 0.08 * k;
    const beamHalfH = h * 0.58 + 0.08 * k;
    const beamX = (u: number) => {
      if (calm) return 0;
      const local = u * beamDur;
      const prog = clamp01((local - beamLead) / Math.max(sweepTime, 1e-3));
      return xStart + (xEnd - xStart) * prog;
    };
    const beamTrail = (u: number) => {
      if (calm) return Math.min(trailK, rowHalf + 0.05 * k);
      return Math.min(trailK, Math.max(0, beamX(u) + rowHalf + 0.05 * k));
    };
    const beamAlpha = (u: number) => {
      if (calm) {
        const t = beamStart + u * (D - beamStart);
        return Math.min(1, clamp01((t - beamStart) / 0.16)) * clamp01((D - t) / (D - EXIT_START));
      }
      const local = u * beamDur;
      return Math.min(1, clamp01(local / 0.06)) * clamp01((beamDur - local) / 0.12);
    };

    fx.shape(scanBeam, {
      name: 'scanline', at: beamStart, dur: calm ? D - beamStart : beamDur,
      pos: (u: number): [number, number, number] => [beamX(u), 0, 0.09],
      facing: 'upright',
      size: [beamHalfW, beamHalfH],
      alpha: beamAlpha,
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.7,
      p: { core: coreK, trail: beamTrail, halo: haloK, halfW: beamHalfW },
    });

    fx.shape(lockRow, {
      name: 'locks', dur: D,
      pos: [0, 0, 0.05], facing: 'upright',
      size: [lockHalfW, lockHalfH],
      alpha: exitAlpha,
      color: 'core', color2: 'accent', color3: 'primary', glow: 0.45,
      p: {
        count: n, pitch, t0, sweep, xs: xStart, xe: xEnd, lockK,
        halfW: lockHalfW, halfH: lockHalfH, fade: exitShrink,
      },
    });

    let lastLock = t0;
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * pitch;
      const lockT = calm ? t0 : t0 + sweep * ((x - xStart) / (xEnd - xStart));
      if (lockT > lastLock) lastLock = lockT;
      fx.sprites({
        name: 'glints', sprite: 'spark', at: lockT, dur: 0.52,
        count: Math.max(1, Math.round(glintCount * fx.intensity)),
        life: [0.22, 0.42],
        from: { shape: 'point', at: [x, 0] },
        depthOffset: 0.08,
        speed: [0.8, 2.0], drag: 3.2,
        size: [0.05, 0.095], aspect: [1.8, 3.1], rot: 'velocity',
        color: ['core', 'accent', 'primary'],
        alphaOver: (u: number) => 1 - u * u,
        glow: 0.75,
      });
    }

    fx.signal('locked', lastLock);
    fx.sound('sweep', { at: beamStart, volume: 0.26 });
    for (let i = 0; i < n; i++) {
      const x = (i - (n - 1) / 2) * pitch;
      const lockT = calm ? t0 : t0 + sweep * ((x - xStart) / (xEnd - xStart));
      fx.sound('click', { at: lockT, pitch: 0.92 + 0.06 * i, volume: 0.16 });
    }
    fx.sound('chime', { at: lastLock, pitch: 1.15, volume: 0.18 });
  };
}

export default defineEffect({
  id: 'ui.scanline-lock-cards',
  title: 'Scanline lock cards',
  category: 'ui',
  use: 'Play across a row of cards when a sweeping scanline passes over each striped card and stamps it locked in turn.',
  find: {
    en: ['scanline sweeping striped locked cards', 'scan line locking a row of cards', 'striped card row lock scan', 'card lock scanner sweep', 'holographic striped cards locked'],
    zh: ['扫描线扫过条纹锁定卡片', '条纹卡片锁定扫描', '扫描锁定卡片', '横向卡片扫描锁定'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once',
  duration: D,
  extent: 2.95,
  extentMax: 5.55,
  kind: 'sweep',
  objects: ['cards'],
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Cards in the row.' },
    cardWidth: { default: 0.76, min: 0.56, max: 0.98, about: 'Width of each card in units.' },
    cardHeight: { default: 1.08, min: 0.8, max: 1.38, about: 'Height of each card in units.' },
    gap: { default: 0.24, min: 0.1, max: 0.42, about: 'Space between neighbouring cards in units.' },
    stripes: { default: 4, min: 2, max: 7, about: 'Number of diagonal stripe bands across each card.' },
    beamWidth: { default: 0.14, min: 0.07, max: 0.26, about: 'Width of the scanline core in units.' },
    trail: { default: 0.7, min: 0.2, max: 1.5, about: 'Length of the fading wake behind the scanline in units.' },
    sweepTime: { default: 0.9, min: 0.55, max: 1.15, about: 'Seconds the scanline takes to cross the row.' },
    lockSize: { default: 0.235, min: 0.17, max: 0.3, about: 'Half-size of the padlock badge in units.' },
    glintCount: { default: 8, min: 3, max: 16, about: 'Sparks thrown off each card as it locks.' },
  },
  variants: {
    vault: { about: 'A slow gold treasury sweep over four broad cards that clink shut.', colors: ['#ffc23d', '#b86a12', '#fff3b0', '#fffbe8'], params: { count: 4, cardWidth: 0.9, cardHeight: 1.2, gap: 0.3, sweepTime: 1.1, stripes: 4, trail: 1, lockSize: 0.27, glintCount: 12 } },
    quick: { about: 'A fast compact mint scan that snaps three narrow cards locked in half a second.', colors: ['#3cf0d0', '#0e8f98', '#c8fff2', '#f4fffb'], params: { count: 3, cardWidth: 0.6, cardHeight: 0.9, gap: 0.16, sweepTime: 0.55, beamWidth: 0.09, trail: 0.35, lockSize: 0.19, glintCount: 4, stripes: 6 } },
    hazard: { about: 'A broad hazard-striped row locked by a hot red scan with a long wake and many sparks.', colors: ['#ff4433', '#8a150f', '#ffb03a', '#fff0d8'], params: { count: 6, cardWidth: 0.82, gap: 0.18, stripes: 2.5, beamWidth: 0.22, trail: 1.4, sweepTime: 0.8, lockSize: 0.25, glintCount: 16 } },
    quiet: { about: 'A calm violet row with no spark bursts, only the scan and padlocks.', colors: ['#b47cff', '#5b2ea8', '#ffd6a1', '#fff5ee'], params: { sweepTime: 1.1, trail: 0.45, glintCount: 3 }, parts: { glints: { off: true } } },
  },
  build: cardsRow(false),
  reduced: cardsRow(true),
});
