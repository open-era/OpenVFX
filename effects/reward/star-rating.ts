import { bump, defineEffect, ease, fade, fall, keys, ramp } from '../../core/index.ts';
import type { Fx, Role, Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { starBadge } from '../../shapes/star-badge.ts';

type Param = 'stars' | 'spacing' | 'starSize' | 'step' | 'arch' | 'sparkles' | 'plump' | 'slam';

const DURATION = 1.6;
const FIRST_SLAM = 0.15;
const APPROACH = 0.095;
const CLOSE_START = 1.32;
const CLOSE_END = 1.52;
const RING_ROOM = 1.2;

/**
 * Shared builder for full and reduced-motion (`calm`) plays.
 * Draw order is layered cleanly in four passes:
 *   1. Empty star outline slots (unearned slots remain dim outlines through the whole sequence).
 *   2. Celebratory starbursts, soft golden glows and expanding impact rings strictly BEHIND the stars.
 *   3. Earned bevelled gold stars slamming in one by one with squash-and-bounce and sweeping gleam.
 *   4. Twinkling flare sparkles and golden flecks bursting outward from each star rim under real gravity.
 */
function make(fx: Fx<Param>, calm: boolean): void {
  const earned = Math.max(0, Math.min(3, Math.round(fx.p.stars)));
  const spacing = fx.p.spacing;
  const baseR = fx.p.starSize * Math.sqrt(fx.intensity);
  const step = fx.p.step;
  const arch = fx.p.arch;
  const plump = fx.p.plump;
  const slam = fx.p.slam;
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const sparklePaint: readonly Role[] = ['accent', 'accent', 'core'];
  const fleckPaint: readonly Role[] = ['accent', 'core', 'gold'];
  // Quad half-size matches starBadge's inner radius (0.72) so baseR is the visible star radius.
  const baseQuad = baseR / 0.72;

  const slamAt = (i: number): number => FIRST_SLAM + i * step;
  const basePos = (i: number): Vec2 => [(i - 1) * spacing, i === 1 ? arch : 0];
  // Last earned star finishes noticeably bigger and louder.
  const finalScale = (i: number): number => (i === earned - 1 ? (earned === 3 ? 1.2 : 1.12) : 1);

  // Subtle seed-varied jolt directions for each slam so consecutive plays feel alive.
  const joltSigns = [fx.rand.sign(), fx.rand.sign(), fx.rand.sign()];
  const rowJolt = (age: number): Vec2 => {
    if (calm || earned <= 0) return [0, 0];
    let jx = 0;
    let jy = 0;
    for (let j = 0; j < earned; j += 1) {
      const dt = age - slamAt(j);
      if (dt >= 0 && dt < 0.18) {
        const amp = (j === earned - 1 ? 0.085 : 0.05) * slam * Math.exp(-dt * 24);
        jx += Math.sin(dt * 72) * amp * (joltSigns[j] ?? 1);
        jy -= Math.cos(dt * 54) * amp * 0.9;
      }
    }
    return [jx, jy];
  };

  // Global clean close curve over absolute age: holds solid until CLOSE_START, then shrinks to 0 by CLOSE_END.
  const closeAt = (age: number): number => {
    if (age <= CLOSE_START) return 1;
    if (age >= CLOSE_END) return 0;
    return 1 - ease.in((age - CLOSE_START) / (CLOSE_END - CLOSE_START));
  };

  // ---- Pass 1: Three empty star outlines sitting in a row (visible from frame 1) ----
  for (let i = 0; i < 3; i += 1) {
    const isEarned = i < earned;
    const hit = slamAt(i);
    const slotDur = isEarned ? hit + 0.02 : CLOSE_END;
    const [bx, by] = basePos(i);
    const slotQuad = baseQuad * (isEarned ? finalScale(i) : 1);

    fx.shape(starBadge, {
      name: 'slots', dur: slotDur,
      pos: (u) => {
        const age = u * slotDur;
        const [jx, jy] = rowJolt(age);
        return [bx + jx, by + jy];
      },
      size: slotQuad,
      color: 'gold', color2: 'accent', color3: 'secondary', glow: 0.42,
      alpha: flat
        ? 1
        : isEarned
          ? keys([0, 0.65], [0.06, 0.85], [0.92, 0.85], [1, 0])
          : (u) => {
            const age = u * slotDur;
            const intro = 0.65 + 0.35 * Math.min(1, age / 0.08);
            return 0.88 * intro * closeAt(age);
          },
      p: {
        radius: 0.72,
        inner: plump,
        fill: 0,
        outline: 0.13 * Math.sqrt(fx.look.chunk),
        slotFill: flat ? 0 : 0.22,
        gleam: 0,
        shrink: (u) => {
          const age = u * slotDur;
          const intro = 0.65 + 0.35 * ease.outBack(Math.min(1, age / 0.1));
          return isEarned ? Math.min(1.06, intro) : Math.min(1.06, intro) * closeAt(age);
        },
      },
    });
  }

  // ---- Pass 2: Celebratory glows, starbursts and expanding impact rings BEHIND all three stars ----
  for (let i = 0; i < earned; i += 1) {
    const hit = slamAt(i);
    const isLast = i === earned - 1;
    const [bx, by] = basePos(i);
    const starQuad = baseQuad * finalScale(i);
    const burstScale = isLast ? 1.2 : 0.95;

    if (soft) {
      fx.shape(glow, {
        name: 'burst', at: hit, dur: isLast ? 0.48 : 0.32, pos: [bx, by],
        size: ramp(starQuad * 0.85 * burstScale, starQuad * 1.32 * burstScale, ease.outCubic),
        color: 'accent', color2: 'gold', glow: 1,
        alpha: keys([0, 0], [0.1, isLast ? 0.85 : 0.6], [1, 0]),
        p: { radius: 0.88, power: 1.75 },
      });
    }
    if (!calm) {
      fx.shape(burst, {
        name: 'burst', at: hit, dur: isLast ? 0.28 : 0.21, pos: [bx, by],
        size: flat
          ? keys([0, starQuad * 0.78 * burstScale], [0.44, starQuad * 1.24 * burstScale], [1, 0])
          : ramp(starQuad * 0.78 * burstScale, starQuad * 1.24 * burstScale, ease.outExpo),
        rot: fx.rand.angle(), color: 'accent', color2: 'core', glow: 0.92,
        alpha: flat ? 1 : fall(0.35),
        p: {
          radius: ramp(0.88, flat ? 0.2 : 0.68, ease.in),
          spikes: isLast ? 10 : 8, sharp: 2.0, inner: ramp(0.4, 0.15), jitter: 0.45,
        },
      });
    }

    // Impact ring: solidRing thins cleanly to 0 in toon/pixel without black ink wireframes or scattered dots.
    if (flat) {
      fx.shape(solidRing, {
        name: 'rings', at: hit, dur: isLast ? 0.34 : 0.26, pos: [bx, by],
        size: starQuad * 1.28 * burstScale, color: 'accent', color2: 'core', glow: 0,
        p: {
          radius: ramp(0.28, 0.86, ease.outCubic),
          width: ramp(0.24, 0),
        },
      });
    } else {
      fx.shape(ring, {
        name: 'rings', at: hit, dur: isLast ? 0.36 : 0.28, pos: [bx, by],
        size: starQuad * 1.28 * burstScale * RING_ROOM,
        color: 'accent', color2: 'core', glow: 0.88, alpha: fall(0.22, ease.out),
        p: {
          radius: ramp(0.22 / RING_ROOM, 0.88 / RING_ROOM, ease.outCubic),
          width: ramp(0.18 / RING_ROOM, 0.024 / RING_ROOM, ease.out),
          bloom: 0.75,
        },
      });
    }
  }

  // ---- Pass 3: Earned bevelled gold stars slamming in on top of slots and rings ----
  for (let i = 0; i < earned; i += 1) {
    const hit = slamAt(i);
    const isLast = i === earned - 1;
    const [bx, by] = basePos(i);
    const starQuad = baseQuad * finalScale(i);
    const startAt = calm ? hit : Math.max(0.01, hit - APPROACH);
    const starDur = Math.max(0.25, CLOSE_END - startAt);
    const dropDur = hit - startAt;

    const starScaleXY = (u: number): [number, number] => {
      const age = startAt + u * starDur;
      const cl = closeAt(age);
      if (calm) {
        const grow = ease.outCubic(Math.min(1, (age - startAt) / 0.14));
        const s = starQuad * (0.45 + 0.55 * grow) * cl;
        return [s, s];
      }
      if (age < hit && dropDur > 1e-4) {
        const f = (age - startAt) / dropDur;
        const dropScale = 1 + (0.58 * slam * (isLast ? 1.15 : 1)) * (1 - ease.in(f));
        return [starQuad * dropScale, starQuad * dropScale];
      }
      const dt = Math.max(0, age - hit);
      const decay = Math.exp(-dt * 14);
      const squash = decay * Math.cos(dt * 34) * 0.22 * slam * (isLast ? 1.15 : 1);
      return [starQuad * (1 + squash) * cl, starQuad * (1 - squash * 0.92) * cl];
    };

    const tiltSign = i === 0 ? -1 : i === 2 ? 1 : fx.rand.sign();
    fx.shape(starBadge, {
      name: 'stars', at: startAt, dur: starDur,
      pos: (u) => {
        const age = startAt + u * starDur;
        const [jx, jy] = rowJolt(age);
        if (!calm && age < hit && dropDur > 1e-4) {
          const f = (age - startAt) / dropDur;
          const dropY = 0.28 * baseR * slam * (1 - ease.in(f));
          return [bx + jx, by + jy + dropY];
        }
        return [bx + jx, by + jy];
      },
      size: [(u) => starScaleXY(u)[0], (u) => starScaleXY(u)[1]],
      rot: calm
        ? 0
        : (u) => {
          const age = startAt + u * starDur;
          if (age < hit && dropDur > 1e-4) {
            return tiltSign * 0.22 * slam * (1 - ease.in((age - startAt) / dropDur));
          }
          const dt = Math.max(0, age - hit);
          return -tiltSign * 0.09 * slam * Math.exp(-dt * 16) * Math.sin(dt * 30);
        },
      color: 'gold', color2: 'core', color3: 'secondary', glow: 0.72,
      alpha: flat
        ? 1
        : (u) => {
          const age = startAt + u * starDur;
          const fadeIn = Math.min(1, (age - startAt) / 0.045);
          return fadeIn * (age > CLOSE_START ? closeAt(age) : 1);
        },
      p: {
        radius: 0.72,
        inner: plump,
        fill: 1,
        outline: 0.08,
        slotFill: 0,
        gleam: (u) => {
          const dt = startAt + u * starDur - hit - 0.06;
          return dt <= 0 || dt >= 0.28 ? 0 : dt / 0.28;
        },
        shrink: 1,
      },
    });
  }

  // ---- Pass 4: Twinkling sparkles, flecks, lighting, feel & chimes per earned star ----
  for (let i = 0; i < earned; i += 1) {
    const hit = slamAt(i);
    const isLast = i === earned - 1;
    const [bx, by] = basePos(i);
    const boost = finalScale(i);
    const burstScale = isLast ? 1.38 : 1.0;

    if (fx.p.sparkles >= 1) {
      const sparkCount = Math.round(fx.p.sparkles * (isLast ? 1.45 : 0.9) * n);
      const maxLife = Math.max(0.24, Math.min(0.46, CLOSE_END - hit - 0.04));
      // 4-point twinkling flare sparkles popping radially from outside the star rim, arcing under real gravity.
      fx.sprites({
        name: 'sparkles', sprite: 'flare', at: hit, count: sparkCount, emit: 0.03,
        life: [maxLife * 0.62, maxLife], from: { shape: 'ring', r: baseR * 0.62 * boost, at: [bx, by] },
        depthOffset: (p) => (p.r[3] - 0.5) * baseR * 1.4 * (0.25 + 0.75 * p.u),
        speed: calm ? [0.8 * baseR, 1.8 * baseR] : [2.1 * baseR * burstScale, 4.1 * baseR * burstScale],
        drag: 3.4, gravity: (calm ? 1.6 : 4.2) * baseR,
        size: [0.11 * baseR, 0.2 * baseR], sizeOver: bump(0.24),
        rot: [0, 1.57], spin: [-4, 4], alphaOver: flat ? () => 1 : fade(0.06, 0.42),
        color: sparklePaint, glow: 0.95,
      });

      const fleckCount = Math.round(fx.p.sparkles * (isLast ? 0.6 : 0.32) * n);
      if (fleckCount > 0) {
        fx.sprites({
          name: 'sparkles', sprite: 'spark', at: hit, count: fleckCount, emit: 0.025,
          life: [maxLife * 0.5, maxLife * 0.82], from: { shape: 'ring', r: baseR * 0.58 * boost, at: [bx, by] },
          depthOffset: (p) => (p.r[3] - 0.5) * baseR * 1.4 * (0.25 + 0.75 * p.u),
          speed: calm ? [1.0 * baseR, 2.0 * baseR] : [2.5 * baseR * burstScale, 4.8 * baseR * burstScale],
          drag: 4.0, gravity: (calm ? 2.2 : 5.5) * baseR,
          size: [0.048 * baseR, 0.08 * baseR], aspect: [2.2, 3.6], sizeOver: fall(0.35),
          alphaOver: flat ? () => 1 : fall(0.48), color: fleckPaint, glow: 1,
        });
      }
    }

    fx.light({
      name: 'burst', at: hit, dur: isLast ? 0.45 : 0.28, pos: [bx, by], color: 'gold',
      radius: 3.2 * baseR * burstScale,
      intensity: keys([0, 0], [0.12, isLast ? 2.1 : 1.3], [1, 0]),
    });
    if (!calm) {
      fx.feel({
        at: hit,
        shake: (isLast ? 0.18 : 0.09) * slam,
        zoom: isLast ? 0.03 * slam : 0.012 * slam,
        hitstop: isLast ? 35 : 0,
      });
    }
    const pitch = 0.86 + i * 0.2 + (isLast && earned === 3 ? 0.1 : 0);
    fx.sound('coin', { at: hit, pitch, volume: isLast ? 1 : 0.72 + i * 0.1 });
    fx.sound('pop', { at: hit, pitch: 0.82 + i * 0.12, volume: isLast ? 0.6 : 0.42 });
    if (isLast) fx.sound('sparkle', { at: hit + 0.03, pitch: 1.12, volume: 0.85 });
  }

  if (earned === 0) {
    fx.sound('pop', { at: 0.04, pitch: 0.55, volume: 0.35 });
  }
}

export default defineEffect({
  id: 'reward.star-rating',
  title: 'Star rating',
  category: 'reward',
  kind: 'hud',
  objects: ['slots', 'stars'],
  use: 'A results screen awards zero to three stars in a row: empty outlines appear and each earned star slams in with a gold fill, ring, sparkles and row jolt. Play it centred on the results banner.',
  find: {
    en: ['star rating', 'three stars', 'level clear stars', 'rating stars', 'results stars', 'stage clear', 'rank stars', 'score stars'],
    zh: ['星级评价', '三星通关', '星星评分', '通关星级', '关卡评分'],
  },
  events: ['level.complete'],
  timing: 'once',
  duration: DURATION,
  extent: 3.4,
  // Holds spacing 2.1, starSize 0.92 and slam 1.6 together.
  extentMax: 5.5,
  center: [0, 0.12],
  params: {
    stars: { default: 3, min: 0, max: 3, about: 'Number of stars earned (0 to 3), rounded to a whole number; unearned stars remain as dim outlines.' },
    spacing: { default: 1.52, min: 0.98, max: 2.1, about: 'Horizontal distance between adjacent star centres, in units.' },
    starSize: { default: 0.7, min: 0.42, max: 0.92, about: 'Radius of each star badge in units; the last earned star finishes larger.' },
    step: { default: 0.35, min: 0.18, max: 0.42, about: 'Seconds between consecutive star slams.' },
    arch: { default: 0.2, min: -0.35, max: 0.55, about: 'Vertical lift of the middle star relative to the outer stars in units; 0 lays them in a flat row.' },
    sparkles: { default: 12, min: 0, max: 26, about: 'Number of twinkling sparkles and glinting flecks bursting from each star when it slams in (0 for none).' },
    plump: { default: 0.46, min: 0.34, max: 0.58, about: 'Star inner valley ratio: 0.34 is a sharp pointed star, 0.58 a plump cartoon star.' },
    slam: { default: 1, min: 0.25, max: 1.6, about: 'Strength of the slam-down scale, squash-and-bounce and row shake on each earned star.' },
  },
  variants: {
    perfect: {
      about: 'A dazzling three-star clear: big golden stars in a proud high arch with generous sparkles and a bold finale.',
      shake: 1.35,
      params: { stars: 3, starSize: 0.82, arch: 0.42, sparkles: 22, slam: 1.4 },
    },
    twoStar: {
      about: 'A two-star clear: the first two stars slam in bright gold while the third remains a dim empty outline.',
      params: { stars: 2, step: 0.35, sparkles: 14 },
    },
    ruby: {
      about: 'Precious crimson-pink gem stars: sharp-pointed ruby badges slamming swiftly in a flat row with diamond sparkles.',
      colors: ['#ff3d77', '#8c103b', '#ffd6e5'],
      shapes: { flare: 'diamond' },
      params: { stars: 3, plump: 0.35, arch: 0, step: 0.24, sparkles: 18 },
    },
    arcade: {
      about: 'Chunky retro arcade stars: plump cartoon stars slamming fast and tight with an exaggerated bouncy squash.',
      colors: ['#ffe135', '#ff7b00', '#fff9c4'],
      params: { stars: 3, plump: 0.56, step: 0.21, slam: 1.55, spacing: 1.32 },
    },
    failed: {
      about: 'Zero stars earned: three clear slate-blue outlines appear in a flat row with no slams, sparkles or burst.',
      colors: ['#6b8ec4', '#2c4268', '#c8dcff'],
      params: { stars: 0, starSize: 0.78, arch: 0, sparkles: 0 },
      parts: { burst: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
