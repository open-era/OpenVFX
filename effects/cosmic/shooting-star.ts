import { clamp01, defineEffect, ease, fade, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle, Vec2 } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { starGlint } from '../../shapes/shooting-star.ts';

type Params =
  | 'length'
  | 'angle'
  | 'linger'
  | 'flight'
  | 'arch'
  | 'tailWidth'
  | 'flareSize'
  | 'stardust'
  | 'rays';

// Total duration holds the 0.6 s streak plus the 1.5 s lingering trail, with room at the end so stepped themes never pop.
const DURATION = 2.28;
// Upper-sky bias in units so the star streaks across the upper part of the view.
const SKY_Y = 0.44;

/** Build both normal and reduced-motion versions from one path and one palette so they never drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const L = fx.p.length;
  const ang = fx.p.angle;
  const flight = fx.p.flight;
  const linger = fx.p.linger;
  const arch = fx.p.arch;
  const tailW = fx.p.tailWidth;
  const flareR = fx.p.flareSize;
  const rays = Math.round(fx.p.rays);
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;

  // Keep the end of the lingering trail safely inside DURATION so stepped pixel frames finish cleanly empty.
  const endAt = Math.min(fx.duration - 0.12, flight + linger);
  const lingerActual = Math.max(0.18, endAt - flight);

  const dx = Math.cos(ang);
  const dy = Math.sin(ang);
  // Upward-pointing perpendicular for the subtle sky-dome arch.
  const nx = -dy;
  const ny = dx;

  // Per-play tiny seed variations so repeated plays do not look stamped.
  const flareRot0 = fx.rand.range(-0.14, 0.14);
  const headRot0 = ang + fx.rand.range(-0.1, 0.1);
  const yJitter = fx.rand.range(-0.08, 0.08);
  const archWobble = fx.rand.range(-0.04, 0.04);

  /** Point along the sky trajectory for s in [0, 1] (0 = entry tail end, 1 = burnout point). */
  const posAt = (s: number): Vec2 => {
    const t = s - 0.5;
    const bow = (arch + archWobble) * 4 * s * (1 - s);
    return [t * L * dx + bow * nx, SKY_Y + yJitter + t * L * dy + bow * ny];
  };

  /** Swift entry easing smoothly into burnout over u in [0, 1]. */
  const streakS = (u: number): number => 0.35 * u + 0.65 * ease.out(clamp01(u));

  // ---- 1. Pale lingering trail: painted behind the star during flight, then hangs and fades from the tail end forward.
  const trailDur = Math.max(0.2, endAt - 0.02);
  const trailSplit = clamp01((flight - 0.02) / trailDur);
  // Pixel and toon keep a confident slender ribbon so the retreating wake reads clearly at game scale and in thumbnails;
  // neon pairs a softly glowing body with a luminous pale spine.
  const trailW = tailW * (pixel ? 0.94 : soft ? 0.96 : 0.84) * Math.sqrt(chunk) * k;
  const trailHead = (u: number): number => {
    if (calm) return 1;
    return u <= trailSplit ? streakS(u / Math.max(0.01, trailSplit)) : 1;
  };
  const trailTail = (u: number): number => {
    if (u <= trailSplit) return 0;
    const p = clamp01((u - trailSplit) / Math.max(0.01, 0.98 - trailSplit));
    // Hang peacefully in the sky at first, then fade progressively from the tail end forward.
    return 0.25 * p + 0.75 * ease.in(p);
  };
  const trailWidthCurve = (u: number): number => {
    const enter = ease.out(clamp01(u / (calm ? 0.16 : 0.07)));
    const p = u <= trailSplit ? 0 : clamp01((u - trailSplit) / Math.max(0.01, 0.98 - trailSplit));
    const leave = 1 - ease.in(clamp01((p - 0.78) / 0.22));
    return trailW * enter * (1 - 0.24 * p) * leave;
  };

  fx.ribbon({
    name: 'trail',
    at: 0.02,
    dur: trailDur,
    path: (s) => posAt(s),
    head: trailHead,
    tail: trailTail,
    width: trailWidthCurve,
    // Feather-tapered at both ends so the lingering pale wisp has no blunt rectangular cap once the star burns out.
    taper: (q) => Math.pow(q, 0.65) * Math.pow(Math.max(0, 1 - q), 0.32) * 1.46,
    color: ['secondary', 'secondary', 'accent'],
    alpha: soft ? keys([0, 0.76], [trailSplit, 0.82], [0.85, 0.56], [0.97, 0.18], [1, 0]) : keys([0, 0.94], [0.94, 0.9], [0.99, 0]),
    glow: 0.75,
    segments: 34,
  });

  // On soft-edged themes, add a fine pale inner filament inside the lingering trail so it stays luminous against dark and light skies.
  if (soft) {
    fx.ribbon({
      name: 'trail',
      at: 0.02,
      dur: trailDur * 0.97,
      path: (s) => posAt(s),
      head: (u) => trailHead(Math.min(1, u * 0.97)),
      tail: (u) => trailTail(Math.min(1, u * 0.97)),
      width: (u) => trailWidthCurve(Math.min(1, u * 0.97)) * 0.42,
      taper: (q) => Math.pow(q, 0.75) * Math.pow(Math.max(0, 1 - q), 0.32) * 1.5,
      color: ['accent', 'core', 'core'],
      alpha: keys([0, 0.62], [trailSplit, 0.7], [0.82, 0.42], [0.98, 0]),
      glow: 0.92,
      segments: 28,
    });
  }

  // ---- 2. Active hot tail: the bright, thin streak immediately behind the head during flight.
  const hotDur = calm ? Math.min(endAt * 0.55, flight + 0.32) : flight + 0.15;
  const hotSplit = clamp01(flight / hotDur);
  const activeW = tailW * (soft ? 1.05 : 1.12) * Math.sqrt(chunk) * k;
  const tailSpan = 0.58;

  fx.ribbon({
    name: 'tail',
    at: 0,
    dur: hotDur,
    path: (s) => posAt(s),
    head: (u) => {
      if (calm) return 1;
      return u <= hotSplit ? streakS(u / Math.max(0.01, hotSplit)) : 1;
    },
    tail: (u) => {
      if (calm) return 0.46;
      if (u <= hotSplit) {
        const h = streakS(u / Math.max(0.01, hotSplit));
        return Math.max(0, h - tailSpan * ease.out(clamp01(u / (hotSplit * 0.42))));
      }
      const p = clamp01((u - hotSplit) / Math.max(0.01, 0.95 - hotSplit));
      return lerp(1 - tailSpan, 1, ease.outCubic(p));
    },
    width: (u) => {
      if (calm) return activeW * 0.85 * keys([0, 0], [0.28, 1], [0.65, 0.72], [0.95, 0])(u);
      const rise = ease.out(clamp01(u / 0.12));
      const die = u <= hotSplit ? 1 : 1 - ease.out(clamp01((u - hotSplit) / Math.max(0.01, 0.95 - hotSplit)));
      return activeW * rise * die;
    },
    // Sleek teardrop taper thickening right behind the star head.
    taper: (q) => Math.pow(q, 1.25),
    color: ['secondary', 'primary', 'primary'],
    alpha: soft ? keys([0, 0.96], [hotSplit, 1], [0.96, 0]) : keys([0, 1], [0.92, 1], [0.98, 0]),
    glow: 0.95,
    segments: 26,
  });

  // White-hot inner filament along the active tail so the core reads razor-bright in every theme.
  fx.ribbon({
    name: 'tail',
    at: 0,
    dur: hotDur * 0.95,
    path: (s) => posAt(s),
    head: (u) => {
      if (calm) return 1;
      const sp = clamp01(flight / (hotDur * 0.95));
      return u <= sp ? streakS(u / Math.max(0.01, sp)) : 1;
    },
    tail: (u) => {
      if (calm) return 0.58;
      const sp = clamp01(flight / (hotDur * 0.95));
      if (u <= sp) {
        const h = streakS(u / Math.max(0.01, sp));
        return Math.max(0, h - tailSpan * 0.68 * ease.out(clamp01(u / (sp * 0.42))));
      }
      const p = clamp01((u - sp) / Math.max(0.01, 0.95 - sp));
      return lerp(1 - tailSpan * 0.68, 1, ease.outCubic(p));
    },
    width: (u) => {
      if (calm) return activeW * 0.38 * keys([0, 0], [0.28, 1], [0.65, 0.6], [0.94, 0])(u);
      const sp = clamp01(flight / (hotDur * 0.95));
      const rise = ease.out(clamp01(u / 0.12));
      const die = u <= sp ? 1 : 1 - ease.out(clamp01((u - sp) / Math.max(0.01, 0.95 - sp)));
      return activeW * 0.46 * rise * die;
    },
    taper: (q) => Math.pow(q, 1.4),
    color: ['primary', 'core', 'core'],
    alpha: keys([0, 1], [0.92, 1], [0.98, 0]),
    glow: 1,
    segments: 22,
  });

  // ---- 3. Shooting star head: a bright astronomical star point gliding along the path.
  const headR = flareR * (calm ? 0.78 : 0.8) * k;
  const headPos = (u: number): Vec2 => (calm ? posAt(1) : posAt(streakS(u)));
  const headSizeCurve = calm
    ? (u: number): number => headR * keys([0, 0.1], [0.28, 0.98], [0.72, 0.78], [0.96, 0])(u)
    : (u: number): number => headR * keys([0, 0.18], [0.14, 0.95], [0.8, 1.04], [0.92, 1.1], [1, 0.18])(u);

  if (soft) {
    fx.shape(glow, {
      name: 'head',
      at: 0,
      dur: calm ? flight + 0.14 : flight + 0.03,
      pos: headPos,
      size: (u) => headSizeCurve(u) * 1.45,
      color: 'primary',
      color2: 'core',
      glow: 1,
      alpha: calm ? keys([0, 0], [0.25, 0.68], [0.75, 0.48], [1, 0]) : keys([0, 0.25], [0.15, 0.82], [0.9, 0.88], [1, 0]),
      p: { radius: 0.92, power: 2.1 },
    });
  }

  fx.shape(starGlint, {
    name: 'head',
    at: 0,
    dur: flight,
    pos: headPos,
    size: headSizeCurve,
    rot: calm ? headRot0 : ramp(headRot0, headRot0 + 0.3),
    color: 'primary',
    color2: 'core',
    color3: 'accent',
    glow: 0.95,
    alpha: 1,
    p: {
      radius: 0.76,
      inner: soft ? 0.16 : 0.28,
      rays,
      bloom: calm ? 0.85 : 1.0,
      cross: soft ? 0 : 0.2,
    },
  });

  // ---- 4. Burnout flare: a crisp tiny celestial flare when the star dies at s = 1.
  const endPos = posAt(1);
  const flareAt = Math.max(0, flight - 0.02);
  const flareDur = Math.min(0.4, Math.max(0.24, endAt - flareAt));
  const flarePeak = flareR * (calm ? 0.96 : 1.08) * k;

  if (soft) {
    fx.shape(glow, {
      name: 'flare',
      at: flareAt,
      dur: flareDur * 0.88,
      pos: endPos,
      size: (u) => flarePeak * (0.38 + 0.86 * ease.outCubic(u)),
      color: 'accent',
      color2: 'core',
      glow: 1,
      alpha: calm ? keys([0, 0], [0.22, 0.72], [0.6, 0.32], [1, 0]) : keys([0, 0], [0.18, 0.86], [0.55, 0.38], [1, 0]),
      p: { radius: 0.92, power: 2.0 },
    });
  }

  // Shrinks cleanly to zero so flat/pixel themes get a snappy star-twinkle pop with zero ghosting.
  fx.shape(starGlint, {
    name: 'flare',
    at: flareAt,
    dur: flareDur,
    pos: endPos,
    size: (u) => flarePeak * keys([0, 0.12], [0.16, 1], [0.48, 0.66], [0.92, 0])(u),
    rot: calm ? flareRot0 : ramp(flareRot0, flareRot0 + 0.38, ease.outCubic),
    color: 'accent',
    color2: 'core',
    color3: 'primary',
    glow: 1,
    alpha: 1,
    p: {
      radius: 0.78,
      inner: soft ? 0.15 : 0.28,
      rays,
      bloom: calm ? 0.9 : 1.05,
      cross: 0.34,
    },
  });

  // A tiny delicate pinch of pinpoint sparks at burnout so the flare feels crisp and starry.
  fx.sprites({
    name: 'flare',
    at: flight,
    sprite: 'spark',
    count: (calm ? 4 : 7) * fx.intensity,
    life: [0.16, 0.3],
    from: { shape: 'point', at: endPos },
    spread: TAU,
    speed: calm ? [0.25, 0.55] : [0.7, 1.5],
    drag: 4.2,
    gravity: 0.25,
    size: [0.05, 0.08],
    aspect: [1.8, 2.8],
    sizeOver: keys([0, 0.4], [0.18, 1], [0.9, 0]),
    alphaOver: fade(0.05, 0.35),
    color: ['core', 'accent', 'primary'],
    glow: 1,
  });

  // ---- 5. Stardust: delicate twinkling motes and star-glints left along the wake, settling softly from tail end forward.
  if (fx.p.stardust >= 1) {
    const dustCount = fx.p.stardust * (calm ? 0.7 : 1) * fx.intensity;
    const dustEmit = calm ? Math.min(0.28, flight * 0.55) : flight;
    // Life capped so even particles born right at burnout finish cleanly inside endAt.
    const lifeMax = Math.max(0.22, Math.min(lingerActual * 0.94, endAt - dustEmit - 0.04));
    const lifeMin = Math.max(0.14, lifeMax * 0.5);
    const placeOnWake = (p: Particle): void => {
      // Place each mote along the exact curved sky path where the star was when it was shed, keeping gravity/wind intact.
      const birthFrac = (p.i + 0.5) / Math.max(1, p.n);
      const s = calm ? lerp(0.1, 0.98, birthFrac) : streakS(birthFrac);
      const [px, py] = posAt(s);
      const jitterPerp = (p.r[3] - 0.5) * tailW * 1.15;
      p.x += px + jitterPerp * nx;
      p.y += py + jitterPerp * ny;
      // Soft starry twinkle over life.
      if (!calm) {
        p.size *= 0.68 + 0.32 * Math.sin(p.age * (7 + p.r[1] * 8) + p.r[0] * TAU);
      }
    };
    fx.sprites({
      name: 'stardust',
      at: 0.02,
      emit: dustEmit,
      sprite: 'mote',
      count: dustCount * 0.78,
      life: [lifeMin, lifeMax],
      from: { shape: 'point' },
      spread: TAU,
      speed: calm ? [0.02, 0.07] : [0.06, 0.2],
      drag: 1.8,
      // Gentle real gravity so stardust drifts softly downward and responds to Styling.gravity / Styling.wind.
      gravity: 0.22,
      size: [0.052, 0.092],
      sizeOver: keys([0, 0.25], [0.16, 1], [0.74, 0.74], [0.96, 0]),
      alphaOver: fade(0.08, 0.32),
      color: ['accent', 'primary', 'secondary'],
      glow: 0.95,
      each: placeOnWake,
    });
    // Occasional tiny 4-point star glints twinkling in the wake so the trail feels genuinely starry in every art style.
    fx.sprites({
      name: 'stardust',
      at: 0.05,
      emit: dustEmit,
      sprite: 'flare',
      count: Math.max(2, dustCount * 0.22),
      life: [lifeMin * 0.85, lifeMax * 0.9],
      from: { shape: 'point' },
      spread: TAU,
      speed: calm ? [0.02, 0.05] : [0.04, 0.14],
      drag: 2.0,
      gravity: 0.18,
      size: [0.085, 0.14],
      sizeOver: keys([0, 0.2], [0.22, 1], [0.72, 0.7], [0.96, 0]),
      alphaOver: fade(0.1, 0.3),
      color: ['core', 'accent', 'secondary'],
      glow: 1,
      each: placeOnWake,
    });
  }

  // ---- 6. Light: subtle distant sky-glint illuminating hosts that support lights.
  const lightDur = Math.min(endAt, flight + 0.45);
  fx.light({
    name: 'light',
    at: 0,
    dur: lightDur,
    pos: posAt(0.75),
    color: 'primary',
    intensity: keys([0, 0], [0.15, 0.7], [clamp01(flight / lightDur), 1.1], [1, 0]),
    radius: 3.2,
  });

  // Quiet, distant celestial shimmer timed to the burnout flare (games can silence or swap it).
  fx.sound('sparkle', { at: flight * 0.85, volume: 0.22, pitch: 1.45 });
}

export default defineEffect({
  id: 'cosmic.shooting-star',
  title: 'Shooting star',
  category: 'cosmic',
  kind: 'trail',
  objects: [],
  use: 'A distant shooting star streaks across the night sky, burns out with a tiny flare and leaves a pale lingering trail. Place it in the upper sky for ambience, a wish or a quiet omen.',
  find: {
    en: ['shooting star', 'falling star', 'wish', 'meteor', 'night sky', 'star streak', 'comet', 'celestial'],
    zh: ['流星', '许愿星', '夜空流星', '彗星', '星轨'],
  },
  events: [],
  timing: 'once',
  duration: DURATION,
  extent: 2.8,
  // At max length (7.6), arch (0.75) and flareSize (1.2), the rotated flare quad and wake stay inside 5.5 units.
  extentMax: 5.5,
  elemental: true,
  params: {
    length: { default: 4.2, min: 2.0, max: 7.6, about: 'Length of the star\'s path across the sky, in units.' },
    angle: {
      default: -0.24, min: -0.75, max: 0.45,
      about: 'Direction of travel in radians from +x; negative tilts downward across the sky.',
    },
    linger: {
      default: 1.5, min: 0.3, max: 1.65,
      about: 'Seconds the pale trail hangs in the sky after burnout, fading from the tail end forward.',
    },
    flight: { default: 0.6, min: 0.25, max: 0.85, about: 'Seconds the bright star takes to streak across the sky before burning out.' },
    arch: { default: 0.22, min: -0.45, max: 0.75, about: 'How far the trajectory bows upward across the sky dome, in units; 0 is straight.' },
    tailWidth: { default: 0.24, min: 0.08, max: 0.44, about: 'Width of the hot streaking tail behind the star, in units; the lingering trail scales with it.' },
    flareSize: { default: 0.66, min: 0.28, max: 1.2, about: 'Radius of the bright star head and its burnout flare, in units.' },
    stardust: { default: 36, min: 0, max: 75, about: 'Twinkling stardust motes and glints left hanging along the star\'s wake; 0 for none.' },
    rays: { default: 4, min: 4, max: 8, about: 'Diffraction points on the star head and burnout flare; rounded to a whole number.' },
  },
  variants: {
    wish: {
      about: 'A golden wishing star: warm gold light with an eight-pointed burnout flare and a rich wake of stardust.',
      colors: ['#ffd95a', '#ff9d2e', '#fff7d1', '#ffffff'],
      params: { flareSize: 0.96, rays: 8, stardust: 62, arch: 0.45, linger: 1.6 },
    },
    comet: {
      about: 'A slow, heavy ice-blue comet: a long sweeping arc with a broad tail, slower flight and dense stardust.',
      colors: ['#63e6ff', '#1b6cff', '#d6fbff', '#ffffff'],
      params: { length: 6.4, flight: 0.85, tailWidth: 0.38, flareSize: 0.92, stardust: 58, arch: 0.35 },
    },
    faint: {
      about: 'A distant, fleeting meteor: steep, straight and brisk across the sky, with no stardust wake.',
      speed: 1.6,
      params: { length: 3.9, angle: -0.58, arch: 0, flight: 0.55, linger: 1.3, tailWidth: 0.24, flareSize: 0.64, stardust: 0 },
      parts: { stardust: { off: true } },
    },
    omen: {
      about: 'A crimson portent in the sky: a steep downward crimson streak that lingers long with ember dust and no burnout flare.',
      colors: ['#ff3b4e', '#8c0d28', '#ffb38a', '#ffe8df'],
      params: { angle: -0.62, arch: -0.2, tailWidth: 0.3, linger: 1.65, stardust: 46 },
      parts: { flare: { off: true } },
    },
    aurora: {
      about: 'An emerald northern-sky streak: a gently climbing pale-green ribbon with a six-pointed glint and drifting motes.',
      colors: ['#5effb8', '#1aa38b', '#c9ffea', '#f2fff9'],
      params: { angle: 0.25, arch: 0.55, rays: 6, tailWidth: 0.26, flareSize: 0.78, stardust: 44 },
    },
  },
  source: 'frontier/shooting-star-over-the-mesa',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
