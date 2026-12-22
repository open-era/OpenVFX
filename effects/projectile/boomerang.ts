import { bump, defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';
import { boomerangBlade } from '../../shapes/boomerang.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'reach' | 'loopWidth' | 'time' | 'size' | 'spin' | 'trail' | 'sparks' | 'catchBurst';

const DURATION = 1.4;

/**
 * Closed oval flight curve from (0, 0) out to distance `dist` and back to (0, 0), staying strictly in y >= 0 along
 * the default +x axis so world-space wind sparks always start above any floor beneath the thrower.
 */
function ovalPoint(u: number, dist: number, width: number, fwdX: number, fwdY: number): Vec2 {
  const c = Math.max(0, Math.min(1, u));
  const along = dist * 0.5 * (1 - Math.cos(TAU * c));
  // Wide closed oval: arches boldly high on the outbound sweep, hooks around the far turn, whips low back to origin.
  const across = width * Math.sin(Math.PI * c) * (0.52 + 0.48 * Math.cos(Math.PI * c)) * 1.54;
  return [fwdX * along - fwdY * across, fwdY * along + fwdX * across];
}

/** Both versions share one builder; `calm` slows the spin, softens flashes and removes camera shake. */
function make(fx: Fx<Param>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const flight = fx.p.time;
  const reach = fx.p.reach;
  const loopWidth = fx.p.loopWidth;
  const bladeSize = fx.p.size * k;
  const spinTurns = calm ? Math.max(1.5, fx.p.spin * 0.3) : Math.round(fx.p.spin);
  const startAngle = fx.rand.angle();

  // Use the target as the direction and forward reach of the loop.
  fx.motion((age) => {
    const t = fx.target;
    let dist = reach;
    let fwdX = 1;
    let fwdY = 0;
    if (t) {
      const len = Math.hypot(t[0], t[1]);
      if (len > 0.2) {
        dist = len;
        fwdX = t[0] / len;
        fwdY = t[1] / len;
      }
    }
    return ovalPoint(age / flight, dist, loopWidth, fwdX, fwdY);
  });

  // ---- Ribbon trail tracing the closed out-and-back oval loop, fading from its oldest tail end.
  // Slimmer than the spinning blade so the boomerang silhouette always dominates; long enough to show the sweeping oval.
  // On flat themes both ribbons stay solid and end cleanly by tapering width to 0 rather than fading into grey streaks.
  const trailDur = Math.min(DURATION - 0.12, flight + 0.09);
  const wakeTaper = (u: number): number => {
    const endStart = Math.max(0.5, (flight - 0.02) / trailDur);
    if (u < 0.05) return ease.out(u / 0.05);
    if (u > endStart) return Math.max(0, 1 - ease.in((u - endStart) / Math.max(0.01, 1 - endStart)));
    return 1;
  };
  fx.trail({
    name: 'trail', at: 0, dur: trailDur, length: fx.p.trail, segments: 32,
    width: (u) => bladeSize * (flat ? 0.56 : 0.68) * wakeTaper(u),
    color: ['secondary', 'primary', 'primary'],
    alpha: flat ? 1 : (u) => 0.78 * wakeTaper(u),
    glow: flat ? 0 : 0.65,
  });
  fx.trail({
    name: 'trail', at: 0, dur: trailDur, length: fx.p.trail * 0.82, segments: 28,
    width: (u) => bladeSize * (flat ? 0.26 : 0.34) * wakeTaper(u),
    color: ['accent', 'accent', 'core'],
    alpha: flat ? 1 : (u) => 0.88 * wakeTaper(u),
    glow: flat ? 0 : 0.9,
  });

  // ---- The spinning boomerang blade itself: bold, chunky curved crescent spinning rapidly around its balance point.
  const bladeScale = keys([0, 0.78], [0.06, 1], [0.92, 1], [1, 0]);
  fx.shape(boomerangBlade, {
    name: 'blade', at: 0, dur: flight,
    pos: [0, 0, -0.07 * bladeSize], facing: [0.18, 0.32, 0.93],
    size: (u) => bladeSize * 1.42 * bladeScale(u),
    rot: (u) => startAngle - spinTurns * TAU * u,
    color: 'secondary', color2: 'secondary', color3: 'secondary',
    alpha: 1, glow: 0,
    p: { arc: 0.62, span: 1.24, thick: 0.175, shift: 0.43, whirl: calm ? 0.2 : 0.72 },
  });
  fx.shape(boomerangBlade, {
    name: 'blade', at: 0, dur: flight,
    pos: [0, 0, 0], facing: [0.18, 0.32, 0.93],
    size: (u) => bladeSize * 1.46 * bladeScale(u),
    rot: (u) => startAngle - spinTurns * TAU * u,
    color: 'primary', color2: 'secondary', color3: 'accent',
    alpha: 1, glow: flat ? 0 : 0.72,
    p: { arc: 0.62, span: 1.24, thick: 0.175, shift: 0.43, whirl: calm ? 0.2 : 0.72 },
  });

  // ---- Wind sparks and air wisps whipped off the spinning wingtips along the oval path.
  // Real gravity lets Styling.gravity and Styling.wind deflect shed wind sparks naturally without drooping vertically.
  const sparkRate = fx.p.sparks * n;
  if (sparkRate > 0) {
    fx.sprites({
      name: 'wind', sprite: 'spark', at: 0.02, dur: Math.max(0.1, flight - 0.08),
      rate: sparkRate, life: [0.14, 0.24],
      from: { shape: 'ring', r: bladeSize * 0.72 }, speed: [1.8, 3.4], drag: 2.2, gravity: 0.65,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.85,
      size: flat ? [0.05, 0.08] : [0.055, 0.09], aspect: [2.2, 3.6],
      sizeOver: flat ? keys([0, 0.45], [0.25, 1], [0.75, 0.65], [1, 0]) : fall(0.25),
      alphaOver: flat ? undefined : fade(0.08, 0.45),
      color: ['core', 'accent', 'secondary'], glow: flat ? 0 : 0.88, world: true,
    });
  }

  // ---- Far-turn apex whoosh: wind ring + sweeping air streaks as the boomerang hooks around the far end.
  const turnAt = flight * 0.48;
  const turnRingSize = bladeSize * 2.15;
  if (flat) {
    fx.shape(solidRing, {
      name: 'turn', at: turnAt, dur: 0.24, size: turnRingSize,
      pos: [0, 0, -0.09 * bladeSize], facing: 'upright',
      color: 'accent', color2: 'secondary', glow: 0,
      p: { radius: ramp(0.25, 0.92, ease.outCubic), width: ramp(0.2, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'turn', at: turnAt, dur: 0.26, size: turnRingSize,
      pos: [0, 0, -0.09 * bladeSize], facing: 'upright',
      color: 'accent', color2: 'secondary', alpha: fall(0.25, ease.out), glow: 0.85,
      p: { radius: ramp(0.25, 0.94, ease.outCubic), width: ramp(0.2, 0.03, ease.out) },
    });
  }
  fx.sprites({
    name: 'turn', sprite: 'spark', at: turnAt, count: Math.round((calm ? 5 : 9) * n), emit: 0.05, life: [0.16, 0.26],
    from: { shape: 'ring', r: bladeSize * 0.42 }, dir: 0, spread: 1.8, speed: [2.2, 4.0], drag: 3.4, gravity: 0.6,
    depthOffset: (p) => (p.r[3] - 0.5) * 0.95,
    size: [0.055, 0.085], aspect: [2.4, 3.8],
    sizeOver: flat ? keys([0, 0.5], [0.2, 1], [0.75, 0.65], [1, 0]) : fall(0.25),
    alphaOver: flat ? undefined : fade(0.06, 0.4),
    color: ['core', 'accent', 'secondary'], glow: flat ? 0 : 0.95, world: true,
  });

  // ---- Return catch glint at the origin: overlaps the final blade shrink by 0.03 s so stepped themes never show a gap.
  const catchAt = Math.max(0.1, flight - 0.03);
  const catchDur = Math.min(0.24, Math.max(0.16, DURATION - catchAt - 0.08));
  if (!calm) {
    fx.shape(burst, {
      name: 'catch', at: catchAt, dur: catchDur, rot: fx.rand.angle(),
      pos: [0, 0, 0.06 * bladeSize], facing: 'upright',
      size: flat
        ? keys([0, 0.35 * bladeSize], [0.25, 1.58 * bladeSize], [0.7, 1.05 * bladeSize], [1, 0])
        : ramp(0.4 * bladeSize, 1.68 * bladeSize, ease.outExpo),
      color: 'accent', color2: 'core', alpha: flat ? 1 : fall(0.24, ease.out), glow: flat ? 0 : 1,
      p: { spikes: 6, sharp: 2.1, inner: ramp(0.32, 0.08), jitter: 0.25 },
    });
    if (soft) {
      fx.shape(glow, {
        name: 'catch', at: catchAt, dur: catchDur, pos: [0, 0, 0.08 * bladeSize], facing: 'camera',
        size: ramp(0.7 * bladeSize, 1.78 * bladeSize, ease.outCubic),
        color: 'primary', color2: 'core', alpha: ramp(0.88, 0, ease.out), glow: 1, p: { power: 1.7 },
      });
    }
  }
  if (flat) {
    fx.shape(solidRing, {
      name: 'catch', at: catchAt, dur: catchDur, size: bladeSize * 1.88,
      pos: [0, 0, -0.06 * bladeSize], facing: 'upright',
      color: 'primary', color2: 'core', glow: 0,
      p: { radius: ramp(0.15, 0.9, ease.outCubic), width: ramp(0.24, 0) },
    });
  } else {
    fx.shape(ring, {
      name: 'catch', at: catchAt, dur: catchDur, size: bladeSize * 1.98,
      pos: [0, 0, -0.06 * bladeSize], facing: 'upright',
      color: 'primary', color2: 'core', alpha: fall(0.24, ease.out), glow: 0.92,
      p: { radius: ramp(0.15, 0.92, ease.outCubic), width: ramp(0.22, 0.03, ease.out) },
    });
  }
  const catchCount = fx.p.catchBurst * n;
  if (catchCount > 0) {
    fx.sprites({
      name: 'catch', sprite: 'flare', at: catchAt, count: catchCount, emit: 0.02,
      life: [Math.min(0.12, catchDur * 0.58), Math.min(0.18, catchDur * 0.82)],
      from: { shape: 'disc', r: bladeSize * 0.25 }, speed: [1.6, 3.2], drag: 4.5, gravity: -1.4,
      depthOffset: (p) => (p.r[3] - 0.5) * 0.9,
      size: flat ? [0.09, 0.15] : [0.12, 0.2],
      sizeOver: flat ? keys([0, 0.4], [0.25, 1], [0.75, 0.65], [1, 0]) : bump(0.25),
      alphaOver: flat ? undefined : fade(0.08, 0.45),
      rot: [0, 1.5], spin: calm ? [-1, 1] : [-4, 4],
      color: ['core', 'accent', 'primary'], glow: flat ? 0 : 0.95, world: true,
    });
  }

  // ---- Dynamic light riding with the blade, flaring gently at the far turn and catch.
  const lightDur = Math.min(DURATION - 0.06, flight + catchDur);
  const turnU = (flight * 0.5) / lightDur;
  const catchU = flight / lightDur;
  fx.light({
    name: 'light', dur: lightDur, color: 'primary', radius: bladeSize * 5.2,
    intensity: keys([0, 0.9], [turnU, 1.25], [Math.max(turnU + 0.05, catchU - 0.04), 0.95], [catchU, calm ? 1.15 : 1.7], [1, 0]),
  });

  // ---- Sounds, game feel and gameplay timing signals.
  fx.sound('whoosh', { at: 0, volume: 0.8, pitch: 1.1 });
  fx.sound('whoosh', { at: turnAt, volume: 0.68, pitch: 1.35 });
  fx.sound('sparkle', { at: flight, volume: 0.58, pitch: 1.15 });
  fx.sound('pop', { at: flight, volume: 0.45, pitch: 1.25 });
  fx.feel(calm ? { hitstop: 20 } : { at: flight, shake: 0.1, zoom: 0.02 });
  fx.signal('apex', flight * 0.5);
  fx.signal('return', flight);
}

export default defineEffect({
  id: 'projectile.boomerang',
  title: 'Boomerang',
  category: 'projectile',
  use: 'A spinning boomerang loops out and returns to the thrower with a catch glint. Place it at the thrower. A target sets the direction and forward reach of the oval, whose turn is offset sideways.',
  find: {
    en: ['boomerang', 'returning projectile', 'curved throw', 'oval blade', 'chakram', 'glaive', 'throw and return', 'wind blade'],
    zh: ['回旋镖', '飞去来器', '折返弹道', '弧线投掷', '回力标'],
  },
  events: ['projectile.fire', 'attack.shoot'],
  timing: 'once',
  duration: DURATION,
  extent: 3.0,
  center: [2.1, 1.05],
  extentMax: 6.7,
  elemental: true,
  source: 'projectiles/boomerang-return',
  params: {
    reach: { default: 4.2, min: 2.0, max: 7.5, about: 'Forward reach along +x in units when the game supplies no target.' },
    loopWidth: { default: 2.15, min: 0.8, max: 3.2, about: 'Sideways width of the oval curve the boomerang sweeps through, in units.' },
    time: { default: 1.05, min: 0.6, max: 1.16, about: 'Seconds the boomerang takes to fly out and return to the origin.' },
    size: { default: 0.64, min: 0.36, max: 0.95, about: 'Half-size of the spinning boomerang blade in units.' },
    spin: { default: 6, min: 2, max: 12, about: 'Whole rotations the boomerang makes across its flight; rounded to a whole number.' },
    trail: { default: 0.58, min: 0.2, max: 0.95, about: 'Length of the ribbon trail behind the blade, in seconds of flight.' },
    sparks: { default: 24, min: 0, max: 56, about: 'Wind sparks shed off the spinning wingtips per second; 0 for none.' },
    catchBurst: { default: 10, min: 0, max: 24, about: 'Sparkle glints popping when the boomerang is caught at the origin; 0 for none.' },
  },
  variants: {
    gale: {
      about: 'A sweeping emerald wind boomerang: wide oval arc, rapid spin and dense rushing wind sparks.',
      colors: ['#38e89e', '#0d8a6a', '#d8ff7a'],
      params: { reach: 5.4, loopWidth: 2.8, spin: 10, trail: 0.72, sparks: 48 },
    },
    chakram: {
      about: 'A fiery golden-crimson throwing ring: fast punchy throw, larger blade and a bright blazing catch.',
      colors: ['#ff8a1f', '#b81d24', '#fff078'],
      params: { reach: 4.6, loopWidth: 1.5, time: 0.82, size: 0.82, spin: 9, catchBurst: 20 },
      shake: 1.6,
    },
    frost: {
      about: 'A glacial crystal boomerang: slow graceful wide sweep with an icy blue-white ribbon trail.',
      colors: ['#74e4ff', '#2864d8', '#eefaff'],
      speed: 0.8,
      params: { reach: 4.8, loopWidth: 2.6, spin: 4, trail: 0.78, sparks: 32 },
    },
    shadow: {
      about: 'A silent spectral crescent: deep violet blade with a long dark trail and no bright catch flash.',
      colors: ['#9b4dff', '#35126b', '#4de8ff'],
      params: { reach: 5.0, loopWidth: 2.3, trail: 0.82, catchBurst: 0 },
      parts: { catch: { off: true } }, volume: 0,
    },
    quick: {
      about: 'A short, snappy close-range flick: compact loop, brisk return and light sparks.',
      params: { reach: 2.4, loopWidth: 1.1, time: 0.68, size: 0.48, trail: 0.34, sparks: 12, catchBurst: 6 },
      volume: 0.75,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
