import { bump, defineEffect, ease, fade, fall, keys, lerp, ramp, TAU } from '../../core/index.ts';
import type { Fx, Particle, Role } from '../../core/index.ts';
import { burst, disc, glow, ring, screenTint } from '../../shapes/basic.ts';
import { bossCrack } from '../../shapes/boss-crack.ts';
import { ripple } from '../../shapes/warp.ts';

type Param =
  | 'size'
  | 'buildup'
  | 'beams'
  | 'beamReach'
  | 'pops'
  | 'bloom'
  | 'ringReach'
  | 'embers'
  | 'sparks';

const DURATION = 3.5;
const PAUSE = 0.18;
// Extra margin around rings and discs so their glow never clips against the quad edge.
const ROOM = 1.24;
const UP = Math.PI / 2;

/** Hot blast puffs shine bright while burning and cool as they expand. */
const cooling = (p: Particle): void => {
  p.glow *= (1 - p.u) * (1 - p.u);
};

/**
 * Shared builder for both normal and reduced-motion (`calm`) plays.
 * Phases:
 *  1. Build-up (0 .. buildup): fracturing core + beams cracking out one by one + accelerating small blasts + growing shake.
 *  2. Pause beat (buildup .. climax): 100 ms hit-stop, beams snap inward, core pinches to a blazing pinpoint.
 *  3. Climax & aftermath (climax .. 3.5 s): floor shockwave sweeping out under a huge bright bloom + single flash pulse +
 *     fading light + drifting embers.
 */
function buildBossDeath(fx: Fx<Param>, calm: boolean): void {
  const R = fx.p.size * Math.sqrt(fx.intensity);
  const n = fx.intensity;
  const buildup = fx.p.buildup;
  const climax = buildup + PAUSE;
  const tail = Math.max(0.6, fx.duration - climax);
  const soft = fx.look.edge > 0.2;
  const chunk = fx.look.chunk;
  const P = R / Math.sqrt(chunk);

  // ---- 1. Fracturing core & pre-detonation pinch (0 .. climax + 0.03) ----
  // Opened and closed by size rather than alpha so pixel themes never dither into a checkerboard.
  const coreDur = climax + 0.03;
  const pauseStartU = buildup / coreDur;
  const climaxU = climax / coreDur;
  const coreQuad = 1.38 * R;
  fx.shape(bossCrack, {
    name: 'core',
    at: 0,
    dur: coreDur,
    size: (u) => {
      if (u < 0.06) return coreQuad * ease.outCubic(u / 0.06);
      if (u < pauseStartU) return coreQuad * (0.95 + 0.22 * ease.in((u - 0.06) / Math.max(1e-4, pauseStartU - 0.06)));
      if (u < climaxU) return coreQuad * lerp(1.17, 0.56, ease.inOut((u - pauseStartU) / Math.max(1e-4, climaxU - pauseStartU)));
      return coreQuad * 0.56 * (1 - (u - climaxU) / Math.max(1e-4, 1 - climaxU));
    },
    rot: fx.rand.angle(),
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    glow: 0.9,
    alpha: 1,
    p: {
      radius: 0.58,
      cracks: Math.min(10, Math.max(4, Math.round(fx.p.beams * 0.75))),
      progress: (u) => ease.in(Math.min(1, u / pauseStartU)),
      pinch: (u) => (u <= pauseStartU ? 0 : ease.outCubic(Math.min(1, (u - pauseStartU) / Math.max(1e-4, climaxU - pauseStartU)))),
    },
  });

  if (soft) {
    fx.shape(glow, {
      name: 'core',
      at: 0,
      dur: climax + 0.04,
      size: ramp(0.8 * R, 2.2 * R, ease.in),
      color: 'primary',
      color2: 'core',
      glow: 1,
      alpha: keys([0, 0], [0.12, 0.32], [pauseStartU, 0.88], [climaxU, 0.96], [1, 0]),
      p: { radius: 0.85, power: 1.8 },
    });
  }

  // ---- 2. Escalating cracking light beams (one at a time, quickening rhythm) ----
  // Taper flares from the crack and narrows to a piercing spear tip (no blunt flat-cut ends).
  const beamCount = Math.round(fx.p.beams);
  const baseAngle = fx.rand.angle();
  // Golden-angle step spreads consecutive beams to opposing sides rather than clumping.
  const golden = TAU * 0.381966;
  const beamReach = fx.p.beamReach * R;
  const beamTaper = (s: number): number => {
    const flare = 0.14 + 0.96 * Math.sin(Math.min(1, s * 1.12) * Math.PI * 0.62);
    const tip = s > 0.7 ? 1 - ease.in((s - 0.7) / 0.3) : 1;
    return Math.max(0.02, flare * tip);
  };

  for (let i = 0; i < beamCount; i += 1) {
    const frac = beamCount > 1 ? i / (beamCount - 1) : 0;
    // Quickening emergence: wide spacing early, frantic crescendo right before the pause beat.
    const startAt = buildup * 0.85 * (1 - (1 - frac) ** 1.65);
    const beamDur = Math.max(0.16, climax - startAt + 0.01);
    const angle = baseAngle + i * golden + fx.rand.range(-0.18, 0.18);
    // Hero beams pierce longer and wider for a dynamic asymmetric silhouette.
    const hero = i % 3 === 0 ? 1.16 : 0.88;
    const len = beamReach * hero * fx.rand.range(0.86, 1.06) * (0.72 + 0.28 * frac);
    const maxW = (0.37 + 0.22 * frac) * hero * R * (calm ? 0.85 : 1);
    const cos = Math.cos(angle);
    const sin = Math.sin(angle);
    const zSlope = Math.sin(i * 1.9 + baseAngle) * 0.58;
    const innerR = 0.06 * R;

    const pinchAtU = Math.min(0.94, Math.max(0.2, (buildup - startAt) / beamDur));
    const shootEndU = Math.min(pinchAtU * 0.65, 0.15 / beamDur);

    // Outer coloured light lance radiating in 3D space.
    fx.ribbon({
      name: 'beams',
      at: startAt,
      dur: beamDur,
      segments: 10,
      path: (s): [number, number, number] => {
        const d = innerR + (len - innerR) * s;
        return [cos * d, sin * d, zSlope * d];
      },
      head: (u) => {
        if (u < pinchAtU) return ease.outExpo(Math.min(1, u / Math.max(0.04, shootEndU)));
        // During the beat, beams retract slightly inward as they pinch shut (dramatic inhale).
        const pT = (u - pinchAtU) / Math.max(1e-4, 1 - pinchAtU);
        return 1 - 0.45 * ease.in(Math.min(1, pT));
      },
      tail: 0,
      width: (u) => {
        if (u < shootEndU) return maxW * (0.25 + 0.75 * ease.outCubic(u / Math.max(0.04, shootEndU)));
        if (u < pinchAtU) {
          const buildT = (u - shootEndU) / Math.max(1e-4, pinchAtU - shootEndU);
          const swell = calm ? 1 + 0.18 * buildT : 1 + 0.28 * buildT + 0.07 * Math.sin(buildT * TAU * 1.5);
          return maxW * swell;
        }
        const pT = (u - pinchAtU) / Math.max(1e-4, 1 - pinchAtU);
        return maxW * 1.25 * (1 - ease.outCubic(Math.min(1, pT)));
      },
      taper: beamTaper,
      color: ['core', 'primary', 'secondary'],
      alpha: 0.98,
      glow: 0.9,
    });

    // Hot white-core spine running down the centre of the beam.
    fx.ribbon({
      name: 'beams',
      at: startAt,
      dur: beamDur,
      segments: 8,
      path: (s): [number, number, number] => {
        const d = innerR + (len * 0.86 - innerR) * s;
        return [cos * d, sin * d, zSlope * d];
      },
      head: (u) => {
        if (u < pinchAtU) return ease.outExpo(Math.min(1, u / Math.max(0.04, shootEndU)));
        const pT = (u - pinchAtU) / Math.max(1e-4, 1 - pinchAtU);
        return 1 - 0.45 * ease.in(Math.min(1, pT));
      },
      tail: 0,
      width: (u) => {
        const w = maxW * 0.44;
        if (u < pinchAtU) return w * (0.6 + 0.45 * (u / Math.max(0.04, pinchAtU)));
        const pT = (u - pinchAtU) / Math.max(1e-4, 1 - pinchAtU);
        return w * 1.05 * (1 - ease.outCubic(Math.min(1, pT)));
      },
      taper: beamTaper,
      color: ['core', 'core', 'primary'],
      alpha: 1,
      glow: 1,
    });
  }

  // ---- 3. Small blasts popping over the boss body in a quickening rhythm ----
  // Crisp burst stars, fire puffs and sparks scattered across the boss silhouette.
  const popCount = calm ? Math.max(2, Math.round(fx.p.pops * 0.45)) : Math.round(fx.p.pops);
  const basePopDur = Math.min(0.26, Math.max(0.13, (buildup / Math.max(3, popCount)) * 1.9));
  for (let i = 0; i < popCount; i += 1) {
    const frac = popCount > 1 ? i / (popCount - 1) : 0.5;
    const popAt = 0.08 + Math.max(0.22, buildup - 0.14) * (1 - (1 - frac) ** 1.75);
    const popDur = Math.min(basePopDur, Math.max(0.11, buildup - popAt + 0.03));
    const popAngle = baseAngle + 0.9 + i * 2.23 + fx.rand.range(-0.3, 0.3);
    const popDist = R * fx.rand.range(0.45, 1.32);
    const px = Math.cos(popAngle) * popDist;
    const py = Math.sin(popAngle) * popDist;
    const popR = R * (0.5 + 0.32 * frac) * fx.rand.range(0.86, 1.14);

    if (calm) {
      fx.shape(disc, {
        name: 'pops',
        at: popAt,
        dur: popDur,
        pos: [px, py],
        size: (u) => popR * 1.18 * bump(0.28)(u),
        color: 'accent',
        color2: 'core',
        alpha: 1,
        glow: 0.85,
        p: { radius: 0.72, bloom: 0.5, hole: -1 },
      });
    } else {
      fx.shape(burst, {
        name: 'pops',
        at: popAt,
        dur: popDur,
        pos: [px, py],
        size: (u) => popR * 1.42 * (u < 0.24 ? 0.25 + 0.75 * ease.outExpo(u / 0.24) : 1 - ease.in((u - 0.24) / 0.76)),
        rot: fx.rand.angle(),
        color: i % 2 === 0 ? 'accent' : 'primary',
        color2: 'core',
        alpha: 1,
        glow: 0.95,
        p: { spikes: 7, sharp: 1.7, inner: 0.38, jitter: 0.45 },
      });
    }

    // Small hot puff + flying sparks at each pop site.
    fx.sprites({
      name: 'pops',
      sprite: 'puff',
      at: popAt + 0.01,
      count: Math.max(2, Math.round((calm ? 2 : 3) * n)),
      life: [0.18, Math.min(0.32, popDur + 0.04)],
      from: { shape: 'disc', r: 0.18 * popR, at: [px, py] },
      speed: [0.8 * R, 2.2 * R],
      drag: 4,
      size: [0.24 * P, 0.38 * P],
      sizeOver: keys([0, 0.4], [0.25, 1], [1, 0]),
      rot: [0, TAU],
      color: ['core', 'accent', 'primary', 'secondary'],
      alphaOver: fall(0.5),
      glow: 0.85,
      each: cooling,
    });
    fx.sprites({
      name: 'pops',
      sprite: 'spark',
      at: popAt,
      count: Math.max(3, Math.round((calm ? 2 : 5) * n)),
      life: [0.16, Math.min(0.32, popDur + 0.06)],
      from: { shape: 'point', at: [px, py] },
      speed: [2.8 * R, 6.2 * R],
      drag: 4.5,
      gravity: 5.5 * R,
      size: [0.055, 0.095],
      aspect: [2.2, 4.0],
      sizeOver: fall(0.25),
      alphaOver: fall(0.45),
      color: ['core', 'accent', 'primary'],
      glow: 1,
    });

    // Quickening pop sounds.
    if (i === 0 || i === popCount - 1 || i % 2 === 0) {
      fx.sound(i % 3 === 0 ? 'hit' : 'pop', {
        at: popAt,
        volume: 0.35 + 0.35 * frac,
        pitch: 0.85 + 0.45 * frac,
      });
    }
  }

  // ---- 4. Growing camera shake through build-up, then the 100 ms hit-stop pause ----
  if (!calm) {
    const shakeSteps = 5;
    for (let s = 0; s < shakeSteps; s += 1) {
      const f = s / (shakeSteps - 1);
      fx.feel({
        at: buildup * (0.1 + 0.78 * f),
        shake: 0.08 + 0.38 * f * f,
      });
    }
  }
  fx.feel(calm ? { at: buildup, hitstop: 60 } : { at: buildup, hitstop: 100, zoom: 0.08 });
  fx.sound('charge', { at: 0.02, volume: 0.65, pitch: 0.8 });
  fx.sound('whoosh', { at: buildup, volume: 0.55, pitch: 1.25 });

  // ---- 5. Wide shockwave ring sweeping across the floor (drawn underneath the climax bloom) ----
  // Width stays thick enough to show real colour inside toon's ink outline, then snaps shut cleanly (alpha = 1 avoids pixel checkerboard).
  const ringR = fx.p.ringReach * R;
  const ringDur = Math.min(tail * 0.56, 0.86);
  fx.shape(ring, {
    name: 'shockwave',
    space: 'ground',
    at: climax,
    dur: ringDur,
    size: ringR * ROOM,
    color: 'primary',
    color2: 'core',
    alpha: 1,
    glow: 0.9,
    p: {
      radius: ramp(0.1 / ROOM, 0.92 / ROOM, ease.outCubic),
      width: keys([0, 0.28 / ROOM], [0.7, 0.14 / ROOM], [0.92, 0.09 / ROOM], [1, 0]),
      bloom: 0.75,
    },
  });

  // Trailing accent echo ring sweeping just behind the main wave.
  fx.shape(ring, {
    name: 'shockwave',
    space: 'ground',
    at: climax + 0.08,
    dur: ringDur * 0.8,
    size: ringR * 0.84 * ROOM,
    color: 'accent',
    color2: 'secondary',
    alpha: 1,
    glow: 0.85,
    p: {
      radius: ramp(0.14 / ROOM, 0.9 / ROOM, ease.outCubic),
      width: keys([0, 0.22 / ROOM], [0.68, 0.12 / ROOM], [0.92, 0.08 / ROOM], [1, 0]),
      bloom: 0.6,
    },
  });

  // Scene-image warp: bends the ground behind the sweeping shockwave.
  if (!calm) {
    fx.post(ripple, {
      name: 'shockwave',
      anchored: true,
      at: climax,
      dur: Math.min(tail * 0.5, 0.7),
      alpha: fall(0.25, ease.out),
      fallback: 'none',
      p: {
        radius: ramp(0.25 * R, ringR * 1.02, ease.outCubic),
        width: ramp(0.45 * R, 0.75 * R),
        strength: 0.2 * R,
      },
    });
  }

  // ---- 6. Huge bright climax bloom swallowing the body (drawn on top of the floor ring) ----
  const bloomR = fx.p.bloom * R;
  // Soft themes: wide radiant bloom halo fading smoothly over ~1.5 s into the drifting embers.
  if (soft) {
    fx.shape(glow, {
      name: 'bloom',
      at: climax,
      dur: Math.min(tail * 0.86, 1.52),
      size: ramp(bloomR * 1.35, bloomR * 1.65, ease.outCubic),
      color: 'secondary',
      color2: 'accent',
      glow: 1,
      alpha: keys([0, 0.95], [0.18, 0.78], [0.65, 0.22], [1, 0]),
      p: { radius: 0.84, power: 1.65 },
    });
  }

  // Dramatic 14-spike flare burst exploding outward at climax and snapping back in.
  if (!calm) {
    fx.shape(burst, {
      name: 'bloom',
      at: climax,
      dur: Math.min(tail * 0.36, 0.5),
      size: (u) => {
        const quad = bloomR * 1.48;
        if (u < 0.16) return quad * (0.25 + 0.75 * ease.outExpo(u / 0.16));
        return quad * (1 - ease.in((u - 0.16) / 0.84));
      },
      rot: fx.rand.angle(),
      color: 'accent',
      color2: 'core',
      alpha: 1,
      glow: 0.95,
      p: { spikes: 14, sharp: 1.85, inner: ramp(0.46, 0.2), jitter: 0.42 },
    });
  }

  // Main luminous bloom sphere: swells huge to swallow the body, then shrinks cleanly away
  // (alpha stays 1 so toon/pixel never show a grey ghost or checkerboard).
  const solidBloomDur = Math.min(tail * 0.64, 1.12);
  const expandEnd = 0.14;
  fx.shape(disc, {
    name: 'bloom',
    at: climax,
    dur: solidBloomDur,
    size: (u) => {
      const quad = bloomR * 1.24;
      if (u < expandEnd) return quad * (0.15 + 0.85 * (calm ? ease.outCubic(u / expandEnd) : ease.outExpo(u / expandEnd)));
      if (u < 0.28) return quad * (1 + 0.06 * ease.out((u - expandEnd) / (0.28 - expandEnd)));
      const fadeT = (u - 0.28) / (1 - 0.28);
      return quad * 1.06 * (1 - ease.in(Math.min(1, fadeT)));
    },
    color: 'primary',
    color2: 'core',
    alpha: 1,
    glow: 1,
    p: { radius: 0.76, bloom: 0.9, hole: -1 },
  });

  // Inner blinding heart shining inside the bloom, collapsing earlier so the outer body reveals colour.
  fx.shape(disc, {
    name: 'bloom',
    at: climax,
    dur: solidBloomDur * 0.6,
    size: (u) => {
      const quad = bloomR * 0.84;
      if (u < 0.18) return quad * (0.2 + 0.8 * ease.outExpo(u / 0.18));
      return quad * (1 - ease.in((u - 0.18) / 0.82));
    },
    color: 'accent',
    color2: 'core',
    alpha: 1,
    glow: 1,
    p: { radius: 0.76, bloom: 0.6, hole: -1 },
  });

  // Billowing radiant clouds expanding outward from the climax bloom (no muddy dark smoke dot at the centre).
  fx.sprites({
    name: 'bloom',
    sprite: 'puff',
    at: climax + 0.02,
    count: Math.round(16 * n),
    emit: 0.08,
    life: [Math.min(0.62, tail * 0.42), Math.min(0.95, tail * 0.62)],
    from: { shape: 'ring', r: 0.6 * R },
    speed: calm ? [1.4 * R, 2.8 * R] : [2.4 * R, 5.0 * R],
    drag: 3.4,
    size: [0.42 * P, 0.68 * P],
    sizeOver: keys([0, 0.3], [0.22, 1.15], [0.72, 0.85], [1, 0]),
    rot: [0, TAU],
    color: ['core', 'accent', 'primary', 'secondary'],
    alphaOver: keys([0, 1], [0.55, 0.85], [1, 0]),
    glow: 0.9,
    depthOffset: (p) => (p.r[3] - 0.5) * 2.4 * R * (0.3 + 0.7 * p.u),
    each: cooling,
  });

  // Radial climax sparks thrown outward in 3D and falling under real gravity.
  fx.sprites({
    name: 'bloom',
    sprite: 'spark',
    at: climax + 0.01,
    count: fx.p.sparks * n,
    emit: 0.06,
    life: [Math.min(0.6, tail * 0.44), Math.min(1.15, tail * 0.76)],
    from: { shape: 'disc', r: 0.45 * R },
    speed: calm ? [3.0 * R, 5.6 * R] : [5.5 * R, 11.2 * R],
    drag: 3.0,
    gravity: (calm ? 3.5 : 7.5) * R,
    size: [0.07, 0.12],
    aspect: calm ? [2, 3.2] : [2.8, 5.0],
    sizeOver: fall(0.35),
    alphaOver: fall(0.45),
    color: ['core', 'accent', 'primary', 'secondary'],
    glow: 1,
    depthOffset: (p) => (p.r[3] - 0.5) * 3.2 * R * ease.out(p.u),
  });

  // ---- 7. Climax full-screen flash (single snappy pulse, flash: true) ----
  // Omitted over light backdrops and in reduced motion.
  if (!calm && fx.look.backdrop !== 'light') {
    fx.post(screenTint, {
      name: 'flash',
      at: climax,
      dur: 0.17,
      flash: true,
      color: 'core',
      alpha: keys([0, 0], [0.16, 0.72], [0.45, 0.28], [1, 0]),
    });
  }

  // Climax impact feel & layered finale audio.
  fx.feel(calm ? { at: climax, zoom: 0.04 } : { at: climax, shake: 0.92, zoom: 0.14 });
  fx.sound('explosion', { at: climax, volume: 1.0, pitch: 0.78 });
  fx.sound('thunder', { at: climax + 0.03, volume: 0.85, pitch: 0.85 });
  fx.sound('heavy', { at: climax, volume: 0.8, pitch: 0.72 });

  // ---- 8. Drifting embers lingering through the 1.5 s fade ----
  // Buoyant upward rise via negative gravity (respects game's `gravity: 0` and `wind`).
  const emberStart = climax + 0.18;
  const emberWindow = Math.max(0.42, fx.duration - emberStart - 0.1);
  const emberEmit = Math.min(0.48, emberWindow * 0.34);
  const emberMaxLife = Math.max(0.28, emberWindow - emberEmit);
  const emberMinLife = emberMaxLife * 0.7;
  const emberColors: readonly Role[] = ['core', 'accent', 'primary', 'secondary'];

  fx.sprites({
    name: 'embers',
    sprite: 'mote',
    at: emberStart,
    count: fx.p.embers * n,
    emit: emberEmit,
    life: [emberMinLife, emberMaxLife],
    from: { shape: 'disc', r: 1.85 * R },
    dir: UP,
    spread: 2.3,
    speed: [0.45 * R, 1.35 * R],
    gravity: -1.15 * R,
    drag: 0.85,
    wobble: { amp: 0.24 * R, freq: 1.5 },
    size: [0.1, 0.185],
    sizeOver: keys([0, 0.25], [0.14, 1], [0.78, 0.9], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.76, 0.95], [1, 0]),
    color: emberColors,
    glow: 1,
    depthOffset: (p) => (p.r[3] - 0.5) * 3.0 * R * (0.35 + 0.65 * p.u),
  });

  // Brighter floating star-flare embers twinkling higher through the fading afterglow.
  fx.sprites({
    name: 'embers',
    sprite: 'flare',
    at: emberStart + 0.08,
    count: Math.max(5, Math.round(fx.p.embers * 0.32 * n)),
    emit: emberEmit,
    life: [emberMinLife * 0.9, emberMaxLife * 0.96],
    from: { shape: 'disc', r: 1.45 * R },
    dir: UP,
    spread: 1.9,
    speed: [0.3 * R, 0.95 * R],
    gravity: -0.9 * R,
    drag: 1.0,
    wobble: { amp: 0.18 * R, freq: 1.15 },
    size: [0.12, 0.21],
    sizeOver: keys([0, 0.25], [0.16, 1], [0.76, 0.85], [1, 0]),
    alphaOver: keys([0, 0], [0.08, 1], [0.76, 0.92], [1, 0]),
    color: ['core', 'primary', 'accent'],
    glow: 1,
    depthOffset: (p) => (p.r[3] - 0.5) * 2.5 * R * (0.35 + 0.65 * p.u),
  });

  // ---- 9. Dynamic scene light across the full arc ----
  fx.light({
    name: 'light',
    at: 0,
    dur: fx.duration - 0.08,
    color: 'primary',
    radius: 8 * R,
    intensity: (u) => {
      const t = u * (fx.duration - 0.08);
      if (t < buildup) return 0.35 + 1.5 * ease.in(t / buildup);
      if (t < climax) return lerp(1.85, 0.65, (t - buildup) / PAUSE);
      const afterU = Math.min(1, (t - climax) / Math.max(0.3, fx.duration - 0.08 - climax));
      if (afterU < 0.08) return lerp(0.65, 3.2, ease.outExpo(afterU / 0.08));
      return 3.2 * (1 - ease.outCubic((afterU - 0.08) / 0.92));
    },
  });
}

export default defineEffect({
  id: 'death.boss-explosion',
  title: 'Boss death',
  category: 'death',
  kind: 'spray',
  objects: [],
  use: 'A defeated boss breaks apart in a multi-beat finale: cracking light beams and quickening blasts build to a pause, a blinding bloom, a floor shockwave and drifting embers. Play it at the boss centre.',
  find: {
    en: ['boss death', 'boss explosion', 'boss defeat', 'final explosion', 'light beams death', 'finale explosion', 'climax blast'],
    zh: ['Boss死亡', '首领爆炸', 'Boss击杀', '终结爆炸', '破光爆炸'],
  },
  events: ['death.boss'],
  timing: 'once',
  duration: DURATION,
  extent: 4.9,
  // At max size (1.8) and ringReach (5.0), the ground shockwave quad reaches 1.8 * 5.0 * 1.24 = 11.16 units;
  // at max bloom (3.2) the soft glow reaches 1.8 * 3.2 * 1.65 = 9.5 units.
  extentMax: 11.4,
  elemental: true,
  needs: ['scene-image'],
  params: {
    size: { default: 1, min: 0.5, max: 1.8, about: 'Overall scale of the boss explosion; 1 fits a boss about two to three units across.' },
    buildup: { default: 1.5, min: 0.7, max: 2.1, about: 'Seconds the cracking beams and small blasts escalate before the pause beat and final bloom.' },
    beams: { default: 10, min: 4, max: 16, about: 'Number of light beams cracking out of the body one by one during build-up; rounded to a whole number.' },
    beamReach: { default: 3.1, min: 1.6, max: 4.5, about: 'How far the cracking light beams pierce outward from the body at size 1, in units.' },
    pops: { default: 9, min: 2, max: 16, about: 'How many small blasts pop across the body in a quickening rhythm during build-up; rounded to a whole number.' },
    bloom: { default: 2.5, min: 1.2, max: 3.2, about: 'Radius of the bright climax bloom that swallows the body at size 1, in units.' },
    ringReach: { default: 3.8, min: 1.8, max: 5.0, about: 'Radius the ground shockwave ring sweeps out to across the floor at size 1, in units.' },
    embers: { default: 42, min: 8, max: 72, about: 'How many drifting embers rise and float out through the final fade.' },
    sparks: { default: 30, min: 6, max: 56, about: 'How many hot sparks burst outward from the climax detonation and fall under gravity.' },
  },
  variants: {
    void: {
      about: 'A dark-magic boss shattering: violet beams and bloom with no full-screen flash, leaving dense ghostly embers.',
      colors: ['#9b4dff', '#2c0b6e', '#e5c6ff'],
      params: { beams: 14, beamReach: 3.8, pops: 5, bloom: 2.6, embers: 56 },
      parts: { flash: { off: true } },
    },
    quick: {
      about: 'A snappy mini-boss finish: faster build-up, tighter reach and a brisk detonation.',
      speed: 1.3,
      params: { size: 0.72, buildup: 0.9, beams: 6, pops: 5, ringReach: 2.5 },
    },
    titanic: {
      about: 'An end-game colossus: longer build-up, dense piercing beams, massive bloom, wide shockwave and heavier shake.',
      shake: 1.5,
      zoom: 1.4,
      params: { size: 1.45, buildup: 1.9, beams: 15, beamReach: 4.0, pops: 14, bloom: 2.9, ringReach: 4.5, embers: 64, sparks: 48 },
    },
    solar: {
      about: 'A radiant golden detonation: blazing sunbeams and a wide golden bloom with no small pops.',
      colors: ['#ffd24d', '#ff6b1a', '#fff6b8'],
      params: { beams: 12, beamReach: 4.2, bloom: 3.1, sparks: 42 },
      parts: { pops: { off: true } },
    },
    mech: {
      about: 'A war machine breaking apart: fiery blasts popping rapidly with heavy angular sparks and fewer light beams.',
      colors: ['#ff6229', '#7d1e0c', '#ffe066'],
      shapes: { mote: 'square', spark: 'diamond' },
      params: { beams: 5, beamReach: 2.2, pops: 15, sparks: 52, embers: 30 },
    },
  },
  build(fx) {
    buildBossDeath(fx, false);
  },
  reduced(fx) {
    buildBossDeath(fx, true);
  },
});
