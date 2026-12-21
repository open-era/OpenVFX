import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { castShadow, rollingPumpkin } from '../../shapes/rolling-pumpkins.ts';

const DURATION = 2.2;

type Params = 'count' | 'size' | 'roll' | 'spin' | 'bounce' | 'scatter' | 'shadow' | 'dust';

interface Plan {
  side: number;
  radius: number;
  x0: number;
  dist: number;
  rollStart: number;
  rollDur: number;
  turn: number;
  shade: number;
  phase: number;
}

function smooth(x: number): number {
  const t = clamp01(x);
  return t * t * (3 - 2 * t);
}

function make(fx: Fx<Params>, calm: boolean): void {
  const { count, size, roll, spin, bounce, scatter, shadow, dust } = fx.p as Record<Params, number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.min(5, Math.round(count)));
  const calmRoll = calm ? 0.42 : 1;
  const calmSpin = calm ? 0.25 : 1;
  const calmBounce = calm ? 0.14 : 1;
  const calmFly = calm ? 0.42 : 1;

  const plans: Plan[] = [];
  const rightCount = Math.ceil(n / 2);
  const leftCount = Math.floor(n / 2);
  for (let i = 0; i < n; i += 1) {
    const side = i % 2 === 0 ? 1 : -1;
    const rank = Math.floor(i / 2);
    const total = side > 0 ? rightCount : leftCount;
    const radius = size * (0.86 + 0.26 * fx.rand.next());
    const x0 = side * (0.18 + rank * 0.40 + fx.rand.next() * 0.10);
    const slot = total > 1 ? rank / (total - 1) : 0.5;
    const frac = 0.34 + 0.62 * clamp01(slot + fx.rand.range(-0.06, 0.06));
    const reach = roll * frac;
    const dist = Math.max(0.45, reach - Math.abs(x0)) * calmRoll;
    const rollStart = 0.02 + 0.05 * rank + 0.03 * fx.rand.next();
    const rollDur = 1.34 + 0.22 * fx.rand.next();
    const turn = (0.80 + 0.50 * fx.rand.next()) * calmSpin;
    const shade = 0.86 + 0.26 * fx.rand.next();
    const phase = fx.rand.angle();
    plans.push({ side, radius, x0, dist, rollStart, rollDur, turn, shade, phase });
  }

  const boxOf = (radius: number): number => radius * 1.18;
  const baseBox = boxOf(size);
  const openScale = (age: number): number => 0.58 + 0.42 * ease.outCubic(clamp01(age / 0.16));
  const vanish = (age: number): number => 1 - smooth((age - 1.74) / 0.30);
  const rollT = (pl: Plan, age: number): number => clamp01((age - pl.rollStart) / pl.rollDur);
  const travel = (pl: Plan, age: number): number => pl.dist * ease.outCubic(rollT(pl, age));
  const xAt = (pl: Plan, age: number): number => pl.x0 + pl.side * travel(pl, age);
  const rotAt = (pl: Plan, age: number): number => -pl.side * (travel(pl, age) / pl.radius) * spin * pl.turn;
  const hopAt = (pl: Plan, age: number): number => {
    const t = rollT(pl, age);
    const settle = Math.pow(1 - t, 1.5);
    const first = Math.sin(Math.PI * clamp01(age / 0.40));
    const wobble = 0.10 * Math.abs(Math.sin(rotAt(pl, age)));
    return pl.radius * 0.42 * bounce * calmBounce * (first * settle + wobble);
  };

  // 1. Cast shadows lying on the ground: one broad stretched blot trailing each rolling pumpkin.
  for (const pl of plans) {
    const box = boxOf(pl.radius);
    const w = box * 1.22 * shadow * pl.shade;
    const h = box * 1.02 * shadow * pl.shade;
    fx.shape(castShadow, {
      name: 'shadows', space: 'ground', dur: DURATION,
      color: 'accent', color2: 'secondary', color3: 'primary',
      pos: (u) => {
        const age = u * DURATION;
        return [xAt(pl, age) - pl.side * w * 0.05, -box * 0.10];
      },
      size: [w, h],
      rot: pl.side > 0 ? 0 : Math.PI,
      alpha: (u) => vanish(u * DURATION),
      glow: 0.12,
      p: {
        phase: pl.phase,
        stretch: (u) => {
          const t = rollT(pl, u * DURATION);
          return (0.22 + 0.72 * (1 - t) * (1 - t)) * (calm ? 0.55 : 1);
        },
        tear: (u) => 0.10 + (calm ? 0.30 : 0.70) * clamp01((u * DURATION) / 1.45),
      },
    });
  }

  // 2. Torn shadow blots flung clear of the rolling pumpkins, tumbling away across the ground.
  const blots = Math.max(3, Math.min(5, Math.round(scatter / 6)));
  const blotGrow = 0.78 + 0.34 * ((scatter - 12) / 30);
  const baseAngle = fx.rand.angle();
  for (let i = 0; i < blots; i += 1) {
    const ang = baseAngle + (i / blots) * Math.PI * 2 + fx.rand.range(-0.30, 0.30);
    const reach = roll * (0.40 + 0.34 * fx.rand.next()) * (calm ? 0.5 : 1);
    const blot = baseBox * (0.46 + 0.30 * fx.rand.next()) * (0.78 + 0.22 * shadow) * blotGrow;
    const spin = fx.rand.range(-1.1, 1.1) * (calm ? 0.4 : 1) * (i % 2 === 0 ? 1 : -1);
    const phase = fx.rand.angle();
    const delay = 0.03 + 0.16 * fx.rand.next();
    fx.shape(castShadow, {
      name: 'shadowScatter', space: 'ground', at: delay, dur: 1.15,
      color: 'accent', color2: 'secondary', color3: 'primary',
      pos: (u) => {
        const e = ease.outCubic(u);
        return [Math.cos(ang) * reach * e, Math.sin(ang) * reach * e * 0.92];
      },
      size: (u) => blot * (0.45 + 0.55 * ease.outCubic(clamp01(u * 2.5))),
      rot: (u) => phase * 0.3 + spin * ease.outCubic(u),
      alpha: (u) => smooth(u / 0.10) * (1 - smooth((u - 0.52) / 0.48)),
      glow: 0.14,
      p: { phase, stretch: (u) => 0.55 + 0.40 * u, tear: (u) => 0.22 + 0.68 * u },
    });
  }

  // 3. Dust kicked up along the roll corridor and settling back to the ground.
  fx.sprites({
    name: 'dust', sprite: 'puff',
    at: 0.01, emit: 0.22,
    count: Math.max(4, Math.round(dust)) * fx.intensity,
    from: { shape: 'box', w: roll * 1.0 * k, h: 0.12, at: [0, 0.08] },
    speed: [0.35 * calmFly, 1.25 * calmFly],
    drag: 2.6,
    gravity: 1.1,
    life: [0.40, 0.85],
    size: [baseBox * 0.24, baseBox * 0.50],
    sizeOver: keys([0, 0.14], [0.22, 0.90], [0.72, 0.82], [1, 0]),
    alphaOver: keys([0, 0], [0.10, 0.85], [0.55, 0.60], [1, 0]),
    rot: [-0.5, 0.5],
    spin: [-0.8, 0.8],
    color: ['core', 'primary'],
    glow: 0.25,
  });

  // 4. The rolling pumpkins themselves, stepping out on alternating sides.
  for (const pl of plans) {
    const box = boxOf(pl.radius);
    const baseY = box * 0.70;
    fx.shape(rollingPumpkin, {
      name: 'pumpkins', dur: DURATION,
      color: 'primary', color2: 'secondary', color3: 'core',
      pos: (u) => {
        const age = u * DURATION;
        return [xAt(pl, age), baseY + hopAt(pl, age)];
      },
      size: (u) => box * openScale(u * DURATION),
      rot: (u) => rotAt(pl, u * DURATION),
      alpha: (u) => vanish(u * DURATION),
      glow: 0.1,
      p: { ribs: 1, stem: 1, blush: 0.62 },
    });
  }

  fx.feel({ shake: 0.08 });
  fx.sound('whoosh', { volume: 0.6, pitch: 0.86 });
  fx.sound('step', { at: 0.05, volume: 0.4, pitch: 0.62 });
}

export default defineEffect({
  id: 'shadow.rolling-pumpkins',
  title: 'Rolling pumpkins scattering shadows',
  category: 'shadow',
  use: 'Play on the ground when a burst of pumpkins rolls out across the floor and scatters its cast shadows around, such as a Halloween wave or a spooky boss attack.',
  find: {
    en: ['rolling pumpkins scattering shadows', 'rolling pumpkins', 'pumpkin roll shadows', 'jack-o-lanterns rolling across the ground', 'scattered cast shadows'],
    zh: ['滚动南瓜散落影子', '南瓜滚动影子四散', '万圣节南瓜滚动', '滚动南瓜'],
  },
  events: ['spawn', 'item.drop'],
  timing: 'once',
  duration: DURATION,
  extent: 2.65,
  extentMax: 4.0,
  kind: 'shadow',
  objects: ['pumpkins'],
  elemental: true,
  params: {
    count: { default: 4, min: 2, max: 5, about: 'How many pumpkins roll out across the ground.' },
    size: { default: 0.30, min: 0.22, max: 0.40, about: 'Half-size of each pumpkin in units.' },
    roll: { default: 2.15, min: 1.5, max: 2.85, about: 'How far the pumpkins roll out from the centre, in units.' },
    spin: { default: 1, min: 0.5, max: 1.7, about: 'How quickly each pumpkin turns as it rolls: higher spins it faster.' },
    bounce: { default: 1, min: 0.35, max: 1.5, about: 'How high the pumpkins hop over bumps as they roll.' },
    scatter: { default: 24, min: 12, max: 42, about: 'How many shadow flecks scatter off the rolling pumpkins.' },
    shadow: { default: 1, min: 0.65, max: 1.5, about: 'Length and size of the cast shadows trailing each pumpkin.' },
    dust: { default: 18, min: 6, max: 34, about: 'How many dust puffs the rolling pumpkins kick up.' },
  },
  variants: {
    midnightCrowd: {
      about: 'Five smaller pumpkins rush a long way with heavy dark shadows and a wide spray of shadow flecks.',
      colors: ['#ff7a1a', '#3a1b55', '#ffb347', '#ffe9b8'],
      params: { count: 5, size: 0.25, roll: 2.6, spin: 1.35, bounce: 1, scatter: 38, shadow: 1.3, dust: 10 },
    },
    slowHarvest: {
      about: 'Three plump pumpkins trundle a short way with low hops and big rolling dust clouds.',
      params: { count: 3, size: 0.39, roll: 1.75, spin: 0.62, bounce: 0.5, scatter: 12, shadow: 1.3, dust: 32 },
    },
    dryRoll: {
      about: 'Bare pumpkins and their trailing cast shadows only, with no scattered shadow flecks and no dust.',
      parts: { shadowScatter: { off: true }, dust: { off: true } },
      params: { bounce: 0.45, shadow: 1.25, spin: 0.8 },
    },
    wildScatter: {
      about: 'Five pumpkins hop high and fling a huge cloud of shadow flecks and churned dust.',
      colors: ['#ff5f2e', '#40113f', '#ff9b7a', '#ffe3c4'],
      params: { count: 5, size: 0.30, roll: 2.45, spin: 1.55, bounce: 1.5, scatter: 42, shadow: 0.8, dust: 34 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
