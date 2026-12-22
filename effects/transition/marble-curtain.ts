import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { marbleCurtain, marbleOrb, marbleSparkles } from '../../shapes/marble-curtain.ts';

type Param = 'roll' | 'hold' | 'closing' | 'folds' | 'trim' | 'marbleSize' | 'sparkle' | 'tilt';

const EXTENT = 4;
// Share of the transition by which the opening has finished and the screen is clear, leaving a short clean tail so
// every theme's exact last moment draws nothing.
const CLEAR = 0.96;
const START_X = -2.8;
const HIT_X = 0;
const HIT_Y = -0.12;

function make(fx: Fx<Param>, calm: boolean): void {
  const { roll, hold, closing, folds, trim, marbleSize, sparkle, tilt } = fx.p;
  const uHit = roll;
  const span = Math.max(0.2, CLEAR - uHit);
  const moving = span * (1 - hold);
  const closeDur = Math.max(0.06, moving * closing);
  const openDur = Math.max(0.06, moving * (1 - closing));
  const uCloseEnd = uHit + closeDur;
  const uOpenStart = uCloseEnd + span * hold;
  const uOpenEnd = Math.min(CLEAR, uOpenStart + openDur);
  // The burst rides the whole closing sweep, so the glow at the trigger point holds until the panels cover it.
  const burstDur = Math.max(0.08, closeDur);
  const calmK = calm ? 0.25 : 1;

  /** How open the centre gap is: 1 clear, 0 fully covered. */
  const gap = (u: number): number => {
    if (u <= uHit || u >= uOpenEnd) return 1;
    if (u < uCloseEnd) {
      const x = clamp01((u - uHit) / closeDur);
      return 1 - ease.in(x);
    }
    if (u <= uOpenStart) return 0;
    const x = clamp01((u - uOpenStart) / Math.max(1e-4, uOpenEnd - uOpenStart));
    return ease.out(x);
  };

  /** Drapery sway: a billow as the panels rush in, a small settle while shut and a swing as they part. */
  const sway = (u: number): number => {
    if (u <= uHit || u >= uOpenEnd) return 0;
    if (u < uCloseEnd) {
      const x = (u - uHit) / closeDur;
      return calmK * 0.85 * Math.sin(Math.PI * x);
    }
    if (u <= uOpenStart) {
      const h = (u - uCloseEnd) / Math.max(1e-4, uOpenStart - uCloseEnd);
      return calmK * 0.5 * Math.sin(Math.PI * h) * (1 - h);
    }
    const o = (u - uOpenStart) / Math.max(1e-4, uOpenEnd - uOpenStart);
    return -calmK * 0.8 * Math.sin(Math.PI * o);
  };

  /** Seam flare: gone while open, flaring in the last stretch of closing, dying out through the hold before opening. */
  const seamStrength = (u: number): number => {
    if (u <= uHit || u >= uOpenStart) return 0;
    if (u < uCloseEnd) {
      const x = (u - uHit) / closeDur;
      return ease.outCubic(clamp01((x - 0.88) / 0.12));
    }
    const h = (u - uCloseEnd) / Math.max(1e-4, uOpenStart - uCloseEnd);
    return (0.6 + 0.4 * Math.exp(-h * 4.5)) * (1 - clamp01((h - 0.8) / 0.2));
  };

  /** The marble's centre in screen fractions (uv x and y across -1..1). It starts off the left edge and bursts on the trigger. */
  const pos = (u: number): [number, number] => {
    if (u <= 0) return [START_X, -0.5];
    if (u < uHit) {
      const p = clamp01(u / uHit);
      const k = ease.out(p);
      const arc = 0.07 * Math.sin(Math.PI * p) * (1 - p * 0.3);
      return [START_X + (HIT_X - START_X) * k, -0.5 + (HIT_Y + 0.5) * k + arc];
    }
    return [START_X, -0.5];
  };
  const spin = (u: number): number => (pos(u)[0] - START_X) * (0.25 / Math.max(0.06, marbleSize)) * (calm ? 0.6 : 1);

  /** Unit heading of the marble, for the trail behind it. */
  const heading = (u: number): [number, number] => {
    if (!(u > 0 && u < uHit)) return [1, 0];
    const a = pos(Math.max(0, u - 0.008));
    const b = pos(Math.min(uHit, u + 0.008));
    const dx = b[0] - a[0];
    const dy = b[1] - a[1];
    const l = Math.hypot(dx, dy);
    return l > 1e-5 ? [dx / l, dy / l] : [1, 0];
  };

  /** Trail strength along the marble's approach: 0 at the exact start and as it reaches the trigger. */
  const trailAt = (u: number): number => {
    if (!(u > 0 && u < uHit)) return 0;
    return Math.min(1, (u / uHit) / 0.22);
  };
  /** Burst progress 0..1 and its brightness envelope, from the hit to the end of the closing sweep. */
  const burstProg = (u: number): number => clamp01((u - uHit) / burstDur);
  const burstVis = (u: number): number => {
    if (!(u > uHit && u < uHit + burstDur)) return 0;
    const b = clamp01((u - uHit) / burstDur);
    const out = 1 - clamp01((b - 0.88) / 0.12);
    return out;
  };

  const tw = calm ? 0 : 1;

  if (calm) {
    // Reduced motion: a calm dark fade to the curtain cover with the same timing and no moving marble or sparkles.
    const calmAlpha = (u: number): number => {
      if (u <= uHit || u >= uOpenEnd) return 0;
      if (u < uCloseEnd) return ease.smooth(clamp01((u - uHit) / closeDur));
      if (u <= uOpenStart) return 1;
      return 1 - ease.smooth(clamp01((u - uOpenStart) / Math.max(1e-4, uOpenEnd - uOpenStart)));
    };
    fx.post(marbleCurtain, {
      name: 'curtain', color: 'dark', color2: 'dark', color3: 'dark', anchored: true, alpha: calmAlpha,
      p: { gap: 0, folds, trim, sway: 0, tilt, px: fx.look.theme.pixel, seam: 0, seamW: 0 },
    });
  } else {
    // The marble rolls in first so the curtains cover it as they rush shut. Each bright layer is a marked flash so
    // the run-time limiter holds repeated plays and reduced motion leaves them out.
    fx.post(marbleOrb, {
      name: 'marble', color: 'primary', color2: 'secondary', color3: 'accent', anchored: true, flash: true,
      p: {
        mx: (u) => pos(u)[0], my: (u) => pos(u)[1], r: marbleSize, spin, glint: sparkle, tw,
      },
    });
    fx.post(marbleCurtain, {
      name: 'curtain', color: 'primary', color2: 'secondary', color3: 'accent', anchored: true, flash: true,
      p: {
        gap, folds, trim, sway, tilt, px: fx.look.theme.pixel,
        seam: seamStrength,
        seamW: 0.022 * fx.look.chunk * Math.sqrt(fx.intensity) * (0.7 + 0.3 * sparkle),
      },
    });
    fx.post(marbleSparkles, {
      name: 'sparkles', color: 'core', color2: 'accent', color3: 'primary', anchored: true, flash: true,
      p: {
        mx: (u) => pos(u)[0], my: (u) => pos(u)[1],
        dx: (u) => heading(u)[0], dy: (u) => heading(u)[1],
        trail: trailAt, burst: burstProg, burstVis, sparkle, r: marbleSize, tw,
        hx: HIT_X, hy: HIT_Y,
      },
    });
  }

  // A knock when the marble strikes the trigger and a soft bump when the two halves seat together.
  fx.feel({ at: fx.duration * uHit, shake: calm ? 0 : 0.12, zoom: calm ? 0 : 0.015 });
  fx.feel({ at: fx.duration * uCloseEnd, shake: calm ? 0 : 0.14, zoom: 0.02 });
  fx.signal('covered', fx.duration * ((uCloseEnd + uOpenStart) / 2));
  fx.sound('sparkle', { at: fx.duration * uHit, volume: 0.75, pitch: 1.1 });
  fx.sound('sweep', { at: fx.duration * uHit, volume: 0.7 });
  fx.sound('heavy', { at: fx.duration * uCloseEnd, volume: 0.45, pitch: 1.2 });
  fx.sound('sweep', { at: fx.duration * uOpenStart, pitch: 1.25, volume: 0.65 });
}

export default defineEffect({
  id: 'transition.marble-curtain',
  title: 'Marble curtain',
  category: 'transition',
  use: 'Change scene or finish a stage: a sparkling glass marble rolls in and strikes a trigger, setting two pleated curtains sweeping shut and then parting to reveal the new scene, signalling "covered" while they are shut.',
  find: {
    en: ['sparkling marble curtain wipe', 'marble transition', 'sparkling marble', 'curtain wipe', 'marble trigger', 'glass marble curtain', 'theatre curtain wipe', 'scene change'],
    zh: ['玻璃弹珠转场', '闪光弹珠拉幕', '弹珠触发幕布', '幕布转场', '场景切换', '舞台幕布'],
  },
  events: ['scene.change', 'level.complete', 'level.start'],
  timing: 'transition',
  duration: 1.5,
  extent: EXTENT,
  kind: 'transition',
  objects: [],
  params: {
    roll: { default: 0.22, min: 0.12, max: 0.28, about: 'Share of the transition the marble takes to cross the screen and strike the trigger; the curtains start sweeping when it lands.' },
    hold: { default: 0.3, min: 0.06, max: 0.42, about: 'Share of the wipe after the hit that the curtains stay shut in the middle; 0.06 gives a quick peek through, 0.42 a long blackout.' },
    closing: { default: 0.5, min: 0.3, max: 0.7, about: 'Share of the curtain travel spent closing rather than opening: low snaps shut and parts slowly, high sweeps closed slowly and opens briskly.' },
    folds: { default: 0.7, min: 0, max: 1, about: 'Depth of the vertical drapery pleats: 0 for sleek flat panels, 1 for deep gathered theatre curtains.' },
    trim: { default: 0.085, min: 0.03, max: 0.16, about: 'Width of the accent border strip along the inner edge of each panel; larger shows a bold trim and hem.' },
    marbleSize: { default: 0.24, min: 0.14, max: 0.32, about: 'Radius of the sparkling marble in half-screen-heights: 0.14 a small marble, 0.32 a big showy orb.' },
    sparkle: { default: 1, min: 0.2, max: 2, about: 'Size and brightness of the marble\'s glints, its trail and the impact burst; 0.2 for a faint shimmer, 2 for a dazzling spray.' },
    tilt: { default: 0, min: -0.3, max: 0.3, about: 'Diagonal slant of the parting line in radians: 0 is vertical, positive or negative angles the split.' },
  },
  variants: {
    theatre: {
      about: 'Classic crimson velvet curtains with gold trim and pelmet, deep pleats and a bigger, brighter marble.',
      colors: ['#8f1226', '#2e0610', '#ffd15c'],
      params: { folds: 1, trim: 0.09, marbleSize: 0.24, sparkle: 1.25 },
    },
    glass: {
      about: 'An icy glass look: pale blue flat panels with a fine white trim and a large dewy marble.',
      colors: ['#bfe9ff', '#2c5f8a', '#ffffff'],
      params: { folds: 0.12, trim: 0.035, closing: 0.6, hold: 0.18, marbleSize: 0.27, sparkle: 1.4 },
    },
    quick: {
      about: 'A brisk scene cut at nearly twice the speed, with a small marble and a brief hold.',
      speed: 1.7,
      params: { roll: 0.15, hold: 0.12, closing: 0.42, marbleSize: 0.2 },
    },
    grand: {
      about: 'A slow, grand stage change: deep pleats, wide trim, a big marble and a long covered hold.',
      speed: 0.8,
      params: { roll: 0.25, hold: 0.42, closing: 0.45, folds: 1, trim: 0.12, marbleSize: 0.3, sparkle: 1.6 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
