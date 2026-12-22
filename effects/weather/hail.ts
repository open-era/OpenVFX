import { clamp01, defineEffect, ease, fade, keys, parseColor, ramp, Rng } from '../../core/index.ts';
import type { Fx, Pen, Rgb, Role, SimIo } from '../../core/index.ts';

type Params = 'density' | 'stoneSize' | 'bounce' | 'area' | 'height' | 'fallSpeed' | 'chips' | 'mist';

/** One second: a whole number of drawings in every stepped theme (15 at 15 fps, 12 at 12 fps). */
const PERIOD = 1;
/** Seconds after stop() for the last stones in the air to hit the floor, skip once and clear. */
const RELEASE = 0.75;
/** Seconds after stop() by which every mark has shrunk cleanly to zero, well before the last pixel-theme frame. */
const GONE = 0.58;
/** Fixed simulation step in seconds, matching core/sim.ts. */
const STEP = 1 / 60;
/** Base downward gravity for falling and bouncing hailstones, in units per second squared. */
const GRAVITY = 26;
/** Cool icy-blue hue in degrees, used to pick an icy role from an unrecoloured theme palette. */
const ICE_HUE = 200;

interface Stone {
  x: number;
  y: number;
  vx: number;
  vy: number;
  groundY: number;
  size: number;
  bounces: number;
  maxBounces: number;
  settled: number;
  age: number;
  rot: number;
  spin: number;
  r: number;
  shade: number;
}

interface Chip {
  x: number;
  y: number;
  vx: number;
  vy: number;
  groundY: number;
  size: number;
  age: number;
  life: number;
  rot: number;
  spin: number;
  r: number;
}

interface Impact {
  x: number;
  y: number;
  size: number;
  age: number;
  life: number;
  r: number;
}

interface State {
  rng: Rng;
  stones: Stone[];
  chips: Chip[];
  impacts: Impact[];
  owed: number;
  t: number;
}

/** How far an RGB colour is from icy blue (ICE_HUE) in degrees; 180 for neutral greys. */
function warmth(c: Rgb): number {
  const max = Math.max(c[0], c[1], c[2]);
  const chroma = max - Math.min(c[0], c[1], c[2]);
  if (chroma < 0.15) return 180;
  const h = max === c[0] ? (c[1] - c[2]) / chroma : max === c[1] ? (c[2] - c[0]) / chroma + 2 : (c[0] - c[1]) / chroma + 4;
  const d = Math.abs((((h * 60) % 360) + 360) % 360 - ICE_HUE);
  return Math.min(d, 360 - d);
}

/** Shared builder for full and reduced-motion hail; `calm` slows the fall, softens bounces and trims chips. */
function make(fx: Fx<Params>, calm: boolean): void {
  const half = fx.p.area * 0.5;
  const top = fx.p.height * 0.5;
  const stoneScale = fx.p.stoneSize;
  const bounceFactor = fx.p.bounce * (calm ? 0.58 : 1);
  const fallMult = fx.p.fallSpeed * (calm ? 0.58 : 1);
  const chipCount = calm ? fx.p.chips * 0.5 : fx.p.chips;
  const mistAmt = fx.p.mist;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  const onDark = fx.look.backdrop !== 'light';

  // Pick the theme's iciest role from its own unshifted palette so hue/saturation shifts still turn it cleanly.
  // When recoloured by the game or given an element, distribute roles across primary, secondary, accent and core
  // so every colour in a 2- or 3-colour list has a clear visual share on dark and light backdrops alike.
  const paletteRole = (r: Role): Rgb =>
    parseColor((onDark ? undefined : fx.look.theme.onLight?.[r]) ?? fx.look.theme.roles[r]) ?? fx.look.rgb[r];
  const cool = (['primary', 'secondary', 'accent'] as const).map((r) => ({ r, d: warmth(paletteRole(r)) })).sort((a, b) => a.d - b.d);
  const iceMain: Role = cool[0]?.r ?? 'primary';
  const iceDeep: Role = cool[1] && cool[1].d <= 65 ? cool[1].r : iceMain;

  const hasElement = fx.look.element !== null;
  const stoneOwn = fx.recoloured('stones') || hasElement;
  const chipOwn = fx.recoloured('chips') || hasElement;
  const impactOwn = fx.recoloured('impacts') || hasElement;
  const mistOwn = fx.recoloured('mist') || hasElement;

  const fallingRole: Role = stoneOwn ? 'primary' : iceMain;
  const bouncedRole: Role = stoneOwn ? 'secondary' : iceDeep;
  const glintRole: Role = stoneOwn ? 'accent' : iceMain;
  const coreRole: Role = onDark ? 'core' : fallingRole;
  const chipRole: Role = chipOwn ? 'accent' : iceMain;
  const impactRole: Role = impactOwn ? 'accent' : iceMain;
  const mistRole: Role = mistOwn ? 'secondary' : iceDeep;

  // Hailstones per second across the storm width: fewer and punchier than rain so each pellet and bounce reads.
  const baseRate = 3.2 * fx.p.area * fx.p.density;
  const maxStones = Math.min(140, Math.max(20, Math.round(fx.p.area * 7 * fx.p.density)));
  const maxChips = Math.min(220, Math.max(32, Math.round(fx.p.area * 11 * fx.p.density)));
  const maxImpacts = Math.min(64, Math.max(14, Math.round(fx.p.area * 3.5 * fx.p.density)));

  // Shared deterministic seed so `stones`, `chips` and `impacts` run the exact same physical simulation.
  const simSeed = fx.rand.int(0x7fffffff);

  const makeStone = (rng: Rng, gravMag: number, wind: number, extFloorY: number | null, yFrac?: number): Stone => {
    // Slight natural ground-band depth around -top + 0.16 so impacts read as a floor line without ruler-stiff flatness.
    const groundY = -top + 0.16 + rng.range(-0.18, 0.26);
    const floorY = extFloorY !== null ? Math.max(groundY, extFloorY) : groundY;
    const spawnTop = Math.max(top - 0.1, floorY + 1.2);
    const y = yFrac !== undefined ? floorY + (spawnTop - floorY) * yFrac : spawnTop + rng.range(-0.14, 0.14);
    const windBias = Math.max(-half * 0.4, Math.min(half * 0.4, wind * 0.05));
    const x = rng.range(-half * 0.9, half * 0.9) - windBias;
    const entrySpeed = (5.2 + rng.range(0, 2.2)) * fallMult * (0.45 + 0.55 * clamp01(gravMag));
    const vx = rng.range(-0.45, 0.45);
    const vy = -entrySpeed;
    const maxBounces = bounceFactor >= 0.38 && rng.next() < 0.78 ? 2 : 1;
    return {
      x, y, vx, vy, groundY,
      size: rng.range(0.78, 1.24),
      bounces: 0,
      maxBounces,
      settled: 0,
      age: yFrac !== undefined ? (1 - yFrac) * 0.22 : 0,
      rot: rng.angle(),
      spin: rng.range(-7, 7),
      r: rng.next(),
      shade: rng.next(),
    };
  };

  // Pre-seed a light curtain of descending stones in init() so even the first frame (t = 0.01s in smooth themes,
  // before step 1 fires) already shows crisp hailstones plunging toward the floor line.
  const init = (): State => {
    const rng = new Rng(simSeed);
    const stones: Stone[] = [];
    const pre = Math.max(4, Math.round(baseRate * 0.32 * fx.intensity * (calm ? 0.5 : 1)));
    const gravMag = Math.abs(fx.look.gravity);
    const floorY = fx.look.floor ? fx.look.floor.y : null;
    for (let i = 0; i < pre; i += 1) {
      stones.push(makeStone(rng, gravMag, fx.look.wind, floorY, 0.08 + 0.88 * rng.next()));
    }
    return { rng, stones, chips: [], impacts: [], owed: 0, t: 0 };
  };

  const spawnImpact = (s: State, x: number, y: number, stoneSizeUnit: number, strength: number, io: SimIo): void => {
    const rng = s.rng;
    if (s.impacts.length < maxImpacts * Math.max(0.4, io.density)) {
      s.impacts.push({
        x, y,
        size: stoneSizeUnit * (0.9 + 0.45 * strength),
        age: 0,
        life: rng.range(0.14, 0.22),
        r: rng.next(),
      });
    }
    const wantChips = Math.round(chipCount * strength * (0.7 + 0.5 * rng.next()) * Math.min(1.5, Math.sqrt(io.intensity)));
    const cap = Math.round(maxChips * Math.max(0.25, io.density));
    for (let c = 0; c < wantChips && s.chips.length < cap; c += 1) {
      const side = rng.sign();
      const speed = rng.range(2.3, 5.4) * (0.65 + 0.55 * bounceFactor) * (0.75 + 0.35 * strength);
      const ang = Math.PI * 0.5 + side * rng.range(0.24, 1.04);
      s.chips.push({
        x: x + rng.range(-0.08, 0.08),
        y: y + 0.05,
        vx: Math.cos(ang) * speed,
        vy: Math.sin(ang) * speed,
        groundY: y,
        size: rng.range(0.8, 1.32) * Math.sqrt(stoneScale),
        age: 0,
        life: rng.range(0.26, 0.44),
        rot: rng.angle(),
        spin: rng.range(-16, 16),
        r: rng.next(),
      });
    }
  };

  const step = (s: State, dt: number, t: number, io: SimIo): void => {
    s.t = t + dt;
    const rng = s.rng;
    const extFloor = io.floor;
    const grav = GRAVITY * (0.65 + 0.35 * fallMult) * io.gravity;
    const lift = fx.look.lift * 0.3;
    const ay = -grav + lift;
    const ax = io.wind;
    const xBound = half + 0.3;
    const yMax = top + 0.35;

    // Spawn falling hailstones while active; on stop, no new stones spawn and in-flight stones land.
    if (!io.stopped) {
      s.owed += baseRate * io.intensity * io.density * dt;
      const cap = Math.max(4, Math.round(maxStones * Math.max(0.25, io.density) * Math.min(2, io.intensity)));
      while (s.owed >= 1 && s.stones.length < cap) {
        s.owed -= 1;
        s.stones.push(makeStone(rng, Math.abs(io.gravity), io.wind, extFloor ? extFloor.y : null));
      }
    }

    for (let i = s.stones.length - 1; i >= 0; i -= 1) {
      const p = s.stones[i]!;
      p.age += dt;
      const fy = extFloor ? Math.max(p.groundY, extFloor.y) : p.groundY;

      if (p.settled > 0) {
        p.settled += dt;
        p.vx *= 1 - Math.min(1, 10 * dt);
        p.x += p.vx * dt;
        if (p.y < fy) p.y = fy;
        if (p.settled > 0.16) s.stones.splice(i, 1);
      } else {
        // After stop(), nudge high stragglers down so the last stones visibly land before the release closes.
        const hurry = io.stopped && p.bounces === 0 && io.sinceStop > 0.12 ? -18 * Math.sign(io.gravity || 1) : 0;
        p.vx += ax * dt;
        p.vy += (ay + hurry) * dt;
        const drag = 0.58;
        p.vx *= 1 - drag * dt;
        p.vy *= 1 - drag * dt;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.spin * dt;

        // Ground / custom-floor strike and lively hailstone rebound!
        if (p.y <= fy && p.vy < 0) {
          p.y = fy;
          const hitSpeed = -p.vy;
          const onExt = extFloor !== null && fy === extFloor.y;
          const restitution = onExt ? Math.min(0.85, 0.5 * bounceFactor + 0.5 * extFloor.bounce) : bounceFactor;
          const friction = onExt ? extFloor.friction : 0.16;
          p.bounces += 1;
          const allowed = io.stopped ? 1 : p.maxBounces;
          if (hitSpeed > 2.2) {
            const strength = clamp01(hitSpeed / 13) * (p.bounces === 1 ? 1 : 0.55);
            spawnImpact(s, p.x, fy, p.size * stoneScale, strength, io);
          }
          if (p.bounces <= allowed && hitSpeed > 2.2 && io.gravity > 0.05) {
            // Generous rebound velocity so bouncing stones clearly arc up 0.8-1.8 units off the floor line.
            const hop = Math.min(11.5, hitSpeed * (0.28 + 0.92 * restitution) * rng.range(0.84, 1.16));
            p.vy = Math.max(3.2, hop);
            p.vx = p.vx * (1 - friction) + rng.range(-3.1, 3.1) * (0.45 + 0.55 * restitution);
            p.spin = rng.range(-16, 16);
          } else {
            p.vy = 0;
            p.vx *= 0.35;
            p.settled = dt;
          }
        }

        if (Math.abs(p.x) > xBound || p.y > yMax + 0.8 || p.y < fy - 0.6 || p.age > 2.4) {
          s.stones.splice(i, 1);
        }
      }
    }

    // Update skipping ice chips under real gravity, wind and floor bounce.
    for (let i = s.chips.length - 1; i >= 0; i -= 1) {
      const c = s.chips[i]!;
      c.age += dt;
      const fy = extFloor ? Math.max(c.groundY, extFloor.y) : c.groundY;
      c.vx += ax * dt;
      c.vy += ay * 0.85 * dt;
      c.vx *= 1 - 1.2 * dt;
      c.vy *= 1 - 0.55 * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.rot += c.spin * dt;
      if (c.y <= fy && c.vy < 0) {
        c.y = fy;
        c.vy = -c.vy * (extFloor ? extFloor.bounce * 0.45 : 0.35);
        c.vx *= 0.6;
      }
      if (c.age >= c.life || Math.abs(c.x) > xBound || c.y > yMax + 0.5) {
        s.chips.splice(i, 1);
      }
    }

    // Update brief impact flashes at the floor line.
    for (let i = s.impacts.length - 1; i >= 0; i -= 1) {
      const im = s.impacts[i]!;
      im.age += dt;
      if (im.age >= im.life) s.impacts.splice(i, 1);
    }
  };

  /** Smooth shrink-out near the end of release so flat and soft themes alike clear completely before GONE. */
  const releaseScale = (io: SimIo): number => {
    if (!io.stopped) return 1;
    const startShrink = GONE * 0.6;
    if (io.sinceStop <= startShrink) return 1;
    return clamp01((GONE - io.sinceStop) / (GONE - startShrink));
  };

  /** Quick settle-in over the first 0.08s while keeping frame 1 clearly readable. */
  const openScale = (t: number): number => 0.72 + 0.28 * clamp01(t / 0.08);

  // ---- Part 1: stones (falling and bouncing round hailstones)
  const drawStones = (s: State, pen: Pen, lt: number, io: SimIo): void => {
    if (io.density <= 0) return;
    const out = releaseScale(io);
    const intro = openScale(lt);
    if (out <= 0.005 || intro <= 0.005) return;
    const since = Math.max(0, Math.min(STEP, lt - s.t));
    const floorY = io.floor ? io.floor.y : -Infinity;
    const xSoft = half - 0.15;

    for (const p of s.stones) {
      const x = p.x + p.vx * since;
      const y = Math.max(floorY, p.y + p.vy * since);
      const topFade = clamp01((top + 0.25 - y) / 0.75);
      const sideFade = clamp01((xSoft + 0.45 - Math.abs(x)) / 0.5);
      const settleFade = p.settled > 0 ? clamp01(1 - p.settled / 0.16) : 1;
      const vis = topFade * sideFade * settleFade * intro * out;
      if (vis > 0.02) {
        const bounced = p.bounces > 0;
        // Unrecoloured: keep hailstones predominantly bright icy cyan/blue, with only a cool deeper-ice subset so
        // bouncing stones don't all flip purple in neon. Recoloured/elemental: split cleanly across primary,
        // secondary and accent so every colour of a 2- or 3-colour list has strong presence in all themes.
        const bodyRole: Role = stoneOwn
          ? (bounced ? (p.shade < 0.56 ? bouncedRole : p.shade < 0.86 ? glintRole : fallingRole) : (p.shade < 0.22 ? bouncedRole : fallingRole))
          : (bounced && p.shade < 0.28 ? bouncedRole : fallingRole);
        const speed = Math.hypot(p.vx, p.vy);
        const baseR = (soft ? 0.15 : pix ? 0.106 : 0.104) * p.size * stoneScale * (bounced ? 0.94 : 1);

        if (soft) {
          const r = baseR * (0.68 + 0.32 * vis);
          // Subtle short speed wake ONLY while plunging fast — preserves the bold round pellet silhouette.
          if (!bounced && speed > 6) {
            const tailLen = Math.min(0.42, speed * 0.024) * stoneScale;
            const ang = Math.atan2(p.vy, p.vx);
            pen.mark({
              x: x - Math.cos(ang) * tailLen * 0.5,
              y: Math.max(floorY, y - Math.sin(ang) * tailLen * 0.5),
              size: r * 0.52,
              aspect: Math.max(1.3, (tailLen / Math.max(0.04, r * 0.52)) * 0.9),
              rot: ang,
              sprite: 'spark',
              color: bodyRole,
              alpha: 0.3 * vis,
              glow: 0.7,
              rand: p.r,
            });
          }
          pen.mark({ x, y, size: r * 2.05, sprite: 'mote', color: bodyRole, alpha: 0.42 * vis, glow: 0.85, rand: p.r });
          pen.mark({ x, y, size: r, sprite: 'disc', color: bodyRole, alpha: 0.98 * vis, glow: 0.5, rand: p.r });
          pen.mark({
            x: x - r * 0.2,
            y: Math.max(floorY, y + r * 0.2),
            size: r * 0.55,
            sprite: 'disc',
            color: coreRole,
            alpha: 0.96 * vis,
            glow: 0.9,
            rand: p.r,
          });
        } else {
          // Flat themes (toon & pixel): crisp solid opaque round pellets (alpha 1, glow 0) shrinking cleanly for fades.
          const r = baseR * Math.sqrt(vis);
          if (r >= 0.028) {
            pen.mark({ x, y, size: r, sprite: 'mote', color: bodyRole, alpha: 1, glow: 0, rot: p.rot, rand: p.r });
            if (!pix && r >= 0.055) {
              pen.mark({ x: x - r * 0.24, y: Math.max(floorY, y + r * 0.24), size: r * 0.4, sprite: 'mote', color: coreRole, alpha: 1, glow: 0, rand: p.r });
            }
          }
        }
      }
    }
  };

  // ---- Part 2: chips (tiny sharp ice chips skipping off each strike)
  const drawChips = (s: State, pen: Pen, lt: number, io: SimIo): void => {
    if (chipCount <= 0 || io.density <= 0) return;
    const out = releaseScale(io);
    const intro = openScale(lt);
    if (out <= 0.005 || intro <= 0.005) return;
    const since = Math.max(0, Math.min(STEP, lt - s.t));
    const floorY = io.floor ? io.floor.y : -Infinity;

    for (const c of s.chips) {
      const u = clamp01(c.age / c.life);
      const lifeFade = clamp01((1 - u) / 0.45);
      const vis = lifeFade * intro * out;
      if (vis > 0.02) {
        const x = c.x + c.vx * since;
        const y = Math.max(floorY, c.y + c.vy * since);
        const baseR = (soft ? 0.105 : pix ? 0.068 : 0.086) * c.size;

        if (soft) {
          pen.mark({
            x, y,
            size: baseR * (0.5 + 0.5 * vis),
            aspect: 1.55,
            rot: c.rot,
            sprite: 'shard',
            color: chipRole,
            alpha: 0.95 * vis,
            glow: 0.8,
            rand: c.r,
          });
        } else {
          const r = baseR * Math.sqrt(vis);
          if (r >= 0.024) {
            pen.mark({
              x, y,
              size: r,
              aspect: pix ? 1 : 1.32,
              rot: c.rot,
              sprite: 'shard',
              color: chipRole,
              alpha: 1,
              glow: 0,
              rand: c.r,
            });
          }
        }
      }
    }
  };

  // ---- Part 3: impacts (brief floor-strike bursts where stones hit the ground line)
  const drawImpacts = (s: State, pen: Pen, lt: number, io: SimIo): void => {
    if (io.density <= 0) return;
    const out = releaseScale(io);
    const intro = openScale(lt);
    if (out <= 0.005 || intro <= 0.005) return;
    const floorY = io.floor ? io.floor.y : -Infinity;

    for (const im of s.impacts) {
      const u = clamp01(im.age / im.life);
      const vis = (1 - ease.out(u)) * intro * out;
      if (vis > 0.02) {
        const y = Math.max(floorY, im.y);

        if (soft) {
          const w = (0.11 + 0.16 * ease.outCubic(u)) * im.size;
          pen.mark({
            x: im.x, y,
            size: w,
            aspect: 2.6,
            rot: 0,
            sprite: 'mote',
            color: impactRole,
            alpha: 0.82 * vis,
            glow: 0.9,
            rand: im.r,
          });
          pen.mark({
            x: im.x, y,
            size: (0.08 + 0.065 * u) * im.size * vis,
            aspect: 2.2,
            rot: 0,
            sprite: 'flare',
            color: coreRole,
            alpha: 0.88 * vis,
            glow: 0.95,
            rand: im.r,
          });
        } else {
          const r = (0.092 + 0.052 * (1 - u)) * im.size * Math.sqrt(vis);
          if (r >= 0.024) {
            pen.mark({
              x: im.x, y,
              size: r,
              aspect: pix ? 1.8 : 2.1,
              rot: 0,
              sprite: 'flare',
              color: u < 0.3 ? coreRole : impactRole,
              alpha: 1,
              glow: 0,
              rand: im.r,
            });
          }
        }
      }
    }
  };

  // Draw order: low shattered-ice mist behind impacts and stones, then impacts, stones, and crisp ice chips on top.
  // ---- Part 4: mist (faint mist of shattered ice hanging near the ground)
  if (mistAmt > 0) {
    // Keep flat-theme ground puffs airy and scattered so they read as shattered ice spray rather than a solid floor bar.
    const mistRate = (flat ? (pix ? 1.5 : 2.0) : 3.8) * fx.p.area * mistAmt * fx.p.density * fx.intensity * (calm ? 0.65 : 1);
    const mistCap = Math.min(160, mistRate);
    fx.sprites({
      name: 'mist',
      sprite: 'puff',
      rate: mistCap,
      life: [0.5, PERIOD],
      from: { shape: 'box', w: fx.p.area * 0.88, h: flat ? 0.72 : 0.56, at: [0, -top + (flat ? 0.56 : 0.44)] },
      dir: Math.PI * 0.5,
      spread: 1.15,
      speed: [0.22, 0.55],
      gravity: -0.4,
      drag: 2.4,
      wobble: { amp: 0.14, freq: 1.4 },
      size: flat ? (pix ? [0.075, 0.125] : [0.095, 0.16]) : [0.36, 0.64],
      aspect: flat ? 1.45 : 2.2,
      rot: 0,
      sizeOver: flat ? keys([0, 0], [0.2, 1], [0.68, 0.82], [1, 0]) : ramp(0.65, 1.2, ease.out),
      alpha: flat ? 1 : 0.28,
      alphaOver: flat ? 1 : fade(0.24, 0.45),
      color: mistRole,
      glow: flat ? 0 : 0.38,
      close: flat ? { size: keys([0, 1], [0.42, 0]) } : { alpha: keys([0, 1], [0.62, 0]) },
    });
  }

  fx.sim<State>({ name: 'impacts', init, step: (s, dt, t, _rng, io) => step(s, dt, t, io), draw: (s, pen, lt, io) => drawImpacts(s, pen, lt, io) });
  fx.sim<State>({ name: 'stones', init, step: (s, dt, t, _rng, io) => step(s, dt, t, io), draw: (s, pen, lt, io) => drawStones(s, pen, lt, io) });
  if (chipCount > 0) {
    fx.sim<State>({ name: 'chips', init, step: (s, dt, t, _rng, io) => step(s, dt, t, io), draw: (s, pen, lt, io) => drawChips(s, pen, lt, io) });
  }

  // ---- Part 5: light (cold ambient shimmer along the pelted floor line)
  fx.light({
    name: 'light',
    pos: [0, -top * 0.65],
    color: fallingRole,
    intensity: (u) => (0.42 + 0.14 * Math.sin(u * Math.PI * 4)) * Math.min(1.5, fx.p.density),
    radius: fx.p.area * 0.8,
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });

  // Pelting hail audio and subtle onset impact tremor (stripped automatically in reduced motion).
  fx.sound('rain', { loop: true, pitch: 1.45, volume: Math.min(1, 0.32 + 0.28 * fx.p.density) });
  fx.sound('hit', { at: 0.18, pitch: 1.8, volume: Math.min(0.6, 0.22 + 0.16 * stoneScale) });
  fx.sound('pop', { when: 'stop', at: 0.16, pitch: 1.65, volume: 0.32 });
  fx.feel({ at: 0.18, shake: Math.min(0.16, 0.045 * stoneScale * fx.intensity) });
}

export default defineEffect({
  id: 'weather.hail',
  title: 'Hail',
  category: 'weather',
  kind: 'drops',
  objects: [],
  use: 'Hailstones pelt the ground and bounce off the floor line with skipping ice chips and low shattered-ice mist; play centred on the stormy area and stop it when the hail passes.',
  find: {
    en: ['hail', 'hailstorm', 'hailstones', 'ice storm', 'pelting ice', 'sleet', 'frozen rain', 'weather', 'bouncing ice'],
    zh: ['冰雹', '下冰雹', '雹灾', '冰雨', '冰粒', '暴风雹', '天气'],
  },
  events: ['weather.storm'],
  timing: 'loop',
  duration: PERIOD,
  release: RELEASE,
  attack: 0.16,
  extent: 4.1,
  extentMax: 8.6,
  elemental: true,
  params: {
    density: { default: 1, min: 0.3, max: 2.8, about: 'How heavily the hail falls: 0.3 is scattered pellets, 1 steady hail, 2.8 a pounding hailstorm.' },
    stoneSize: { default: 1, min: 0.55, max: 1.85, about: 'Size of each hailstone: 0.55 small icy pellets, 1 pea-sized hail, 1.85 heavy golf-ball stones.' },
    bounce: { default: 0.52, min: 0.15, max: 0.8, about: 'How high stones rebound off the floor line: 0.15 a short crisp hop, 0.8 lively double bounces.' },
    area: { default: 7.4, min: 3, max: 16, about: 'Width of the hailstorm in units, centred horizontally on the origin.' },
    height: { default: 6.2, min: 3.5, max: 10, about: 'Drop height in units, from where stones enter above to the floor line they strike.' },
    fallSpeed: { default: 1, min: 0.6, max: 1.6, about: 'How fast hailstones plunge downward: 0.6 measured pellets, 1.6 fierce driving hail.' },
    chips: { default: 3, min: 0, max: 6, about: 'Tiny angular ice chips kicked up each time a hailstone strikes the floor; 0 for none.' },
    mist: { default: 1, min: 0, max: 2.2, about: 'Thickness of the low shattered-ice mist hanging near the ground; 0 for none.' },
  },
  variants: {
    squall: {
      about: 'A fierce sudden hail squall: dense, fast-plunging stones with high bounces and flying ice chips.',
      params: { density: 2.2, fallSpeed: 1.45, bounce: 0.72, chips: 5 },
      volume: 1.25,
    },
    golfballs: {
      about: 'Giant heavy hailstones: fewer, oversized ice balls slamming down with high rebounds and thick ground mist.',
      params: { density: 0.65, stoneSize: 1.75, bounce: 0.65, mist: 1.6 },
      pitch: 0.75,
    },
    flurries: {
      about: 'Crisp icy flurries: brisk light pellets with short hops, lively ice chips and no ground mist.',
      params: { density: 1.05, stoneSize: 0.88, bounce: 0.25, chips: 5 },
      parts: { mist: { off: true } },
    },
    brimstone: {
      about: 'Fiery ember hail: glowing orange-gold stones pelting down with hot sparks and smoky haze.',
      colors: ['#ff8a1f', '#c92a18', '#ffd23f'],
      params: { density: 1.4, stoneSize: 1.25, bounce: 0.55, chips: 4 },
      glow: 1.3,
    },
    crystal: {
      about: 'Arcane crystal hail: faceted blue-violet shards rebounding sharply off the floor with bright sparkles.',
      colors: ['#26b5ff', '#7a3cff', '#ff47c2'],
      shapes: { mote: 'diamond', shard: 'diamond' },
      params: { stoneSize: 1.2, bounce: 0.75, chips: 5 },
      pitch: 1.25,
    },
    amberSleet: {
      about: 'Fine sleet catches amber light as it falls, with cool blue glints in the shadows.',
      colors: ['#ed941c', '#5786ab', '#ffd082'],
      params: { density: 2.8, stoneSize: 0.67, bounce: 0.15, height: 7.6, fallSpeed: 0.86, chips: 0, mist: 0 },
      parts: { impacts: { off: true } },
      glow: 0.85,
    },
    duskSparkles: {
      about: 'Glittering icy blue and warm sunset-amber sparkles drifting down at dusk with soft twilight haze.',
      colors: ['#6ed4ff', '#8e5ce0', '#ff9b5e'],
      shapes: { mote: 'star', shard: 'star' },
      params: { density: 1.85, stoneSize: 1.28, bounce: 0.38, fallSpeed: 0.6, chips: 3, mist: 0.6 },
      speed: 0.55,
      glow: 1.4,
      pitch: 1.45,
      volume: 0.65,
    },
    snowPellets: {
      about: 'Soft white snow pellets that crumble into loose powder on impact, with barely any bounce, thick low snow haze and no flying ice chips.',
      colors: ['#ffffff', '#d9ebf7', '#a9c4d9'],
      shapes: { flare: 'smoke' },
      params: { density: 1.6, stoneSize: 1.0, bounce: 0.15, fallSpeed: 0.8, chips: 0, mist: 2.2 },
      pitch: 0.85,
      volume: 0.8,
    },
    runeHail: {
      about: 'Glowing violet rune marks rain down and shatter into bright golden sparks on each strike, with only a thin arcane haze near the floor.',
      colors: ['#8a4dff', '#2ee6ff', '#ffd04a'],
      shapes: { mote: 'cross', shard: 'diamond', flare: 'star' },
      params: { density: 1.2, stoneSize: 1.22, bounce: 0.42, fallSpeed: 1.12, chips: 6, mist: 0.5 },
      glow: 1.3,
      pitch: 1.2,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
