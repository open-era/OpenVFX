import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Curve, Fx, Vec3 } from '../../core/index.ts';
import { waterRipple, whitePetal } from '../../shapes/white-petal-spiral.ts';

type Params = 'count' | 'size' | 'height' | 'spiral' | 'turns' | 'descent' | 'flutter' | 'ripple' | 'stagger';

const DURATION = 3.6;
const RIPPLE_LIFE = 0.9;
const smooth = (x: number) => ease.smooth(clamp01(x));

interface PetalPlan {
  delay: number;
  dur: number;
  tFall: number;
  H0: number;
  a0: number;
  a1: number;
  r0: number;
  rLand: number;
  span: number;
  phase: number;
  phase2: number;
  spin: number;
  side: number;
  rotRest: number;
  cup: number;
}

interface RipplePlan {
  gx: number;
  gy: number;
  reach: number;
  landT: number;
  life: number;
  thick: number;
}

function spiralFall(fx: Fx<Params>, calm: boolean) {
  const { count, size, height, spiral, turns, descent, flutter, ripple, stagger } = fx.p;
  const look = fx.look;
  const k = Math.sqrt(fx.intensity);
  const R = spiral * k;
  const S = size * k;
  const RS = ripple * k;
  const H = height;
  const fl = flutter * (calm ? 0.28 : 1);
  const turnCount = turns * (calm ? 0.4 : 1);
  const calmSpin = calm ? 0.35 : 1;
  const windAt = (t: number) => look.wind * 0.085 * (t / DURATION);
  const n = Math.max(3, Math.min(8, Math.round(count * k)));
  const start = fx.rand.angle();
  const plans: PetalPlan[] = [];
  const ripples: RipplePlan[] = [];

  for (let i = 0; i < n; i++) {
    const a0 = start + (i / n) * TAU + fx.rand.range(-0.24, 0.24);
    const r0 = R * fx.rand.range(0.58, 0.98);
    const rLand = R * fx.rand.range(0.08, 0.34);
    const H0 = H * fx.rand.range(0.84, 1.03);
    const d = descent * fx.rand.range(0.88, 1.08);
    const base = (2 * H0) / (d * d);
    const accel = base * look.gravity - look.lift * 0.12;
    const tFall = accel > 0.05 ? Math.sqrt((2 * H0) / accel) : DURATION * 3.2;
    const delay = n > 1 ? stagger * ((i + fx.rand.range(0.12, 0.88)) / n) : 0;
    const a1 = a0 + turnCount * TAU * fx.rand.range(0.86, 1.14);
    const span = S * fx.rand.range(0.82, 1.12);
    const phase = fx.rand.range(0, TAU);
    const phase2 = fx.rand.range(0, TAU);
    const spin = fx.rand.range(0.45, 1.35) * fx.rand.sign() * calmSpin;
    const rotRest = (fx.rand.next() < 0.5 ? 0 : Math.PI) + fx.rand.range(-0.16, 0.16);
    const side = fx.rand.sign();
    const cup = fx.rand.range(0.12, 0.28);
    const reach = RS * fx.rand.range(0.82, 1.06);
    const dur = Math.max(0.5, DURATION - delay);
    const landX = rLand * Math.cos(a1) + windAt(Math.min(tFall, DURATION));
    const landZ = rLand * Math.sin(a1);
    plans.push({ delay, dur, tFall, H0, a0, a1, r0, rLand, span, phase, phase2, spin, side, rotRest, cup });
    const landT = delay + tFall;
    const life = Math.min(RIPPLE_LIFE * (calm ? 1.25 : 1), DURATION - landT - 0.07);
    if (landT < DURATION - 0.3 && life >= 0.25) {
      ripples.push({
        gx: landX, gy: -landZ, reach, landT, life,
        thick: (0.078 + 0.040 * (ripple / 0.66)) * Math.sqrt(k),
      });
    }
  }

  // The petal's breadth as it turns edge-on through the air, then flattens on meeting the water.
  const tumble = (pt: PetalPlan, prog: number) => 0.28 + 0.72 * Math.abs(Math.cos(pt.phase2 + prog * TAU * (0.62 + 0.6 * fl)));
  const settle = (prog: number) => 1 - 0.58 * smooth((prog - 0.72) / 0.28);
  const widthFall = (pt: PetalPlan, prog: number) => tumble(pt, prog) * settle(prog);

  const pose = (pt: PetalPlan, tau: number) => {
    if (tau < pt.tFall) {
      const prog = Math.max(0, tau / pt.tFall);
      const wLand = widthFall(pt, 1);
      const restY = 0.02 + pt.span * (Math.abs(Math.sin(pt.rotRest)) + wLand * Math.abs(Math.cos(pt.rotRest)));
      const ang = pt.a0 + (pt.a1 - pt.a0) * prog;
      const rr = pt.rLand + (pt.r0 - pt.rLand) * Math.pow(1 - prog, 1.15);
      const wob = 1 + 0.11 * fl * Math.sin(pt.phase + prog * 9.5);
      const x = rr * wob * Math.cos(ang) + fl * 0.2 * Math.sin(pt.phase + prog * 7.5) * (1 - 0.4 * prog) + windAt(tau);
      const z = rr * wob * Math.sin(ang);
      const y = restY + (pt.H0 - restY) * (1 - Math.pow(prog, 1.35)) + fl * 0.07 * Math.sin(pt.phase * 1.6 + prog * 6.4) * (1 - prog);
      const rot = pt.rotRest + pt.spin * Math.PI * (1 - prog) + fl * 1.55 * Math.sin(pt.phase + prog * 8.6) * Math.pow(1 - prog, 0.8);
      return { x, y, z, rot, width: widthFall(pt, prog) };
    }
    const t2 = Math.max(0, tau - pt.tFall);
    const ang = pt.a1 + 0.22 * t2;
    const rr = pt.rLand + 0.07 * t2;
    const x = rr * Math.cos(ang) + windAt(tau);
    const z = rr * Math.sin(ang);
    const blend = smooth(t2 / 0.16);
    const wLand = widthFall(pt, 1);
    const wEnd = 0.32 + 0.05 * Math.sin(t2 * 5 + pt.phase2);
    const width = wLand * (1 - blend) + wEnd * blend;
    const rot = pt.rotRest + 0.12 * Math.sin(t2 * 4 + pt.phase) * Math.exp(-t2 * 1.6);
    const bob = 0.012 * (Math.sin(t2 * 6 + pt.phase) + 1);
    const y = 0.02 + bob + pt.span * (Math.abs(Math.sin(rot)) + width * Math.abs(Math.cos(rot)));
    return { x, y, z, rot, width };
  };

  for (let i = 0; i < n; i++) {
    const pt = plans[i]!;
    const dur = pt.dur;
    const fadeStart = Math.min(Math.min(pt.tFall, dur) + 0.52, dur - 0.24);
    const fadeSpan = Math.max(0.1, Math.min(0.26, dur - fadeStart));
    fx.shape(whitePetal, {
      name: 'petals', at: pt.delay, dur,
      pos: (u: number): Vec3 => {
        const q = pose(pt, u * dur);
        return [q.x, q.y, q.z];
      },
      rot: (u: number) => pose(pt, u * dur).rot,
      size: [pt.span, (u: number) => pt.span * pose(pt, u * dur).width],
      color: 'core', color2: i % 2 ? 'secondary' : 'primary', color3: 'accent', glow: 0.06,
      alpha: (u: number) => {
        const tau = u * dur;
        return smooth(tau / 0.08) * smooth((fadeStart + fadeSpan - tau) / fadeSpan);
      },
      p: { side: pt.side, cup: pt.cup, cleft: 0.24 },
    });
  }

  // Landing rings: up to four petals share one ground quad, each with its own centre, reach and thickness.
  const groupCount = Math.ceil(ripples.length / 4);
  for (let g = 0; g < groupCount; g++) {
    const group = ripples.slice(g * 4, g * 4 + 4);
    let maxDist = 0.2;
    for (const s of group) maxDist = Math.max(maxDist, Math.hypot(s.gx, s.gy) + s.reach);
    const patch = maxDist * 1.06;
    const t0 = Math.min(...group.map((s) => s.landT));
    const t1 = Math.max(...group.map((s) => s.landT + s.life));
    const at = Math.max(0, t0);
    const dur = Math.max(0.2, t1 - at);
    const curves: Record<string, Curve> = {};
    for (let j = 0; j < 4; j++) {
      const slot = group[j];
      curves[`x${j}`] = slot ? slot.gx / patch : 0;
      curves[`y${j}`] = slot ? slot.gy / patch : 0;
      if (!slot) {
        curves[`r${j}`] = 0;
        curves[`w${j}`] = 0;
      } else {
        const s = slot;
        curves[`r${j}`] = (u: number) => {
          const t = at + u * dur - s.landT;
          if (t <= 0 || t >= s.life) return 0;
          return (s.reach * (1 - Math.pow(1 - t / s.life, 2.4))) / patch;
        };
        curves[`w${j}`] = (u: number) => {
          const t = at + u * dur - s.landT;
          if (t < 0 || t >= s.life) return 0;
          const q = t / s.life;
          if (q >= 0.97) return 0;
          const thin = (1 - 0.5 * q) * (1 - smooth((q - 0.88) / 0.09));
          return (s.thick * thin) / patch;
        };
      }
    }
    fx.shape(waterRipple, {
      name: 'ripples', space: 'ground', pos: [0, 0], at, dur, size: patch,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.24,
      p: curves,
    });
  }

  // Fine drifting blossom flecks through the column, born through the air in three dimensions.
  fx.field({
    name: 'flecks', sprite: 'mote', count: Math.round(32 * fx.intensity),
    at: 0.05, emit: 1.85, life: [0.75, 1.15],
    from3d: { shape: 'sphere', at: [0, H * 0.5, 0], r: R * 0.6 },
    speed: [0.05, 0.3], gravity: 0.28, drag: 1.1,
    size: [0.034, 0.072], sizeOver: (u: number) => 1 - 0.25 * u,
    alphaOver: keys([0, 0], [0.14, 1], [0.7, 0.8], [1, 0]),
    color: ['core', 'accent', 'primary'], glow: 0.42,
    flow: { strength: 0.2, z: -0.26, scale: 0.6, scroll: 0.7 },
  });

  fx.sound('sweep', { at: 0.05, volume: 0.14, pitch: 1.26 });
  for (let i = 0; i < plans.length; i++) {
    const pt = plans[i]!;
    const landT = pt.delay + pt.tFall;
    if (landT < DURATION - 0.12) fx.sound('drip', { at: landT, volume: 0.13, pitch: 1.02 + 0.05 * (i % 4) });
  }
}

export default defineEffect({
  id: 'water.petal-spiral',
  title: 'White petals spiraling onto water',
  category: 'water',
  use: 'Play over a pond or pool when pale blossom petals spiral down through the air and touch the water.',
  find: {
    en: ['white petals spiraling onto water', 'petals spiralling down onto a pond', 'falling blossom petals spiral on water', 'whirling petals landing on water ripples', 'white blossom petal shower pond'],
    zh: ['白色花瓣旋落水面', '花瓣盘旋落水', '落花螺旋入水', '花瓣飘落水面涟漪'],
  },
  events: ['water.splash'],
  timing: 'once', duration: DURATION, center: [0, 1.15], extent: 2.4, extentMax: 3.1,
  kind: 'motes', objects: [], elemental: true,
  params: {
    count: { default: 6, min: 3, max: 8, about: 'Number of petals spiraling down to the water.' },
    size: { default: 0.4, min: 0.24, max: 0.5, about: 'Half length of a petal in units.' },
    height: { default: 2.7, min: 1.7, max: 3.2, about: 'Release height of the petals above the water.' },
    spiral: { default: 1.1, min: 0.55, max: 1.4, about: 'Radius of the spiral column near the top of the fall.' },
    turns: { default: 1.7, min: 0.6, max: 2.4, about: 'Turns each petal makes around the column while it descends.' },
    descent: { default: 1.85, min: 1.3, max: 2.25, about: 'Seconds each petal takes to reach the water in still air.' },
    flutter: { default: 0.55, min: 0.15, max: 0.85, about: 'Sideways sway and tumbling of each petal in radians.' },
    ripple: { default: 0.66, min: 0.34, max: 0.9, about: 'Outward reach of each ring on the water.' },
    stagger: { default: 0.55, min: 0, max: 0.8, about: 'Spread in seconds between the petals starting their fall; 0 drops them all together.' },
  },
  variants: {
    ivory: {
      about: 'Pale ivory petals settle in a tall, gentle column over still blue water.',
      colors: ['#f7fbff', '#8fb2c7', '#5fa8d6', '#ffffff'],
      params: { count: 5, spiral: 0.92, turns: 1.25, descent: 2.1, flutter: 0.38, ripple: 0.7 },
    },
    sakura: {
      about: 'A quick pink blossom shower of small petals whirling down in a wide spiral.',
      colors: ['#ffd0e0', '#c94a86', '#ff8fba', '#fff4f8'],
      params: { count: 8, size: 0.27, turns: 2.1, spiral: 1.28, descent: 1.55, flutter: 0.82, stagger: 0.7 },
    },
    stillLake: {
      about: 'Three broad petals drift down a narrow column over slow, wide ripples.',
      params: { count: 3, size: 0.45, spiral: 0.7, turns: 0.8, descent: 2.2, flutter: 0.22, ripple: 0.88, stagger: 0.7 },
    },
    golden: {
      about: 'Amber petals whirl quickly down onto dark water, catching warm light.',
      colors: ['#ffe08a', '#9c5f18', '#f0a83a', '#fff6d0'],
      params: { count: 7, size: 0.31, turns: 1.85, flutter: 0.72, descent: 1.7 },
    },
  },
  build(fx) { spiralFall(fx, false); },
  reduced(fx) { spiralFall(fx, true); },
});
