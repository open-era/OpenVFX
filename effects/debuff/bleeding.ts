import { defineEffect, ease, keys, Rng } from '../../core/index.ts';
import type { Fx, Pen, RngLike, Role, SimIo } from '../../core/index.ts';
import { bleedPulse } from '../../shapes/bleed.ts';

type Params = 'spurtRate' | 'droplets' | 'force' | 'dripRate' | 'dropSize' | 'splatSize' | 'splatLife' | 'pulse';

/** Two seconds: a whole number of drawings in every stepped theme (30 at 15 fps toon, 24 at 12 fps pixel). */
const PERIOD = 2;
/** Seconds after stop() for airborne drops to land and floor splats to clear cleanly. */
const RELEASE = 0.75;
/** Steady rhythmic spurt phase offset so period boundaries (2 s, 4 s, ...) fall smoothly between spurts. */
const SPURT_PHASE = 0.22;
/** Downward acceleration of droplets at normal gravity (units/s^2). */
const GRAVITY = 12.0;
/** Vertical centre of the character's torso above the feet at (0, 0). */
const BODY_Y = 0.78;
/** Maximum live particles/splats in the simulation so budget stays light even at intensity 3. */
const MAX_DROPS = 96;
const MAX_SPLATS = 56;

interface Drop {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  hang: number;
  maxFly: number;
  size: number;
  kind: 'spurt' | 'drip';
  tone: 0 | 1 | 2;
  r: number;
}

interface PendingJet {
  ox: number;
  oy: number;
  baseAngle: number;
  remaining: number;
  total: number;
  nextEmit: number;
  dtEmit: number;
}

interface Splat {
  x: number;
  y: number;
  age: number;
  life: number;
  size: number;
  aspect: number;
  sat1: number;
  sat2: number;
  tone: 0 | 1;
  r: number;
}

interface State {
  rng: Rng;
  drops: Drop[];
  jets: PendingJet[];
  splats: Splat[];
  nextSpurt: number;
  spurtIdx: number;
  dripOwed: number;
  sideSign: number;
  opened: boolean;
}

/** Smoothly shrinks standing pulse layers to 0 early in the release. */
const closePulse = keys([0, 1], [0.12, 0.92], [0.36, 0]);

/** Shared builder for full and reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { spurtRate, droplets, force, dripRate, dropSize, splatSize, splatLife, pulse } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;

  // Detect a whole-effect recolour (one colour, a list, or colour stops sets primary === bad).
  // In default themes, bleeding stays unmistakably crimson ('bad') on both dark and light backdrops, while a
  // multi-colour list or recolour spreads cleanly across bad (1st), secondary (2nd) and accent (3rd).
  const mainRgb = fx.look.rgb.primary;
  const badRgb = fx.look.rgb.bad;
  const recoloured = Math.abs(mainRgb[0] - badRgb[0]) + Math.abs(mainRgb[1] - badRgb[1]) + Math.abs(mainRgb[2] - badRgb[2]) < 0.004;
  const bodyRole: Role = 'bad';
  const deepRole: Role = recoloured ? 'secondary' : 'bad';
  const brightRole: Role = recoloured ? 'accent' : 'bad';

  const pickRole = (tone: 0 | 1 | 2): Role => (tone === 1 ? brightRole : tone === 2 ? deepRole : bodyRole);

  // ---- 1. Rhythmic wound pulse pumping faintly over the character's body in sync with each spurt.
  if (pulse > 0) {
    const pulseW = (0.46 + 0.14 * pulse) * (flat ? 1.04 : 1);
    const pulseH = (0.58 + 0.18 * pulse) * (flat ? 1.04 : 1);
    fx.shape(bleedPulse, {
      name: 'pulse',
      facing: 'upright',
      pos: [0, BODY_Y, 0],
      size: [pulseW, pulseH],
      color: bodyRole,
      color2: brightRole,
      color3: deepRole,
      glow: flat ? 0 : 0.65,
      alpha: 1,
      p: {
        rate: spurtRate,
        phase: SPURT_PHASE,
        strength: pulse,
        solid: flat ? 1 : 0,
        calm: calm ? 1 : 0,
        open: 1,
      },
      close: {
        size: closePulse,
        p: { open: closePulse },
      },
    });
  }

  // ---- 2-4. Shared deterministic blood simulation:
  // `spurts` (rhythmic arterial droplet arcs jumping from rotating body spots),
  // `drips` (single heavy drops weeping and falling between spurts),
  // and `splats` (floor puddles & impact beads right where droplets land).
  const simSeed = fx.rand.int(0x7fffffff);
  const init = (): State => {
    const rng = new Rng(simSeed);
    return {
      rng,
      drops: [],
      jets: [],
      splats: [],
      nextSpurt: SPURT_PHASE,
      spurtIdx: 0,
      dripOwed: 0,
      sideSign: rng.sign(),
      opened: false,
    };
  };

  // Distinct wound locations around the character's torso (x side offset, y height above feet).
  const SPOTS: readonly (readonly [number, number])[] = [
    [0.26, 1.06],
    [-0.25, 0.78],
    [0.22, 0.56],
    [-0.28, 1.00],
    [0.24, 0.88],
    [-0.20, 0.54],
    [0.16, 1.12],
  ];

  const step = (s: State, dt: number, t: number, _rng: RngLike, io: SimIo): void => {
    const rng = s.rng;
    const floor = io.floor;
    const groundY = floor ? floor.y : 0;
    const calmScale = calm ? 0.55 : 1;
    const effForce = force * calmScale;
    const interval = 1 / spurtRate;

    const pushSplat = (x: number, sizeFactor: number, tone: 0 | 1): void => {
      if (splatSize <= 0) return;
      if (s.splats.length >= MAX_SPLATS) s.splats.shift();
      // Slight positive ground depth scatter above floorY so splats sit organically on the floor.
      const y = groundY + rng.range(0.0, 0.11);
      s.splats.push({
        x,
        y,
        age: 0,
        life: splatLife * rng.range(0.75, 1.15),
        size: (0.044 + 0.036 * rng.next()) * splatSize * sizeFactor,
        aspect: rng.range(1.65, 2.55),
        sat1: rng.range(0.08, 0.20) * rng.sign(),
        sat2: rng.range(0.06, 0.15) * rng.sign(),
        tone,
        r: rng.next(),
      });
    };

    const emitJetDrop = (jet: PendingJet): void => {
      if (s.drops.length >= MAX_DROPS) s.drops.shift();
      const idx = jet.total - jet.remaining;
      const frac = jet.total > 1 ? idx / (jet.total - 1) : 0.5;
      // Distinct speed gradient + fan spread so droplets separate along a graceful curved arterial arc.
      const fan = (rng.next() - 0.5) * 0.50;
      const ang = jet.baseAngle + (0.45 - frac) * 0.24 + fan;
      const spd = (1.15 + 2.55 * (1 - 0.62 * frac) * rng.range(0.80, 1.18)) * effForce;
      const roll = rng.next();
      const tone: 0 | 1 | 2 = roll < 0.30 ? 1 : roll < 0.54 ? 2 : 0;
      // Vary droplet sizes: bolder leading drops, medium mid-arc drops, finer trailing spray beads.
      const sizeTier = frac < 0.3 ? 1.12 : frac < 0.7 ? 0.90 : 0.68;
      s.drops.push({
        x: jet.ox + Math.cos(ang) * 0.04,
        y: jet.oy + Math.sin(ang) * 0.04,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        age: 0,
        hang: 0,
        maxFly: rng.range(0.34, 0.52),
        size: (0.044 + 0.034 * rng.next()) * sizeTier * dropSize,
        kind: 'spurt',
        tone,
        r: rng.next(),
      });
    };

    const startSpurt = (now: number, scaleCount = 1): void => {
      const spot = SPOTS[s.spurtIdx % SPOTS.length]!;
      s.spurtIdx += 1;
      const side = (spot[0] >= 0 ? 1 : -1) * s.sideSign;
      const ox = Math.abs(spot[0]) * side + rng.range(-0.06, 0.06);
      const oy = Math.max(groundY + 0.25, spot[1] + rng.range(-0.07, 0.07));
      // Outward and upward arterial spray angle (~25-54 deg above horizontal).
      const baseAngle = side > 0 ? rng.range(0.42, 0.92) : Math.PI - rng.range(0.42, 0.92);
      const count = Math.max(1, Math.round(droplets * scaleCount * io.intensity * io.density));
      // Emit droplets over a crisp 0.12 s jet window so they trace a clean separated arc in mid-air.
      const jetWindow = Math.min(0.125, interval * 0.24);
      const dtEmit = count > 1 ? jetWindow / (count - 1) : 0;
      const jet: PendingJet = { ox, oy, baseAngle, remaining: count, total: count, nextEmit: now, dtEmit };
      // Emit the first droplet immediately so the spurt starts right on the beat without clumping.
      emitJetDrop(jet);
      jet.remaining -= 1;
      jet.nextEmit += jet.dtEmit;
      if (jet.remaining > 0) s.jets.push(jet);
    };

    const spawnDrip = (): void => {
      if (dripRate <= 0 || s.drops.length >= MAX_DROPS) return;
      const dx = rng.range(-0.30, 0.30);
      const dy = Math.max(groundY + 0.22, rng.range(0.38, 1.08));
      const roll = rng.next();
      const tone: 0 | 1 | 2 = roll < 0.30 ? 1 : roll < 0.55 ? 2 : 0;
      s.drops.push({
        x: dx,
        y: dy,
        vx: rng.range(-0.12, 0.12),
        vy: -0.18,
        age: 0,
        hang: rng.range(0.06, 0.12),
        maxFly: rng.range(0.38, 0.58),
        size: (0.056 + 0.032 * rng.next()) * dropSize,
        kind: 'drip',
        tone,
        r: rng.next(),
      });
    };

    // Immediate opening wound spurt right as bleeding begins so frame 1 is alive.
    if (!s.opened) {
      s.opened = true;
      startSpurt(t, 0.75);
      if (dripRate > 0) spawnDrip();
    }

    // Fire rhythmic spurts and accumulate weeping drips while active (none after stop()).
    if (!io.stopped) {
      while (t >= s.nextSpurt) {
        startSpurt(s.nextSpurt, 1);
        s.nextSpurt += interval;
      }
      if (dripRate > 0) {
        s.dripOwed += dripRate * io.intensity * io.density * dt;
        while (s.dripOwed >= 1) {
          s.dripOwed -= 1;
          spawnDrip();
        }
      }
    }

    // Flush active jet streams (stop emitting once stopped).
    for (let i = s.jets.length - 1; i >= 0; i -= 1) {
      const jet = s.jets[i]!;
      if (io.stopped) {
        s.jets.splice(i, 1);
      } else {
        while (jet.remaining > 0 && t >= jet.nextEmit) {
          emitJetDrop(jet);
          jet.remaining -= 1;
          jet.nextEmit += jet.dtEmit;
        }
        if (jet.remaining <= 0) s.jets.splice(i, 1);
      }
    }

    // Advance all droplets under real gravity, wind and floor landing.
    const g = GRAVITY * io.gravity;
    const stopFinish = io.stopped && io.sinceStop > 0.22 ? 1 + (io.sinceStop - 0.22) * 3.5 : 1;
    const zeroG = Math.abs(io.gravity) < 0.15;
    const maxHoriz = 1.65 * Math.max(1, force);

    for (let i = s.drops.length - 1; i >= 0; i -= 1) {
      const d = s.drops[i]!;
      d.age += dt * stopFinish;
      if (d.age > d.hang) {
        d.vy -= g * dt;
        d.vx += io.wind * dt;
        const dragX = zeroG ? 3.2 : 0.95;
        const dragY = zeroG ? 3.2 : 0.35;
        d.vx *= Math.max(0, 1 - dragX * dt);
        d.vy *= Math.max(0, 1 - dragY * dt);
        d.x += d.vx * dt;
        d.y += d.vy * dt;
      }

      // Clamp horizontal runaway under extreme wind.
      if (Math.abs(d.x) > maxHoriz) {
        d.x = Math.sign(d.x) * maxHoriz;
        d.vx *= 0.2;
      }

      // Floor landing -> spawns a splat right where the droplet hit!
      if (io.gravity > 0.15 && d.y <= groundY && d.vy <= 0) {
        pushSplat(d.x, d.kind === 'spurt' ? 1.0 : 0.72, d.tone === 1 ? 1 : 0);
        s.drops.splice(i, 1);
      } else {
        // Never draw below an explicit floor even under zero or negative gravity.
        if (floor && d.y < floor.y) {
          d.y = floor.y;
          d.vy = Math.abs(d.vy) * floor.bounce;
          d.vx *= 1 - floor.friction;
        }

        // Zero-gravity top-down splat when flight finishes, or upward-gravity dissipation.
        const flightAge = d.age - d.hang;
        if (zeroG && flightAge >= d.maxFly) {
          if (splatSize > 0) {
            if (s.splats.length >= MAX_SPLATS) s.splats.shift();
            s.splats.push({
              x: d.x,
              y: Math.max(groundY, d.y),
              age: 0,
              life: splatLife * rng.range(0.75, 1.05),
              size: (0.050 + 0.032 * rng.next()) * splatSize * (d.kind === 'spurt' ? 0.95 : 0.7),
              aspect: rng.range(1.2, 1.7),
              sat1: rng.range(0.07, 0.15) * rng.sign(),
              sat2: rng.range(0.05, 0.12) * rng.sign(),
              tone: d.tone === 1 ? 1 : 0,
              r: rng.next(),
            });
          }
          s.drops.splice(i, 1);
        } else if (flightAge >= d.maxFly * 1.9 || d.y > BODY_Y + 1.85 * Math.max(1, force)) {
          s.drops.splice(i, 1);
        }
      }
    }

    // Advance floor splats; accelerate clearing on stop so everything is 100% gone before RELEASE ends.
    const splatPace = io.stopped ? 1 + (io.sinceStop / (RELEASE * 0.45)) * 3.5 : 1;
    for (let i = s.splats.length - 1; i >= 0; i -= 1) {
      const sp = s.splats[i]!;
      sp.age += dt * splatPace;
      if (sp.age >= sp.life) s.splats.splice(i, 1);
    }
  };

  /** Clean release cut so flat themes shrink to 0 while core release env is still solid (zero ghosts/dither). */
  const releaseFactor = (io: SimIo): number => {
    if (!io.stopped) return 1;
    const limit = flat ? RELEASE * 0.32 : RELEASE * 0.84;
    return Math.max(0, 1 - io.sinceStop / limit);
  };

  /** Draw one liquid droplet adapted cleanly to neon, toon and pixel art styles. */
  const drawDrop = (d: Drop, pen: Pen, rel: number): void => {
    const hanging = d.age < d.hang;
    const grow = hanging ? 0.38 + 0.62 * ease.out(d.age / Math.max(0.01, d.hang)) : 1;
    const spd = Math.hypot(d.vx, d.vy);
    const rot = hanging ? -Math.PI / 2 : Math.atan2(d.vy, d.vx);
    const role = pickRole(d.tone);
    const sz = d.size * grow * (flat ? rel : 1);
    if (sz < 0.008) return;

    if (pixel) {
      // Pixel art: crisp chunky liquid drop pixels, slightly elongated along fast velocity.
      const stretch = hanging ? 1 : spd > 2.2 ? Math.min(1.9, 1 + spd * 0.2) : 1;
      pen.mark({
        x: d.x,
        y: d.y,
        size: sz * 0.85,
        aspect: stretch,
        rot,
        sprite: d.r < 0.35 ? 'spark' : 'mote',
        color: role,
        alpha: 1,
        glow: 0,
        rand: d.r,
      });
      return;
    }

    if (flat) {
      // Toon: wet inked teardrop droplets (rounded head leading, pointed tail trailing) + occasional round bead.
      const aspect = hanging ? 1.25 : Math.min(2.15, 1.15 + spd * 0.18);
      pen.mark({
        x: d.x,
        y: d.y,
        size: sz * 0.96,
        aspect,
        rot,
        sprite: d.r < 0.22 && d.kind === 'spurt' ? 'mote' : 'drop',
        color: role,
        alpha: 1,
        glow: 0,
        rand: d.r,
      });
      return;
    }

    // Neon / soft themes: crisp wet teardrop core + soft glowing liquid halo.
    const aspect = hanging ? 1.28 : Math.min(2.45, 1.2 + spd * 0.24);
    pen.mark({
      x: d.x,
      y: d.y,
      size: sz * 1.95,
      sprite: 'mote',
      color: role,
      alpha: 0.42 * rel,
      glow: 0.72,
      rand: d.r,
    });
    pen.mark({
      x: d.x,
      y: d.y,
      size: sz * 1.08,
      aspect,
      rot,
      sprite: 'drop',
      color: role,
      alpha: 0.96 * rel,
      glow: 0.55,
      rand: d.r,
    });
  };

  const drawSpurts = (s: State, pen: Pen, _t: number, io: SimIo): void => {
    const rel = releaseFactor(io);
    if (rel <= 0) return;
    for (const d of s.drops) {
      if (d.kind === 'spurt') drawDrop(d, pen, rel);
    }
  };

  const drawDrips = (s: State, pen: Pen, _t: number, io: SimIo): void => {
    const rel = releaseFactor(io);
    if (rel <= 0) return;
    for (const d of s.drops) {
      if (d.kind === 'drip') drawDrop(d, pen, rel);
    }
  };

  const drawSplats = (s: State, pen: Pen, _t: number, io: SimIo): void => {
    const rel = releaseFactor(io);
    if (rel <= 0 || splatSize <= 0) return;
    const floorY = io.floor ? io.floor.y : -Infinity;
    for (const sp of s.splats) {
      const u = sp.age / sp.life;
      if (u < 1) {
        const spread = ease.outCubic(Math.min(1, sp.age / 0.065));
        // Soft themes fade splats smoothly; flat themes shrink splats to nothing at full alpha (zero ghosts/dither).
        const shrink = flat ? (u < 0.52 ? 1 : 1 - ease.in((u - 0.52) / 0.48)) * rel : 1;
        const fadeAlpha = flat ? 1 : (1 - ease.in(u)) * 0.88 * rel;
        const sz = sp.size * (0.45 + 0.55 * spread) * shrink;
        if (sz >= 0.01 && fadeAlpha >= 0.02) {
          const y = Math.max(floorY, sp.y);
          const role: Role = sp.tone === 1 && recoloured ? brightRole : deepRole;

          // Main flattened puddle on the floor.
          pen.mark({
            x: sp.x,
            y,
            size: sz * (pixel ? 0.86 : 1),
            aspect: pixel ? Math.min(2.2, sp.aspect) : sp.aspect,
            rot: 0,
            sprite: soft ? 'disc' : 'mote',
            color: role,
            alpha: fadeAlpha,
            glow: flat ? 0 : 0.45,
            rand: sp.r,
          });

          // Soft neon puddle sheen.
          if (soft) {
            pen.mark({
              x: sp.x,
              y,
              size: sz * 1.4,
              aspect: sp.aspect * 0.9,
              rot: 0,
              sprite: 'mote',
              color: role,
              alpha: fadeAlpha * 0.42,
              glow: 0.65,
              rand: sp.r,
            });
          }

          // Small satellite impact beads flanking the splat.
          const beadSz = sz * 0.40;
          if (beadSz >= (pixel ? 0.022 : 0.015)) {
            pen.mark({
              x: sp.x + sp.sat1 * splatSize * spread,
              y: Math.max(floorY, y + 0.015),
              size: beadSz,
              aspect: 1.4,
              rot: 0,
              sprite: 'mote',
              color: bodyRole,
              alpha: fadeAlpha,
              glow: flat ? 0 : 0.5,
              rand: sp.r,
            });
            if (sp.r > 0.40) {
              pen.mark({
                x: sp.x + sp.sat2 * splatSize * spread,
                y: Math.max(floorY, y + 0.025),
                size: beadSz * 0.78,
                aspect: 1.35,
                rot: 0,
                sprite: 'mote',
                color: role,
                alpha: fadeAlpha,
                glow: flat ? 0 : 0.45,
                rand: sp.r,
              });
            }
          }
        }
      }
    }
  };

  if (splatSize > 0) {
    fx.sim<State>({ name: 'splats', init, step, draw: drawSplats });
  }
  if (dripRate > 0) {
    fx.sim<State>({ name: 'drips', init, step, draw: drawDrips });
  }
  fx.sim<State>({ name: 'spurts', init, step, draw: drawSpurts });
  // Spatial spray droplets using depthOffset so three.js shows full 3D arcs without clipping gl2 ortho2d.
  const calmScale = calm ? 0.55 : 1;
  const sprayCount = Math.max(4, Math.round(droplets * 2.1 * fx.intensity));
  fx.sprites({
    name: 'spurts',
    rate: Math.max(12, sprayCount * spurtRate * 1.15),
    life: [0.36, 0.58],
    from: { shape: 'box', w: 0.58, h: 0.62, at: [0, BODY_Y] },
    dir: Math.PI * 0.5,
    spread: 2.2,
    speed: [1.35 * force * calmScale, 2.85 * Math.min(force, 1.5) * calmScale],
    gravity: GRAVITY,
    drag: 1.0,
    size: [0.048 * dropSize, 0.086 * dropSize],
    sizeOver: (u) => (u < 0.12 ? 0.5 + 0.5 * (u / 0.12) : Math.max(0, 1 - ((u - 0.12) / 0.88) ** 2)),
    alphaOver: flat ? 1 : (u) => Math.max(0, 0.92 * (1 - u * u)),
    sprite: pixel ? 'mote' : 'drop',
    velocityStretch: 0.35,
    depthOffset: (p) => (p.r[3] - 0.5) * 2.0 * Math.max(0.6, force) * (0.25 + 0.75 * p.u),
    color: [bodyRole, brightRole, deepRole],
    glow: flat ? 0 : 0.6,
    close: { size: closePulse },
  });
  if (dripRate > 0) {
    fx.sprites({
      name: 'drips',
      rate: Math.max(5, dripRate * fx.intensity * 1.65),
      life: [0.36, 0.56],
      from: { shape: 'box', w: 0.62, h: 0.70, at: [0, BODY_Y] },
      dir: -Math.PI * 0.5,
      spread: 0.35,
      speed: [0.05, 0.25],
      gravity: GRAVITY,
      drag: 0.4,
      size: [0.050 * dropSize, 0.078 * dropSize],
      sizeOver: (u) => Math.max(0, 1 - u * u * 0.85),
      alphaOver: flat ? 1 : (u) => Math.max(0, 0.88 * (1 - u * u)),
      sprite: pixel ? 'mote' : 'drop',
      depthOffset: (p) => (p.r[3] - 0.5) * 1.4,
      color: [bodyRole, deepRole],
      glow: flat ? 0 : 0.55,
      close: { size: closePulse },
    });
  }

  // ---- 5. Rhythmic crimson light over the body pumping on each spurt.
  const beatsPerPeriod = Math.max(1, Math.round(spurtRate * PERIOD));
  fx.light({
    name: 'light',
    pos: [0, BODY_Y],
    color: bodyRole,
    radius: 2.0 + 0.55 * Math.max(0.5, pulse),
    intensity: (u) => {
      const b = (u * beatsPerPeriod) % 1;
      const throb = b < 0.12 ? b / 0.12 : Math.max(0, 1 - (b - 0.12) / 0.55) ** 1.5;
      return (0.28 + 0.62 * throb) * (0.4 + 0.6 * Math.max(0.25, pulse));
    },
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });

  // ---- Sound and subtle camera feel.
  fx.sound('hit', { volume: 0.42, pitch: 0.82 });
  fx.sound('rain', { loop: true, volume: 0.22, pitch: 0.68 });
  fx.sound('pop', { when: 'stop', volume: 0.32, pitch: 0.76 });
  if (!calm) {
    fx.feel({ shake: 0.04, zoom: 0.01 });
  }
}

export default defineEffect({
  id: 'debuff.bleeding',
  title: 'Bleeding',
  category: 'debuff',
  kind: 'drops', objects: [],
  use: 'A character is bleeding and losing health over time: rhythmic arterial spurts jump off the body into floor splats while single drops fall between beats. Play at the character\'s feet and stop when the bleed ends.',
  find: {
    en: ['bleeding', 'bleed', 'blood', 'hemorrhage', 'laceration', 'bleed debuff', 'damage over time', 'dot', 'wound', 'blood spurt', 'blood drip'],
    zh: ['流血', '出血', '失血', '流血效果', '持续流血', '撕裂', '血滴', '负面状态'],
  },
  events: ['debuff.bleed'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.05,
  extent: 1.78,
  center: [0, 0.62],
  extentMax: 3.1,
  params: {
    spurtRate: { default: 1.5, min: 0.75, max: 3, about: 'Arterial spurts per second: 1.5 pulses every 0.66 s, 3 is frantic rapid bleeding.' },
    droplets: { default: 8, min: 2, max: 18, about: 'Droplets ejected in each rhythmic spurt off the body.' },
    force: { default: 1, min: 0.45, max: 1.75, about: 'How strongly each spurt jets off the body, setting how wide and high the droplets arc.' },
    dripRate: { default: 4, min: 0, max: 12, about: 'Single heavy drops weeping down from the body per second between spurts; 0 for none.' },
    dropSize: { default: 1, min: 0.55, max: 1.75, about: 'Size of the spurting droplets and falling drops; 1.75 draws bold, heavy drops.' },
    splatSize: { default: 1, min: 0, max: 1.9, about: 'Size of the splats left on the floor where drops land; 0 for none.' },
    splatLife: { default: 0.65, min: 0.25, max: 1.6, about: 'Seconds each floor splat lingers before fading away.' },
    pulse: { default: 1, min: 0, max: 1.8, about: 'Strength and reach of the rhythmic wound pulse pumping over the body with each spurt; 0 for none.' },
  },
  variants: {
    hemorrhage: {
      about: 'Severe arterial bleeding: rapid, high-pressure spurts throwing dense arcs of large drops into lingering floor pools.',
      params: { spurtRate: 2.5, droplets: 15, force: 1.45, dripRate: 9, dropSize: 1.35, splatSize: 1.45, splatLife: 1.25, pulse: 1.45 },
      volume: 1.3,
      shake: 1.8,
    },
    trickle: {
      about: 'A shallow wound: slow, gentle spurts, distinct beads dripping into lingering spots and no body pulse.',
      params: { spurtRate: 0.85, droplets: 4, force: 0.55, dripRate: 4, dropSize: 1.55, splatSize: 1.5, splatLife: 1.3, pulse: 0 },
      parts: { pulse: { off: true } },
      volume: 0.6,
    },
    ichor: {
      about: 'Golden divine ichor: luminous amber-gold spurts, bright molten highlights and deep bronze floor splats for celestial foes.',
      colors: ['#ffb82e', '#994800', '#fff08a'],
      glow: 1.4,
      params: { spurtRate: 1.35, droplets: 10, pulse: 1.3 },
    },
    alien: {
      about: 'Corrosive alien blood: vivid acid-green spurts and lime highlights pooling into deep emerald floor splats.',
      colors: ['#5cff3b', '#127a2c', '#d8ff70'],
      params: { droplets: 11, force: 1.25, splatSize: 1.35, splatLife: 1.15 },
      pitch: 1.25,
    },
    void: {
      about: 'Dark shadow ichor: deep violet-plum spurts and dark amethyst puddles with dimmed glow and no point light.',
      colors: ['#8c2be2', '#340b5e', '#d68fff'],
      glow: 0.35,
      params: { spurtRate: 1.2, droplets: 9, dripRate: 6, splatSize: 1.3 },
      parts: { light: { off: true } },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
