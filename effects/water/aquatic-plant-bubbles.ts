import { clamp01, defineEffect, ease, fade, hash01, keys, lerp, pulse, Rng, TAU } from '../../core/index.ts';
import type { Fx, Particle, Pen, Role, SimIo, Vec2 } from '../../core/index.ts';
import { oxygenPearl, seabedMound } from '../../shapes/aquatic-plant-bubbles.ts';

type Params =
  | 'fronds'
  | 'height'
  | 'bladeWidth'
  | 'sway'
  | 'bubbleRate'
  | 'bubbleSize'
  | 'riseReach'
  | 'wobble';

/** Two seconds: exact whole number of frames at both 15 fps (toon) and 12 fps (pixel). */
const PERIOD = 2;
const RELEASE = 0.78;
const UP = Math.PI / 2;

interface FrondSpec {
  baseX: number;
  baseY: number;
  leanX: number;
  heightMul: number;
  widthMul: number;
  wavePhase: number;
  waveFreq: number;
  curl: number;
}

interface Bubble {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  big: number;
  age: number;
  phase: number;
  freq: number;
  buoy: number;
  canSplit: boolean;
  splitAt: number;
  pop: number;
  rand: number;
}

interface SimState {
  rng: Rng;
  bubbles: Bubble[];
  owed: number;
  warmed: boolean;
}

/** Deterministic geometry for one swaying aquatic frond, seeded per play. */
function makeFrondSpec(seed: number, i: number, count: number, spread: number): FrondSpec {
  const h = (ch: number): number => hash01(seed, i + 1, ch);
  const slot = count > 1 ? i / (count - 1) - 0.5 : 0;
  const jitter = (h(1) - 0.5) * (0.28 / Math.max(1, count - 1));
  const posFrac = slot + jitter;
  // Tallest fronds near the middle, slightly shorter outer fronds for a natural aquatic clump silhouette.
  const centerArch = 1 - 0.24 * Math.abs(slot * 2);
  return {
    baseX: posFrac * spread * 1.15,
    baseY: -0.06 + (h(2) - 0.5) * 0.08,
    leanX: posFrac * spread * 0.85 + (h(3) - 0.5) * 0.22,
    heightMul: centerArch * (0.86 + 0.24 * h(4)),
    widthMul: 0.84 + 0.32 * h(5),
    wavePhase: h(6) * TAU,
    waveFreq: 3.1 + 1.1 * h(7),
    curl: (posFrac >= 0 ? 1 : -1) * (0.14 + 0.16 * h(8)),
  };
}

/** Point along an aquatic frond at arc parameter s (0 root .. 1 tip) and loop phase u (0..1). */
function frondPoint(f: FrondSpec, s: number, height: number, swayAmt: number, u: number): Vec2 {
  const h = height * f.heightMul;
  const travel = Math.sin(u * TAU - s * f.waveFreq + f.wavePhase);
  const swayOffset = travel * 0.22 * swayAmt * (s ** 1.32);
  const arch = f.leanX * ease.out(s) + f.curl * Math.sin(s * Math.PI) * 0.45;
  const x = f.baseX + arch + swayOffset;
  const y = f.baseY + h * s - Math.abs(swayOffset) * 0.18 * s;
  return [x, y];
}

/** Shared builder for normal and reduced-motion versions so framing, parts and sounds stay aligned. */
function make(fx: Fx<Params>, calm: boolean): void {
  const count = Math.max(3, Math.min(8, Math.round(fx.p.fronds)));
  const H = fx.p.height;
  const W = fx.p.bladeWidth;
  const swayAmt = calm ? fx.p.sway * 0.22 : fx.p.sway;
  const rate = fx.p.bubbleRate;
  const bSize = fx.p.bubbleSize;
  const riseReach = fx.p.riseReach;
  const wobble = calm ? fx.p.wobble * 0.25 : fx.p.wobble;
  const totalH = H + riseReach;

  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pixel = fx.look.theme.pixel > 0;
  const chunk = fx.look.chunk;
  const k = Math.sqrt(fx.intensity);
  const playSeed = Math.floor(fx.rand.next() * 0x7fffffff) + 1;

  const spread = 0.68 + 0.055 * (count - 3);
  const specs: FrondSpec[] = [];
  for (let i = 0; i < count; i += 1) {
    specs.push(makeFrondSpec(playSeed, i, count, spread));
  }

  // Crisp close curves so standing parts shrink cleanly to zero in flat themes (no hair-thin threads or pixel dots).
  const flatShrink = (e: number): number => {
    const s = 1 - ease.in(clamp01(e / 0.36));
    return s < 0.3 ? 0 : s;
  };
  const bedClose = flat
    ? { size: flatShrink }
    : { size: keys([0, 1], [0.12, 1.02], [0.48, 0]), alpha: keys([0, 1], [0.46, 0]) };
  const plantClose = flat
    ? {
        size: flatShrink,
        alpha: (e: number) => (flatShrink(e) > 0 ? 1 : 0),
      }
    : {
        size: keys([0, 1], [0.14, 0.92], [0.48, 0.22], [0.5, 0]),
        alpha: keys([0, 1], [0.1, 0.9], [0.44, 0]),
      };
  const pearlClose = flat
    ? { size: flatShrink, alpha: (e: number) => (flatShrink(e) > 0 ? 1 : 0) }
    : { size: keys([0, 1], [0.34, 0]), alpha: keys([0, 1], [0.32, 0]) };
  const spriteClose = { size: keys([0, 1], [0.3, 0]) };

  // ---- 1. Seabed holdfast mound with smooth river pebbles and caustic light veins (object part).
  const bedW = Math.max(0.75, spread * 1.18);
  const bedH = bedW * 0.42;
  fx.shape(seabedMound, {
    name: 'seabed',
    pos: [0, -0.05],
    size: [bedW, bedH],
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    glow: soft ? 0.25 : 0,
    p: {
      phase: (u) => (calm ? 0.2 : u),
      swell: Math.min(2, swayAmt),
    },
    close: bedClose,
  });

  // ---- 2. Swaying aquatic plant fronds and paired underwater leaflets (object part).
  const ribbonW = W * (soft ? 1.08 : Math.sqrt(chunk));
  const frondTaper = (s: number): number => {
    const base = 0.62 + 0.56 * Math.sin(Math.min(1, s * 1.35) * Math.PI * 0.5);
    const wave = 1 + 0.14 * Math.sin(s * TAU * 2.4);
    const tip = s > 0.7 ? 1 - 0.86 * ((s - 0.7) / 0.3) ** 1.2 : 1;
    return Math.max(0.16, base * wave * tip);
  };

  for (let i = 0; i < count; i += 1) {
    const f = specs[i]!;
    fx.ribbon({
      name: 'plant',
      segments: 18,
      path: (s, u) => frondPoint(f, s, H, swayAmt, u),
      head: 1,
      tail: 0,
      width: ribbonW * f.widthMul,
      taper: frondTaper,
      color: ['secondary', 'primary', 'accent'],
      alpha: 1,
      glow: soft ? 0.36 : 0,
      close: plantClose,
    });

    // Two paired buoyant aquatic leaflets curving gently upward off each frond.
    for (let j = 0; j < 2; j += 1) {
      const node = 0.3 + 0.34 * j + 0.06 * (hash01(playSeed, i * 10 + j, 1) - 0.5);
      const side = (i + j) % 2 === 0 ? 1 : -1;
      const leafLen = Math.max(0.24, (0.34 + 0.16 * hash01(playSeed, i * 10 + j, 2)) * (0.72 + 0.28 * (H / 1.85)));
      const leafW = Math.max(0.1, ribbonW * 0.74);
      const baseAngle = 0.62 + 0.28 * hash01(playSeed, i * 10 + j, 3);
      fx.ribbon({
        name: 'plant',
        segments: 7,
        path: (s, u) => {
          const anchor = frondPoint(f, node, H, swayAmt, u);
          const flutter = Math.sin(u * TAU - node * f.waveFreq + f.wavePhase + j * 1.4) * 0.22 * swayAmt;
          const a = baseAngle + flutter * side;
          // Buoyant upward curve: sweeps smoothly outward from the stem then lifts gently toward the surface.
          const dx = side * (Math.sin(s * Math.PI * 0.62) * leafLen * Math.cos(a) * 0.88 + flutter * 0.08 * s);
          const dy = (s * 0.7 + s * s * 0.45) * leafLen * Math.sin(a);
          return [anchor[0] + dx, anchor[1] + dy];
        },
        head: 1,
        tail: 0,
        width: leafW,
        taper: (s) => Math.max(0.16, Math.sin(Math.PI * s) ** 0.64),
        color: ['secondary', 'primary', 'accent'],
        alpha: 1,
        glow: soft ? 0.42 : 0,
        close: plantClose,
      });
    }
  }

  // ---- 3. Photosynthetic oxygen pearls beading and swelling along leaf margins before detaching.
  const pearlCount = Math.min(8, Math.max(4, count + 1));
  const basePearlR = (pixel ? 0.18 : 0.165) * bSize;
  for (let i = 0; i < pearlCount; i += 1) {
    const f = specs[i % count]!;
    const node = 0.44 + 0.48 * hash01(playSeed, i + 200, 1);
    const side = hash01(playSeed, i + 200, 2) < 0.5 ? -1 : 1;
    const pOffset = hash01(playSeed, i + 200, 3);
    const sizeVar = 0.8 + 0.42 * hash01(playSeed, i + 200, 4);
    const marginX = side * (W * 0.46 + basePearlR * 0.28);
    fx.shape(oxygenPearl, {
      name: 'pearls',
      pos: (u) => {
        const pt = frondPoint(f, node, H, swayAmt, u);
        return [pt[0] + marginX, pt[1]];
      },
      size: (u) => {
        const cyc = (u * 2 + pOffset) % 1;
        let g = 0;
        if (cyc < 0.76) {
          g = 0.3 + 0.7 * ease.outCubic(cyc / 0.76);
        } else if (cyc < 0.88) {
          g = 1 - ease.in((cyc - 0.76) / 0.12);
        }
        return g < 0.16 ? 0 : basePearlR * sizeVar * g;
      },
      color: i % 3 === 0 ? 'primary' : 'accent',
      color2: 'secondary',
      color3: 'core',
      glow: soft ? 0.9 : 0,
      p: { radius: 0.56 },
      close: pearlClose,
    });
  }

  // ---- 4. Hero buoyant oxygen bubbles detaching directly from the swaying fronds and rising through the water.
  const simSeed = fx.rand.int(0x7fffffff);
  const loR = 0.08 * bSize;
  const hiR = 0.27 * bSize;

  const spawnBubble = (s: SimState, tNow: number, warmFrac = 0): void => {
    const rng = s.rng;
    const fIdx = Math.floor(rng.next() * count) % count;
    const f = specs[fIdx]!;
    const nodeS = rng.range(0.36, 0.98);
    const loopU = ((tNow / PERIOD) % 1 + 1) % 1;
    const origin = frondPoint(f, nodeS, H, swayAmt, loopU);
    const tSize = rng.next() ** 1.18;
    const r = loR + (hiR - loR) * tSize;
    const big = hiR > loR + 1e-4 ? (r - loR) / (hiR - loR) : 0.5;
    const riseSpeed = (1.15 + 1.25 * big) * (0.76 + 0.14 * riseReach);
    const yStart = warmFrac > 0 ? lerp(origin[1], totalH * 0.84, warmFrac) : origin[1];
    const xJitter = (rng.next() - 0.5) * (W * 1.4 + 0.14);
    s.bubbles.push({
      x: origin[0] + xJitter,
      y: yStart,
      vx: (rng.next() - 0.5) * 0.32,
      vy: 0.24 + 0.22 * big,
      r,
      big,
      age: warmFrac * 0.6,
      phase: rng.angle(),
      freq: big > 0.5 ? rng.range(3.2, 5.2) : rng.range(5.8, 9.2),
      buoy: riseSpeed * 2.45,
      canSplit: big > 0.6 && !calm && rng.next() < 0.28,
      splitAt: Math.min(totalH * 0.78, origin[1] + riseReach * rng.range(0.35, 0.7)),
      pop: 0,
      rand: rng.next(),
    });
  };

  const init = (): SimState => {
    const s: SimState = { rng: new Rng(simSeed), bubbles: [], owed: 0, warmed: true };
    const startCount = Math.max(4, Math.round(rate * (calm ? 0.18 : 0.3) * fx.intensity));
    for (let i = 0; i < startCount; i += 1) {
      const wf = (i + 0.45) / (startCount + 0.45);
      spawnBubble(s, 0, wf * 0.82);
    }
    return s;
  };

  const step = (s: SimState, dt: number, tNow: number, _rng: unknown, io: SimIo): void => {
    if (!io.stopped) {
      s.owed += rate * io.intensity * io.density * dt;
    }
    const maxBubbles = Math.max(10, Math.round(110 * io.intensity * Math.max(0.25, io.density)));
    while (s.owed >= 1 && s.bubbles.length < maxBubbles) {
      s.owed -= 1;
      spawnBubble(s, tNow, 0);
    }

    const dragY = 2.0;
    const dragX = 2.6;
    const maxX = Math.max(1.0, spread * 1.32 + 0.48 * wobble + 0.28 * swayAmt);

    for (let i = s.bubbles.length - 1; i >= 0; i -= 1) {
      const b = s.bubbles[i]!;
      b.age += dt;
      if (b.pop > 0) b.pop = Math.max(0, b.pop - dt * 4.5);

      // Real buoyancy scaled by io.gravity (stalls when gravity is 0, sinks when negative); io.wind pushes horizontally.
      const ay = b.buoy * io.gravity;
      const swayAmp = (b.big > 0.5 ? 1.55 : 3.2) * wobble;
      const ax = Math.sin(b.age * b.freq + b.phase) * swayAmp + io.wind;
      const pullX = Math.abs(b.x) > maxX * 0.72 ? -Math.sign(b.x) * (Math.abs(b.x) - maxX * 0.72) * 4.2 : 0;

      // Subtle neighbour separation so rising bubble streams fan out naturally without stacking.
      let sepX = 0;
      for (let j = 0; j < s.bubbles.length; j += 1) {
        if (j !== i) {
          const o = s.bubbles[j]!;
          const dx = b.x - o.x;
          const dy = b.y - o.y;
          const minD = (b.r + o.r) * 1.18;
          const d2 = dx * dx + dy * dy;
          if (d2 > 1e-5 && d2 < minD * minD) {
            const d = Math.sqrt(d2);
            sepX += (dx / d) * (minD - d) * 3.8;
          }
        }
      }

      b.vx += (ax + pullX + sepX - b.vx * dragX) * dt;
      b.vy += (ay - b.vy * dragY) * dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;

      // Honour any game-declared floor with bounce and friction.
      if (io.floor !== null && b.y - b.r < io.floor.y) {
        b.y = io.floor.y + b.r;
        if (b.vy < 0) b.vy = Math.abs(b.vy) * io.floor.bounce;
        b.vx *= Math.max(0, 1 - io.floor.friction);
      }

      const hardX = maxX + 0.45;
      if (b.x > hardX) { b.x = hardX; b.vx = Math.min(0, b.vx); }
      if (b.x < -hardX) { b.x = -hardX; b.vx = Math.max(0, b.vx); }

      // Occasional split of large rising oxygen bubbles into two lively daughter bubbles.
      if (b.canSplit && b.y >= b.splitAt && s.bubbles.length < maxBubbles) {
        b.canSplit = false;
        const rA = Math.max(loR, b.r * 0.74);
        const rB = Math.max(loR, b.r * 0.62);
        const kick = 0.6 + 0.32 * wobble;
        b.r = rA;
        b.big = hiR > loR + 1e-4 ? clamp01((rA - loR) / (hiR - loR)) : 0.4;
        b.buoy *= 0.9;
        b.vx -= kick;
        b.pop = 1;
        s.bubbles.push({
          x: b.x + rA * 0.7,
          y: b.y - rB * 0.2,
          vx: b.vx + kick * 2,
          vy: b.vy * 0.92,
          r: rB,
          big: hiR > loR + 1e-4 ? clamp01((rB - loR) / (hiR - loR)) : 0.3,
          age: b.age,
          phase: b.phase + 2.0,
          freq: b.freq * 1.32,
          buoy: b.buoy * 0.92,
          canSplit: false,
          splitAt: totalH * 2,
          pop: 1,
          rand: s.rng.next(),
        });
      }

      const maxAge = Math.max(3.2, totalH * 0.85 + 1.4);
      const flatDone = flat && io.stopped && io.sinceStop >= RELEASE * 0.34;
      const softDone = !flat && io.stopped && io.sinceStop >= RELEASE * 0.54;
      if (b.y >= totalH || b.y < -0.42 || b.age > maxAge || flatDone || softDone) {
        s.bubbles.splice(i, 1);
      }
    }
  };

  const draw = (s: SimState, pen: Pen, _t: number, io: SimIo): void => {
    let stopScale = 1;
    let stopAlpha = 1;
    if (io.stopped) {
      const e = clamp01(io.sinceStop / RELEASE);
      if (flat) {
        stopScale = e < 0.06 ? 1 : clamp01(1 - (e - 0.06) / 0.26);
        if (stopScale < 0.22) stopScale = 0;
      } else {
        stopAlpha = e < 0.08 ? 1 : clamp01(1 - (e - 0.08) / 0.42);
      }
    }
    if (stopScale <= 0.01 || stopAlpha <= 0.01) return;

    for (let i = 0; i < s.bubbles.length; i += 1) {
      const b = s.bubbles[i]!;
      const yNorm = clamp01(b.y / Math.max(0.5, totalH));
      const enter = ease.out(clamp01(b.age / 0.08));
      const topShare = yNorm > 0.78 ? clamp01((1 - yNorm) / 0.22) : 1;
      const sizeScale = enter * stopScale * (flat ? topShare : 0.86 + 0.14 * topShare);
      const alpha = stopAlpha * (flat ? 1 : enter * ease.smooth(topShare));
      const r = b.r * sizeScale * (fx.look.outline > 0 && !soft && !pixel ? 0.86 : 1);
      if (r >= 0.028 && alpha > 0.01) {
        const deform =
          b.big > 0.42 && !pixel
            ? 1 + 0.13 * b.big * Math.min(1.4, wobble) * Math.sin(b.age * b.freq * 1.4 + b.phase)
            : 1;
        const rot = b.big > 0.42 && !pixel ? 0.16 * Math.cos(b.age * b.freq + b.phase) : 0;

        // Three-role rim/body distribution so multi-colour recolours show clearly across every theme.
        const rimRole: Role = b.pop > 0.2 || b.rand > 0.62 ? 'accent' : b.rand < 0.28 ? 'secondary' : 'primary';

        if (fx.look.outline > 0 && !soft && !pixel) {
          // Outlined flat themes (toon): crisp filled disc with outer ink border and curved specular glint.
          pen.mark({
            x: b.x, y: b.y, size: r, sprite: 'disc', color: rimRole,
            alpha, aspect: deform, rot, glow: 0, rand: b.rand,
          });
          if (r >= 0.072) {
            pen.mark({
              x: b.x - r * 0.33, y: b.y + r * 0.33, size: Math.max(0.028, r * 0.17), sprite: 'disc', color: 'core',
              alpha, aspect: 1.7, rot: 0.78, glow: 0, rand: b.rand,
            });
          }
        } else {
          if (soft) {
            pen.mark({
              x: b.x, y: b.y, size: r * 0.92, sprite: 'disc', color: rimRole === 'secondary' ? 'primary' : 'secondary',
              alpha: 0.36 * alpha, aspect: deform, rot, glow: 0.42, rand: b.rand,
            });
          }
          pen.mark({
            x: b.x, y: b.y, size: r, sprite: 'ring', color: rimRole,
            alpha, aspect: deform, rot, glow: soft ? 0.94 : 0, rand: b.rand,
          });
          if (r >= 0.095 && soft) {
            const causticRole: Role = rimRole === 'accent' ? 'primary' : 'accent';
            pen.mark({
              x: b.x + r * 0.24, y: b.y - r * 0.24, size: r * 0.3, sprite: 'disc', color: causticRole,
              alpha: 0.66 * alpha, glow: 0.86, rand: b.rand,
            });
          }
          const hlSize = Math.max(0.034, r * (pixel ? 0.3 : 0.28));
          pen.mark({
            x: b.x - r * 0.32, y: b.y + r * 0.32, size: hlSize, sprite: pixel ? 'square' : 'disc', color: 'core',
            alpha, aspect: pixel ? 1 : 1.55, rot: pixel ? 0 : 0.78,
            glow: soft ? 0.95 : 0, rand: b.rand,
          });
        }
      }
    }
  };

  fx.sim({ name: 'bubbles', init, step, draw });

  // ---- 5. Fine aerated micro-bubble oxygen fizz streaming off the plant canopy (themed 'mote' sprites).
  // Max life 1.0 divides PERIOD (2 s) cleanly for exact seamless looping.
  const clipColumn = (p: Particle): void => {
    if (p.y >= totalH || p.y < -0.35) {
      p.alpha = 0;
      p.size = 0;
      return;
    }
    const yNorm = clamp01(p.y / Math.max(0.5, totalH));
    if (yNorm > 0.74) {
      const t = clamp01((1 - yNorm) / 0.26);
      if (flat) p.size *= t;
      else p.alpha *= t;
    }
  };

  fx.sprites({
    name: 'fizz',
    sprite: 'mote',
    rate: rate * 0.95 * fx.intensity,
    life: [0.5, 1],
    from: { shape: 'box', w: spread * 1.25, h: H * 0.58, at: [0, H * 0.64] },
    dir: UP,
    spread: 0.44,
    speed: [0.45, 1.05],
    gravity: -(2.4 + 0.65 * riseReach),
    drag: 0.85,
    wobble: { amp: 0.14 * wobble, freq: 3.6 },
    size: [0.044 * (0.7 + 0.3 * bSize), 0.08 * (0.7 + 0.3 * bSize)],
    sizeOver: keys([0, 0.35], [0.16, 1], [0.82, 0.82], [1, 0.15]),
    alpha: soft ? 0.78 : 1,
    alphaOver: fade(0.08, 0.28),
    color: ['core', 'accent', 'primary'],
    glow: soft ? 0.82 : 0,
    each: clipColumn,
    close: spriteClose,
  });

  // ---- 6. Delicate surface-pop glints at the top of the column where rising oxygen bubbles break.
  fx.sprites({
    name: 'pops',
    at: 0.3,
    sprite: 'flare',
    rate: Math.max(2.5, rate * 0.34) * fx.intensity,
    life: [0.25, 0.5],
    from: { shape: 'box', w: spread * 1.65, h: 0.22, at: [0, totalH - 0.14] },
    dir: UP,
    spread: 1.5,
    speed: [0.22, 0.68],
    gravity: 2.0,
    drag: 2.6,
    size: [0.058 * (0.72 + 0.28 * bSize), 0.112 * (0.72 + 0.28 * bSize)],
    sizeOver: keys([0, 0.2], [0.32, 1], [1, 0]),
    rot: [0, 1.57],
    spin: [-2.2, 2.2],
    alpha: soft ? 0.8 : 1,
    alphaOver: fade(0.08, 0.42),
    color: ['core', 'accent', 'secondary'],
    glow: soft ? 0.86 : 0,
    close: spriteClose,
  });

  // ---- 7. Gentle underwater caustic light and living aquarium/pond audio.
  fx.light({
    name: 'light',
    pos: [0, H * 0.65],
    color: 'primary',
    intensity: (u) => (0.48 + 0.18 * pulse(1)(u)) * k,
    radius: Math.max(2.4, totalH * 0.85),
    close: { alpha: keys([0, 1], [0.65, 0]) },
  });

  if (!calm) {
    fx.feel({ at: 0.04, shake: 0.012, zoom: 0.008 });
  }
  fx.sound('rain', { loop: true, pitch: 0.72, volume: 0.18 });
  fx.sound('pop', { at: 0.12, pitch: 1.24, volume: 0.34 });
  fx.sound('sparkle', { at: 0.6, pitch: 1.15, volume: 0.22 });
  fx.sound('pop', { when: 'stop', at: 0.08, pitch: 1.38, volume: 0.28 });
}

export default defineEffect({
  id: 'water.aquatic-plant-bubbles',
  title: 'Aquatic plant bubbles',
  category: 'water',
  use: 'A swaying underwater aquatic plant beads with oxygen pearls and releases buoyant streams of rising bubbles; place it on the seabed, pond floor or aquarium gravel and stop it when done.',
  find: {
    en: [
      'aquatic plant releases bubbles',
      'aquatic plant bubbles',
      'underwater plant bubbles',
      'kelp bubbles',
      'seaweed bubbles',
      'oxygenating plant',
      'aquarium plant pearling',
      'pond weed bubbles',
      'water plant oxygen',
    ],
    zh: ['水草冒泡', '水生植物吐泡', '海藻气泡', '水族箱水草', '水草释放气泡', '水下植物气泡'],
  },
  events: ['ambient.fireflies', 'buff.regen', 'heal'],
  timing: 'loop',
  duration: PERIOD,
  attack: 0,
  release: RELEASE,
  center: [0, 1.55],
  extent: 2.15,
  // At fronds 8, height 2.75, bladeWidth 0.29, sway 2, riseReach 2.35, wobble 1.9, bubbles and plant stay inside 4.0.
  extentMax: 4.0,
  elemental: true,
  kind: 'bubbles',
  objects: ['seabed', 'plant'],
  params: {
    fronds: {
      default: 5,
      min: 3,
      max: 8,
      about: 'Number of swaying aquatic plant fronds rising from the seabed; rounded to a whole number.',
    },
    height: {
      default: 1.85,
      min: 1.1,
      max: 2.75,
      about: 'Height of the swaying aquatic plant fronds above the seabed, in units.',
    },
    bladeWidth: {
      default: 0.19,
      min: 0.11,
      max: 0.29,
      about: 'Width of each swaying frond blade at its broadest point, in units.',
    },
    sway: {
      default: 1,
      min: 0.15,
      max: 2,
      about: 'How strongly the underwater current bends and ripples the aquatic plant fronds.',
    },
    bubbleRate: {
      default: 14,
      min: 4,
      max: 30,
      about: 'Oxygen bubbles detaching from the aquatic plant fronds per second.',
    },
    bubbleSize: {
      default: 1,
      min: 0.55,
      max: 1.6,
      about: 'Size multiplier for the beading pearls and rising oxygen bubbles released by the plant.',
    },
    riseReach: {
      default: 1.55,
      min: 0.85,
      max: 2.35,
      about: 'Distance rising bubbles climb above the plant canopy before popping at the top, in units.',
    },
    wobble: {
      default: 1,
      min: 0.15,
      max: 1.9,
      about: 'How strongly rising oxygen bubbles sway and zigzag through the water column.',
    },
  },
  variants: {
    kelpForest: {
      about: 'Tall golden-emerald ocean kelp swaying in a strong current with large, buoyant air bubbles.',
      colors: ['#38d97c', '#125c3e', '#9cf7ff', '#f2fff8'],
      params: { fronds: 7, height: 2.45, bladeWidth: 0.22, sway: 1.55, bubbleSize: 1.35, riseReach: 2.0 },
    },
    bioluminescent: {
      about: 'Glowing abyssal sea flora releasing rapid streams of electric cyan and violet oxygen pearls.',
      colors: ['#36f5ff', '#27268a', '#e066ff', '#f0ffff'],
      glow: 1.5,
      params: { fronds: 6, bubbleRate: 26, bubbleSize: 1.15, wobble: 1.45, sway: 1.25 },
    },
    aquariumSprout: {
      about: 'A compact, bright-green freshwater aquarium plant pearling gentle streams of tiny bubbles.',
      colors: ['#63eb57', '#1f7a38', '#d4faff', '#ffffff'],
      params: { fronds: 4, height: 1.25, bladeWidth: 0.11, sway: 0.45, bubbleRate: 18, bubbleSize: 0.65, riseReach: 1.1, wobble: 0.5 },
    },
    coralReef: {
      about: 'Vibrant warm coral-pink sea fans releasing slow, wide-wobbling golden bubbles with no seabed mound.',
      colors: ['#ff6e8a', '#8c1d4c', '#ffd166', '#fff6e8'],
      speed: 0.8,
      params: { fronds: 6, bladeWidth: 0.2, bubbleRate: 10, bubbleSize: 1.4, wobble: 1.65 },
      parts: { seabed: { off: true } },
    },
    bubbleFan: {
      about: 'A fan of turquoise underwater bubbles spreads as it rises and clears when stopped.',
      colors: ['#39cfe8', '#187bb9', '#9ef6ff', '#f5ffff'],
      speed: 1.35,
      density: 1.55,
      glow: 0.65,
      params: { fronds: 3, height: 1.1, bladeWidth: 0.11, sway: 0.2, bubbleRate: 30, bubbleSize: 1.45, riseReach: 2.35, wobble: 1.8 },
      parts: {
        seabed: { off: true },
        plant: { off: true },
        pearls: { off: true },
        pops: { off: true },
        bubbles: { size: 0.64 },
        fizz: { stretch: [0.5, 1], offset: [0, -0.4], size: 1.65 },
      },
    },
    silverStream: {
      about: 'A steady column of silver bubbles rises with a gentle wobble and bright white reflections.',
      colors: ['#bcc6d1', '#768290', '#e2e8ef', '#ffffff'],
      speed: 0.85,
      glow: 0.48,
      params: { fronds: 3, height: 1.1, bladeWidth: 0.11, sway: 0.15, bubbleRate: 23, bubbleSize: 0.95, riseReach: 2.35, wobble: 0.3 },
      parts: {
        seabed: { off: true },
        plant: { off: true },
        pearls: { off: true },
        fizz: { off: true },
        pops: { off: true },
        light: { off: true },
        bubbles: { stretch: [0.88, 1], offset: [0, -0.32] },
      },
    },
    sparklingWine: {
      about: 'Tiny bubbles with rose and gold rims rise in fine trails through sparkling wine.',
      colors: ['#ed9a45', '#a44442', '#ffda86', '#fff9df'],
      speed: 0.82,
      density: 1.65,
      glow: 1.15,
      params: { fronds: 4, height: 1.1, bladeWidth: 0.11, sway: 0.15, bubbleRate: 28, bubbleSize: 0.6, riseReach: 2.35, wobble: 0.15 },
      parts: {
        seabed: { off: true },
        plant: { off: true },
        pearls: { off: true },
        light: { off: true },
        pops: { off: true },
        bubbles: { offset: [0, -0.3], size: 0.86 },
        fizz: { offset: [0, -0.3], size: 1.15 },
      },
    },
    streamChimes: {
      about: 'Glass-blue bubbles drift downstream through rippling water and burst in little flashes of gold.',
      colors: ['#56dbea', '#197eb3', '#ffe494', '#fffef4'],
      speed: 1.22,
      glow: 1.15,
      params: { fronds: 4, height: 2.45, bladeWidth: 0.11, sway: 0.9, bubbleRate: 18, bubbleSize: 0.94, riseReach: 1.05, wobble: 0.65 },
      parts: {
        seabed: { off: true },
        pearls: { off: true },
        plant: {
          rotation: -1.52, stretch: [0.78, 1.62], offset: [-1.85, 1.46],
          colors: ['#198bbf', '#165783', '#69dfec', '#c1ffff'],
        },
        bubbles: { rotation: -1.52, stretch: [1, 1.06], offset: [-2.04, 1.46] },
        fizz: { rotation: -1.52, stretch: [0.55, 1.2], offset: [-1.95, 1.46] },
        pops: {
          rotation: -1.52, offset: [-2.18, 1.46], size: 4.5,
          colors: ['#fff2ae', '#ffc34a', '#ffe384', '#fffff5'],
        },
      },
    },
    kelpShadows: {
      about: 'Dark kelp silhouettes sway slowly in the underwater current.',
      colors: ['#153e49', '#10323f', '#20505a', '#20505a'],
      speed: 0.52,
      glow: 0,
      params: { fronds: 7, height: 2.7, bladeWidth: 0.25, sway: 1.35, bubbleRate: 5, bubbleSize: 0.6, riseReach: 0.9 },
      parts: {
        seabed: { off: true },
        pearls: { off: true },
        fizz: { off: true },
        pops: { off: true },
        light: { off: true },
      },
    },
    seaweedWake: {
      about: 'Swaying brown seaweed fronds streaming horizontally through a frothy trail of churning wake bubbles.',
      colors: ['#7d5228', '#361f0d', '#d8f4f8', '#ffffff'],
      speed: 1.55,
      density: 1.7,
      glow: 0.65,
      params: { fronds: 7, height: 2.15, bladeWidth: 0.19, sway: 2, bubbleRate: 30, bubbleSize: 0.55, riseReach: 1.45, wobble: 1.8 },
      parts: {
        seabed: { off: true },
        pearls: { off: true },
        pops: { off: true },
        plant: {
          rotation: -1.55,
          stretch: [0.7, 1.08],
          offset: [-1.75, 1.55],
          colors: ['#7d5228', '#361f0d', '#b88946', '#d6b472'],
        },
        bubbles: {
          rotation: -1.55,
          stretch: [0.62, 1.05],
          offset: [-1.75, 1.55],
          size: 0.75,
          colors: ['#d8f4f8', '#5c9eb3', '#f2fdff', '#ffffff'],
        },
        fizz: {
          rotation: -1.55,
          stretch: [0.62, 1.12],
          offset: [-1.75, 1.55],
          size: 1.55,
          colors: ['#e8fafe', '#8ec4d1', '#ffffff', '#ffffff'],
        },
      },
    },
    sinkingSeedFluff: {
      about: 'A pale floating seed tuft drifts unrooted in the water and sheds small bubbles that sink slowly beneath it.',
      colors: ['#f7f0dc', '#c8bd9c', '#bfefff', '#ffffff'],
      gravity: -0.7,
      params: { fronds: 6, height: 1.1, bladeWidth: 0.26, sway: 0.65, bubbleRate: 25, bubbleSize: 0.95, riseReach: 0.85, wobble: 0.85 },
      parts: {
        seabed: { off: true },
        pearls: { off: true },
        pops: { off: true },
        light: { off: true },
        plant: { offset: [0, 0.55], rotation: -0.14 },
        bubbles: { offset: [0, 0.55], rotation: -0.14 },
        fizz: { offset: [0, 0.55], rotation: -0.14 },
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
