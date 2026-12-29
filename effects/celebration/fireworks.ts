import { clamp01, defineEffect, ease, fade, keys, TAU } from '../../core/index.ts';
import type { Fx, Particle, Role } from '../../core/index.ts';
import { burst, glow, ring } from '../../shapes/basic.ts';

type Params = 'rate' | 'burstSize' | 'area' | 'stars' | 'climb' | 'crackle' | 'hang' | 'droop';

/** Four seconds: a whole number of drawings at both 15 fps (toon) and 12 fps (pixel), so stepped themes loop cleanly. */
const PERIOD = 4;
/** Release time after stop() so in-flight stars finish cleanly without popping. */
const RELEASE = 1;
/** Drag on climbing rockets so they shoot up fast and hesitate at the apex before bursting. */
const CLIMB_DRAG = 5.0;
/** Real downward gravity pulling against climbing rockets so even their ascent responds to Styling.gravity. */
const ROCKET_GRAV = 1.8;
/** Drag on bursting peony stars so they spread fast, hang in a round sphere, then sag under gravity. */
const STAR_DRAG = 2.9;
/** Colour roles cycled across shells: each shell bursts in one vivid role, and every role follows Styling.colors. */
const SHELL_ROLES: readonly Role[] = ['primary', 'secondary', 'accent', 'gold'];

interface Shell {
  launchAt: number;
  climbDur: number;
  burstAt: number;
  launchX: number;
  bottomY: number;
  burstX: number;
  burstY: number;
  role: Role;
  sizeScale: number;
  starScale: number;
  crackles: boolean;
}

/** Build the seeded shell schedule inside one 4 s period. */
function planShells(fx: Fx<Params>, calm: boolean): readonly Shell[] {
  const count = Math.max(2, Math.min(8, Math.round(fx.p.rate * PERIOD)));
  const slot = PERIOD / count;
  const halfW = fx.p.area * 0.5;
  const climb = fx.p.climb;
  const bottomY = -2.25 * climb;
  const crackleCount = fx.p.crackle > 0 ? Math.max(1, Math.round(count * fx.p.crackle)) : 0;

  // Seeded permutation of horizontal lanes so consecutive shells fill the sky without piling on one spot.
  const lanes: number[] = [];
  for (let i = 0; i < count; i += 1) {
    lanes.push(count === 1 ? 0 : -1 + (2 * (i + 0.5)) / count);
  }
  for (let i = lanes.length - 1; i > 0; i -= 1) {
    const j = fx.rand.int(i + 1);
    const tmp = lanes[i]!;
    lanes[i] = lanes[j]!;
    lanes[j] = tmp;
  }

  // Pick which shells carry a secondary crackle pop.
  const crackleOrder: number[] = [];
  for (let i = 0; i < count; i += 1) crackleOrder.push(i);
  for (let i = crackleOrder.length - 1; i > 0; i -= 1) {
    const j = fx.rand.int(i + 1);
    const tmp = crackleOrder[i]!;
    crackleOrder[i] = crackleOrder[j]!;
    crackleOrder[j] = tmp;
  }
  const crackleSet = new Set(crackleOrder.slice(0, crackleCount));

  // Starting colour offset from seed so different seeds open with different shell hues.
  const roleOffset = fx.rand.int(SHELL_ROLES.length);
  const shells: Shell[] = [];
  for (let i = 0; i < count; i += 1) {
    // Shell 0 launches immediately at 0 so the show opens right away; later shells jitter within +/- 16% of a slot
    // (0.68 to 1.32 s spacing at the default 4 shells per 4 s loop).
    const launchAt = i === 0
      ? 0
      : Math.max(0.2, Math.min(PERIOD - 0.14, i * slot + fx.rand.range(-0.16, 0.16) * slot));
    const climbDur = calm ? fx.rand.range(0.44, 0.52) : fx.rand.range(0.36, 0.46);
    const pauseDur = calm ? 0.08 : fx.rand.range(0.05, 0.08);
    const burstAt = launchAt + climbDur + pauseDur;

    const lane = lanes[i] ?? 0;
    const burstX = (lane * 0.58 + fx.rand.range(-0.08, 0.08)) * halfW;
    const tilt = fx.rand.range(-0.3, 0.3) * Math.min(1, halfW / 2.2);
    const launchX = Math.max(-halfW * 0.72, Math.min(halfW * 0.72, burstX + tilt));
    const burstY = fx.rand.range(0.28, 1.35) * climb;
    const role = SHELL_ROLES[(roleOffset + i) % SHELL_ROLES.length]!;
    const sizeScale = fx.rand.range(0.88, 1.12);
    const starScale = fx.rand.range(0.78, 1.24);

    shells.push({
      launchAt,
      climbDur,
      burstAt,
      launchX,
      bottomY,
      burstX,
      burstY,
      role,
      sizeScale,
      starScale,
      crackles: crackleSet.has(i),
    });
  }
  return shells;
}

/** Shared builder for full and reduced-motion fireworks. */
function make(fx: Fx<Params>, calm: boolean): void {
  const shells = planShells(fx, calm);
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const lightBg = fx.look.backdrop === 'light';
  const k = Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const hang = fx.p.hang;
  const droop = fx.p.droop;
  const burstBaseR = 1.92 * fx.p.burstSize;

  // On light backgrounds neon turns `core` into a deep ink blue; using the shell's own role keeps each burst pure.
  const hotFor = (role: Role): Role => (lightBg ? role : 'core');

  // Smooth endings on stop(): soft themes fade gracefully; flat themes shrink solidly so no ghost or checkerboard shows.
  const closeMark = soft
    ? { alpha: keys([0, 1], [0.7, 0]), size: keys([0, 1], [0.85, 0.25]) }
    : { size: keys([0, 1], [0.36, 0]) };
  const closeGlow = soft
    ? { alpha: keys([0, 1], [0.55, 0]) }
    : { size: keys([0, 1], [0.3, 0]) };
  const closeLight = { alpha: keys([0, 1], [0.65, 0]) };

  // ---- Pass 1: Soft burst glows and dynamic lights (drawn behind all particles so consecutive sprites batch into one draw call).
  const apexOf = (sh: Shell): readonly [number, number] => {
    const totalClimb = sh.burstAt - sh.launchAt;
    const dT = Math.max(0.05, (1 - Math.exp(-CLIMB_DRAG * totalClimb)) / CLIMB_DRAG);
    const gT = (totalClimb - dT) / CLIMB_DRAG;
    return [sh.burstX + fx.look.wind * gT, sh.burstY + (ROCKET_GRAV * (1 - fx.look.gravity) + fx.look.lift) * gT];
  };

  for (const sh of shells) {
    const R = burstBaseR * sh.sizeScale;
    const hot = hotFor(sh.role);
    const [bx, by] = apexOf(sh);
    const glowDur = (calm ? 0.65 : 0.62) * hang;
    const glowFrac = Math.min(0.9, glowDur / PERIOD);

    if (soft) {
      // Soft atmospheric sky glow lighting the area around each burst, kept within WCAG flash and blown-out limits.
      const peakAlpha = calm ? (lightBg ? 0.16 : 0.34) : (lightBg ? 0.22 : 0.62);
      fx.shape(glow, {
        name: 'glow',
        at: sh.burstAt,
        dur: PERIOD,
        pos: [bx, by],
        size: (u) => {
          const t = u / glowFrac;
          if (t >= 1) return 0;
          return R * (0.56 + 0.96 * ease.outCubic(t));
        },
        color: sh.role,
        color2: hot,
        glow: 0.92,
        alpha: (u) => {
          const t = u / glowFrac;
          if (t >= 1) return 0;
          return peakAlpha * keys([0, 0], [0.14, 1], [0.5, 0.62], [1, 0])(t);
        },
        p: { radius: 0.88, power: lightBg ? 2.0 : 1.65 },
        close: closeGlow,
      });

      // Crisp luminous starburst flash at shell break so fireworks pop vividly against dark night skies.
      const flashDur = (calm ? 0.26 : 0.24) * hang;
      const flashFrac = Math.min(0.4, flashDur / PERIOD);
      fx.shape(burst, {
        name: 'glow',
        at: sh.burstAt,
        dur: PERIOD,
        pos: [bx, by],
        size: (u) => {
          const t = u / flashFrac;
          if (t >= 1) return 0;
          return R * (0.16 + 0.26 * Math.sin(Math.PI * t));
        },
        color: sh.role,
        color2: hot,
        glow: 0.96,
        alpha: (u) => {
          const t = u / flashFrac;
          if (t >= 1) return 0;
          return (lightBg ? 0.72 : 0.96) * keys([0, 0], [0.18, 1], [0.58, 0.72], [1, 0])(t);
        },
        p: { spikes: 8, inner: 0.34, sharp: 1.9, jitter: 0.24, radius: 0.84 },
        close: closeGlow,
      });
    } else {
      // Flat themes (toon, pixel): a crisp expanding burst ring that thins to 0 at full opacity (no grey smudge or dither).
      const popDur = calm ? 0.26 : 0.22;
      const popFrac = Math.min(0.4, popDur / PERIOD);
      fx.shape(ring, {
        name: 'glow',
        at: sh.burstAt,
        dur: PERIOD,
        pos: [bx, by],
        size: (u) => {
          const t = u / popFrac;
          if (t >= 1) return 0;
          return R * (0.2 + 0.55 * ease.outCubic(t));
        },
        color: sh.role,
        color2: hot,
        glow: 0.25,
        alpha: 1,
        p: {
          radius: 0.72,
          width: (u) => {
            const t = u / popFrac;
            if (t >= 1) return 0;
            return (calm ? 0.12 : pixel ? 0.15 : 0.18) * (1 - ease.out(t));
          },
          bloom: 0,
        },
        close: closeGlow,
      });
    }

    // Dynamic 3D scene light at each burst.
    fx.light({
      name: 'glow',
      at: sh.burstAt,
      dur: PERIOD,
      pos: [bx, by],
      color: sh.role,
      radius: R * 3.8,
      intensity: (u) => {
        const t = u / glowFrac;
        if (t >= 1) return 0;
        return (calm ? 0.9 : 1.7) * keys([0, 0], [0.12, 1], [1, 0])(t);
      },
      close: closeLight,
    });
  }

  // ---- Pass 2: Climbing rockets, fizzing trails, bursting peony stars and crackling pops (batched into one marks draw item).
  for (const sh of shells) {
    const R = burstBaseR * sh.sizeScale;
    const hot = hotFor(sh.role);
    const totalClimb = sh.burstAt - sh.launchAt;
    const dx = sh.burstX - sh.launchX;
    const dy = sh.burstY - sh.bottomY;
    const dT = Math.max(0.05, (1 - Math.exp(-CLIMB_DRAG * totalClimb)) / CLIMB_DRAG);
    const gT = (totalClimb - dT) / CLIMB_DRAG;
    const vx0 = dx / dT;
    const vy0 = (dy + ROCKET_GRAV * gT) / dT;
    const rocketSpeed = Math.hypot(vx0, vy0);
    const climbDir = Math.atan2(vy0, vx0);
    const [bx, by] = apexOf(sh);

    // 1. Climbing rocket head: shoots from the bottom against real gravity, decelerates, pauses at the apex, then bursts.
    fx.sprites({
      name: 'rockets',
      at: sh.launchAt,
      dur: PERIOD,
      sprite: 'mote',
      count: 1,
      life: totalClimb,
      from: { shape: 'point', at: [sh.launchX, sh.bottomY] },
      dir: climbDir,
      spread: 0,
      speed: rocketSpeed,
      drag: CLIMB_DRAG,
      gravity: ROCKET_GRAV,
      size: soft ? 0.21 : 0.125,
      aspect: soft ? 2.2 : pixel ? 1 : 1.5,
      rot: 'velocity',
      sizeOver: keys([0, 0.75], [0.15, 1.05], [0.85, 0.9], [0.97, 1.35], [1, 0.2]),
      alphaOver: keys([0, 0.7], [0.08, 1], [0.92, 1], [1, 0]),
      color: [hot, 'gold', sh.role],
      glow: 1,
      close: closeMark,
    });

    // 2. Fizzing rocket trail: sparks emitted along the climbing path, fanning backward and falling under real gravity.
    // The core already halves density in reduced motion, so counts are not thinned a second time here.
    // Split the climb into short emission windows. Each cloud starts at the
    // head's position, then drifts independently under the game's forces.
    const windows = 10;
    const interval = sh.climbDur / windows;
    for (let i = 0; i < windows; i += 1) {
      const t = (i + 0.5) * interval;
      const distance = (1 - Math.exp(-CLIMB_DRAG * t)) / CLIMB_DRAG;
      const accel = (t - distance) / CLIMB_DRAG;
      const x = sh.launchX + vx0 * distance + fx.look.wind * accel;
      const y = sh.bottomY + vy0 * distance + (fx.look.lift - ROCKET_GRAV * fx.look.gravity) * accel;
      fx.sprites({
        name: 'trails',
        at: sh.launchAt + i * interval,
        dur: PERIOD,
        sprite: 'spark',
        count: 30 * k / windows,
        emit: interval,
        life: [0.18, 0.34],
        from: { shape: 'point', at: [x, y] },
        dir: climbDir + Math.PI,
        spread: 0.9,
        speed: [0.65, 2.0],
        drag: 3.4,
        gravity: 3.2,
        size: soft ? [0.1, 0.15] : pixel ? [0.072, 0.098] : [0.088, 0.125],
        aspect: soft ? [1.8, 2.8] : pixel ? [1, 1.25] : [1.4, 2.1],
        sizeOver: keys([0, 0.85], [0.25, 1], [1, 0.12]),
        alphaOver: fade(0.05, 0.55),
        color: [hot, 'gold', sh.role],
        glow: 0.95,
        each: (p: Particle) => {
          if (!calm && p.u > 0.35) {
            const flick = 0.65 + 0.35 * Math.sin(p.age * 32 + p.r[0] * TAU);
            if (soft) p.alpha *= flick;
            else p.size *= 0.8 + 0.2 * flick;
          }
        },
        close: closeMark,
      });
    }

    // 3. Peony sphere burst: 40 to 80 stars (at default params) in one role per shell.
    // Split into an outer spherical dome (~70%) and inner volumetric stars (~30%) so the 2D projection reads as a
    // lush 3D sphere of stars that spread fast, hang, sag under gravity and twinkle out.
    const totalStars = Math.round(fx.p.stars * sh.starScale * n);
    const outerStars = Math.max(10, Math.round(totalStars * 0.7));
    const innerStars = Math.max(5, totalStars - outerStars);
    const starLifeMin = 1.05 * hang;
    const starLifeMax = 1.52 * hang;
    const spreadTime = Math.min(1.15, starLifeMax * 0.78);
    const starDecel = (1 - Math.exp(-STAR_DRAG * spreadTime)) / STAR_DRAG;
    const burstSpeed = (R / Math.max(0.1, starDecel)) * (calm ? 0.88 : 1);
    const starGravity = (calm ? 1.25 : 2.1) * droop;

    const starTwinkle = (p: Particle): void => {
      // Luminous outward streaks early in the burst, relaxing into glowing hanging stars as drag slows them.
      const speed = Math.hypot(p.vx, p.vy);
      if (soft) {
        p.aspect = 1.15 + clamp01(speed / Math.max(1, burstSpeed * 0.5)) * 3.1;
      } else if (!pixel) {
        p.aspect = 1 + clamp01(speed / Math.max(1, burstSpeed * 0.68)) * 1.15;
      }
      // Twinkle out in the second half of life: alpha sparkle on soft themes, crisp size pulse on flat themes.
      if (!calm && p.u > 0.45) {
        const phase = (p.u - 0.45) / 0.55;
        const tw = 0.5 + 0.5 * Math.sin(p.age * (15 + 14 * p.r[0]) + p.r[1] * TAU);
        if (soft) p.alpha *= 1 - phase * 0.45 * (1 - tw);
        else p.size *= 1 - phase * 0.36 * (1 - tw);
      }
    };

    // Outer sphere dome stars (sleek comet-streaked peony shell).
    fx.sprites({
      name: 'stars',
      at: sh.burstAt,
      dur: PERIOD,
      sprite: 'spark',
      count: outerStars,
      emit: calm ? 0.06 : 0.02,
      life: [starLifeMin, starLifeMax],
      from: { shape: 'disc', r: 0.1 * R, at: [bx, by] },
      speed: [burstSpeed * 0.74, burstSpeed * 1.04],
      drag: STAR_DRAG,
      gravity: starGravity,
      size: soft ? [0.105, 0.155] : pixel ? [0.08, 0.11] : [0.11, 0.15],
      aspect: 1,
      rot: 'velocity',
      sizeOver: keys([0, 0.42], [0.1, 1.02], [0.42, 1.08], [0.78, 0.82], [1, 0.08]),
      alphaOver: keys([0, 0.92], [0.06, 1], [0.75, 1], [1, 0]),
      color: lightBg ? [sh.role, sh.role, sh.role, sh.role] : (soft ? [hot, sh.role, sh.role, sh.role] : [hot, sh.role, sh.role, sh.role, sh.role]),
      glow: soft ? 0.95 : 0.25,
      each: starTwinkle,
      close: closeMark,
    });

    // Inner volumetric sphere stars (the stars heading toward and away from the viewer, plus glowing centres).
    fx.sprites({
      name: 'stars',
      at: sh.burstAt,
      dur: PERIOD,
      sprite: 'mote',
      count: innerStars,
      emit: calm ? 0.06 : 0.02,
      life: [starLifeMin * 0.85, starLifeMax * 0.95],
      from: { shape: 'disc', r: 0.12 * R, at: [bx, by] },
      speed: [burstSpeed * 0.18, burstSpeed * 0.72],
      drag: STAR_DRAG,
      gravity: starGravity * 0.92,
      size: soft ? [0.125, 0.18] : pixel ? [0.075, 0.105] : [0.1, 0.14],
      sizeOver: keys([0, 0.42], [0.12, 1.02], [0.45, 1.06], [0.78, 0.8], [1, 0.08]),
      alphaOver: keys([0, 0.92], [0.06, 1], [0.74, 0.96], [1, 0]),
      color: lightBg ? [sh.role, sh.role, sh.role] : [hot, sh.role, sh.role, sh.role],
      glow: soft ? 0.96 : 0.25,
      each: starTwinkle,
      close: closeMark,
    });

    // 4. Secondary crackle pops: tiny bright sparks popping around the sagging sphere on crackling shells.
    if (sh.crackles) {
      const crackleDelay = 0.56 * hang;
      const crackleAt = sh.burstAt + crackleDelay;
      // Follow the stars through the whole pop. Each group inherits the
      // velocity of the cloud as well as its displacement at emission.
      const steps = 6;
      const step = (calm ? 0.3 : 0.24) / steps;
      const ax = fx.look.wind;
      const ay = fx.look.lift - starGravity * fx.look.gravity;
      for (let j = 0; j < steps; j += 1) {
        const age = crackleDelay + (j + 0.5) * step - (calm ? 0.03 : 0.01);
        const d = (1 - Math.exp(-STAR_DRAG * age)) / STAR_DRAG;
        const g = (age - d) / STAR_DRAG;
        const drift = Math.hypot(ax, ay) * d;
        const spreadAtCrackle = burstSpeed * 0.86 * d;
        fx.sprites({
          name: 'crackle',
          at: crackleAt + j * step,
          dur: PERIOD,
          sprite: soft ? 'mote' : 'spark',
          count: 34 * k / steps,
          emit: step,
          life: [0.22, 0.38],
          from: { shape: 'disc', r: spreadAtCrackle * 0.94, at: [bx + ax * g, by + ay * g] },
          dir: Math.atan2(ay, ax),
          spread: 2 * Math.atan2(2, drift) + Math.PI / (1 + drift * drift),
          speed: [Math.max(0.4, drift - 1.2), drift + 1.5],
          drag: STAR_DRAG,
          gravity: starGravity,
          size: soft ? [0.105, 0.155] : pixel ? [0.068, 0.096] : [0.085, 0.12],
          aspect: soft ? 1 : pixel ? 1 : [1.1, 1.6],
          rot: soft ? 0 : 'velocity',
          sizeOver: keys([0, 0.35], [0.2, 1.25], [0.68, 0.72], [1, 0.05]),
          alphaOver: keys([0, 0.5], [0.15, 1], [0.72, 0.92], [1, 0]),
          color: [hot, sh.role, sh.role, 'gold'],
          glow: soft ? 0.98 : 0.3,
          each: (p: Particle) => {
            if (!calm) {
              const pop = 0.5 + 0.5 * Math.sin(p.age * 40 + p.r[0] * TAU);
              if (soft) p.alpha *= pop;
              else p.size *= 0.76 + 0.24 * pop;
            }
          },
          close: closeMark,
        });
      }
    }
  }

  // Timed cues are one-shots. Accent the launch, then keep a quiet shimmer
  // under the full display. The host releases it as soon as the show stops.
  fx.sound('whoosh', { volume: 0.24, pitch: 1.2 });
  fx.sound('pop', { volume: 0.24, pitch: 0.9 });
  fx.sound('sparkle', { loop: true, volume: 0.09 + 0.08 * fx.p.crackle, pitch: 0.86 + 0.15 * fx.p.rate });
  if (!calm) fx.feel({ shake: 0.06 });
}

export default defineEffect({
  id: 'celebration.fireworks',
  title: 'Fireworks',
  category: 'celebration',
  use: 'A celebratory night-sky fireworks show: play it over a stage, victory screen or festival sky and stop it when the celebration ends.',
  find: {
    en: ['fireworks', 'celebration', 'victory fireworks', 'peony', 'rockets', 'festival', 'pyrotechnics', 'sky burst', 'new year'],
    zh: ['烟花', '焰火', '庆祝', '胜利烟花', '礼花', '节日', '烟火表演'],
  },
  events: [],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.15,
  extent: 4.2,
  // Covers area up to 10, burstSize up to 1.8 and climb up to 1.5 with glow quads included.
  extentMax: 7.4,
  params: {
    rate: { default: 1, min: 0.5, max: 2, about: 'Shells launched per second: 1 launches four shells per 4 s loop (0.66 to 1.33 s apart), 2 is a rapid finale.' },
    burstSize: { default: 1, min: 0.5, max: 1.8, about: 'Radius of each peony burst sphere, as a share of the usual spread.' },
    area: { default: 5.5, min: 2, max: 10, about: 'Width of the sky area across which rockets launch and burst, in units.' },
    stars: { default: 56, min: 24, max: 84, about: 'Average number of stars per shell burst (varied per shell around this count).' },
    climb: { default: 1, min: 0.5, max: 1.5, about: 'How high rockets climb from the bottom of the area before bursting, as a share of the usual height.' },
    crackle: { default: 0.5, min: 0, max: 1, about: 'Share of shells that pop with a second burst of tiny crackling sparks; 0 for pure peony shells, 1 for every shell.' },
    hang: { default: 1, min: 0.6, max: 1.5, about: 'How long bursting stars hang and twinkle before fading out, as a share of the usual life.' },
    droop: { default: 1, min: 0.3, max: 2, about: 'How heavily stars sag under gravity as they spread: 0.3 holds a tight sphere, 2 droops like willow fronds.' },
  },
  variants: {
    finale: {
      about: 'A grand finale: rapid, wide bursts with dense stars and crackling pops filling the sky.',
      params: { rate: 2, burstSize: 1.35, stars: 78, crackle: 1, area: 7.5 },
      volume: 1.2,
    },
    willow: {
      about: 'Golden weeping willows: slow, heavy-drooping gold showers that hang long without crackle.',
      colors: ['#ffd24a', '#ff9a2e', '#fff4b8'],
      params: { rate: 0.75, burstSize: 1.25, droop: 2, hang: 1.45, crackle: 0 },
      parts: { crackle: { off: true } },
      speed: 0.85,
    },
    mini: {
      about: 'Small backyard rockets: compact, quick pops in a tight area with fewer stars and softer sound.',
      params: { area: 2.5, burstSize: 0.76, climb: 0.65, stars: 44, hang: 0.85 },
      parts: { stars: { size: 1.3 }, trails: { size: 1.16 } },
      volume: 0.65,
    },
    pastel: {
      about: 'Soft pastel festival: dreamy rose, violet and mint blossoms with gentle hang and no rocket trails.',
      colors: ['#ff8fd4', '#9e8cff', '#8ef5d4', '#fff7fb'],
      params: { rate: 1, burstSize: 1.15, droop: 0.55, hang: 1.3, crackle: 0.25 },
      parts: { trails: { off: true } },
    },
    crackleStorm: {
      about: 'All-crackle barrage: fast starry shells bursting with sparkling secondary pops in electric cyan and lime.',
      colors: ['#3df5ff', '#2bff88', '#e6ff5c'],
      params: { rate: 1.75, burstSize: 0.9, stars: 44, crackle: 1, hang: 0.8 },
      shapes: { spark: 'star' },
    },
  },
  source: 'fireworks/peony-burst',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
