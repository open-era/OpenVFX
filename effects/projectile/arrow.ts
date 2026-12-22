import { defineEffect, ease, fade, fall, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { arrowShaft } from '../../shapes/arrow-shaft.ts';

type Param =
  | 'flight'
  | 'arc'
  | 'reach'
  | 'length'
  | 'trail'
  | 'fletching'
  | 'flecks'
  | 'impactPuff';

const DURATION = 0.86;

/**
 * Arrow / crossbow bolt builder shared between normal and reduced-motion (`calm`) plays.
 * A thin, hard shaft with a pointed head flies along a parabolic arc set by `arc`, its nose
 * aligned to the curve tangent, trailing faint short air lines, with a release puff + tiny flecks
 * at the bow and a dead stop + small puff on arrival. No light and no burst.
 */
function buildArrow(fx: Fx<Param>, calm: boolean): void {
  const flight = fx.p.flight;
  const arc = fx.p.arc;
  const reach = fx.p.reach;
  const len = fx.p.length * Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  // Balance puff weight across soft themes (chunk 1) and flat themes (chunk 1.5..1.7).
  const P = 1 / Math.sqrt(chunk);

  // With a target the arrow flies from (0, 0) to target; without one it flies `reach` units across its centre.
  const startX = (): number => (fx.target ? 0 : -reach / 2);
  const goal = (): readonly [number, number] => fx.target ?? [reach / 2, 0];
  // Parabolic arc height `arc` at midpoint (k = 0.5): 4 * arc * k * (1 - k).
  const bow = arc * 4;

  // Smooth flight curve with a subtle hint of air drag toward the end of the arc.
  const progress = (age: number): number => {
    const raw = Math.min(1, Math.max(0, age / flight));
    return raw * 0.88 + ease.out(raw) * 0.12;
  };

  // Exact position along the arc; stops dead at the target once age >= flight.
  fx.motion((age) => {
    const k = progress(age);
    const sx = startX();
    const g = goal();
    return [lerp(sx, g[0], k), lerp(0, g[1], k) + bow * k * (1 - k)];
  });

  // Curve tangent angle so the arrow's nose points cleanly along its flight arc and locks on arrival.
  const tangentAt = (age: number): number => {
    const k = progress(Math.min(age, flight));
    const sx = startX();
    const g = goal();
    const dx = g[0] - sx;
    const dy = g[1] + bow * (1 - 2 * k);
    return Math.atan2(dy, dx);
  };

  // ---- 1. Release puff & tiny feather-like flecks left at the origin (world: true) ----
  const startAngle = tangentAt(0);
  fx.sprites({
    name: 'release',
    sprite: 'puff',
    at: 0,
    count: Math.max(3, Math.round(5 * n)),
    emit: 0.02,
    life: [0.18, 0.3],
    from: { shape: 'disc', r: 0.11 },
    dir: startAngle,
    spread: 1.2,
    speed: [0.6, 1.6],
    drag: 4.6,
    size: [0.24 * P, 0.36 * P],
    sizeOver: keys([0, 0.35], [0.22, 1], [1, 0]),
    rot: [0, TAU],
    color: ['core', 'primary', 'secondary'],
    alpha: soft ? 0.78 : 0.88,
    alphaOver: fall(0.35),
    glow: soft ? 0.34 : 0,
    flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.16 }, tilt: 0.25, dragZ: 4.6, flowZ: 0.08 },
    world: true,
  });

  const fleckCount = Math.round(fx.p.flecks * n);
  if (fleckCount >= 1) {
    // Two (or `flecks`) tiny feather-like flecks fluttering loose at release under real gravity.
    fx.sprites({
      name: 'release',
      sprite: 'petal',
      at: 0,
      count: fleckCount,
      emit: 0.02,
      life: [0.34, 0.56],
      from: { shape: 'disc', r: 0.1 },
      dir: startAngle + 0.15,
      spread: 1.5,
      speed: [0.7, 1.8],
      gravity: 2.3,
      drag: 2.5,
      wobble: { amp: 0.16, freq: 3.4 },
      size: [0.08, 0.12],
      aspect: [1.3, 1.8],
      sizeOver: keys([0, 0.6], [0.15, 1], [0.75, 0.85], [1, 0]),
      rot: [0, TAU],
      spin: [-6, 6],
      color: ['core', 'primary', 'secondary'],
      alpha: 0.96,
      alphaOver: fall(0.55),
      glow: soft ? 0.45 : 0,
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.16 }, tilt: 0.35, dragZ: 2.5, flowZ: 0.12 },
      world: true,
    });
  }

  // ---- 2. Faint, short trail of air lines behind the arrow ----
  const trailLen = fx.p.trail;
  const trailDur = Math.min(DURATION - 0.06, flight + trailLen * 0.75);
  const flightShare = Math.min(0.95, flight / Math.max(0.05, trailDur));
  // Slender main air slipstream line: crisp and understated, thinning cleanly to 0 right after impact.
  fx.trail({
    name: 'airTrail',
    at: 0,
    dur: trailDur,
    length: trailLen,
    segments: 20,
    width: (u) => {
      const base = (0.14 + 0.03 * Math.min(1.4, chunk)) * (len / 1.38);
      if (u < flightShare) return base * (u < 0.08 ? ease.out(u / 0.08) : 1);
      return base * Math.max(0, 1 - ease.out((u - flightShare) / Math.max(0.05, 1 - flightShare)));
    },
    color: ['secondary', 'primary', 'core'],
    alpha: (u) => {
      const top = soft ? 0.66 : 0.8;
      if (u < flightShare) return top;
      return top * Math.max(0, 1 - (u - flightShare) / Math.max(0.05, 1 - flightShare));
    },
    glow: soft ? 0.44 : 0,
  });

  // Short parallel air-line dashes slipping off the shaft during flight.
  if (!calm) {
    fx.sprites({
      name: 'airTrail',
      sprite: 'streak',
      at: 0.02,
      dur: Math.max(0.08, flight - 0.03),
      rate: Math.round(34 * n),
      life: [0.09, Math.min(0.18, trailLen + 0.04)],
      from: { shape: 'disc', r: 0.18 * len },
      dir: startAngle + Math.PI,
      spread: 0.32,
      speed: [0.3, 0.9],
      drag: 4,
      size: [0.038, 0.058],
      aspect: [4.2, 6.2],
      sizeOver: fall(0.25),
      alpha: soft ? 0.74 : 0.8,
      alphaOver: fade(0.1, 0.55),
      color: ['core', 'primary'],
      glow: soft ? 0.5 : 0,
      flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0.24 * len }, tilt: 0.22, dragZ: 4, flowZ: 0.12 },
      world: true,
      each: (p) => {
        const birthAge = Math.max(0, (p.i / Math.max(1, p.n)) * Math.max(0.08, flight - 0.03));
        p.rot = tangentAt(birthAge);
      },
    });
  }

  // ---- 3. The physical arrow shaft with pointed head & fletching ----
  // Flies along the arc with its nose following the curve, stops dead at impact, and settles cleanly away.
  const holdAfterHit = Math.min(0.24, Math.max(0.14, DURATION - flight - 0.05));
  const arrowDur = flight + holdAfterHit;
  const hitU = flight / arrowDur;
  const baseHalf = len * 0.64;
  const shaftThick = (soft ? 0.074 : 0.09) * Math.min(1.25, Math.sqrt(chunk));
  const arrowSize = (u: number): number => {
    if (u <= hitU) return baseHalf;
    const after = (u - hitU) / Math.max(1e-4, 1 - hitU);
    if (after < 0.48) return baseHalf;
    return baseHalf * Math.max(0, 1 - ease.in((after - 0.48) / 0.52));
  };
  const arrowRot = (u: number): number => {
    const age = u * arrowDur;
    const base = tangentAt(age);
    if (calm || age <= flight) return base;
    // Brief damped tail quiver right as the arrow stops dead in the target.
    const dt = age - flight;
    return base + 0.085 * Math.sin(dt * 52) * Math.exp(-dt * 18);
  };
  const arrowAlpha = (u: number): number => {
    if (!soft || u <= hitU) return 1;
    const after = (u - hitU) / Math.max(1e-4, 1 - hitU);
    return after < 0.42 ? 1 : Math.max(0, 1 - (after - 0.42) / 0.58);
  };

  fx.shape(arrowShaft, {
    name: 'arrow',
    facing: 'upright',
    at: 0,
    dur: arrowDur,
    size: arrowSize,
    rot: arrowRot,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    alpha: arrowAlpha,
    glow: soft ? 0.55 : 0,
    p: {
      thickness: shaftThick,
      head: 1.15,
      fletching: fx.p.fletching,
      sheen: soft ? 0.28 : 0,
    },
  });

  // 3D crossed broadhead barbs fanning into ±z so the head reads solidly from oblique angles.
  const headW = Math.max(shaftThick * 2.5, 0.19 * 1.15);
  for (const side of [-1, 1] as const) {
    fx.ribbon({
      name: 'arrow',
      at: 0,
      dur: arrowDur,
      segments: 2,
      path: (s, u) => {
        const sc = arrowSize(u);
        const ang = arrowRot(u);
        const lx = lerp(0.28, 0.9, s) * sc;
        const lz = side * headW * (1 - s) * sc;
        return [Math.cos(ang) * lx, Math.sin(ang) * lx, lz];
      },
      width: (u) => arrowSize(u) * Math.max(0.06, shaftThick * 1.1),
      taper: (s) => 1 - 0.72 * s,
      color: ['core', 'primary', 'core'],
      alpha: arrowAlpha,
      glow: soft ? 0.35 : 0,
    });
  }

  // 3D horizontal cross-vanes fanning into ±z to form true four-fletch feathers in space.
  const fAmt = Math.min(2, Math.max(0, fx.p.fletching));
  if (fAmt > 0.02) {
    const vaneH = 0.11 + 0.12 * fAmt;
    for (const side of [-1, 1] as const) {
      fx.ribbon({
        name: 'arrow',
        at: 0,
        dur: arrowDur,
        segments: 2,
        path: (s, u) => {
          const sc = arrowSize(u);
          const ang = arrowRot(u);
          const lx = lerp(-0.34, -0.8, s) * sc;
          const lz = side * lerp(shaftThick * 0.5, vaneH, s) * sc;
          return [Math.cos(ang) * lx, Math.sin(ang) * lx, lz];
        },
        width: (u) => arrowSize(u) * Math.max(0.075, shaftThick * 1.35),
        taper: (s) => 0.75 + 0.25 * (1 - Math.abs(2 * s - 1)),
        color: ['secondary', 'primary', 'secondary'],
        alpha: arrowAlpha,
        glow: soft ? 0.25 : 0,
      });
    }
  }

  // Two delicate helical 3D slipstream curls spinning behind the fletching during flight.
  if (!calm) {
    const curlDur = Math.max(0.12, flight + 0.04);
    for (const side of [-1, 1] as const) {
      fx.ribbon({
        name: 'airTrail',
        at: 0,
        dur: curlDur,
        segments: 12,
        path: (s, u) => {
          const ang = tangentAt(u * curlDur);
          const ca = Math.cos(ang), sa = Math.sin(ang);
          const back = -len * (0.48 + s * Math.min(1.5, trailLen * 4.8));
          const rad = (0.1 + 0.18 * s) * len * 0.6;
          const spin = u * 10 - s * 4.2 + (side > 0 ? 0 : Math.PI);
          const ly = Math.sin(spin) * rad;
          const lz = Math.cos(spin) * rad;
          return [ca * back - sa * ly, sa * back + ca * ly, lz];
        },
        width: (u) => 0.065 * (len / 1.38) * Math.sin(Math.min(1, u) * Math.PI),
        taper: (s) => 1 - s * 0.85,
        color: ['core', 'primary', 'secondary'],
        alpha: (u) => (soft ? 0.48 : 0.62) * (1 - Math.max(0, (u - 0.72) / 0.28)),
        glow: soft ? 0.35 : 0,
      });
    }
  }

  // ---- 4. Arrival: stops dead with a small puff at the nose (no burst, no light) ----
  const puffCount = Math.max(1, Math.round(fx.p.impactPuff * n));
  const puffScale = 0.82 + 0.055 * fx.p.impactPuff;
  const endAngle = tangentAt(flight);
  const noseOffset: readonly [number, number] = [Math.cos(endAngle) * len * 0.36, Math.sin(endAngle) * len * 0.36];
  const remain = Math.max(0.16, DURATION - flight - 0.04);

  // Small impact puff right where the pointed arrowhead embeds.
  fx.sprites({
    name: 'arrival',
    sprite: 'puff',
    at: flight,
    count: puffCount,
    emit: 0.02,
    life: [Math.min(0.18, remain * 0.65), Math.min(0.28, remain)],
    from: { shape: 'disc', r: 0.1, at: noseOffset },
    dir: endAngle + Math.PI,
    spread: 2.1,
    speed: [0.75 * puffScale, 2.1 * puffScale],
    drag: 5.0,
    size: [0.28 * puffScale * P, 0.42 * puffScale * P],
    sizeOver: keys([0, 0.3], [0.22, 1], [0.7, 0.9], [1, 0]),
    rot: [0, TAU],
    color: ['core', 'primary', 'secondary'],
    alpha: soft ? 0.88 : 0.94,
    alphaOver: fall(0.45),
    glow: soft ? 0.4 : 0,
    flight: { from3d: { shape: 'sphere', at: [noseOffset[0], noseOffset[1], 0], r: 0.16 }, tilt: 0.35, dragZ: 5.0, flowZ: 0.1 },
  });

  // Tiny dust specks kicked off the impact point, falling under real gravity.
  fx.sprites({
    name: 'arrival',
    sprite: 'mote',
    at: flight,
    count: Math.max(5, Math.round((puffCount + 2) * 0.95)),
    emit: 0.015,
    life: [Math.min(0.18, remain * 0.65), Math.min(0.28, remain)],
    from: { shape: 'point', at: noseOffset },
    dir: endAngle + Math.PI,
    spread: 1.8,
    speed: [1.5 * puffScale, 3.4 * puffScale],
    gravity: 9.0,
    drag: 2.4,
    size: [0.06, 0.095],
    sizeOver: fall(0.35),
    alphaOver: fall(0.45),
    color: ['core', 'primary', 'secondary'],
    glow: soft ? 0.48 : 0,
    flight: { from3d: { shape: 'sphere', at: [noseOffset[0], noseOffset[1], 0], r: 0.12 }, tilt: 0.45, dragZ: 2.4, flowZ: 0.14 },
  });

  // Subtle physical audio, light impact tap and the 'hit' signal at exact arrival.
  fx.feel(calm ? {} : { at: flight, shake: 0.06 });
  fx.sound('whoosh', { at: 0, volume: 0.55, pitch: 1.55 });
  fx.sound('hit', { at: flight, volume: 0.48, pitch: 1.15 });
  fx.signal('hit', flight);
}

export default defineEffect({
  id: 'projectile.arrow',
  title: 'Arrow',
  category: 'projectile',
  kind: 'trail',
  objects: ['arrow'],
  use: 'An arrow or crossbow bolt flies on a curved arc from origin to target with a faint air trail, release flecks and a small arrival puff, sending "hit" when it lands. Play it at the shooter with a target.',
  find: {
    en: ['arrow', 'crossbow bolt', 'bow shot', 'archery', 'curved arrow', 'dart', 'projectile arrow', 'ranged shot'],
    zh: ['箭矢', '弓箭', '弩箭', '抛物线箭', '射箭'],
  },
  events: ['attack.shoot', 'projectile.fire'],
  timing: 'once',
  duration: DURATION,
  extent: 2.55,
  center: [0, 0.25],
  // At max reach (14), length (2.0) and arc (2.6), flight spans -7..+7 with nose puff reaching ~8.9 units.
  extentMax: 9.2,
  elemental: true,
  params: {
    flight: { default: 0.46, min: 0.18, max: 0.64, about: 'Seconds the arrow takes to fly from origin to target.' },
    arc: { default: 0.72, min: 0, max: 2.6, about: 'Height of the curved flight arc at its midpoint, in units; 0 shoots flat like a heavy crossbow bolt.' },
    reach: { default: 3.6, min: 1.8, max: 14, about: 'Distance flown along +x when the game gives no target, in units.' },
    length: { default: 1.38, min: 0.7, max: 2.0, about: 'Length of the arrow shaft and pointed head in units.' },
    trail: { default: 0.16, min: 0.04, max: 0.34, about: 'Length of the faint air-line trail behind the arrow, in seconds of flight.' },
    fletching: { default: 1, min: 0, max: 1.6, about: 'Size of the tail fletching vanes: 0 is a bare bolt, 1.6 is broad feathers.' },
    flecks: { default: 2, min: 0, max: 8, about: 'Tiny feather-like flecks shaken loose at release; rounded to a whole number.' },
    impactPuff: { default: 6, min: 1, max: 14, about: 'Puffs and size of the small impact dust puff where the arrow stops dead on arrival.' },
  },
  variants: {
    crossbow: {
      about: 'A heavy crossbow bolt: fast, flat trajectory in steel tones with minimal fletching and a brisk air trail.',
      colors: ['#b8c7d9', '#4a5a70', '#eef6ff'],
      params: { flight: 0.24, arc: 0.15, length: 1.35, fletching: 0.25, trail: 0.14, flecks: 0, impactPuff: 9 },
    },
    longbow: {
      about: 'A high-arching war-bow shot: tall parabolic lob, long wooden shaft, broad feathers and a longer air slipstream.',
      colors: ['#d49b54', '#6e4219', '#fff0cf'],
      params: { flight: 0.62, arc: 2.2, length: 1.5, fletching: 1.4, trail: 0.26, flecks: 5 },
    },
    poison: {
      about: 'A venomous hunter dart: vivid toxic-green shaft shedding extra flecks on release and a dense green puff on arrival.',
      colors: ['#7dff38', '#2a7314', '#d4ff8a'],
      params: { flight: 0.42, arc: 0.65, flecks: 6, impactPuff: 11 },
    },
    ballista: {
      about: 'A siege ballista spear: oversized bolt flying heavy and flat with a longer trail, dense impact puff and firmer shake.',
      shake: 2.5,
      params: { length: 1.75, arc: 0.35, flight: 0.54, trail: 0.24, impactPuff: 13 },
    },
    ghost: {
      about: 'A spectral phantom arrow: pale violet shaft gliding smoothly on a gentle arc with no release puff or flecks.',
      colors: ['#a38cff', '#442b99', '#e5dbff'],
      opacity: 0.9,
      params: { arc: 0.5, length: 1.62, trail: 0.3, fletching: 1.2 },
      parts: { release: { off: true } },
    },
  },
  build(fx) {
    buildArrow(fx, false);
  },
  reduced(fx) {
    buildArrow(fx, true);
  },
});
