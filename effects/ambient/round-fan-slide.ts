import { defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc } from '../../shapes/basic.ts';
import { roundHandFan } from '../../shapes/round-hand-fan.ts';

type Params = 'count' | 'radius' | 'travel' | 'spread' | 'splay' | 'brake' | 'flower' | 'grip';
const clamp = (n: number) => Math.min(1, Math.max(0, n));

function fanPlay(calm: boolean) {
  return function build(fx: Fx<Params>) {
    const { count, radius, travel, spread, splay, brake, flower, grip } = fx.p as Record<Params, number>;
    const k = Math.sqrt(fx.intensity);
    const rk = radius * k;
    const n = Math.max(3, Math.round(count * Math.pow(fx.intensity, 0.28)));
    const distance = travel * (calm ? 0.19 : 1) * k;
    const advance = (u: number) => ease.out(clamp((u - 0.04) / brake));
    const slide = (u: number) => distance * (advance(u) - 0.61);
    const open = (u: number) => ease.smooth(clamp(u / 0.14));
    const close = (u: number) => 1 - ease.smooth(clamp((u - 0.68) / 0.28));
    const drift = fx.rand.range(-0.13, 0.13);
    // Keep the fan pile centred on its original play point (no y lift); the tabletop surface sits below the handles.
    const stand = rk * 2.364 + 0.085 * k;
    const floorY = 0.05 * k;
    const tableY = floorY - stand;
    // How far the outside fans have slipped open at the middle of the pile, for the contact shadow.
    const loosenMid = (u: number) => calm ? 1 : 0.47 + 0.53 * ease.outBack(clamp((u - 0.045) / brake));
    const stoppedAt = fx.duration * (brake + 0.04);
    const tail = Math.max(0.12, fx.duration - stoppedAt);

    // 1. Contact shadow on the tabletop beneath the handles, sliding with the pile and widening as the fans splay open.
    fx.shape(disc, {
      name: 'shadow', facing: 'floor', pos: u => [slide(u), tableY, 0],
      size: [u => rk * (1.08 + 0.64 * spread * loosenMid(u)) * open(u) * close(u),
        u => rk * 0.5 * open(u) * close(u)],
      color: 'secondary', color2: 'secondary', alpha: 0.3, glow: 0,
      p: { radius: 0.84, hole: -0.1, bloom: 0.25 },
    });

    // 2. The three scuffs lengthen behind the load across the tabletop, then their tails catch up at the stop.
    for (let i = 0; i < 3; i++) {
      const length = distance * fx.rand.range(0.45, 0.68);
      const lane = rk * (0.52 - i * 0.46 + fx.rand.range(-0.08, 0.08));
      const start = 0.034 * i;
      const age = (u: number) => start + brake * u;
      fx.ribbon({
        name: 'skid', at: start * fx.duration, dur: brake * fx.duration, color: i === 1 ? 'accent' : 'secondary',
        path: (s, u) => {
          const zLane = lane + drift * k * (advance(age(u)) - 0.5) + 0.024 * k * s;
          return [slide(age(u)) - (1 - s) * length * Math.sin(Math.PI * u) - (radius + 0.37 * spread) * k * open(age(u)),
            tableY + 0.25 * zLane, -zLane];
        },
        width: u => 0.079 * k * Math.sin(Math.PI * u) ** 2,
        taper: s => Math.sin(Math.PI * s) ** 0.5, glow: 0.12,
      });
    }

    // 3. Lay out the outer fans first, alternating sides until the last one covers the seam.
    for (let i = 0; i < n; i++) {
      const depth = i / (n - 1);
      const rank = i % 2 === 0 ? Math.floor(i / 2) : n - 1 - Math.floor(i / 2);
      const side = 2 * rank / (n - 1) - 1;
      const tilt = fx.rand.range(-0.12, 0.12);
      const y = (0.34 - depth * 0.66 + side * 0.23 + fx.rand.range(-0.09, 0.09)) * radius * k;
      const size = radius * k * fx.rand.range(0.95, 1.045) / 0.6;
      const slip = (u: number) => clamp((u - 0.09 * depth) / brake);
      const skid = (u: number) => calm ? 0 : Math.sin(Math.PI * slip(u));
      const loosen = (u: number) => calm ? 1 : 0.47 + 0.53 * ease.outBack(slip(u));
      const top = i === n - 1;
      fx.shape(roundHandFan, {
        name: top ? 'topFan' : i % 2 === 0 ? 'leftFans' : 'rightFans',
        pos: u => [slide(u) + k * (side * spread * loosen(u) * close(u) - 0.23 * depth * skid(u)),
          y * close(u) + drift * k * (advance(u) - 0.5)],
        rot: u => tilt + side * splay * loosen(u) + (0.17 + depth * 0.21) * skid(u),
        size: u => size * open(u) * close(u),
        color: top ? 'primary' : i % 2 === 0 ? 'accent' : 'secondary',
        color2: top || i % 2 === 0 ? 'secondary' : 'primary', color3: top ? 'core' : i % 2 === 0 ? 'primary' : 'accent',
        p: { ribs: 12, turn: fx.rand.angle(), bloomSize: flower, grip }, glow: 0,
      });
    }

    // 4. Paper dust kicked off the tabletop along the skid trail, drifting in a shallow 3D box across the pile's depth.
    const trailAt = fx.duration * 0.06;
    const trailEmit = brake * fx.duration * 0.88;
    const trailTail = Math.max(0.12, fx.duration - trailAt - trailEmit);
    fx.field({
      name: 'dust', sprite: 'mote',
      count: Math.max(2, Math.round((8 + count * 0.6) * fx.intensity * (calm ? 0.3 : 1))),
      at: trailAt, emit: trailEmit, life: [0.5 * trailTail, 0.95 * trailTail],
      from3d: { shape: 'box', at: [-0.11 * distance, tableY + 0.02 * k, 0], w: distance * 0.95, h: 0.05 * k, d: rk * 1.2 },
      dir: Math.PI / 2, spread: 1.15, tilt: 0.22, speed: [0.16 * k, 0.62 * k],
      gravity: 0.55 * k, drag: 1.45, dragZ: 1.2,
      size: [0.05 * k, 0.095 * k], sizeOver: keys([0, 0.35], [0.18, 1], [0.8, 0.85], [1, 0]),
      alphaOver: keys([0, 0], [0.14, 1], [0.72, 0.72], [1, 0]),
      color: ['core', 'secondary', 'primary'], glow: calm ? 0.2 : 0.38,
      flow: { strength: 0.05 * k, scale: 0.5, scroll: 0.8, z: 0.08 * k },
    });

    // 5. A puff of dust where the pile stops and slips open, spread across the tabletop depth.
    fx.field({
      name: 'dust', sprite: 'mote',
      count: Math.max(2, Math.round((6 + count * 0.6) * fx.intensity * (calm ? 0.3 : 1))),
      at: stoppedAt, emit: 0.12 * tail, life: [0.45 * tail, 0.85 * tail],
      from3d: { shape: 'box', at: [0.39 * distance, tableY + 0.04 * k, 0], w: (spread + 0.75) * k, h: 0.12 * rk, d: rk * 1.3 },
      dir: Math.PI / 2, spread: 1.5, tilt: 0.26, speed: [0.25 * k, 0.95 * k],
      gravity: 0.7 * k, drag: 1.7, dragZ: 1.25,
      size: [0.055 * k, 0.11 * k], sizeOver: keys([0, 0.4], [0.16, 1], [0.78, 0.86], [1, 0]),
      alphaOver: keys([0, 0], [0.12, 1], [0.7, 0.7], [1, 0]),
      color: ['core', 'accent', 'primary'], glow: calm ? 0.22 : 0.42,
      flow: { strength: 0.08 * k, scale: 0.5, scroll: 1, z: 0.12 * k },
    });

    // 6. Tiny torn paper flecks flung out as the fans slip apart, tumbling in 3D and falling back toward the tabletop.
    fx.field({
      name: 'flecks', sprite: 'shard',
      count: Math.max(2, Math.round((4 + count * 0.45) * fx.intensity * (calm ? 0.35 : 1))),
      at: stoppedAt, emit: 0.1 * tail, life: [0.45 * tail, 0.85 * tail],
      from3d: { shape: 'box', at: [0.39 * distance, tableY + 0.24 * rk, 0], w: (spread + 0.65) * k, h: 0.22 * rk, d: rk * 1.05 },
      dir: Math.PI / 2, spread: 2.1, tilt: 0.3, speed: [0.45 * k, 1.25 * k],
      gravity: 2 * k, drag: 0.85, dragZ: 0.8,
      size: [0.045 * k, 0.082 * k], aspect: [1.5, 2.4], rot: [0, Math.PI * 2],
      spin: [-7 * (calm ? 0.2 : 1), 7 * (calm ? 0.2 : 1)],
      sizeOver: keys([0, 0], [0.08, 1], [0.78, 0.92], [1, 0]),
      alphaOver: keys([0, 0], [0.06, 1], [0.7, 0.85], [1, 0]),
      color: ['core', 'primary', 'accent'], glow: 0.12,
    });

    // 7. A few solid paper scraps tumbling off the splayed pile in real 3D, settling toward the tabletop.
    fx.mesh({
      name: 'flecks', geometry: 'shards',
      count: Math.max(2, Math.round((3 + count * 0.4) * fx.intensity * (calm ? 0.35 : 1))),
      at: stoppedAt, dur: tail,
      pos: [0.39 * distance, -floorY, 0.2 * rk - stand],
      size: u => 0.14 * rk * (1 - ease.smooth(clamp((u - 0.72) / 0.26))),
      speed: 0.85 * rk, lift: 2.1 * rk, gravity: 3.6 * rk, drag: 1.1, spin: 9, variation: 0.5,
      color: 'core', color2: 'primary', color3: 'accent', rim: 0.5, emissive: 0.08,
      fallback: 'none',
    });
    fx.sound('hit', { at: fx.duration * (brake + 0.04), volume: 0.24, pitch: 1.45 });
  };
}

export default defineEffect({
  id: 'ambient.round-fan-slide',
  title: 'Sliding pile of round fans',
  category: 'ambient',
  use: 'Place across a tabletop where a pile of round hand fans skids to the right and slips open as it stops.',
  find: {
    en: ['sliding pile of round fans', 'stack of paper hand fans', 'uchiwa sliding apart', 'round silk fans skidding', 'festival fan pile'],
    zh: ['一摞团扇滑动', '团扇滑开', '圆扇堆', '花纹纸扇', '蒲扇滑行'],
  },
  events: ['hit.light'],
  kind: 'debris', objects: ['leftFans', 'rightFans', 'topFan'],
  timing: 'once', duration: 1.35, extent: 2.35, extentMax: 3.2,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of round fans in the pile.' },
    radius: { default: 0.63, min: 0.48, max: 0.8, about: 'Radius of the paper face in scene units.' },
    travel: { default: 1.8, min: 1, max: 2.6, about: 'Distance the stack slides along the table.' },
    spread: { default: 0.65, min: 0.38, max: 0.9, about: 'How far the outside fans slip sideways from the middle.' },
    splay: { default: 0.62, min: 0.24, max: 1, about: 'Final angle of the outer handles in radians.' },
    brake: { default: 0.46, min: 0.31, max: 0.58, about: 'Fraction of the play spent sliding to a stop.' },
    flower: { default: 0.22, min: 0.13, max: 0.32, about: 'Size of the blossom printed on each fan.' },
    grip: { default: 0.55, min: 0.39, max: 0.64, about: 'Length of the lacquered handle below the leaf.' },
  },
  variants: {
    festival: { about: 'A wide spill of scarlet and gold fans with bold blossoms for a festival stall.',
      colors: ['#d83449', '#50223c', '#ffba47', '#fff1c9'], params: { count: 7, spread: 0.89, splay: 0.96, flower: 0.31 } },
    trio: { about: 'Three long-handled fans slide a short way and settle gently together.',
      params: { count: 3, travel: 1.1, grip: 0.63, brake: 0.57, spread: 0.54 }, speed: 0.84 },
    quickDeal: { about: 'Small indigo fans shoot across the counter in a tight bundle.',
      colors: ['#88dada', '#24375b', '#706dc3', '#fff3c9'], params: { radius: 0.49, travel: 2.5, spread: 0.4, splay: 0.26, brake: 0.34 }, speed: 1.22 },
  },
  build: fanPlay(false), reduced: fanPlay(true),
});
