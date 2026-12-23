import { clamp01, defineEffect, ease, keys, parseColor, ramp, TAU } from '../../core/index.ts';
import type { Fx, Rgb, RngLike, Role, SimIo, Vec2, Vec3 } from '../../core/index.ts';
import { waterNozzle, waterRipples } from '../../shapes/water-jet.ts';

type Params = 'speed' | 'thickness' | 'gravity' | 'angle' | 'drops' | 'splash' | 'ripples' | 'mist';

/** Two seconds: an exact multiple of both 15 fps (30 frames) and 12 fps (24 frames), so stepped loops never stutter. */
const PERIOD = 2;
/** Seconds for the opening stream to shoot out from the nozzle to the landing spot. */
const OPEN = 0.24;
/** Seconds the full release takes after stop(): the cutoff tail falls, the final splash settles and ripples vanish. */
const RELEASE = 0.65;
/** Seconds for the severed stream tail to travel from the nozzle to the splash point after stop(). */
const CUT_DUR = 0.34;
/** Everything in the sims finishes shrinking to zero by this point after stop(), before the last stepped frame. */
const GONE_AT = RELEASE * 0.78;
/** Default floor level below the nozzle when the game sets no floor of its own. */
const GROUND_Y = -1.45;
/** Horizontal air drag on the rushing stream, in 1/s: curves the far end downward as real hose jets do. */
const AIR_DRAG = 0.5;
/** Fixed simulation step in seconds, matching core/sim.ts. */
const STEP = 1 / 60;
/** Target hue of water in degrees, used to pick the most watery role in any unrecoloured theme. */
const WATER_HUE = 205;

interface Arc {
  vx: number;
  vy: number;
  effG: number;
  flight: number;
  aimAngle: number;
  surfaceY: number;
  landX: number;
  landY: number;
  hitsGround: boolean;
}

interface Grain {
  x: number;
  y: number;
  /** Height above the ground plane and its velocity; x/y retain the original flat projection. */
  z: number;
  vz: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  aspect: number;
  r: number;
  kind: number;
  bounced: boolean;
}

interface SimState {
  items: Grain[];
  owed: number;
  tailShed: number;
  t: number;
}

/** How far an RGB colour is in hue from watery blue (degrees); greys return 180. */
function hueFromWater(c: Rgb): number {
  const hi = Math.max(c[0], c[1], c[2]);
  const ch = hi - Math.min(c[0], c[1], c[2]);
  if (ch < 0.14) return 180;
  const h = hi === c[0] ? (c[1] - c[2]) / ch : hi === c[1] ? (c[2] - c[0]) / ch + 2 : (c[0] - c[1]) / ch + 4;
  const d = Math.abs((((h * 60) % 360) + 360) % 360 - WATER_HUE);
  return Math.min(d, 360 - d);
}

/** Evaluate horizontal displacement under exponential air drag. */
function dragX(vx: number, t: number): number {
  return (vx * (1 - Math.exp(-AIR_DRAG * t))) / AIR_DRAG;
}

/** Solve the current ballistic jet arc from (0, 0), following live aim, gravity and floor. */
function solveArc(
  speed: number,
  angle: number,
  gravityParam: number,
  lookGravity: number,
  target: Vec2 | null,
  floor: { y: number; bounce: number; friction: number } | null,
): Arc {
  const surfaceY = floor ? Math.max(GROUND_Y, Math.min(-0.12, floor.y)) : GROUND_Y;
  const hasAim = target !== null && Math.hypot(target[0], target[1]) > 0.12;
  const aimAngle = hasAim ? Math.atan2(target[1], target[0]) : angle;
  const vx = speed * Math.cos(aimAngle);
  const vy = speed * Math.sin(aimAngle);
  const landLevel = hasAim ? Math.min(surfaceY, target[1] - 0.05) : surfaceY;
  const effG = gravityParam * lookGravity;

  let flight: number;
  let hitsGround = false;
  if (effG > 0.35) {
    // Solve vy * t - 0.5 * effG * t^2 = landLevel for t > 0
    const disc = Math.max(0, vy * vy - 2 * effG * landLevel);
    const root = (vy + Math.sqrt(disc)) / effG;
    flight = Math.max(0.24, Math.min(1.06, root));
    hitsGround = root <= 1.1;
  } else {
    // Zero or upward gravity (e.g. top-down game): stream travels along its aim and breaks into mist.
    flight = Math.max(0.32, Math.min(0.72, 3.6 / Math.max(speed, 1)));
  }

  const landX = dragX(vx, flight);
  const rawY = vy * flight - 0.5 * effG * flight * flight;
  const landY = floor ? Math.max(floor.y, rawY) : rawY;
  return { vx, vy, effG, flight, aimAngle, surfaceY: floor ? Math.max(floor.y, landLevel) : landLevel, landX, landY, hitsGround };
}

/** Sample position (x, y) and unit upward normal (nx, ny) along the ballistic arc at s in 0..1. */
function sampleArc(arc: Arc, s: number): { x: number; y: number; vx: number; vy: number; nx: number; ny: number } {
  const t = s * arc.flight;
  const x = dragX(arc.vx, t);
  const y = arc.vy * t - 0.5 * arc.effG * t * t;
  const vx = arc.vx * Math.exp(-AIR_DRAG * t);
  const vy = arc.vy - arc.effG * t;
  const len = Math.max(1e-4, Math.hypot(vx, vy));
  // Orient normal so it points toward +y (upper crest of the water rope) even when aimed leftward.
  const sign = vx >= 0 ? 1 : -1;
  const nx = (-vy / len) * sign;
  const ny = (vx / len) * sign;
  return { x, y, vx, vy, nx, ny };
}

/** Shared builder for both normal and reduced-motion (`calm`) water jets. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { speed, thickness, gravity, angle, drops, splash, ripples, mist } = fx.p;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';

  // Pick the theme's most watery roles when unrecoloured and non-elemental so toon and pixel draw blue water,
  // while any element or recolour (whole-play or per-part) reaches primary, secondary, accent and core directly.
  const themeRgb = (r: Role): Rgb =>
    parseColor((onDark ? undefined : fx.look.theme.onLight?.[r]) ?? fx.look.theme.roles[r]) ?? fx.look.rgb[r];
  const watery = (['primary', 'secondary', 'accent'] as const)
    .map((r) => ({ r, d: hueFromWater(themeRgb(r)) }))
    .sort((a, b) => a.d - b.d);
  const waterRole: Role = watery[0]?.r ?? 'primary';
  const deepRole: Role = watery[1] && watery[1].d <= 72 ? watery[1].r : waterRole;
  const coreWatery = onDark || hueFromWater(themeRgb('core')) <= 75;
  const foamRole: Role = coreWatery ? 'core' : waterRole;

  const paintFor = (part: string): { main: Role; deep: Role; highlight: Role; foam: Role } => {
    const custom = fx.recoloured(part) || fx.look.element !== null;
    if (custom) {
      return { main: 'primary', deep: 'secondary', highlight: 'accent', foam: onDark ? 'core' : 'accent' };
    }
    return { main: waterRole, deep: deepRole, highlight: foamRole, foam: foamRole };
  };

  const arcNow = (): Arc => solveArc(speed, angle, gravity, fx.look.gravity, fx.target, fx.look.floor ?? null);
  const defaultArc = arcNow();

  // ---- 1. Nozzle: pressurized liquid collar at (0, 0), turning live with aim and snapping shut on stop().
  const nozPal = paintFor('nozzle');
  const nozSize = Math.max(0.38, thickness * 1.55);
  const nozGlow = flat ? 0 : 0.7;
  const nozRot = (): number => arcNow().aimAngle;
  const cutOff = { size: (e: number): number => (e > 0 ? 0 : 1), alpha: (e: number): number => (e > 0 ? 0 : 1) };
  const nozClose = { size: keys([0, 1], [0.16, 0]), alpha: keys([0, 1], [0.16, 1], [0.17, 0]) };
  const nozPulse = calm ? 0 : (u: number): number => u * 4;
  fx.shape(waterNozzle, {
    name: 'nozzle', loop: false, dur: OPEN, pos: [0, 0, 0], facing: 'upright',
    size: (u) => nozSize * (0.45 + 0.55 * ease.outBack(u)),
    rot: nozRot, color: nozPal.main, color2: nozPal.foam, color3: nozPal.highlight, glow: nozGlow,
    alpha: 1, p: { pulse: (u) => u, scale: 1 }, close: cutOff,
  });
  // Solid rear collar slices give the upright nozzle real depth when orbited without brightening the front lip in 2D.
  for (const dz of [-0.14, -0.07]) {
    fx.shape(waterNozzle, {
      name: 'nozzle', at: OPEN, pos: [0, 0, dz * nozSize], facing: 'upright', size: nozSize, rot: nozRot,
      color: nozPal.deep, color2: nozPal.deep, color3: nozPal.deep, glow: 0,
      alpha: 0.65, p: { pulse: nozPulse, scale: 0.92 },
      close: nozClose,
    });
  }
  fx.shape(waterNozzle, {
    name: 'nozzle', at: OPEN, pos: [0, 0, 0], facing: 'upright', size: nozSize, rot: nozRot,
    color: nozPal.main, color2: nozPal.foam, color3: nozPal.highlight, glow: nozGlow,
    alpha: 1, p: { pulse: nozPulse, scale: 1 },
    close: nozClose,
  });

  // ---- 2. Stream: continuous pressurized rope of water + sleek glistening upper crest highlight.
  // Opening shoots head 0->1; standing holds 0..1 with subtle travelling liquid ripples;
  // on stop() the nozzle cuts off and tail sweeps 0->1 so the last length flies forward and falls into the splash.
  const strPal = paintFor('stream');
  const bodyWidth = thickness * (soft ? 1.16 : 1.08);
  // Keep the glistening foam crest crisp and narrow so the rich water body colour dominates in toon and pixel too.
  const crestWidth = bodyWidth * (pix ? 0.24 : flat ? 0.28 : 0.36);
  const ropeGlow = flat ? 0 : 0.55;
  const crestGlow = flat ? 0 : 0.85;
  const waveAmp = calm ? 0 : thickness * 0.17;

  const phase = fx.rand.angle();
  const ropePath = (crestOffset: number, phaseShift: number) => (s: number, u: number): Vec3 => {
    const a = arcNow();
    const pt = sampleArc(a, s);
    // Integer multiple of TAU across PERIOD ensures zero loop seam.
    const wob = waveAmp * s * (1 - 0.22 * s) * Math.sin(s * 14 - u * TAU * 6 + phaseShift);
    const off = crestOffset + wob;
    const x = pt.x + pt.nx * off;
    const y = pt.y + pt.ny * off;
    const floorY = fx.look.floor ? fx.look.floor.y : -Infinity;
    const groundY = Math.max(floorY, y);
    return [x, groundY, height(a, s, groundY)];
  };

  // Pressurized neck at nozzle, sturdy body along the arch, tapering down as it breaks into drops near s = 1.
  const bodyTaper = (s: number): number => {
    const neck = 0.62 + 0.38 * clamp01(s / 0.14);
    const tailBreak = 1 - 0.64 * s * s * s;
    const bead = calm ? 1 : 1 + 0.1 * Math.sin(s * 24);
    return Math.max(0.16, neck * tailBreak * bead);
  };
  const crestTaper = (s: number): number => {
    const neck = 0.4 + 0.6 * clamp01(s / 0.14);
    const tailBreak = 1 - 0.78 * s * s;
    return Math.max(0.1, neck * tailBreak);
  };

  const mainColors: readonly Role[] = [strPal.main, strPal.deep];
  const crestColors: readonly Role[] = [strPal.foam, strPal.highlight, strPal.highlight];
  const bodyPath = ropePath(0, phase);
  const crestPath = ropePath(thickness * 0.2, phase + 1.3);
  const stopWidth = (base: number) => (u: number): number => (u <= 0 ? 0 : base * (1 - ease.in(clamp01((u - 0.66) / 0.34))));

  // The floor chord joins nozzle and impact. Lift the stream by its ballistic
  // displacement above that chord, leaving the flat path untouched in 2D.
  const height = (a: Arc, s: number, y: number): number => Math.max(0, y - Math.min(0, a.landY) * s);

  // Opening shoot-out
  fx.ribbon({
    name: 'stream', space: 'ground', loop: false, dur: OPEN, path: bodyPath, head: ramp(0, 1, ease.out), tail: 0,
    width: bodyWidth, taper: bodyTaper, color: mainColors, alpha: 1, glow: ropeGlow, segments: 28, close: cutOff,
  });
  fx.ribbon({
    name: 'stream', space: 'ground', loop: false, dur: OPEN, path: crestPath, head: ramp(0, 1, ease.out), tail: 0,
    width: crestWidth, taper: crestTaper, color: crestColors, alpha: flat ? 1 : 0.9, glow: crestGlow, segments: 28, close: cutOff,
  });

  // Standing rope
  fx.ribbon({
    name: 'stream', space: 'ground', at: OPEN, path: bodyPath, head: 1, tail: 0,
    width: bodyWidth, taper: bodyTaper, color: mainColors, alpha: 1, glow: ropeGlow, segments: 32, close: cutOff,
  });
  fx.ribbon({
    name: 'stream', space: 'ground', at: OPEN, path: crestPath, head: 1, tail: 0,
    width: crestWidth, taper: crestTaper, color: crestColors, alpha: flat ? 1 : 0.9, glow: crestGlow, segments: 32, close: cutOff,
  });

  // Stop cutoff: detaches from the nozzle at (0, 0) and its last length flies down the arc into the splash.
  fx.ribbon({
    name: 'stream', space: 'ground', when: 'stop', dur: CUT_DUR, path: bodyPath, head: 1, tail: ramp(0, 1, ease.linear),
    width: stopWidth(bodyWidth), taper: bodyTaper, color: mainColors, alpha: 1, glow: ropeGlow, segments: 28,
  });
  fx.ribbon({
    name: 'stream', space: 'ground', when: 'stop', dur: CUT_DUR, path: crestPath, head: 1, tail: ramp(0, 1, ease.linear),
    width: stopWidth(crestWidth), taper: crestTaper, color: crestColors, alpha: flat ? 1 : 0.9, glow: crestGlow, segments: 28,
  });

  // ---- 3. Spreading ripples on the landing surface, tracking the live impact point.
  if (ripples > 0) {
    const ripPal = paintFor('ripples');
    const ripW = (0.98 + thickness * 0.95) * (0.45 + 0.55 * ripples);
    const ripH = ripW * 0.57;
    const ripPos = (): Vec2 => {
      const a = arcNow();
      return [a.landX, a.landY];
    };
    const ripCycles = calm ? 1 : 2;
    const ripClose = keys([0, 1], [0.46, 0.85], [0.78, 0]);
    fx.shape(waterRipples, {
      name: 'ripples', space: 'ground', at: OPEN * 0.72, pos: ripPos, size: [ripW, ripH],
      color: ripPal.main, color2: ripPal.deep, color3: ripPal.highlight,
      glow: flat ? 0 : 0.55, alpha: 1,
      p: { phase: (u) => u * ripCycles, strength: 1, pool: 0.3, waves: 2 },
      close: { size: keys([0, 1], [0.78, 1], [0.8, 0]), alpha: keys([0, 1], [0.78, 1], [0.8, 0]), p: { strength: ripClose } },
    });
  }

  // ---- Shared sim helpers: live arc inside sim, clean shrink-out before release ends, real gravity/wind/floor.
  const simArc = (io: SimIo): Arc => {
    const hasT = io.target[0] !== 0 || io.target[1] !== 0;
    return solveArc(speed, angle, gravity, io.gravity, hasT ? io.target : null, io.floor);
  };
  const endShrink = (io: SimIo): number => {
    if (!io.stopped) return 1;
    const startShrink = CUT_DUR * 0.78;
    if (io.sinceStop <= startShrink) return 1;
    return clamp01((GONE_AT - io.sinceStop) / Math.max(0.05, GONE_AT - startShrink));
  };
  const bounceFloor = (p: Grain, floorY: number, bounce: number, friction: number): void => {
    if (p.y < floorY) {
      p.y = floorY;
      if (p.vy < -0.25) {
        p.vx *= 1 - friction;
        p.vy = -p.vy * bounce;
        p.bounced = true;
      } else {
        p.vy = Math.max(0, p.vy);
      }
    }
  };
  const initSim = (): SimState => ({ items: [], owed: 0, tailShed: 0, t: 0 });

  // ---- 4. Drops: water drops breaking off the outer stream and shedding from the falling severed tail on stop().
  if (drops > 0) {
    const dropPal = paintFor('drops');
    const dropRate = (calm ? 26 : 58) * drops * (0.65 + 1.1 * thickness);
    const maxDrops = Math.round(105 * drops);
    const spawnDrop = (s: SimState, a: Arc, frac: number, rng: RngLike, spreadMul = 1): void => {
      const pt = sampleArc(a, frac);
      const jitter = (rng.next() - 0.5) * thickness * 0.85;
      const side = (rng.next() - 0.5) * 1.9 * spreadMul;
      const forward = rng.range(0.76, 1.18);
      s.items.push({
        x: pt.x + pt.nx * jitter,
        y: pt.y + pt.ny * jitter,
        z: height(a, frac, pt.y) + rng.range(-0.4, 0.4) * thickness,
        vz: (pt.vy - Math.min(0, a.landY) / a.flight) * forward + rng.range(-1, 1) * spreadMul,
        vx: pt.vx * forward + pt.nx * side,
        vy: pt.vy * forward + pt.ny * side,
        age: 0,
        life: rng.range(0.18, 0.34),
        size: rng.range(0.058, 0.105) * (0.72 + thickness * 0.95),
        aspect: rng.range(1.7, 3.0),
        r: rng.next(),
        kind: rng.next() < 0.52 ? 1 : 0,
        bounced: false,
      });
    };

    fx.sim<SimState>({
      name: 'drops',
      space: 'ground',
      init: initSim,
      step(s, dt, t, rng, io) {
        s.t = t + dt;
        const a = simArc(io);
        const cap = Math.max(8, Math.round(maxDrops * io.density * io.intensity));
        const headFrac = clamp01(t / OPEN);
        if (!io.stopped && headFrac > 0.45) {
          s.owed += dropRate * io.intensity * io.density * dt;
          while (s.owed >= 1 && s.items.length < cap) {
            s.owed -= 1;
            const frac = rng.range(Math.max(0.48, headFrac * 0.52), headFrac * 0.98);
            spawnDrop(s, a, frac, rng, 1);
          }
        } else if (io.stopped && io.sinceStop < CUT_DUR * 0.85) {
          // Shed breakup drops off the severed falling tail as it detaches and plunges.
          const tailFrac = clamp01(io.sinceStop / CUT_DUR);
          s.owed += dropRate * 0.75 * io.intensity * io.density * dt;
          while (s.owed >= 1 && s.items.length < cap) {
            s.owed -= 1;
            const frac = rng.range(tailFrac, Math.min(1, tailFrac + 0.22));
            spawnDrop(s, a, frac, rng, 1.1);
          }
        }
        const g = gravity * io.gravity;
        const floor = io.floor;
        for (let i = s.items.length - 1; i >= 0; i -= 1) {
          const p = s.items[i]!;
          p.age += dt;
          if (p.age >= p.life) {
            s.items.splice(i, 1);
          } else {
            p.vx += (io.wind - AIR_DRAG * p.vx) * dt;
            p.vy -= g * dt;
            p.vz -= g * dt;
            p.z += p.vz * dt;
            if (p.z < 0 && (floor || a.hitsGround)) {
              p.z = 0;
              p.vz = Math.abs(p.vz) * (floor?.bounce ?? 0.22);
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (floor) {
              bounceFloor(p, floor.y, floor.bounce, floor.friction);
            } else if (a.hitsGround && p.y < a.surfaceY) {
              p.y = a.surfaceY;
              p.vy = Math.abs(p.vy) * 0.22;
              p.vx *= 0.55;
              p.age = Math.max(p.age, p.life * 0.74);
            }
          }
        }
      },
      draw(s, pen, lt, io) {
        const gone = endShrink(io);
        if (gone <= 0) return;
        const since = Math.max(0, Math.min(STEP, lt - s.t));
        const floorY = io.floor ? io.floor.y : -Infinity;
        for (const p of s.items) {
          const u = clamp01(p.age / p.life);
          const grow = clamp01(u / 0.14);
          const shrink = 1 - ease.in(clamp01((u - 0.52) / 0.48));
          const sz = p.size * grow * shrink * gone;
          if (sz > 0.01) {
            const x = p.x + p.vx * since;
            const y = Math.max(floorY, p.y + p.vy * since);
            const rot = Math.atan2(p.vy, p.vx);
            const col: Role = p.kind === 1 ? dropPal.deep : p.r > 0.78 ? dropPal.foam : dropPal.main;
            pen.mark({
              x, y, z: Math.max(0, p.z + p.vz * since), size: sz,
              aspect: pix ? 1 : p.kind === 1 ? 1.25 : p.aspect,
              rot: pix ? 0 : rot,
              sprite: p.kind === 1 ? 'mote' : 'spark',
              color: col,
              alpha: flat ? 1 : clamp01(1 - u * 0.82),
              glow: flat ? 0 : 0.65,
              rand: p.r,
            });
          }
        }
      },
    });
  }

  // ---- 5. Splash: constant lively splash crown & arcing droplets where the jet lands.
  if (splash > 0) {
    const splPal = paintFor('splash');
    const splRate = (calm ? 34 : 78) * splash * (0.65 + 1.05 * thickness);
    const maxSplash = Math.round(125 * splash);

    fx.sim<SimState>({
      name: 'splash',
      space: 'ground',
      init: initSim,
      step(s, dt, t, rng, io) {
        s.t = t + dt;
        const a = simArc(io);
        const cap = Math.max(10, Math.round(maxSplash * io.density * io.intensity));
        const active = t >= OPEN * 0.72 && (!io.stopped || io.sinceStop < CUT_DUR * 0.88);
        if (active) {
          const taper = io.stopped ? clamp01(1 - io.sinceStop / CUT_DUR) : 1;
          s.owed += splRate * taper * io.intensity * io.density * dt;
          const dirSign = a.vx >= 0 ? 1 : -1;
          while (s.owed >= 1 && s.items.length < cap) {
            s.owed -= 1;
            const foam = rng.next() < 0.38;
            const spreadAng = foam ? rng.range(0.55, 2.55) : rng.range(0.25, 2.75);
            const launch = (foam ? rng.range(1.4, 2.7) : rng.range(2.6, 5.1)) * (0.72 + 0.3 * splash) * (calm ? 0.62 : 1);
            // Bias slightly in the stream's forward momentum so splash sprays realistically onward and up.
            const svx = Math.cos(spreadAng) * launch + dirSign * rng.range(0.25, 1.25);
            const svy = Math.sin(spreadAng) * launch;
            s.items.push({
              x: a.landX + rng.range(-0.22, 0.22) * (0.7 + thickness),
              y: a.landY + rng.range(0.0, 0.12),
              z: height(a, 1, a.landY) + rng.range(0, 0.12),
              vz: svy * rng.range(0.72, 1.18),
              vx: svx,
              vy: svy,
              age: 0,
              life: foam ? rng.range(0.18, 0.32) : rng.range(0.24, 0.42),
              size: (foam ? (flat ? rng.range(0.064, 0.108) : rng.range(0.095, 0.16)) : rng.range(0.052, 0.09)) * (0.76 + thickness * 0.82),
              aspect: foam ? 1.15 : rng.range(1.6, 2.8),
              r: rng.next(),
              kind: foam ? 1 : 0,
              bounced: false,
            });
          }
        }
        const g = gravity * 1.12 * io.gravity;
        const floor = io.floor;
        for (let i = s.items.length - 1; i >= 0; i -= 1) {
          const p = s.items[i]!;
          p.age += dt;
          if (p.age >= p.life) {
            s.items.splice(i, 1);
          } else {
            p.vx += (io.wind - 1.15 * p.vx) * dt;
            p.vy -= g * dt;
            p.vz -= g * dt;
            p.z += p.vz * dt;
            if (p.z < 0 && (floor || a.hitsGround)) {
              p.z = 0;
              p.vz = Math.abs(p.vz) * (floor?.bounce ?? 0.22);
            }
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (floor) {
              bounceFloor(p, floor.y, floor.bounce, floor.friction);
            } else if (a.hitsGround && p.y < a.surfaceY) {
              p.y = a.surfaceY;
              p.vy = Math.abs(p.vy) * 0.24;
              p.vx *= 0.6;
              p.age = Math.max(p.age, p.life * 0.78);
            }
          }
        }
      },
      draw(s, pen, lt, io) {
        const gone = endShrink(io);
        if (gone <= 0) return;
        const since = Math.max(0, Math.min(STEP, lt - s.t));
        const floorY = io.floor ? io.floor.y : -Infinity;
        for (const p of s.items) {
          const u = clamp01(p.age / p.life);
          const grow = clamp01(u / 0.12);
          const shrink = 1 - ease.in(clamp01((u - 0.5) / 0.5));
          const sz = p.size * grow * shrink * gone;
          if (sz > 0.01) {
            const x = p.x + p.vx * since;
            const y = Math.max(floorY, p.y + p.vy * since);
            const rot = Math.atan2(p.vy, p.vx);
            const col: Role = p.kind === 1
              ? (p.r < 0.55 ? splPal.highlight : splPal.foam)
              : (p.r < 0.55 ? splPal.highlight : splPal.main);
            pen.mark({
              x, y, z: Math.max(0, p.z + p.vz * since), size: sz,
              aspect: pix || p.kind === 1 ? 1 : p.aspect,
              rot: pix || p.kind === 1 ? 0 : rot,
              sprite: p.kind === 1 ? 'mote' : 'spark',
              color: col,
              alpha: flat ? 1 : clamp01(1 - u * 0.8),
              glow: flat ? 0 : 0.78,
              rand: p.r,
            });
          }
        }
      },
    });
  }

  // ---- 6. Mist: fine spray drifting off the arcing stream and lifting softly around the splash.
  if (mist > 0) {
    const mstPal = paintFor('mist');
    const mstRate = (calm ? 14 : 32) * mist * (0.7 + thickness);
    const maxMist = Math.round(72 * mist);

    fx.sim<SimState>({
      name: 'mist',
      space: 'ground',
      init: initSim,
      step(s, dt, t, rng, io) {
        s.t = t + dt;
        const a = simArc(io);
        const cap = Math.max(6, Math.round(maxMist * io.density * io.intensity));
        const headFrac = clamp01(t / OPEN);
        const tailFrac = io.stopped ? clamp01(io.sinceStop / CUT_DUR) : 0;
        const active = headFrac > 0.25 && (!io.stopped || io.sinceStop < CUT_DUR * 0.8);
        if (active) {
          s.owed += mstRate * io.intensity * io.density * dt;
          while (s.owed >= 1 && s.items.length < cap) {
            s.owed -= 1;
            const nearSplash = rng.next() < 0.42 && t > OPEN * 0.8;
            const frac = nearSplash ? 1 : rng.range(Math.max(0.18, tailFrac), Math.max(0.22, headFrac));
            const pt = sampleArc(a, frac);
            const driftSide = (rng.next() - 0.5) * 1.3;
            s.items.push({
              x: pt.x + rng.range(-0.22, 0.22),
              y: pt.y + rng.range(-0.08, 0.24),
              z: height(a, frac, pt.y) + rng.range(0, 0.22),
              vz: rng.range(0.15, 1.2),
              vx: pt.vx * 0.18 + driftSide,
              vy: rng.range(0.35, 1.15),
              age: 0,
              life: rng.range(0.28, 0.46),
              size: (pix ? rng.range(0.036, 0.064) : flat ? rng.range(0.055, 0.095) : rng.range(0.24, 0.44)) * (0.78 + thickness * 0.85),
              aspect: 1,
              r: rng.next(),
              kind: nearSplash ? 1 : 0,
              bounced: false,
            });
          }
        }
        // Buoyant fine mist: gentle negative gravity scaled by io.gravity, blown sideways by io.wind.
        const liftG = -0.95 * io.gravity;
        const floor = io.floor;
        for (let i = s.items.length - 1; i >= 0; i -= 1) {
          const p = s.items[i]!;
          p.age += dt;
          if (p.age >= p.life) {
            s.items.splice(i, 1);
          } else {
            p.vx += (io.wind * 0.65 - 1.8 * p.vx) * dt;
            p.vy += (-liftG - 1.4 * p.vy) * dt;
            p.vz += (-liftG - 1.4 * p.vz) * dt;
            p.z = Math.max(0, p.z + p.vz * dt);
            p.x += p.vx * dt;
            p.y += p.vy * dt;
            if (floor) bounceFloor(p, floor.y, floor.bounce, floor.friction);
          }
        }
      },
      draw(s, pen, lt, io) {
        const gone = endShrink(io);
        if (gone <= 0) return;
        const since = Math.max(0, Math.min(STEP, lt - s.t));
        const floorY = io.floor ? io.floor.y : -Infinity;
        for (const p of s.items) {
          const u = clamp01(p.age / p.life);
          const sz = flat
            ? p.size * clamp01(u / 0.18) * (1 - ease.in(clamp01((u - 0.5) / 0.5))) * gone
            : p.size * (0.55 + 0.8 * ease.out(u)) * gone;
          if (sz > 0.01) {
            const x = p.x + p.vx * since;
            const y = Math.max(floorY, p.y + p.vy * since);
            const col: Role = p.r < 0.58 ? mstPal.deep : mstPal.highlight;
            pen.mark({
              x, y, z: Math.max(0, p.z + p.vz * since), size: sz,
              sprite: pix ? 'mote' : 'puff',
              color: col,
              alpha: flat ? 1 : 0.4 * Math.sin(u * Math.PI) * gone,
              glow: flat ? 0 : 0.35,
              rand: p.r,
            });
          }
        }
      },
    });
  }

  // ---- 7. Subtle lights at nozzle and landing splash.
  const litPal = paintFor('light');
  fx.light({
    name: 'light', pos: [0, 0], color: litPal.main,
    intensity: (u) => 0.65 + 0.12 * Math.sin(u * TAU * 3),
    radius: 2.6, close: { alpha: keys([0, 1], [0.22, 0]) },
  });
  fx.light({
    name: 'light', at: OPEN * 0.75, pos: [defaultArc.landX, defaultArc.landY], color: litPal.highlight,
    intensity: (u) => 0.75 + 0.15 * Math.cos(u * TAU * 4),
    radius: 3.2, close: { alpha: keys([0, 1], [0.5, 0.6], [0.82, 0]) },
  });

  // ---- Sound & subtle nozzle kick feel.
  fx.sound('whoosh', { volume: 0.52, pitch: 1.25 });
  fx.sound('rain', { loop: true, volume: 0.72, pitch: 1.15 });
  fx.sound('pop', { when: 'stop', at: CUT_DUR * 0.78, volume: 0.42, pitch: 0.85 });
  fx.feel({ shake: 0.07 });
}

export default defineEffect({
  id: 'water.water-jet',
  title: 'Water jet',
  category: 'water',
  kind: 'liquid',
  objects: ['nozzle'],
  use: 'A pressurized stream of water from a hose, cannon or spell: place at the nozzle, aim live with handle.aim(), and call stop() to cut the flow off and watch the last length fall.',
  find: {
    en: ['water jet', 'hose', 'water cannon', 'hydro pump', 'water stream', 'spray', 'water hose', 'firehose', 'water beam'],
    zh: ['水柱', '高压水枪', '水流', '喷水', '水炮', '水管', '水魔法'],
  },
  events: [],
  timing: 'reactive',
  duration: PERIOD,
  release: RELEASE,
  attack: 0,
  extent: 3.2,
  center: [2.05, -0.42],
  extentMax: 6.0,
  elemental: true,
  params: {
    speed: { default: 6.2, min: 4.0, max: 8.6, about: 'Launch speed of the water stream in units per second: low arcs short, high shoots far across.' },
    thickness: { default: 0.36, min: 0.14, max: 0.56, about: 'Width of the water rope in units: 0.14 is a fine hose jet, 0.56 a heavy cannon stream.' },
    gravity: { default: 9.8, min: 6.0, max: 16.0, about: 'Downward gravity bending the stream into an arc, in units per second squared.' },
    angle: { default: 0.44, min: -0.15, max: 0.64, about: 'Launch angle in radians when no aim target is given: negative sprays down, positive lobs higher.' },
    drops: { default: 1, min: 0, max: 2, about: 'Amount of water drops breaking off the stream near its end; 0 for none.' },
    splash: { default: 1, min: 0, max: 2, about: 'Size and density of the constant splash crown where the jet lands; 0 for none.' },
    ripples: { default: 1, min: 0, max: 2, about: 'Reach of the spreading ripples on the floor where the stream lands; 0 for none.' },
    mist: { default: 1, min: 0, max: 2, about: 'Amount of fine spray mist drifting off the arcing stream; 0 for none.' },
  },
  variants: {
    firehose: {
      about: 'A heavy firehose blast: a thick, fast pressurized stream with a roaring splash and broad ripples.',
      colors: ['#2eb8ff', '#0e5fd8', '#d9f7ff'],
      params: { speed: 8.0, thickness: 0.52, angle: 0.28, splash: 1.7, ripples: 1.5, mist: 1.4 },
    },
    acid: {
      about: 'A toxic acid stream: sizzling neon-green liquid arcing low with thick drifting mist and heavy drops.',
      colors: ['#7dff2b', '#1b8a2f', '#eaff6b'],
      params: { speed: 5.8, thickness: 0.28, gravity: 11.5, angle: 0.24, drops: 1.5, mist: 1.8 },
      glow: 1.3,
    },
    gardenHose: {
      about: 'A light garden hose arc: a thin, gentle stream lobbed high with delicate drops and no mist.',
      params: { speed: 4.8, thickness: 0.18, gravity: 10.5, angle: 0.58, splash: 0.65, drops: 1.2, mist: 0 },
    },
    hydroCannon: {
      about: 'A high-pressure hydro cannon: a flat, fast sapphire lance slamming down with intense spray.',
      colors: ['#38e4ff', '#1646ff', '#ffffff'],
      params: { speed: 8.4, thickness: 0.48, gravity: 7.4, angle: 0.14, drops: 1.6, splash: 1.8 },
      speed: 1.25,
    },
    flameClash: {
      about: 'A thick blue water cannon strikes a fan of orange flame spray and kicks up white mist.',
      colors: ['#21bcff', '#1265db', '#c8faff'],
      params: { speed: 6.8, thickness: 0.52, gravity: 8.8, angle: -0.06, drops: 0.32, splash: 2, ripples: 0, mist: 1.1 },
      parts: {
        splash: { colors: ['#f62a04', '#dd1d04', '#ff7805', '#fff197'], size: 1.85 },
        mist: { colors: ['#b8edff', '#d9f5ff', '#ffffff'] },
        light: { colors: ['#29baff', '#147bff', '#ff630a'] },
      },
      density: 1.6,
    },
    magma: {
      about: 'A heavy molten stream: thick, slow orange-red liquid arcing steeply down under heavy gravity.',
      colors: ['#ff7a1a', '#b31d00', '#ffe052'],
      params: { speed: 5.2, thickness: 0.48, gravity: 14.5, angle: 0.48, mist: 0.6, ripples: 0.8 },
      speed: 0.75,
    },
    sunlitSpray: {
      about: 'A sunlit hose spray: a fine high garden arc that fans bright golden-lit droplets and sparkling mist over a wet target.',
      colors: ['#7fd8ff', '#2b86e0', '#ffd266', '#fff8e0'],
      params: {
        speed: 5.6, thickness: 0.16, gravity: 8.6, angle: 0.62,
        drops: 2, splash: 1.7, ripples: 0.7, mist: 1.8,
      },
      glow: 1.3,
      saturation: 1.15,
      density: 1.6,
      intensity: 1.1,
      parts: {
        stream: { size: 0.9 },
        drops: { size: 1.45, glow: 1.25 },
        splash: { size: 1.3, glow: 1.1 },
        mist: { size: 1.4, glow: 1.15 },
        ripples: { size: 0.85 },
      },
    },
    clamSpurt: {
      about: 'A short gritty spurt of sandy water bursting from a hole in wet sand.',
      colors: ['#c08f45', '#6b4a22', '#dcb96a', '#f4e3b0'],
      scale: 0.95,
      speed: 1.1,
      glow: 0.8,
      saturation: 0.95,
      brightness: 0.9,
      density: 1.35,
      params: {
        speed: 4.5, thickness: 0.26, gravity: 13.5, angle: 0.62,
        drops: 2, splash: 1.8, ripples: 0.8, mist: 0.55,
      },
      parts: {
        nozzle: { colors: ['#6b4a22', '#422e14', '#b08a4c', '#dcc588'], size: 0.75 },
        stream: { colors: ['#c08f45', '#6b4a22', '#dcb96a', '#f4e3b0'], size: 1.15 },
        splash: { colors: ['#d1a856', '#8a642e', '#b8893f', '#ecd79f'], size: 1.35, density: 1.35 },
        drops: { colors: ['#c9a055', '#7d5a2c', '#e3c47a'], size: 1.3, density: 1.25 },
        mist: { colors: ['#dcc588', '#b89a5c', '#f0dfa8'], opacity: 0.8 },
        ripples: { colors: ['#9c7a3e', '#654a26', '#dcc588'], size: 0.75, opacity: 0.8 },
        light: { colors: ['#c08f45', '#6b4a22', '#dcb96a'] },
      },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
