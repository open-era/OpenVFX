import { defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { beeBody, beeWings, trailDash } from '../../shapes/bee-flight.ts';

type Params =
  | 'beeSize'
  | 'wingSpan'
  | 'trailLength'
  | 'trailWidth'
  | 'flightSpan'
  | 'flightHeight'
  | 'bob'
  | 'dashes'
  | 'pollen';

/** Two seconds: a whole number of steps in both toon (30 at 15 fps) and pixel (24 at 12 fps) so the loop never stutters. */
const PERIOD = 2;
/** Seconds the bee and its fading trail take to finish cleanly after stop(). */
const RELEASE = 0.5;
/** Vertical lift of the flight centre so the path stays above the origin (y = 0) and any floor beneath it. */
const CENTER_Y = 1.45;

/** Shared builder for both normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const flatBoost = soft ? 1 : 1 + 0.15 * (fx.look.chunk - 1);

  const beeScale = fx.p.beeSize * (calm ? 0.98 : 1) * (soft ? 1 : 1 + 0.06 * (fx.look.chunk - 1));
  const wingScale = fx.p.wingSpan * beeScale;
  const trailLen = fx.p.trailLength * (calm ? 0.95 : 1);
  const trailW = fx.p.trailWidth * flatBoost;
  const spanX = fx.p.flightSpan * (calm ? 0.65 : 1);
  const spanY = fx.p.flightHeight * (calm ? 0.48 : 1);
  const bobAmp = calm ? 0 : fx.p.bob;
  const dashCount = Math.round(fx.p.dashes);
  const pollenRate = fx.p.pollen * fx.intensity * (calm ? 0.45 : 1);

  const omega = TAU / PERIOD;
  const phase = fx.rand.next() * TAU;
  const bobPhase = fx.rand.next() * TAU;
  const wingPhase = fx.rand.next() * TAU;
  // Whole wingbeat cycles per loop period so the motion wraps seamlessly.
  const wingCycles = calm ? 2 : 12;

  /** Analytical figure-8 meadow flight position at time t (seconds). */
  const pathAt = (t: number, roam: number): Vec2 => {
    const th = omega * t + phase;
    const bx = spanX * Math.sin(th) * roam;
    const by = (CENTER_Y + spanY * Math.sin(2 * th) + bobAmp * Math.sin(4 * omega * t + bobPhase)) * roam;
    return [bx, by];
  };

  /** Analytical flight velocity at time t (seconds), used for banking and dash tangent alignment. */
  const velAt = (t: number, roam: number): Vec2 => {
    if (roam <= 1e-4) return [1, 0];
    const th = omega * t + phase;
    const vx = spanX * omega * Math.cos(th) * roam;
    const vy = (2 * spanY * omega * Math.cos(2 * th) + 4 * bobAmp * omega * Math.cos(4 * omega * t + bobPhase)) * roam;
    return [vx, vy];
  };

  /** Offset from the bee's current position to where it was `lag` seconds earlier. */
  const wakeOffset = (tNow: number, lag: number): Vec2 => {
    const roam = fx.input('roam', 1);
    if (roam <= 1e-4) return [-lag * 2.2, 0];
    const cur = pathAt(tNow, roam);
    const past = pathAt(tNow - lag, roam);
    return [past[0] - cur[0], past[1] - cur[1]];
  };

  // Built-in figure-8 flight path; games moving the effect themselves can set handle.set('roam', 0).
  fx.motion((age) => pathAt(age, fx.input('roam', 1)));

  // Clean release curves: everything reaches zero well before release ends so neither soft nor flat themes leave ghosts.
  const ribbonClose = soft
    ? {
        size: (e: number): number => 1 - ease.in(Math.min(1, e / 0.62)),
        alpha: keys([0, 1], [0.42, 0.72], [0.64, 0]),
      }
    : {
        size: (e: number): number => 1 - ease.in(Math.min(1, e / 0.58)),
        alpha: keys([0, 1], [0.58, 1], [0.62, 0]),
      };

  const beeClose = soft
    ? {
        size: keys([0, 1], [0.15, 1.05], [0.5, 0]),
        alpha: keys([0, 1], [0.38, 0.85], [0.52, 0]),
      }
    : {
        size: keys([0, 1], [0.14, 1.05], [0.44, 0]),
        alpha: keys([0, 1], [0.44, 1], [0.48, 0]),
      };

  const dashClose = soft
    ? {
        size: (e: number): number => 1 - ease.in(Math.min(1, e / 0.58)),
        alpha: keys([0, 1], [0.4, 0.65], [0.6, 0]),
      }
    : {
        size: (e: number): number => 1 - ease.in(Math.min(1, e / 0.52)),
        alpha: keys([0, 1], [0.52, 1], [0.56, 0]),
      };

  // ---- 1. Multi-stage smooth fading flight trail (`flightTrail`) locked seamlessly to the bee's past curve.
  // Starts cleanly behind the stinger (tailLag) and layers 3 ribbons of decreasing length and increasing brightness.
  const tailLag = 0.075;
  const smoothTaper = (s: number): number => {
    const c = Math.max(0, Math.min(1, s));
    return Math.pow(c, 1.55) * Math.min(1, (1 - c) * 9 + 0.25);
  };

  if (soft) {
    // Soft outer fading tail halo (longest, faintest)
    fx.ribbon({
      name: 'flightTrail',
      segments: 28,
      path: (s, u) => wakeOffset(u * PERIOD, tailLag + (1 - s) * trailLen * 0.88),
      width: (u) => trailW * 1.45 * (1 + 0.08 * Math.sin(u * TAU * 4)),
      taper: (s) => Math.pow(Math.max(0, Math.min(1, s)), 1.9),
      color: ['secondary', 'secondary', 'primary'],
      alpha: 0.34,
      glow: 0.9,
      close: ribbonClose,
    });
  }

  // Main fading body ribbon
  fx.ribbon({
    name: 'flightTrail',
    segments: 26,
    path: (s, u) => wakeOffset(u * PERIOD, tailLag + (1 - s) * trailLen * 0.6),
    width: (u) => trailW * (1 + 0.08 * Math.sin(u * TAU * 4)),
    taper: smoothTaper,
    color: ['secondary', 'primary', 'accent'],
    alpha: soft ? 0.78 : 1,
    glow: soft ? 0.75 : 0.1,
    close: ribbonClose,
  });

  // Bright short leading core ribbon right behind the bee's abdomen
  fx.ribbon({
    name: 'flightTrail',
    segments: 18,
    path: (s, u) => wakeOffset(u * PERIOD, tailLag + (1 - s) * trailLen * 0.3),
    width: (u) => trailW * 0.48 * (1 + 0.06 * Math.cos(u * TAU * 4)),
    taper: smoothTaper,
    color: ['primary', 'accent', 'core'],
    alpha: soft ? 0.95 : 1,
    glow: soft ? 1 : 0.35,
    close: ribbonClose,
  });

  // ---- 2. Iconic curved fading comic flight dashes (`trailDashes`) continuing smoothly beyond the main ribbon!
  // Positioned cleanly behind the tapered ribbon so the wake transitions from smooth bright streak -> spaced fading dashes.
  for (let i = 0; i < dashCount; i += 1) {
    const frac = i / Math.max(1, dashCount); // 0 right after ribbon -> ~1 at farthest fading tip
    const lag = tailLag + trailLen * (0.56 + 0.82 * frac);
    const fadeShare = 1 - frac * 0.64;
    const dashAlpha = soft ? 0.9 * (1 - frac * 0.72) : 1;
    const dashHalfW = Math.max(0.15, trailW * (1.12 + 0.34 * (1 - frac)) * (0.52 + 0.54 * fadeShare));
    const dashHalfH = Math.max(0.10, trailW * 0.82 * (0.48 + 0.58 * fadeShare));
    const cMain = i % 3 === 0 ? 'accent' : i % 3 === 1 ? 'primary' : 'secondary';
    const cTail = i % 3 === 0 ? 'primary' : i % 3 === 1 ? 'secondary' : 'primary';

    fx.shape(trailDash, {
      name: 'trailDashes',
      pos: (u) => wakeOffset(u * PERIOD, lag),
      rot: (u) => {
        const roam = fx.input('roam', 1);
        const [vx, vy] = velAt(u * PERIOD - lag, roam);
        return Math.atan2(vy, vx);
      },
      size: [dashHalfW, dashHalfH],
      color: cMain,
      color2: cTail,
      color3: 'core',
      alpha: dashAlpha,
      glow: soft ? 0.72 * (1 - frac * 0.55) : 0,
      p: {
        len: 0.78 - frac * 0.24,
        thick: 0.34 - frac * 0.1,
      },
      close: dashClose,
    });
  }

  // ---- 3. Drifting pollen grains (`pollen`) shed along the bee's wake, falling gently under real gravity and wind.
  // Max life (0.5 s) divides PERIOD (2 s) cleanly so the continuous stream loops seamlessly.
  if (pollenRate > 0) {
    fx.sprites({
      name: 'pollen',
      sprite: 'mote',
      rate: pollenRate,
      life: [0.22, PERIOD / 4],
      from: { shape: 'disc', r: 0.2 * beeScale },
      speed: [0.15, 0.55],
      gravity: 1.55,
      drag: 2.1,
      wobble: { amp: 0.14, freq: 3.6 },
      size: [0.055, 0.105],
      sizeOver: pixel
        ? keys([0, 0.4], [0.16, 1], [0.76, 0.82], [1, 0])
        : keys([0, 0.25], [0.16, 1], [0.72, 0.78], [1, 0]),
      alphaOver: soft ? fade(0.08, 0.38) : 1,
      color: ['accent', 'primary', 'secondary'],
      glow: soft ? 0.85 : 0,
      world: true,
      close: { size: keys([0, 1], [0.34, 0]) },
    });
  }

  // Helpers for bee heading, gentle banking turn squash, and pitch angle so the bee always stays upright.
  const maxVx = Math.max(0.5, spanX * omega);
  const beeFacing = (u: number): number => {
    const [vx] = velAt(u * PERIOD, fx.input('roam', 1));
    return vx >= 0 ? 1 : -1;
  };
  const beeSquash = (u: number): number => {
    const roam = fx.input('roam', 1);
    if (roam <= 1e-4) return 1;
    const [vx] = velAt(u * PERIOD, roam);
    // Keep the bee plump and readable even on tight turns.
    return 0.84 + 0.16 * Math.min(1, Math.abs(vx) / (0.3 * maxVx));
  };
  const beePitch = (u: number): number => {
    const roam = fx.input('roam', 1);
    const [vx, vy] = velAt(u * PERIOD, roam);
    const pitch = Math.max(-0.46, Math.min(0.46, Math.atan2(vy, Math.hypot(vx, 0.9))));
    return vx >= 0 ? pitch : -pitch;
  };

  // ---- 4. Twin fluttering bee wings (`beeWings`), perched prominently above the thorax (object part).
  const wingHalf = 0.62 * wingScale;
  fx.shape(beeWings, {
    name: 'beeWings',
    pos: (u) => {
      const pitch = beePitch(u);
      const liftY = 0.34 * beeScale;
      return [-Math.sin(pitch) * liftY, Math.cos(pitch) * liftY];
    },
    size: [wingHalf, wingHalf],
    rot: beePitch,
    color: 'accent',
    color2: 'primary',
    color3: 'core',
    alpha: 1,
    glow: soft ? 0.55 : 0,
    p: {
      facing: beeFacing,
      squash: beeSquash,
      flap: (u) => 0.5 + 0.5 * Math.sin(u * TAU * wingCycles + wingPhase),
    },
    close: beeClose,
  });

  // ---- 5. Stylized striped bee body (`beeBody`), riding cleanly at the head of the trail (object part).
  const bodyHalfW = 0.68 * beeScale;
  const bodyHalfH = 0.56 * beeScale;
  fx.shape(beeBody, {
    name: 'beeBody',
    pos: [0, 0],
    size: [bodyHalfW, bodyHalfH],
    rot: beePitch,
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.35 : 0,
    p: {
      facing: beeFacing,
      squash: beeSquash,
    },
    close: beeClose,
  });

  // ---- 6. Warm dynamic point light riding with the bee (`light`).
  fx.light({
    name: 'light',
    color: 'accent',
    intensity: (u) => (0.72 + 0.14 * Math.sin(u * TAU * 4)) * Math.sqrt(fx.intensity),
    radius: 2.2 + beeScale * 1.4,
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });

  // ---- Sound: gentle hovering buzz, brisk launch flutter, soft sparkle, and exit whoosh.
  fx.sound('whoosh', { volume: 0.26, pitch: 1.55 });
  fx.sound('charge', { loop: true, volume: 0.2, pitch: 1.7 });
  fx.sound('sparkle', { at: 0.35, volume: 0.18, pitch: 1.45 });
  fx.sound('whoosh', { when: 'stop', volume: 0.24, pitch: 1.25 });
}

export default defineEffect({
  id: 'nature.bee-flight',
  title: 'Bee flight trail',
  category: 'nature',
  kind: 'trail',
  objects: ['beeWings', 'beeBody'],
  use: 'A stylized bee flying along a looping path with a fading curved trail and drifting pollen: play it over a meadow, flower or character, or set objects: false to attach the fading trail to your own bee sprite.',
  find: {
    en: [
      'bee flying with fading trail',
      'bee flight trail',
      'flying bee',
      'bumblebee trail',
      'bee buzz path',
      'dashed bee trail',
      'honeybee flight',
      'insect trail',
    ],
    zh: ['蜜蜂飞行拖尾', '蜜蜂拖尾', '飞舞蜜蜂', '蜜蜂轨迹', '渐隐轨迹', '花粉拖尾'],
  },
  events: ['ambient.fireflies', 'ambient.dust'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.02,
  extent: 2.35,
  extentMax: 3.55,
  center: [0, CENTER_Y],
  elemental: true,
  params: {
    beeSize: { default: 1.0, min: 0.6, max: 1.5, about: 'Size of the flying bee body and wings, as a share of the default size.' },
    wingSpan: { default: 1.0, min: 0.65, max: 1.5, about: 'Span of the fluttering twin wings relative to the bee body.' },
    trailLength: { default: 0.56, min: 0.2, max: 0.92, about: 'Seconds of fading flight trail left behind the bee.' },
    trailWidth: { default: 0.22, min: 0.1, max: 0.42, about: 'Thickness of the fading trail ribbon and dashes right behind the bee, in units.' },
    flightSpan: { default: 1.45, min: 0.75, max: 2.15, about: 'Horizontal half-span of the bee figure-8 flight path, in units.' },
    flightHeight: { default: 0.68, min: 0.25, max: 1.05, about: 'Vertical half-span of the bee figure-8 flight path, in units.' },
    bob: { default: 0.16, min: 0, max: 0.4, about: 'Buzzing vertical wave amplitude along the flight path in units; 0 glides smoothly.' },
    dashes: { default: 5, min: 0, max: 8, about: 'Fading curved dashes spaced along the wake; 0 leaves only the smooth ribbon.' },
    pollen: { default: 18, min: 0, max: 44, about: 'Pollen motes shed per second into the fading wake; 0 for no pollen.' },
  },
  variants: {
    honeybee: {
      about: 'A warm golden honeybee trailing a rich nectar ribbon and generous drifting pollen.',
      colors: ['#ffbe1a', '#522808', '#ffe97d'],
      params: { beeSize: 1.08, trailLength: 0.74, trailWidth: 0.28, pollen: 38 },
    },
    bumble: {
      about: 'A plump, buoyant bumblebee bobbing gently with oversized wings and bold comic flight dashes.',
      colors: ['#ffd93b', '#2b1f2e', '#fff3b8'],
      speed: 0.78,
      params: { beeSize: 1.38, wingSpan: 1.32, trailWidth: 0.34, bob: 0.34, dashes: 7, pollen: 26 },
    },
    wasp: {
      about: 'A sleek, fast hornet zipping along a tight flat path with a crisp narrow streak and no pollen.',
      colors: ['#ffe629', '#1e1c24', '#ff7a1a'],
      speed: 1.45,
      params: { beeSize: 0.86, wingSpan: 0.82, trailLength: 0.32, trailWidth: 0.14, flightHeight: 0.32, bob: 0.04, dashes: 3, pollen: 0 },
    },
    fairy: {
      about: 'A luminous cyan-and-violet sprite bee with huge gossamer wings, a long silk ribbon and starry pollen.',
      colors: ['#5cf2ff', '#6c3bff', '#ffe0ff'],
      params: { beeSize: 0.94, wingSpan: 1.44, trailLength: 0.86, trailWidth: 0.28, dashes: 0, pollen: 40 },
    },
    pathGlint: {
      about: 'A white glint sweeps along a figure eight, leaving a fading blue streak and scattered sparks.',
      colors: ['#299dff', '#4832b9', '#96faff', '#ffffff'],
      speed: 0.8,
      scale: 1.25,
      glow: 1.45,
      params: { beeSize: 0.6, flightSpan: 1.62, flightHeight: 0.9, trailLength: 0.9, trailWidth: 0.4, dashes: 0, pollen: 24, bob: 0 },
      parts: { beeBody: { off: true }, beeWings: { off: true }, pollen: { size: 0.68 } },
    },
    fadingRibbon: {
      about: 'A glowing mint ribbon sweeps along a figure eight and fades to a thin indigo tail.',
      colors: ['#069fae', '#4123b8', '#8dffda', '#eefff7'],
      speed: 0.64,
      glow: 1.3,
      params: { flightSpan: 1.8, flightHeight: 0.86, trailLength: 0.92, trailWidth: 0.42, dashes: 0, pollen: 0, bob: 0 },
      parts: { beeBody: { off: true }, beeWings: { off: true }, light: { off: true } },
    },
    routeHome: {
      about: 'A bright unbroken honey-gold route line traces the bee\'s whole looping flight back home, with no dashes or drifting pollen.',
      colors: ['#ffb800', '#8a3d00', '#ffe8a3', '#ffffff'],
      speed: 1.2,
      glow: 1.35,
      params: { trailLength: 0.92, trailWidth: 0.42, flightSpan: 1.75, flightHeight: 0.85, bob: 0, dashes: 0, pollen: 0 },
    },
    wakingGlow: {
      about: 'A warm amber halo of light and glowing motes surrounds a sleepy bee as it stirs awake in a slow, tight hover with lively wings.',
      colors: ['#ffa51f', '#5e2306', '#ffbf55', '#ffd98a'],
      speed: 0.3,
      glow: 1.4,
      intensity: 1.15,
      params: { beeSize: 1.5, wingSpan: 1.35, trailLength: 0.2, trailWidth: 0.1, flightSpan: 0.75, flightHeight: 0.25, bob: 0, dashes: 0, pollen: 38 },
      parts: { trailDashes: { off: true }, beeWings: { speed: 3.5 }, pollen: { size: 1.6, glow: 1.5 } },
    },
    scarf: {
      about: 'A broad crimson silk scarf ripples along a figure eight, leaving long fading loops behind it with no insect or pollen.',
      colors: ['#d6263f', '#6a1028', '#ff8f5e', '#ffe8c2'],
      speed: 0.88,
      glow: 0.75,
      params: { trailLength: 0.92, trailWidth: 0.42, flightSpan: 1.7, flightHeight: 0.88, bob: 0.32, dashes: 0, pollen: 0 },
      parts: { beeBody: { off: true }, beeWings: { off: true }, light: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
