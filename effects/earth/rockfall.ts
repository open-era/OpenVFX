import { defineEffect, ease, fade, fall, keys, ramp, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { boulder } from '../../shapes/rock.ts';
import { solidRing } from '../../shapes/solid.ts';

type Param = 'rockCount' | 'areaWidth' | 'rockSize' | 'dropHeight' | 'trickle' | 'dust' | 'bounce' | 'roughness';

const DURATION = 2.0;
const BASE_GRAVITY = 15.0;
const CALM_GRAVITY = 9.5;
const BOULDER_QUAD = 1.54;

interface BoulderPlan {
  x0: number;
  y0: number;
  vx0: number;
  vy0: number;
  groundY: number;
  rad: number;
  sizeClass: 'big' | 'mid' | 'small';
  tStart: number;
  tHit1: number;
  tHit2: number;
  tEnd: number;
  x1: number;
  vx1: number;
  vy1: number;
  x2: number;
  vx2: number;
  rot0: number;
  omega0: number;
  omega1: number;
  seed: number;
  squash: number;
  bounceEff: number;
  hasGroundHit: boolean;
}

function makeRockfall(fx: Fx<Param>, calm: boolean): void {
  const count = Math.round(fx.p.rockCount);
  const width = fx.p.areaWidth;
  const rockSize = fx.p.rockSize;
  const dropH = fx.p.dropHeight;
  const bounceP = fx.p.bounce;
  const rough = fx.p.roughness;
  const dustAmt = fx.p.dust;
  const trickleAmt = fx.p.trickle;
  const n = fx.intensity;
  const k = Math.sqrt(n);

  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const gravScale = fx.look.gravity;
  const wind = fx.look.wind;
  const gameFloor = fx.look.floor;
  const g = (calm ? CALM_GRAVITY : BASE_GRAVITY) * gravScale;
  const puffScale = 1 / Math.sqrt(fx.look.chunk);

  // Plan every boulder deterministically from fx.rand (identical draws across styles and reduced motion).
  // Size mix: 2-3 large hero boulders, ~half medium, rest smaller, shuffled across stratified x slots.
  const bigCount = count >= 8 ? 3 : 2;
  const smallCount = Math.max(1, Math.floor(count * 0.28));
  const classes: ('big' | 'mid' | 'small')[] = [];
  for (let i = 0; i < count; i += 1) {
    if (i < bigCount) classes.push('big');
    else if (i >= count - smallCount) classes.push('small');
    else classes.push('mid');
  }

  // Deterministic slot shuffle so big boulders spread across the collapse zone without clumping.
  const slots: number[] = [];
  for (let i = 0; i < count; i += 1) slots.push(i);
  for (let i = count - 1; i > 0; i -= 1) {
    const j = fx.rand.int(i + 1);
    const tmp = slots[i]!;
    slots[i] = slots[j]!;
    slots[j] = tmp;
  }

  const plans: BoulderPlan[] = [];
  for (let i = 0; i < count; i += 1) {
    const sizeClass = classes[i]!;
    const slot = slots[i]!;
    const uSlot = count > 1 ? slot / (count - 1) - 0.5 : 0;
    const jitterX = (fx.rand.next() - 0.5) * (width / Math.max(2, count)) * 0.6;
    const jitterY = (fx.rand.next() - 0.35) * 0.45;
    const rSize = fx.rand.next();
    const rTime = fx.rand.next();
    const rVx = fx.rand.next();
    const rGround = fx.rand.next();
    const rBounce = fx.rand.next();
    const rKick = fx.rand.next();
    const rRot = fx.rand.next();
    const rSpin = fx.rand.next();
    const rSeed = fx.rand.next();
    const rSquash = fx.rand.next();

    const spanMul = sizeClass === 'big' ? 0.7 : 0.94;
    const x0 = uSlot * width * spanMul + jitterX;
    const baseRad = sizeClass === 'big'
      ? 0.35 + 0.09 * rSize
      : sizeClass === 'mid'
        ? 0.23 + 0.07 * rSize
        : 0.145 + 0.05 * rSize;
    const rad = baseRad * rockSize;

    const baseGround = -0.15 + (rGround - 0.5) * 0.28;
    const groundY = gameFloor ? Math.max(gameFloor.y + rad * 0.45, baseGround) : baseGround;
    const yLand = groundY + rad * 0.44;
    const y0 = Math.max(yLand + 0.75, dropH + jitterY);

    // Warning trickle owns 0..0.3 s; boulders cascade down across 0.24..0.82 s so impacts and bounces stagger richly.
    const tStart = sizeClass === 'big'
      ? 0.26 + (i / Math.max(1, bigCount)) * 0.48 + rTime * 0.05
      : 0.24 + ((i - bigCount) / Math.max(1, count - bigCount)) * 0.54 + rTime * 0.06;

    const vx0 = (rVx - 0.5) * (calm ? 0.32 : 0.65);
    const vy0 = calm ? -0.65 : -1.25;
    const hasGroundHit = g > 0.25;

    let tHit1 = 0.5;
    let tHit2 = 0.96;
    let x1 = x0;
    let vx1 = vx0;
    let vy1 = 0;
    let x2 = x0;
    let vx2 = 0;
    const bounceEff = (gameFloor ? gameFloor.bounce : bounceP) * (calm ? 0.55 : 1) * (0.88 + 0.24 * rBounce);
    const fric = gameFloor ? gameFloor.friction : 0.3;

    if (hasGroundHit) {
      const h = Math.max(0.1, y0 - yLand);
      const vDown = -vy0;
      tHit1 = (-vDown + Math.sqrt(vDown * vDown + 2 * g * h)) / g;
      x1 = x0 + vx0 * tHit1 + 0.5 * wind * tHit1 * tHit1;
      const vImp = vDown + g * tHit1;
      vy1 = vImp * bounceEff;
      const tAir = (2 * vy1) / g;
      const outSign = x1 >= 0 ? 1 : -1;
      const kick = outSign * (0.42 + 0.62 * rKick) * (0.5 + bounceEff) * (calm ? 0.5 : 1);
      vx1 = (vx0 + wind * tHit1) * (1 - fric) + kick;
      tHit2 = tHit1 + tAir;
      x2 = x1 + vx1 * tAir + 0.5 * wind * tAir * tAir;
      vx2 = (vx1 + wind * tAir) * (1 - fric) * 0.42;
    }

    const settleTime = hasGroundHit ? tStart + tHit2 + 0.32 : tStart + 0.95;
    const tEnd = Math.min(DURATION - 0.08, Math.max(tStart + 0.58, settleTime));
    const spinSign = rSpin < 0.5 ? -1 : 1;
    const omega0 = spinSign * (calm ? 1.8 : 4.5 + 3.4 * rSize);
    const omega1 = -spinSign * (calm ? 1.2 : 3.5 + 3.0 * rKick) * (0.5 + bounceEff);

    plans.push({
      x0, y0, vx0, vy0, groundY, rad, sizeClass, tStart, tHit1, tHit2, tEnd,
      x1, vx1, vy1, x2, vx2,
      rot0: rRot * TAU,
      omega0,
      omega1,
      seed: 0.7 + rSeed * 14.0,
      squash: 0.74 + 0.2 * rSquash,
      bounceEff,
      hasGroundHit,
    });
  }

  // Sort draw order: smaller background rocks first, big hero boulders on top.
  const drawOrder = [...plans].sort((a, b) => b.groundY - a.groundY);

  // ---- 1. Warning trickle (0..0.38 s): visible pebbles and fine sifting dust falling from above before boulders drop.
  if (trickleAmt > 0.5) {
    const fallScale = Math.sqrt(dropH / 2.5);
    const pebbleLifeMin = 0.28 * fallScale;
    const pebbleLifeMax = 0.50 * fallScale;
    fx.sprites({
      name: 'trickle', sprite: 'shard', at: 0, count: trickleAmt * 0.52 * n, emit: 0.30,
      life: [pebbleLifeMin, pebbleLifeMax],
      from: { shape: 'box', w: width * 0.9, h: 0.5, at: [0, dropH * 0.88] },
      dir: -Math.PI / 2, spread: 0.5, speed: calm ? [0.7, 1.4] : [1.3, 2.5],
      gravity: calm ? 7.5 : 11.5, drag: 0.3,
      size: [0.075, 0.13], aspect: [0.85, 1.35], rot: [0, TAU], spin: calm ? [-3, 3] : [-10, 10],
      sizeOver: keys([0, 0.55], [0.12, 1], [0.75, 0.9], [1, 0]),
      alphaOver: flat ? undefined : fade(0.05, 0.24),
      color: ['primary', 'secondary'],
      glow: flat ? 0 : 0.4,
    });
    fx.sprites({
      name: 'trickle', sprite: 'shard', at: 0, count: Math.max(2, trickleAmt * 0.22) * n, emit: 0.28,
      life: [pebbleLifeMin, pebbleLifeMax * 0.92],
      from: { shape: 'box', w: width * 0.85, h: 0.45, at: [0, dropH * 0.88] },
      dir: -Math.PI / 2, spread: 0.55, speed: calm ? [0.8, 1.5] : [1.4, 2.6],
      gravity: calm ? 7.5 : 11.5, drag: 0.3,
      size: [0.065, 0.11], aspect: [0.85, 1.3], rot: [0, TAU], spin: calm ? [-3, 3] : [-11, 11],
      sizeOver: keys([0, 0.55], [0.12, 1], [0.75, 0.9], [1, 0]),
      alphaOver: flat ? undefined : fade(0.05, 0.24),
      color: 'accent',
      glow: flat ? 0 : 0.5,
    });
    fx.sprites({
      name: 'trickle', sprite: 'puff', at: 0, count: Math.max(3, trickleAmt * 0.28) * k, emit: 0.28,
      life: [0.34 * fallScale, 0.56 * fallScale],
      from: { shape: 'box', w: width * 0.92, h: 0.34, at: [0, dropH * 0.92] },
      dir: -Math.PI / 2, spread: 0.65, speed: calm ? [0.35, 0.8] : [0.6, 1.35],
      gravity: calm ? 2.6 : 4.2, drag: 1.8,
      size: [0.13 * puffScale, 0.22 * puffScale],
      sizeOver: flat ? keys([0, 0.45], [0.18, 1], [0.7, 0.85], [1, 0]) : keys([0, 0.4], [0.22, 1.15], [1, 0.45]),
      rot: [0, TAU], spin: [-1.4, 1.4],
      alpha: flat ? 1 : 0.62,
      alphaOver: flat ? undefined : fade(0.1, 0.35),
      color: ['secondary', 'primary'],
      glow: flat ? 0 : 0.2,
    });
    fx.sprites({
      name: 'trickle', sprite: 'mote', at: 0.01, count: trickleAmt * 0.42 * n, emit: 0.30,
      life: [0.32 * fallScale, 0.54 * fallScale],
      from: { shape: 'box', w: width * 0.94, h: 0.38, at: [0, dropH * 0.92] },
      dir: -Math.PI / 2, spread: 0.6, speed: calm ? [0.45, 0.95] : [0.75, 1.55],
      gravity: calm ? 4.2 : 6.4, drag: 1.4,
      size: [0.06, 0.095],
      sizeOver: keys([0, 0.45], [0.14, 1], [0.72, 0.85], [1, 0]),
      alpha: flat ? 1 : 0.85,
      alphaOver: flat ? undefined : fade(0.08, 0.3),
      color: ['primary', 'secondary'],
      glow: flat ? 0 : 0.35,
    });
  }

  // ---- 2. Billowing impact dust clouds (drawn BEHIND boulders so rocks stay crisp and unburied in every theme).
  if (dustAmt > 0.02) {
    const dustColor = flat ? (['secondary', 'primary'] as const) : (['secondary', 'primary', 'dark'] as const);
    const flatDensity = flat ? 0.55 : 1;
    const flatSize = flat ? 0.76 : 1;
    for (const b of plans) {
      const hitTime = b.tStart + b.tHit1;
      const room = DURATION - 0.08 - hitTime;
      if (b.hasGroundHit && room >= 0.24) {
        const sizeMul = b.sizeClass === 'big' ? 1.2 : b.sizeClass === 'mid' ? 0.86 : 0.62;
        const puffs = Math.max(1, (b.sizeClass === 'big' ? 6 : b.sizeClass === 'mid' ? 3 : 2) * dustAmt * k * flatDensity);
        const lifeMax = Math.min(0.95, room);
        const lifeMin = Math.min(lifeMax * 0.62, 0.50);
        const pSize = (0.24 + 0.12 * rockSize) * sizeMul * puffScale * flatSize * (0.72 + 0.28 * dustAmt);

        // Rising billowing plume: kicks upward and arches out into sculpted clouds that settle by 2 s.
        fx.sprites({
          name: 'dust', sprite: 'puff', at: hitTime, count: puffs, emit: 0.06,
          life: [lifeMin, lifeMax],
          from: { shape: 'box', w: b.rad * 1.4, h: 0.16, at: [b.x1, b.groundY + 0.14] },
          dir: Math.PI / 2, spread: 1.95, speed: calm ? [1.1, 2.2] : [1.8, 3.8],
          drag: 2.35, gravity: 1.05,
          size: [pSize * 0.7, pSize * 1.2],
          sizeOver: flat ? keys([0, 0.38], [0.2, 1.05], [0.64, 0.9], [1, 0]) : keys([0, 0.42], [0.26, 1.22], [0.76, 1.28], [1, 0.45]),
          rot: [0, TAU], spin: [-1.4, 1.4], wobble: { amp: 0.05, freq: 1.4 },
          alpha: flat ? 1 : 0.72,
          alphaOver: flat ? undefined : keys([0, 0], [0.12, 1], [0.52, 0.78], [1, 0]),
          color: dustColor,
          glow: flat ? 0 : 0.18,
        });

        // Low sideways ground-skim dust burst on big boulders for weighty impact readability.
        if (b.sizeClass === 'big') {
          const skimLife = Math.min(0.68, room);
          fx.sprites({
            name: 'dust', sprite: 'puff', at: hitTime, count: Math.max(2, 4 * dustAmt * k * flatDensity), emit: 0.03,
            life: [skimLife * 0.62, skimLife],
            from: { shape: 'box', w: b.rad * 1.5, h: 0.08, at: [b.x1, b.groundY + 0.08] },
            dir: Math.PI / 2, spread: 2.85, speed: calm ? [1.2, 2.2] : [2.0, 3.8],
            drag: 3.3, gravity: 0.85,
            size: [pSize * 0.58, pSize * 0.92],
            sizeOver: flat ? keys([0, 0.45], [0.18, 1], [0.66, 0.86], [1, 0]) : keys([0, 0.45], [0.22, 1.15], [0.78, 1.18], [1, 0.4]),
            rot: [0, TAU], spin: [-1.8, 1.8],
            alpha: flat ? 1 : 0.64,
            alphaOver: flat ? undefined : keys([0, 0], [0.1, 1], [0.55, 0.72], [1, 0]),
            color: ['primary', 'secondary'],
            glow: flat ? 0 : 0.16,
          });
        }
      }
    }
  }

  // ---- 3. Ground shock rings under the staggered biggest hero boulders (at most 1 active at once).
  const bigPlans = plans.filter((b) => b.sizeClass === 'big' && b.hasGroundHit).sort((a, b) => (a.tStart + a.tHit1) - (b.tStart + b.tHit1));
  let lastShockEnd = -1;
  for (const b of bigPlans) {
    const hitTime = b.tStart + b.tHit1;
    const dur = 0.22;
    if (hitTime >= lastShockEnd + 0.02 && hitTime + dur <= DURATION - 0.08) {
      lastShockEnd = hitTime + dur;
      const ringSize = b.rad * 2.25;
      if (flat) {
        fx.shape(solidRing, {
          name: 'shock', space: 'ground', at: hitTime, dur,
          pos: [b.x1, b.groundY], size: ringSize,
          color: 'accent', color2: 'primary', glow: 0, alpha: 1,
          p: { radius: ramp(0.22, 0.88, ease.outCubic), width: ramp(0.2, 0) },
        });
      } else {
        fx.shape(ring, {
          name: 'shock', space: 'ground', at: hitTime, dur,
          pos: [b.x1, b.groundY], size: ringSize,
          color: 'accent', color2: 'primary', glow: 0.65, alpha: fall(0.15, ease.out),
          p: { radius: ramp(0.22, 0.88, ease.outCubic), width: ramp(0.16, 0.03, ease.out), bloom: 0.55 },
        });
      }
    }
  }

  // ---- 4. Falling, bouncing, tumbling faceted boulders (drawn cleanly ON TOP of main dust billows).
  for (const b of drawOrder) {
    const dur = b.tEnd - b.tStart;
    const yLand = b.groundY + b.rad * 0.44;
    const quad = b.rad * BOULDER_QUAD;
    const posFn = (u: number): Vec2 => {
      const t = u * dur;
      if (!b.hasGroundHit) {
        const x = b.x0 + b.vx0 * t + 0.5 * wind * t * t;
        const y = b.y0 + (b.vy0 * 0.35) * t - 0.5 * g * t * t;
        return [x, y];
      }
      if (t <= b.tHit1) {
        const x = b.x0 + b.vx0 * t + 0.5 * wind * t * t;
        const y = b.y0 + b.vy0 * t - 0.5 * g * t * t;
        return [x, Math.max(yLand, y)];
      }
      if (t <= b.tHit2) {
        const dt = t - b.tHit1;
        const x = b.x1 + b.vx1 * dt + 0.5 * wind * dt * dt;
        const y = yLand + b.vy1 * dt - 0.5 * g * dt * dt;
        return [x, Math.max(yLand, y)];
      }
      const dt = t - b.tHit2;
      const slide = (b.vx2 / 6.5) * (1 - Math.exp(-6.5 * dt));
      const microHop = dt < 0.09 ? Math.sin((dt / 0.09) * Math.PI) * 0.035 * b.bounceEff : 0;
      return [b.x2 + slide, yLand + microHop];
    };

    const rotFn = (u: number): number => {
      const t = u * dur;
      if (!b.hasGroundHit || t <= b.tHit1) return b.rot0 + b.omega0 * t;
      const a1 = b.rot0 + b.omega0 * b.tHit1;
      if (t <= b.tHit2) return a1 + b.omega1 * (t - b.tHit1);
      const a2 = a1 + b.omega1 * (b.tHit2 - b.tHit1);
      const dt = t - b.tHit2;
      return a2 + ((b.omega1 * 0.28) / 6.5) * (1 - Math.exp(-6.5 * dt));
    };

    // Pop in quickly from overhead, brief weighty squash at first thud, then crumble/shrink cleanly to zero.
    const sizeFn = (u: number): number => {
      const t = u * dur;
      const popIn = u < 0.06 ? 0.42 + 0.58 * ease.out(u / 0.06) : 1;
      const crumbleStart = 0.78;
      const shrinkOut = u > crumbleStart ? 1 - ease.in((u - crumbleStart) / (1 - crumbleStart)) : 1;
      let impactSquash = 1;
      if (b.hasGroundHit) {
        const dHit = Math.abs(t - b.tHit1);
        if (dHit < 0.048) impactSquash = 1 + 0.09 * (1 - dHit / 0.048);
      }
      return quad * popIn * shrinkOut * impactSquash;
    };

    fx.shape(boulder, {
      name: 'boulders', at: b.tStart, dur,
      pos: posFn, rot: rotFn, size: sizeFn,
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: 1,
      glow: flat ? 0 : 0.26,
      p: {
        seed: b.seed,
        jagged: rough,
        squash: b.squash,
        cracks: 0.4 + 0.55 * rough,
        glow: flat ? 0 : 0.45,
      },
    });
  }

  // ---- 5. Flying rock chips & light foreground dust flecks bursting off each boulder impact & bounce.
  for (const b of plans) {
    const hitTime = b.tStart + b.tHit1;
    const room = DURATION - 0.08 - hitTime;
    if (b.hasGroundHit && room >= 0.2) {
      const chipBase = b.sizeClass === 'big' ? 8 : b.sizeClass === 'mid' ? 5 : 3;
      const chipCount = chipBase * (0.72 + 0.55 * rough) * n;
      const chipMax = Math.min(0.56, room);
      const chipMin = Math.min(chipMax * 0.58, 0.28);

      fx.sprites({
        name: 'chips', sprite: 'shard', at: hitTime, count: chipCount * 0.64, emit: 0.03,
        life: [chipMin, chipMax],
        from: { shape: 'disc', r: b.rad * 0.6, at: [b.x1, b.groundY + 0.1] },
        dir: Math.PI / 2, spread: 2.35, speed: calm ? [1.3, 3.0] : [2.4, 5.4],
        gravity: calm ? 8.5 : 14.0, drag: 0.85,
        size: [0.065 * (0.75 + 0.25 * rockSize), 0.13 * (0.75 + 0.25 * rockSize)],
        aspect: [0.85, 1.4], rot: [0, TAU], spin: calm ? [-4, 4] : [-12, 12],
        sizeOver: keys([0, 0.72], [0.1, 1], [0.72, 0.88], [1, 0]),
        alphaOver: flat ? undefined : fade(0.04, 0.34),
        color: ['primary', 'secondary'],
        glow: flat ? 0 : 0.38,
      });
      fx.sprites({
        name: 'chips', sprite: 'shard', at: hitTime, count: Math.max(1, chipCount * 0.36), emit: 0.03,
        life: [chipMin * 0.9, chipMax * 0.92],
        from: { shape: 'disc', r: b.rad * 0.55, at: [b.x1, b.groundY + 0.1] },
        dir: Math.PI / 2, spread: 2.35, speed: calm ? [1.4, 3.1] : [2.6, 5.6],
        gravity: calm ? 8.5 : 14.0, drag: 0.85,
        size: [0.055 * (0.75 + 0.25 * rockSize), 0.11 * (0.75 + 0.25 * rockSize)],
        aspect: [0.85, 1.35], rot: [0, TAU], spin: calm ? [-4, 4] : [-13, 13],
        sizeOver: keys([0, 0.72], [0.1, 1], [0.72, 0.88], [1, 0]),
        alphaOver: flat ? undefined : fade(0.04, 0.32),
        color: 'accent',
        glow: flat ? 0 : 0.52,
      });

      // Secondary smaller chip scatter when big boulders finish their bounce.
      const hit2Time = b.tStart + b.tHit2;
      const room2 = DURATION - 0.08 - hit2Time;
      if (b.sizeClass === 'big' && room2 >= 0.22) {
        const life2Max = Math.min(0.38, room2);
        fx.sprites({
          name: 'chips', sprite: 'shard', at: hit2Time, count: 4 * n, emit: 0.03,
          life: [life2Max * 0.6, life2Max],
          from: { shape: 'disc', r: b.rad * 0.45, at: [b.x2, b.groundY + 0.08] },
          dir: Math.PI / 2, spread: 2.1, speed: calm ? [0.9, 1.9] : [1.5, 3.2],
          gravity: calm ? 8.5 : 12.5, drag: 0.95,
          size: [0.055, 0.1], aspect: [0.85, 1.3], rot: [0, TAU], spin: [-10, 10],
          sizeOver: keys([0, 0.75], [0.12, 1], [0.7, 0.85], [1, 0]),
          alphaOver: flat ? undefined : fade(0.05, 0.35),
          color: ['primary', 'secondary'],
          glow: flat ? 0 : 0.35,
        });
      }

      // Light foreground puff accents on hero impacts only (keeps boulders clearly readable in front of the main cloud).
      if (dustAmt > 0.02 && b.sizeClass === 'big' && !flat) {
        const fgMax = Math.min(0.75, room);
        const fgMin = Math.min(fgMax * 0.65, 0.42);
        const pSize = (0.18 + 0.08 * rockSize) * puffScale * (0.75 + 0.25 * dustAmt);
        fx.sprites({
          name: 'dust', sprite: 'puff', at: hitTime + 0.02, count: 2 * dustAmt * k, emit: 0.04,
          life: [fgMin, fgMax],
          from: { shape: 'box', w: b.rad * 1.1, h: 0.08, at: [b.x1, b.groundY + 0.06] },
          dir: Math.PI / 2, spread: 2.7, speed: calm ? [1.0, 1.9] : [1.6, 3.2],
          drag: 3.1, gravity: 0.9,
          size: [pSize * 0.72, pSize * 1.05],
          sizeOver: keys([0, 0.42], [0.25, 1.1], [0.76, 1.15], [1, 0.4]),
          rot: [0, TAU], spin: [-1.5, 1.5], wobble: { amp: 0.04, freq: 1.5 },
          alpha: 0.48,
          alphaOver: keys([0, 0], [0.1, 1], [0.5, 0.72], [1, 0]),
          color: ['primary', 'secondary'],
          glow: 0.14,
        });
      }
    }
  }

  // ---- 6. Light pulses on the biggest hero impacts (for lit hosts).
  for (const b of bigPlans) {
    const hitTime = b.tStart + b.tHit1;
    const dur = Math.min(0.35, DURATION - 0.08 - hitTime);
    if (dur >= 0.12) {
      fx.light({
        name: 'light', at: hitTime, dur,
        pos: [b.x1, b.groundY + 0.25],
        color: soft ? 'primary' : 'accent',
        intensity: keys([0, 0], [0.15, 1.25 * rockSize * k], [1, 0]),
        radius: 2.6 * rockSize,
      });
    }
  }

  // ---- 7. Sound & camera feel: warning pebble patter, then heavy thuds and strong shakes for big boulders.
  if (trickleAmt > 0.5) {
    fx.sound('hit', { at: 0.05, pitch: 1.5, volume: 0.22 });
    fx.sound('hit', { at: 0.18, pitch: 1.32, volume: 0.26 });
    fx.feel({ at: 0.05, shake: 0.07 });
  }

  let heroBoomed = false;
  for (const b of plans) {
    const hitTime = Math.min(DURATION - 0.15, b.tStart + b.tHit1);
    if (b.sizeClass === 'big') {
      const firstHero = !heroBoomed;
      heroBoomed = true;
      fx.feel({
        at: hitTime,
        shake: (firstHero ? 0.45 : 0.35) * (0.75 + 0.25 * rockSize),
        hitstop: firstHero ? 28 : 0,
        zoom: firstHero ? 0.025 : 0,
      });
      fx.sound('heavy', { at: hitTime, pitch: firstHero ? 0.72 : 0.82, volume: firstHero ? 0.9 : 0.78 });
      if (firstHero) fx.sound('explosion', { at: hitTime, pitch: 0.58, volume: 0.42 });
      const bounceTime = b.tStart + b.tHit2;
      if (bounceTime < DURATION - 0.2) {
        fx.sound('hit', { at: bounceTime, pitch: 0.95, volume: 0.35 });
      }
    } else if (b.sizeClass === 'mid') {
      fx.feel({ at: hitTime, shake: 0.16 * (0.75 + 0.25 * rockSize) });
      fx.sound('heavy', { at: hitTime, pitch: 1.02, volume: 0.48 });
    } else {
      fx.sound('hit', { at: hitTime, pitch: 1.25, volume: 0.34 });
    }
  }
}

export default defineEffect({
  id: 'earth.rockfall',
  title: 'Rockfall',
  category: 'earth',
  kind: 'debris',
  objects: [],
  use: 'Rocks tumble down from above in a cave-in, cliff collapse or earth spell: pebbles trickle as warning, then boulders slam down, bounce once and kick up settling dust. Play it at the ground centre of the impact zone.',
  find: {
    en: ['rockfall', 'falling rocks', 'boulders', 'cave in', 'landslide', 'cliff collapse', 'earth spell', 'avalanche', 'rubble'],
    zh: ['落石', '山崩', '塌方', '巨石坠落', '岩崩', '落岩术'],
  },
  events: ['break.stone'],
  timing: 'once',
  duration: DURATION,
  extent: 2.35,
  center: [0, 1.15],
  extentMax: 4.5,
  elemental: true,
  params: {
    rockCount: { default: 8, min: 4, max: 12, about: 'Number of falling boulders in the collapse; rounded to a whole number.' },
    areaWidth: { default: 2.2, min: 0.9, max: 3.8, about: 'Width of the collapse zone in units where pebbles and boulders land.' },
    rockSize: { default: 1, min: 0.55, max: 1.5, about: 'Size scale of the falling boulders; 1 drops mixed stones up to about half a character wide.' },
    dropHeight: { default: 2.5, min: 1.5, max: 3.5, about: 'Height above the ground in units where the warning trickle and boulders fall from.' },
    trickle: { default: 18, min: 0, max: 42, about: 'Warning pebbles and dust specks that trickle down during the first 0.3 s; 0 for none.' },
    dust: { default: 1, min: 0, max: 1.8, about: 'Density and size of the billowing impact dust clouds that rise and settle; 0 for none.' },
    bounce: { default: 0.42, min: 0.12, max: 0.64, about: 'How high boulders bounce after hitting the ground: 0.12 is a dead thud, 0.64 a lively tumble.' },
    roughness: { default: 0.6, min: 0.15, max: 1, about: 'How jagged and fractured the boulders look: 0.15 is worn river stone, 1 is sharp craggy rock.' },
  },
  variants: {
    caveIn: {
      about: 'A heavy cavern collapse: twelve large slate boulders dropping tightly with dense billowing dust and stronger camera shake.',
      colors: ['#8f867c', '#453e38', '#d9c4a3'],
      params: { rockCount: 12, areaWidth: 2.8, rockSize: 1.3, dust: 1.6, bounce: 0.24 },
      shake: 1.5,
    },
    volcanic: {
      about: 'A shower of glowing lava rocks: jagged ember-veined boulders bouncing hard with fiery chips and no dust clouds.',
      colors: ['#ff5e1a', '#4a1208', '#ffd84d'],
      params: { rockCount: 10, roughness: 0.95, bounce: 0.54, dust: 0 },
      parts: { dust: { off: true } },
      glow: 1.4,
    },
    crystal: {
      about: 'A cluster of falling crystal chunks: sharp turquoise mineral stones bouncing high with crisp ground rings.',
      colors: ['#48e5ff', '#1b4fa8', '#f0ff7a'],
      params: { rockCount: 9, roughness: 1, bounce: 0.6, rockSize: 0.85, dust: 0.5 },
      speed: 1.15,
    },
    pebbles: {
      about: 'A light cliffside warning shower: a few small smooth stones tumbling softly with a heavier warning trickle and no shock rings.',
      colors: ['#c7a474', '#6e5033', '#f2e0b6'],
      params: { rockCount: 5, areaWidth: 1.4, rockSize: 0.6, trickle: 32, dust: 0.45, roughness: 0.2 },
      parts: { shock: { off: true } },
      shake: 0.4,
    },
    avalanche: {
      about: 'A wide icy scree slide: pale frost-rimmed rocks tumbling across a broad slope in thick snow-dust billows.',
      colors: ['#a6d9f7', '#3f6b99', '#ffffff'],
      params: { rockCount: 11, areaWidth: 3.5, dropHeight: 3.2, dust: 1.7, bounce: 0.46 },
      speed: 0.9,
    },
    mossyPebbles: {
      about: 'A mossy beard shedding its small stones: a narrow high shower of green-flecked pebbles pattering down with a heavy trickle of mossy crumbs and soft dust, with no shock rings.',
      colors: ['#6f8446', '#3b2f24', '#b6c98a'],
      params: { rockCount: 7, areaWidth: 1.1, rockSize: 0.55, dropHeight: 3.5, trickle: 42, dust: 0.28, bounce: 0.3, roughness: 0.15 },
      parts: { shock: { off: true } },
      speed: 0.85,
      shake: 0.35,
    },
    conveyor: {
      about: 'Rubble bouncing along a moving conveyor belt: a long low band of broken stones swept steadily to one side with trailing dust and no shock rings.',
      colors: ['#b4b7ba', '#33383d', '#ffd25e'],
      params: { rockCount: 12, areaWidth: 2.3, rockSize: 0.78, dropHeight: 1.5, trickle: 30, dust: 0.6, bounce: 0.58, roughness: 0.55 },
      parts: { shock: { off: true } },
      wind: 3.4,
      gravity: 1.08,
    },
  },
  build(fx) {
    makeRockfall(fx, false);
  },
  reduced(fx) {
    makeRockfall(fx, true);
  },
});
