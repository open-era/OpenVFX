import { clamp01, defineEffect, ease, fall, keys, ramp, Rng } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo } from '../../core/index.ts';
import { disc, glow, ring } from '../../shapes/basic.ts';
import { solidRing } from '../../shapes/solid.ts';
import { gasCavity, waterDome } from '../../shapes/underwater-blast.ts';

type Param = 'depth' | 'size' | 'pulses' | 'bubbles' | 'domeHeight' | 'spray' | 'sprayHeight' | 'ripple';

const TOTAL_DUR = 1.95;
const MARGIN_END = 0.09;
// Extra quad margin for glowing soft rings so their outer bloom never meets the quad border (`quad-clipped`).
const RING_ROOM = 1.28;

interface BubbleDot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  wobbleAmp: number;
  wobbleFreq: number;
  phase: number;
  hollow: boolean;
  r: number;
}

interface BubbleState {
  rng: Rng;
  items: BubbleDot[];
  owed: number;
}

interface SprayDot {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  mist: boolean;
  splashed: boolean;
  r: number;
}

interface SprayState {
  rng: Rng;
  items: SprayDot[];
  owed: number;
}

/** Both full and reduced-motion versions share one builder. */
function make(fx: Fx<Param>, calm: boolean): void {
  const { depth, size, pulses, domeHeight, sprayHeight, ripple } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = size * k;
  const soft = fx.look.edge > 0.2;
  const pixel = fx.look.theme.pixel > 0;
  const phase = fx.rand.next();

  // Cavity timing: swells, collapses, and swells once more over ~0.82 s while drifting gently upward.
  const cavityAt = 0.02;
  const cavityDur = 0.84;
  const cavityRise = Math.min(depth * 0.42, 0.72 * R);
  const collapseAt = cavityAt + cavityDur * 0.54;
  const collapseY = cavityRise * ease.in(0.54);

  // Delayed surface timing: shock travels up to `depth`, heaving a dome that splits into the spray column.
  const domeAt = 0.15 + 0.052 * depth;
  const domeDur = 0.8;
  const sprayAt = domeAt + 0.16;
  const fallRingAt = Math.min(TOTAL_DUR - 0.66, sprayAt + 0.44);

  // ---- 1. Dull underwater flash and acoustic pressure ring at the detonation point (0, 0).
  if (soft) {
    fx.shape(glow, {
      name: 'flash',
      dur: 0.15,
      pos: [0, 0],
      size: 1.55 * R,
      color: 'primary',
      color2: 'core',
      alpha: keys([0, 0.7], [0.25, 0.48], [1, 0]),
      glow: 0.75,
      p: { power: 1.7 },
    });
  } else {
    fx.shape(disc, {
      name: 'flash',
      dur: 0.1,
      pos: [0, 0],
      size: keys([0, 0.34 * R], [0.42, 0.56 * R], [1, 0]),
      color: 'primary',
      color2: 'core',
      alpha: 1,
      glow: 0,
      p: { radius: 0.82, bloom: 0 },
    });
  }
  if (soft) {
    fx.shape(ring, {
      name: 'flash',
      at: 0.015,
      dur: 0.25,
      pos: [0, 0, 0],
      facing: 'floor',
      size: 1.85 * R * RING_ROOM,
      color: 'accent',
      color2: 'core',
      alpha: fall(0.2, ease.out),
      glow: 0.78,
      p: { radius: ramp(0.14 / RING_ROOM, 0.9 / RING_ROOM, ease.outCubic), width: ramp(0.16 / RING_ROOM, 0.025 / RING_ROOM, ease.out), bloom: 0.7 },
    });
  } else {
    fx.shape(solidRing, {
      name: 'flash',
      at: 0.015,
      dur: 0.23,
      pos: [0, 0, 0],
      facing: 'floor',
      size: 1.85 * R,
      color: 'accent',
      color2: 'core',
      alpha: 1,
      glow: 0,
      p: { radius: ramp(0.14, 0.92, ease.outCubic), width: ramp(0.18, 0) },
    });
  }

  // ---- 2. Pulsing pale sphere of gas bubbles: swells, collapses in a cavitation pinch, then swells once more.
  const dip = Math.max(0.16, 0.66 - 0.34 * pulses);
  const cavityRadius = calm
    ? keys([0, 0.14], [0.28, 0.72], [0.54, Math.min(0.68, dip + 0.16)], [0.76, 0.62], [0.9, 0.42], [1, 0])
    : keys([0, 0.14], [0.26, 0.76], [0.34, 0.74], [0.54, dip], [0.76, 0.68], [0.89, 0.48], [1, 0]);
  const cavityPinch = keys([0, 0.35], [0.22, 0], [0.46, 0.3], [0.54, 1], [0.64, 0.18], [1, 0]);

  fx.shape(gasCavity, {
    name: 'cavity',
    at: cavityAt,
    dur: cavityDur,
    pos: (u) => [0, cavityRise * ease.in(u), 0],
    size: 1.32 * R,
    color: 'primary',
    color2: 'core',
    color3: 'secondary',
    alpha: 1,
    glow: soft ? 0.55 : 0,
    p: {
      radius: cavityRadius,
      pinch: cavityPinch,
      froth: calm ? 0.65 : 1,
      halo: soft ? 0.24 : 0,
      phase,
    },
  });

  // Secondary underwater pressure ripple emitted right as the gas sphere collapses and rebounds.
  if (soft) {
    fx.shape(ring, {
      name: 'cavity',
      at: collapseAt,
      dur: 0.24,
      pos: [0, collapseY, 0],
      facing: 'floor',
      size: 1.55 * R * RING_ROOM,
      color: 'accent',
      color2: 'core',
      alpha: fall(0.18, ease.out),
      glow: 0.75,
      p: { radius: ramp(0.16 / RING_ROOM, 0.88 / RING_ROOM, ease.outCubic), width: ramp(0.14 / RING_ROOM, 0.02 / RING_ROOM, ease.out), bloom: 0.65 },
    });
  } else {
    fx.shape(solidRing, {
      name: 'cavity',
      at: collapseAt,
      dur: 0.22,
      pos: [0, collapseY, 0],
      facing: 'floor',
      size: 1.55 * R,
      color: 'accent',
      color2: 'core',
      alpha: 1,
      glow: 0,
      p: { radius: ramp(0.16, 0.9, ease.outCubic), width: ramp(0.15, 0) },
    });
  }

  // ---- 3. Cloud of small wobbling bubbles streaming upward from the cavity to the water surface.
  const bubbleCount = fx.p.bubbles > 0 ? Math.max(1, Math.round(fx.p.bubbles)) : 0;
  const bubbleSeed = fx.rand.int(0x7fffffff);
  if (bubbleCount > 0) {
    fx.sim<BubbleState>({
      name: 'bubbles',
      init: () => ({ rng: new Rng(bubbleSeed), items: [], owed: 0 }),
      step(state, dt, t, _rng, io: SimIo) {
        const rng = state.rng;
        const floor = io.floor;
        if (t >= 0.03 && t < 0.94 && !io.stopped) {
          // Heaviest shedding during the first swell and the second rebound breakup.
          const burstBias = t < 0.34 ? 1.45 : t > 0.56 ? 1.35 : 0.75;
          state.owed += (bubbleCount / 0.9) * burstBias * io.intensity * io.density * dt;
        }
        const cap = Math.max(8, Math.round(130 * io.density));
        const maxLife = Math.max(0.08, fx.duration - MARGIN_END - t);
        while (state.owed >= 1 && state.items.length < cap && maxLife > 0.12) {
          state.owed -= 1;
          const uCav = clamp01((t - cavityAt) / cavityDur);
          const cy = cavityRise * ease.in(uCav);
          const ang = rng.angle();
          const rad = rng.range(0.08, 0.78) * R;
          const bx = Math.cos(ang) * rad;
          let by = cy + Math.sin(ang) * rad * 0.75;
          if (floor && by < floor.y) by = floor.y;
          const bLife = Math.min(rng.range(0.55, 1.05), maxLife);
          state.items.push({
            x: bx,
            y: by,
            vx: Math.cos(ang) * rng.range(0.18, 0.6) * R,
            vy: (calm ? rng.range(0.65, 1.2) : rng.range(1.0, 2.1)) * (0.72 + 0.18 * depth),
            age: 0,
            life: bLife,
            size: rng.range(0.075, 0.145) * (0.72 + 0.28 * R),
            wobbleAmp: calm ? rng.range(0.25, 0.55) : rng.range(0.95, 2.0),
            wobbleFreq: rng.range(6.5, 11.5),
            phase: rng.range(0, 6.28),
            hollow: rng.next() < 0.48,
            r: rng.next(),
          });
        }
        // Buoyancy: negative gravity pulls bubbles upward toward the surface; io.gravity = 0 removes buoyancy.
        const lift = -3.4 * io.gravity;
        for (let i = state.items.length - 1; i >= 0; i -= 1) {
          const p = state.items[i]!;
          p.age += dt;
          if (p.age >= p.life || p.y > depth + 0.08) {
            state.items.splice(i, 1);
          } else {
            const wob = Math.sin(p.age * p.wobbleFreq + p.phase) * p.wobbleAmp;
            p.vx += (io.wind + wob) * dt;
            p.vy -= lift * dt;
            const drag = 1 - Math.min(0.9, 1.6 * dt);
            p.vx *= drag;
            p.vy *= drag;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (floor && p.y < floor.y) {
              p.y = floor.y;
              if (p.vy < 0) p.vy = -p.vy * floor.bounce;
            }
          }
        }
      },
      draw(state, pen: Pen) {
        for (const p of state.items) {
          const u = clamp01(p.age / p.life);
          const nearSurf = clamp01((depth + 0.08 - p.y) / 0.28);
          const env = (u < 0.12 ? u / 0.12 : u < 0.78 ? 1 : Math.max(0, 1 - (u - 0.78) / 0.22)) * nearSurf;
          const sz = p.size * (0.35 + 0.65 * env);
          if (sz > 0.006 && env > 0.02) {
            const role: Role = p.hollow
              ? (u < 0.45 ? 'accent' : 'primary')
              : (u < 0.25 ? 'core' : u < 0.65 ? 'accent' : 'secondary');
            pen.mark({
              x: p.x,
              y: p.y,
              size: sz,
              sprite: p.hollow ? 'ring' : 'mote',
              color: role,
              alpha: soft ? clamp01(env * 0.98) : 1,
              glow: soft ? (p.hollow ? 0.75 : 0.9) : 0,
              rand: p.r,
            });
          }
        }
      },
    });
  }

  // ---- 4. Delayed water dome heaving up from the surface line `y = depth` before splitting open.
  const domeHalfW = (0.98 + 0.42 * R) * 1.15;
  const domeHalfH = 0.78 + 0.56 * R * domeHeight;
  const domeHeave = keys([0, 0], [0.08, 0.32], [0.36, 1.15], [0.55, 1.04], [0.84, 0.34], [1, 0]);
  const domeBurst = keys([0, 0], [0.3, 0], [0.56, 0.86], [0.88, 1], [1, 1]);

  fx.shape(waterDome, {
    name: 'dome',
    at: domeAt,
    dur: domeDur,
    pos: [0, depth + 0.58 * domeHalfH, 0],
    size: [domeHalfW, domeHalfH],
    color: 'primary',
    color2: 'secondary',
    color3: 'accent',
    alpha: 1,
    glow: soft ? 0.42 : 0,
    p: {
      heave: domeHeave,
      halfW: 0.78,
      burst: domeBurst,
      halo: soft ? 0.16 : 0,
      phase,
    },
  });

  // ---- 5. Bursting column of spray erupting from the dome and falling back down in a ring onto the surface.
  const sprayCount = fx.p.spray > 0 ? Math.max(1, Math.round(fx.p.spray)) : 0;
  const spraySeed = fx.rand.int(0x7fffffff);
  if (sprayCount > 0) {
    fx.sim<SprayState>({
      name: 'spray',
      init: () => ({ rng: new Rng(spraySeed), items: [], owed: 0 }),
      step(state, dt, t, _rng, io: SimIo) {
        const rng = state.rng;
        const floor = io.floor;
        const emitDur = 0.28;
        if (t >= sprayAt && t < sprayAt + emitDur && !io.stopped) {
          const uEmit = clamp01((t - sprayAt) / emitDur);
          const surge = 1.4 - 0.7 * uEmit;
          state.owed += (sprayCount / emitDur) * surge * io.intensity * io.density * dt;
        }
        const cap = Math.max(8, Math.round(140 * io.density));
        const maxLife = Math.max(0.08, fx.duration - MARGIN_END - t);
        while (state.owed >= 1 && state.items.length < cap && maxLife > 0.14) {
          state.owed -= 1;
          const mist = rng.next() < 0.42;
          const side = rng.sign();
          const spreadFrac = rng.range(0.06, 1.0);
          // Central tall foaming plume + outer umbrella crown of jets that fall back in a ring around [0, depth].
          const vx = side * (mist ? rng.range(0.28, 1.4) : rng.range(0.85, 2.4)) * spreadFrac * (0.76 + 0.2 * R);
          const vyBase = mist ? rng.range(3.3, 5.5) : rng.range(4.1, 6.7);
          // Height is proportional to launch energy. Apply the square root
          // to velocity so the tall plume still crests before it disperses.
          const vy = (calm ? vyBase * 0.62 : vyBase) * Math.sqrt(sprayHeight) * (0.8 + 0.16 * R);
          let sy = depth + rng.range(0.05, 0.35 * R * domeHeight);
          if (floor && sy < floor.y) sy = floor.y;
          const sLife = Math.min(mist ? rng.range(0.5, 0.85) : rng.range(0.65, 1.08), maxLife);
          state.items.push({
            x: side * rng.range(0, 0.38 * R),
            y: sy,
            vx,
            vy,
            age: 0,
            life: sLife,
            size: mist
              ? (soft ? rng.range(0.18, 0.3) : rng.range(0.14, 0.23)) * (0.74 + 0.26 * R) / Math.sqrt(fx.look.chunk)
              : rng.range(0.075, 0.135) * (0.75 + 0.25 * R),
            mist,
            splashed: false,
            r: rng.next(),
          });
        }
        const grav = 11.8 * io.gravity;
        for (let i = state.items.length - 1; i >= 0; i -= 1) {
          const p = state.items[i]!;
          p.age += dt;
          if (p.age >= p.life) {
            state.items.splice(i, 1);
          } else {
            p.vx += io.wind * dt;
            p.vy -= grav * dt;
            const drag = 1 - Math.min(0.9, (p.mist ? 2.1 : 0.75) * dt);
            p.vx *= drag;
            p.vy *= drag;
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            // Falling spray impacts the water surface ring at y = depth and pops into a brief ring splash.
            if (!p.mist && !p.splashed && p.vy < 0 && p.y <= depth) {
              p.y = depth;
              p.vy = -p.vy * 0.28;
              p.vx *= 0.65;
              p.splashed = true;
              p.life = Math.min(p.life, p.age + 0.22);
            }
            if (floor && p.y < floor.y) {
              p.y = floor.y;
              if (p.vy < -0.25) p.vx *= 1 - floor.friction;
              p.vy = p.vy < 0 ? -p.vy * floor.bounce : p.vy;
            }
          }
        }
      },
      draw(state, pen: Pen) {
        for (const p of state.items) {
          const u = clamp01(p.age / p.life);
          if (p.mist) {
            const sz = soft
              ? p.size * (0.65 + 0.75 * u)
              : p.size * (u < 0.2 ? 0.35 + 3.25 * u : u < 0.65 ? 1 : Math.max(0, 1 - (u - 0.65) / 0.35));
            const a = soft ? 0.78 * Math.sin(u * Math.PI) : 1;
            if (sz > 0.008 && a > 0.01) {
              const role: Role = u < 0.22 ? 'core' : u < 0.56 ? 'accent' : u < 0.82 ? 'primary' : 'secondary';
              pen.mark({
                x: p.x,
                y: p.y,
                size: sz,
                rot: p.r * 6.28 + u * 0.7,
                sprite: 'puff',
                color: role,
                alpha: a,
                glow: soft ? 0.52 * (1 - u * 0.6) : 0,
                rand: p.r,
              });
            }
          } else {
            const env = u < 0.1 ? u / 0.1 : u < 0.72 ? 1 : Math.max(0, 1 - (u - 0.72) / 0.28);
            const sz = p.size * (0.28 + 0.72 * env);
            if (sz > 0.006 && env > 0.02) {
              const role: Role = u < 0.22 ? 'core' : u < 0.62 ? 'accent' : p.splashed ? 'secondary' : 'primary';
              const spd = Math.hypot(p.vx, p.vy);
              pen.mark({
                x: p.x,
                y: p.y,
                size: sz,
                aspect: pixel ? 1.4 : Math.min(2.8, 1.2 + spd * 0.22),
                rot: Math.atan2(p.vy, p.vx),
                sprite: 'spark',
                color: role,
                alpha: soft ? clamp01(env * 1.05) : 1,
                glow: soft ? 0.65 : 0,
                rand: p.r,
              });
            }
          }
        }
      },
    });
  }

  // ---- 6. Expanding elliptical surface ripple rings along the waterline `y = depth`:
  // first as the dome heaves, second as the falling spray rains back down in a ring.
  const ripW = ripple * (0.65 + 0.35 * R);
  const ripH = ripW * 0.34;
  const addRipple = (at: number, dur: number, scaleR: number): void => {
    const rw = ripW * scaleR;
    const rh = ripH * scaleR;
    if (soft) {
      fx.shape(ring, {
        name: 'ripple',
        at,
        dur,
        pos: [0, depth, 0],
        facing: 'floor',
        size: [rw * RING_ROOM, rh * RING_ROOM],
        color: 'primary',
        color2: 'accent',
        alpha: keys([0, 0], [0.14, 0.92], [0.7, 0.65], [1, 0]),
        glow: 0.82,
        p: { radius: ramp(0.22 / RING_ROOM, 0.9 / RING_ROOM, ease.outCubic), width: ramp(0.2 / RING_ROOM, 0.04 / RING_ROOM, ease.out), bloom: 0.7 },
      });
    } else {
      fx.shape(solidRing, {
        name: 'ripple',
        at,
        dur,
        pos: [0, depth, 0],
        facing: 'floor',
        size: [rw, rh],
        color: 'secondary',
        color2: 'accent',
        alpha: 1,
        glow: 0,
        p: { radius: ramp(0.22, 0.94, ease.outCubic), width: ramp(0.2, 0) },
      });
    }
  };
  addRipple(domeAt, 0.6, 0.88);
  addRipple(fallRingAt, 0.6, 1.05);

  // ---- 7. Dynamic underwater light, slow deep camera shake, and muffled underwater boom + breach whoosh.
  fx.light({
    name: 'light',
    dur: 1.15,
    pos: [0, depth * 0.25],
    color: 'primary',
    radius: 3.5 * R + depth,
    intensity: keys([0, 1.9], [0.16, 1.1], [0.46, 1.55], [0.68, 0.95], [1, 0]),
  });

  if (!calm) {
    fx.feel({ at: 0.02, shake: 0.34, zoom: 0.025 });
  }
  fx.sound('explosion', { pitch: 0.45, volume: 0.85 });
  fx.sound('heavy', { at: 0.04, pitch: 0.52, volume: 0.55 });
  fx.sound('whoosh', { at: sprayAt, pitch: 0.72, volume: 0.55 });
}

export default defineEffect({
  id: 'explosion.underwater',
  title: 'Underwater explosion',
  category: 'explosion',
  use: 'A depth charge, sea mine or torpedo detonates below the water surface: a pulsing bubble sphere and wobbling bubble cloud trigger a delayed heaving dome and spray column above. Play it at the underwater blast point.',
  find: {
    en: ['underwater explosion', 'depth charge', 'torpedo blast', 'sea mine', 'submerged blast', 'water plume', 'water dome', 'naval explosion'],
    zh: ['水下爆炸', '深水炸弹', '鱼雷爆炸', '水雷', '水柱', '水下爆破'],
  },
  events: ['explode.small', 'water.splash'],
  timing: 'once',
  duration: TOTAL_DUR,
  // Centre on the waterline so both the subsurface cavity and the
  // highest plume of the deep-water variant fit in the same shot.
  extent: 3.85,
  center: [0, 1.85],
  extentMax: 5.8,
  elemental: true,
  params: {
    depth: { default: 1.9, min: 0.8, max: 3.4, about: 'Height of the water surface line above the underwater blast, in units.' },
    size: { default: 1, min: 0.5, max: 1.8, about: 'Overall scale of the pulsing bubble sphere, surface dome and spray plume.' },
    pulses: { default: 1, min: 0.3, max: 1.6, about: 'Depth of the bubble sphere cavitation collapse before its second swell: 0.3 barely dips, 1.6 pinches tight.' },
    bubbles: { default: 54, min: 0, max: 96, about: 'Wobbling bubbles streaming upward from the blast toward the surface; 0 for none.' },
    domeHeight: { default: 1, min: 0.45, max: 1.7, about: 'How high the delayed water dome heaves above the surface line before bursting.' },
    spray: { default: 56, min: 0, max: 96, about: 'Droplets and foam bursting into the spray column that falls back in a ring; 0 for none.' },
    sprayHeight: { default: 1, min: 0.5, max: 1.65, about: 'How high the bursting column of water spray shoots above the surface.' },
    ripple: { default: 1.8, min: 0.8, max: 3.2, about: 'Radius of the elliptical ripple rings spreading across the water surface, in units.' },
  },
  variants: {
    torpedo: {
      about: 'A heavy deep-water torpedo blast: huge pulsing cavity, violent pinch, towering spray plume and stronger shake.',
      shake: 1.5,
      params: { depth: 2.7, size: 1.4, pulses: 1.45, spray: 76, sprayHeight: 1.45, ripple: 2.5 },
    },
    shallow: {
      about: 'A shallow mine detonation right below the surface: rapid breach, wide flat ripples and dense foam spray.',
      params: { depth: 0.9, size: 0.88, domeHeight: 1.25, spray: 72, ripple: 2.6 },
    },
    toxic: {
      about: 'A corrosive toxic rupture in green sludge: bubbling acid cloud and slow moody surface heave.',
      colors: ['#8fff3b', '#1b7a2a', '#e8ff9c'],
      speed: 0.85,
      params: { bubbles: 84, spray: 36, domeHeight: 1.15 },
    },
    thermal: {
      about: 'A volcanic hydrothermal vent blast: glowing amber-gold cavity and steaming orange-white spray column.',
      colors: ['#ff8a24', '#a82208', '#ffe780'],
      params: { domeHeight: 1.4, bubbles: 72, sprayHeight: 1.3 },
    },
    deepSilent: {
      about: 'A deep abyssal charge far below the waves: massive blue cavitation pulses with no breaching spray column.',
      colors: ['#3b9eff', '#0d2e80', '#a8e6ff'],
      volume: 0.55,
      params: { depth: 3.0, size: 1.35, pulses: 1.45, bubbles: 56 },
      parts: { spray: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
