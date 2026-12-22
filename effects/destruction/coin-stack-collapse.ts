import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { coinFace } from '../../shapes/coin-face.ts';

type Param = 'coins' | 'radius' | 'thickness' | 'wobble' | 'swings' | 'scatter' | 'tumble' | 'dust' | 'glints';

const DURATION = 2.7;
/** Seconds the stack rocks on its foot before it tips over. */
const WOBBLE_END = DURATION * 0.4;
/** Seconds from the start of the tip until the last coin leaves the tower. */
const TOPPLE = DURATION * 0.24;
/** When the scattered coins start to shrink away, and the moment they are gone. */
const SHRINK_START = DURATION * 0.85;
const GONE = DURATION * 0.985;
/** Lean of the tower at the end of the tip, in radians. */
const TIP = 1.42;
/** Pull on the airborne coins, in units per second squared. */
const GRAVITY = 9;

interface Pose {
  x: number;
  y: number;
  z: number;
  tilt: number;
  rot: number;
}

interface Landing {
  x: number;
  y: number;
  stack: number;
}

/** A thick coin turned about its axis: rounded rim, flat face, centred on its origin. */
function coinSolid(thickness: number): { kind: 'lathe'; profile: [number, number][]; segments: number } {
  const h = thickness * 0.5;
  const b = Math.min(thickness * 0.3, 0.085);
  return {
    kind: 'lathe',
    segments: 16,
    profile: [[0, -h], [0.84, -h], [1, -h + b], [1, h - b], [0.84, h], [0, h]],
  };
}

function make(fx: Fx<Param>, calm: boolean): void {
  const { coins, radius, thickness, wobble, swings, scatter, tumble, dust, glints } = fx.p;
  const n = Math.max(2, Math.round(coins));
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const h = R * thickness;
  const H = n * h;
  const soft = fx.look.edge > 0.2;
  const swingCount = Math.max(1, Math.round(swings));
  const cycles = swingCount + 0.25;
  const amp = wobble * (calm ? 0.55 : 1);
  const spinK = tumble * (calm ? 0.4 : 1);
  const spread = scatter * k;

  // The stack falls mostly to the right with a little depth either side, so plays differ in space.
  const phiC = fx.rand.range(-0.42, 0.42);
  const cosC = Math.cos(phiC);
  const sinC = Math.sin(phiC);

  // Signed lean of the whole tower along the collapse plane, in radians. The last rock of the sway ends
  // leaning toward the collapse side, hangs for an instant, and then the tip accelerates away.
  const leanAt = (t: number): number => {
    if (t <= 0) return 0;
    if (t < WOBBLE_END) {
      const tau = t / WOBBLE_END;
      return amp * (0.62 + 0.38 * tau) * Math.sin(TAU * cycles * tau);
    }
    const p = clamp01((t - WOBBLE_END) / TOPPLE);
    return amp + (TIP - amp) * Math.pow(p, 1.4);
  };

  // The foot tilts less than the top, so the tower bends as it rocks; the top coin takes the full lean.
  const tiltFactor = (i: number): number => (n > 1 ? 0.42 + 0.58 * Math.pow(i / (n - 1), 0.85) : 1);

  // Where every coin's centre sits while it is still part of the rocking stack. The bottom coin pivots
  // on its rim on the ground, and each coin above sits on the centre of the one below.
  const chainAt = (t: number): Pose[] => {
    const ang = leanAt(t);
    const mag = Math.abs(ang);
    const phi = phiC + (ang < 0 ? Math.PI : 0);
    const dx = Math.cos(phi);
    const dy = Math.sin(phi);
    const out: Pose[] = [];
    const th0 = mag * tiltFactor(0);
    let bx = R * dx * (Math.cos(th0) - 1);
    let by = R * dy * (Math.cos(th0) - 1);
    let bz = R * Math.sin(th0);
    let pax = dx * Math.sin(th0);
    let pay = dy * Math.sin(th0);
    let paz = Math.cos(th0);
    for (let i = 0; i < n; i += 1) {
      const th = mag * tiltFactor(i);
      const st = Math.sin(th);
      const ct = Math.cos(th);
      const ax = dx * st;
      const ay = dy * st;
      const az = ct;
      if (i > 0) {
        bx += pax * h;
        by += pay * h;
        bz += paz * h;
      }
      out.push({ x: bx + ax * h * 0.5, y: by + ay * h * 0.5, z: bz + az * h * 0.5, tilt: th, rot: phi });
      pax = ax;
      pay = ay;
      paz = az;
    }
    return out;
  };

  // Landing spots: a loose fan on the collapse side, pushed apart so the coins do not all land on one point.
  // Coins that still overlap rest on one another in a small heap instead of cutting through one another.
  const land: Landing[] = [];
  const minSep = R * 1.8;
  for (let i = 0; i < n; i += 1) {
    const t = (i + 0.5) / n;
    const r = R * 1.25 + Math.max(0, spread - R * 1.25) * (0.35 + 0.65 * Math.sqrt(t));
    const slot = ((i * 0.6180339) % 1) * 2 - 1 + fx.rand.range(-0.12, 0.12);
    const ang = phiC + slot * 1.3 * (0.6 + 0.4 * t);
    land.push({ x: r * Math.cos(ang), y: r * Math.sin(ang), stack: 0 });
  }
  for (let iter = 0; iter < 28; iter += 1) {
    for (let a = 0; a < n; a += 1) {
      for (let b = a + 1; b < n; b += 1) {
        const pa = land[a]!;
        const pb = land[b]!;
        let dx = pb.x - pa.x;
        let dy = pb.y - pa.y;
        let d = Math.hypot(dx, dy);
        if (d < 1e-5) {
          dx = 1;
          dy = 0;
          d = 1;
        }
        if (d < minSep) {
          const push = (minSep - d) * 0.5;
          const ux = dx / d;
          const uy = dy / d;
          pa.x -= ux * push;
          pa.y -= uy * push;
          pb.x += ux * push;
          pb.y += uy * push;
        }
      }
    }
    for (const p of land) {
      const d = Math.hypot(p.x, p.y);
      if (d > spread) {
        p.x *= spread / d;
        p.y *= spread / d;
      }
      // Keep every coin on the collapse side of the base and inside a comfortable fan.
      const along = Math.max(R * 0.8, p.x * cosC + p.y * sinC);
      const across = p.x * -sinC + p.y * cosC;
      const maxAcross = R * 0.9 + along * 1.1;
      const c = Math.max(-maxAcross, Math.min(maxAcross, across));
      p.x = along * cosC - c * sinC;
      p.y = along * sinC + c * cosC;
    }
  }
  for (let i = 0; i < n; i += 1) {
    let over = 0;
    for (let j = 0; j < i; j += 1) {
      if (Math.hypot(land[i]!.x - land[j]!.x, land[i]!.y - land[j]!.y) < R * 1.75) over += 1;
    }
    land[i]!.stack = Math.min(over, 2);
  }

  const solid = coinSolid(thickness);
  const shadowRole: Role = fx.recoloured('shadow') ? 'primary' : 'dark';

  // ---- 1. The tower of gold coins: one solid lathe coin per layer, each leaving the stack on its own arc.
  for (let i = 0; i < n; i += 1) {
    const rank = n > 1 ? i / (n - 1) : 1;
    const releaseT = WOBBLE_END + (0.28 + 0.62 * (1 - rank)) * TOPPLE;
    const start = chainAt(releaseT)[i]!;
    const flightT = (0.3 + 0.24 * rank) * (calm ? 1.12 : 1);
    const landT = releaseT + flightT;
    const spot = land[i]!;
    const landZ = h * (0.5 + 0.85 * spot.stack);
    // Every coin lands face flat: a whole number of half turns from where it left the stack.
    const turn = TAU * spinK * fx.rand.range(0.55, 1.05) * fx.rand.sign();
    const flatTilt = Math.PI * Math.round((start.tilt + turn) / Math.PI);
    const turnDelta = flatTilt - start.tilt;
    const azSwing = fx.rand.range(-1.7, 1.7);
    const rockAmp = fx.rand.range(0.1, 0.2) * (calm ? 0.4 : 1);
    const rockFreq = fx.rand.range(19, 27);
    const restTilt = fx.rand.range(0.02, 0.06) * fx.rand.sign();
    const restPhi = start.rot + azSwing;
    const growDelay = i * 0.011;
    // Launch speed up so the arc comes down at rest height right on time.
    const vz0 = (landZ - start.z) / flightT + 0.5 * GRAVITY * flightT;

    const poseAt = (t: number): Pose => {
      if (t < releaseT) return chainAt(t)[i]!;
      if (t < landT) {
        const p = (t - releaseT) / flightT;
        const dt = t - releaseT;
        return {
          x: start.x + (spot.x - start.x) * p,
          y: start.y + (spot.y - start.y) * p,
          z: start.z + vz0 * dt - 0.5 * GRAVITY * dt * dt,
          tilt: start.tilt + turnDelta * p,
          rot: start.rot + azSwing * p,
        };
      }
      const dt = t - landT;
      const settle = ease.smooth(clamp01(dt / 0.22));
      const rock = rockAmp * Math.exp(-6.5 * dt) * Math.sin(rockFreq * dt);
      const tip = restTilt * settle + rock;
      return {
        x: spot.x,
        y: spot.y,
        z: landZ + R * Math.abs(Math.sin(tip)),
        tilt: flatTilt + tip,
        rot: restPhi,
      };
    };

    const coinSize = (u: number): number => {
      const t = u * DURATION;
      const grow = ease.outCubic(clamp01((t - growDelay) / 0.11));
      const shrink = 1 - ease.smooth(clamp01((t - SHRINK_START) / (GONE - SHRINK_START)));
      return R * grow * shrink;
    };
    fx.mesh({
      name: 'coins',
      dur: DURATION,
      geometry: solid,
      size: coinSize,
      pos: (u: number): [number, number, number] => {
        const s = poseAt(u * DURATION);
        return [s.x, s.y, s.z];
      },
      rot: (u: number) => poseAt(u * DURATION).rot,
      tilt: (u: number) => poseAt(u * DURATION).tilt,
      variation: 0,
      color: 'gold',
      color2: 'secondary',
      color3: 'core',
      rim: 0.62,
      emissive: soft ? 0.08 : 0.16,
      // In flat views the coin is drawn as the projection of this same disc at its facing, not its side cutout.
      fallback: {
        shape: coinFace,
        spec: {
          size: (u: number) => 1.19 * coinSize(u),
          pos: (u: number): [number, number] => {
            const s = poseAt(u * DURATION);
            return [s.x, 0.5 * s.y + 0.866 * s.z];
          },
          color: 'gold',
          color2: 'secondary',
          color3: 'core',
          glow: 0,
          p: {
            tilt: (u: number) => poseAt(u * DURATION).tilt,
            rot: (u: number) => poseAt(u * DURATION).rot,
            thick: thickness,
            shine: (u: number) => 0.4 * Math.sin(poseAt(u * DURATION).rot + i * 1.7),
          },
        },
      },
    });
  }

  // Share of the fall that has already happened: 0 while it rocks, 1 once the coins are down.
  const fallAt = (t: number): number => ease.smooth(clamp01((t - WOBBLE_END) / (TOPPLE * 1.35)));

  // ---- 2. The cast shadow on the ground: a small pool under the tower that stretches over the scatter.
  fx.shape(disc, {
    name: 'shadow',
    space: 'ground',
    dur: DURATION,
    pos: (u: number) => [spread * 0.34 * cosC * fallAt(u * DURATION), spread * 0.2 * sinC * fallAt(u * DURATION)],
    size: [
      (u: number) => R * 1.2 + spread * 0.62 * fallAt(u * DURATION),
      (u: number) => R * 0.85 + spread * 0.2 * fallAt(u * DURATION),
    ],
    color: shadowRole,
    color2: shadowRole,
    alpha: keys([0, 0], [0.04, 0.42], [0.86, 0.4], [0.985, 0]),
    glow: 0,
    p: { radius: 0.93, hole: -0.2, bloom: 0 },
  });

  // ---- 3. Floor ripple where the tower gives way, lying flat on the ground.
  const reach = spread * 0.62 + R * 1.2;
  const ringAt = WOBBLE_END + TOPPLE * 0.5;
  fx.shape(ring, {
    name: 'ring',
    space: 'ground',
    at: ringAt,
    dur: 0.56,
    pos: [spread * 0.24 * cosC, spread * 0.14 * sinC],
    size: [
      (u: number) => reach * (0.22 + 0.78 * ease.outCubic(u)),
      (u: number) => reach * 0.58 * (0.22 + 0.78 * ease.outCubic(u)),
    ],
    color: 'primary',
    color2: 'core',
    color3: 'core',
    alpha: keys([0, 0], [0.08, 0.9], [0.55, 0.62], [1, 0]),
    glow: 0.25,
    p: { radius: 0.72, width: (u: number) => 0.15 * (1 - 0.7 * u), bloom: 0.4 },
  });

  // ---- 4. Dust puffs kicked up where the coins hit the floor, under real gravity.
  const dustCount = Math.max(0, Math.round(dust * fx.intensity));
  fx.sprites({
    name: 'dust',
    sprite: 'puff',
    at: WOBBLE_END + TOPPLE * 0.36,
    emit: 0.7,
    count: dustCount,
    life: [0.34, 0.62],
    from: { shape: 'box', w: spread * 1.1 + R * 1.6, h: 0.16, at: [spread * 0.36 * cosC, 0.14] },
    flight: {
      from3d: { shape: 'sphere', at: [spread * 0.34, 0.12, spread * 0.15 * sinC], r: spread * 0.42 },
      tilt: 0.12, dragZ: 1.5, flowZ: 0.16,
    },
    dir: Math.PI / 2,
    spread: 2.5,
    speed: [0.35 * k, 1.2 * k],
    gravity: 1.5,
    drag: 2.2,
    size: [0.075 * k, 0.16 * k],
    aspect: [1.05, 1.5],
    sizeOver: (u: number) => 0.55 + 0.9 * Math.sin(clamp01(u * 1.25) * Math.PI * 0.75),
    alphaOver: keys([0, 0], [0.1, 0.78], [0.55, 0.42], [1, 0]),
    color: ['core', 'primary', 'secondary'],
    glow: 0.1,
  });

  // ---- 5. Gold glints twinkling on the tower as it rocks and on the coins as they tumble and settle.
  const glintCount = Math.max(0, Math.round(glints * fx.intensity));
  fx.field({
    name: 'glints',
    sprite: 'flare',
    at: 0.08,
    emit: DURATION * 0.74,
    count: glintCount,
    from3d: {
      shape: 'box',
      at: [spread * 0.32, H * 0.5 + 0.12, 0],
      w: spread * 1.15 + R * 2,
      h: Math.max(H, 0.8) + 0.24,
      d: spread * 0.95,
    },
    life: [0.28, 0.52],
    speed: [0.05 * k, 0.26 * k],
    size: [0.5 * R, 0.95 * R],
    sizeOver: (u: number) => Math.sin(Math.PI * u) ** 2,
    color: ['core', 'primary', 'gold'],
    glow: 0.65,
  });

  // ---- 6. Coin clinks at the peaks of the rock, then the clatter of the collapsing tower.
  for (let j = 0; j < swingCount * 2; j += 1) {
    const tau = (0.25 + 0.5 * j) / cycles;
    fx.sound('tick', { at: tau * WOBBLE_END, pitch: 0.86 + 0.08 * (j % 3), volume: 0.2 });
  }
  fx.sound('click', { at: WOBBLE_END * 0.995, pitch: 0.82, volume: 0.32 });
  fx.sound('coin', { at: WOBBLE_END + TOPPLE * 0.3, pitch: 1.22, volume: 0.3 });
  fx.sound('coin', { at: WOBBLE_END + TOPPLE * 0.62, pitch: 1.05, volume: 0.26 });
  fx.sound('coin', { at: WOBBLE_END + TOPPLE * 0.92, pitch: 0.92, volume: 0.22 });
  fx.sound('tick', { at: WOBBLE_END + TOPPLE * 0.7, pitch: 1.44, volume: 0.18 });
  fx.feel({ at: WOBBLE_END + TOPPLE * 0.6, shake: 0.14 });
}

export default defineEffect({
  id: 'destruction.coin-stack-collapse',
  title: 'Coin stack collapse',
  category: 'destruction',
  use: 'Play at the foot of a tall gold coin stack when a bump sets it rocking: it teeters, then topples and scatters its coins over the floor.',
  find: {
    en: ['wobbling stack of coins collapses', 'coin stack wobble topple', 'teetering coin tower collapses', 'gold coins topple and scatter', 'coin stack collapses'],
    zh: ['硬币堆摇晃倒塌', '金币塔摇晃散落', '一摞硬币晃倒', '金币堆倒塌', '硬币堆摇晃'],
  },
  events: ['hit.light'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.6,
  center: [0.55, 0.18],
  kind: 'debris',
  objects: ['coins'],
  params: {
    coins: { default: 9, min: 5, max: 11, about: 'Coins stacked in the tower, rounded to a whole number.' },
    radius: { default: 0.34, min: 0.26, max: 0.42, about: 'Radius of each coin in world units.' },
    thickness: { default: 0.22, min: 0.15, max: 0.34, about: 'Coin thickness as a share of its radius.' },
    wobble: { default: 0.44, min: 0.2, max: 0.6, about: 'Largest lean, in radians, of the top coin as the stack rocks.' },
    swings: { default: 2, min: 1, max: 4, about: 'Back-and-forth wobbles before the stack tips over, rounded to a whole number.' },
    scatter: { default: 1.55, min: 0.95, max: 2.3, about: 'How far from the base the farthest coin lands.' },
    tumble: { default: 1, min: 0.4, max: 1.6, about: 'How many turns each flying coin makes before it lands.' },
    dust: { default: 14, min: 0, max: 24, about: 'Dust puffs kicked up where coins land, rounded to a whole number; 0 for none.' },
    glints: { default: 16, min: 0, max: 30, about: 'Gold glints twinkling on the stack and coins, rounded to a whole number; 0 for none.' },
  },
  variants: {
    jackpot: {
      about: 'A tall tower rocks longer and scatters its coins far under a shower of glints.',
      params: { coins: 11, wobble: 0.55, swings: 3, scatter: 2.15, tumble: 1.3, dust: 18, glints: 26 },
    },
    copper: {
      about: 'A warm copper stack of few thick coins tips quickly over with a dusty landing.',
      colors: ['#f08a4b', '#8c3a1c', '#ffe0b3'],
      speed: 1.12,
      params: { coins: 6, radius: 0.39, thickness: 0.3, wobble: 0.32, swings: 1, scatter: 1.15, tumble: 0.85, dust: 20, glints: 10 },
    },
    silver: {
      about: 'A pale silver tower of many thin coins sways slowly and spills into a tight heap.',
      colors: ['#cfd8e6', '#5a6578', '#f5fbff'],
      speed: 0.86,
      params: { coins: 10, radius: 0.29, thickness: 0.17, wobble: 0.28, swings: 2, scatter: 1.25, tumble: 0.7, dust: 10, glints: 22 },
    },
    bare: {
      about: 'Only the coins rock, tip and scatter, without dust, glints or a floor ripple.',
      parts: { dust: { off: true }, glints: { off: true }, ring: { off: true } },
      params: { coins: 8, wobble: 0.48, swings: 1, scatter: 1.7, tumble: 1.2 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
