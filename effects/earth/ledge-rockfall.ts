import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { rockShelf } from '../../shapes/ledge-rockfall.ts';

type Param = 'count' | 'radius' | 'sway' | 'span' | 'fallSpeed' | 'cloud' | 'spread' | 'dust';
type Particle = {
  x: number; y: number; vx: number; vy: number; r: number; angle: number;
  birth: number; life: number; struck: boolean; grit: boolean;
};

function rockfall(fx: Fx<Param>, calm: boolean) {
  const p = fx.p;
  const shelves = [{ side: -1, y: 0.34 }, { side: 1, y: -0.86 }];
  const g = 15 * p.fallSpeed;
  const k = Math.sqrt(fx.intensity);
  const quiet = calm ? 0.36 : 1;
  const end = fx.duration;
  const taper = keys([0, 0], [0.08, 1], [0.74, 1], [0.93, 0]);
  for (const { side, y } of shelves) {
    fx.shape(rockShelf, {
      name: 'ledges', dur: end, pos: [side, y - 0.22],
      size: [u => p.span * taper(u), u => 0.35 * taper(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { side: -side },
    });
  }

  // Both simulations start with the same stones. This keeps the collision points
  // in sync while letting a game tint or switch off the clouds independently.
  const count = Math.round(p.count * k);
  const starts: Particle[] = Array.from({ length: count }, (_, i) => {
    const { side, y } = shelves[i % 2]!;
    const r = p.radius * fx.rand.range(0.8, 1.21) * Math.sqrt(k);
    const birth = 0.025 + 0.68 * i / count;
    const height = (1.72 - y) * quiet;
    const flight = Math.sqrt(2 * height / g);
    if (i < 2) {
      fx.sound(i === 0 ? 'heavy' : 'hit', { at: birth + flight, pitch: 0.83 + i * 0.18, volume: 0.55 });
      fx.feel({ at: birth + flight, shake: 0.1 * k });
    }
    return {
      x: side * (0.94 + fx.rand.range(-0.34, 0.34)), y: y + r + height,
      vx: 0, vy: 0, r, angle: fx.rand.angle(), birth,
      life: flight + 0.54, struck: false, grit: false,
    };
  });

  // Loose scree breaks away across the lip. End its free flight at shelf
  // height; the stepped stones below own the contacts and their dust.
  for (const { side, y } of shelves) {
    const height = (1.72 - y) * quiet;
    const flight = Math.sqrt(2 * height / g);
    const x = side * 0.94, top = y + height;
    const chip = p.radius * Math.sqrt(k);
    fx.sprites({
      name: 'stones', sprite: 'shard', at: starts[side < 0 ? 0 : 1]?.birth ?? 0.025,
      count: Math.round(count * 2.5), emit: 0.68 * Math.max(0, 1 - 2 / count),
      from: { shape: 'disc', at: [x, top], r: p.span * 0.16 },
      flight: { from3d: { shape: 'sphere', at: [x, top, side * p.span * 0.26], r: p.span * 0.32 }, dragZ: 0.6 },
      life: [flight * 0.83, flight], gravity: g, speed: [0.24 * quiet, (0.68 + p.sway) * quiet],
      size: [chip * 0.24, chip * 0.54], sizeOver: keys([0, 0], [0.14, 1], [0.76, 1], [1, 0]),
      spin: [-7 * quiet, 7 * quiet], color: ['secondary', 'primary', 'accent'], glow: 0,
    });
  }

  for (const dust of [true, false]) {
    fx.sim({
      name: dust ? 'dust' : 'stones',
      init: () => ({ rocks: starts.map(s => ({ ...s })), cloud: [] as Particle[] }),
      step({ rocks, cloud }, dt, t, rng, io) {
        function move(s: Particle, gravity: number) {
          s.vx += io.wind * dt;
          s.vy -= gravity * io.gravity * dt;
          s.x += s.vx * dt;
          const prev = s.y;
          s.y += s.vy * dt;
          if (io.floor && prev >= io.floor.y && s.y < io.floor.y) {
            s.y = io.floor.y;
            s.vy *= -io.floor.bounce;
            s.vx *= 1 - io.floor.friction;
          }
        }
        for (const s of cloud) {
          if (t - s.birth < s.life) move(s, s.grit ? 9 : 2.4);
        }
        rocks.forEach((s, i) => {
          if (i >= Math.round(rocks.length * io.density)) return;
          const age = t - s.birth;
          if (age < 0 || age >= s.life) return;
          const { side, y } = shelves[i % 2]!;
          if (!s.struck) s.x += side * p.sway * quiet * 13 * Math.cos(age * 13) * dt;
          const above = s.y >= y + s.r;
          move(s, g);
          if (dust && !s.struck && age > 0.08 && rng.next() < p.sway * io.density * quiet) {
            cloud.push({
              x: s.x, y: s.y, vx: rng.range(-0.3, 0.3), vy: s.vy * 0.32,
              r: p.cloud * 0.4, angle: rng.angle(), birth: t, life: 0.29, struck: true, grit: false,
            });
          }
          s.angle += side * quiet * dt * (s.struck ? 7 : 3.5);
          if (!above || s.y > y + s.r || Math.abs(s.x - side) > 0.91 * p.span) return;
          if (s.struck) {
            s.y = y + s.r;
            s.vy *= -0.23;
            return;
          }
          s.struck = true;
          s.y = y + s.r;
          s.vy = Math.abs(s.vy) * 0.35;
          s.vx -= side * 1.78 * quiet;
          if (!dust) return;
          for (let j = 0; j < Math.round(p.dust * io.density * k); j++) {
            const grit = j % 3 === 2;
            const speed = p.spread * quiet * (grit ? 1.55 : 1);
            cloud.push({
              x: s.x, y, birth: t, life: rng.range(0.32, 0.61), struck: true, grit,
              vx: (j % 2 ? 1 : -1) * speed * rng.range(0.35, 1.48),
              vy: rng.range(0.38, 1.34) * speed,
              r: p.cloud * rng.range(0.55, 1.1) * (grit ? 0.24 : 1), angle: rng.angle(),
            });
          }
        });
      },
      draw({ rocks, cloud }, pen, t, io) {
        const finish = Math.min(1, (end - t - 0.09) / 0.32);
        if (finish <= 0) return;
        const n = dust ? cloud.length : Math.round(rocks.length * io.density);
        (dust ? cloud : rocks).forEach((s, i) => {
          if (i >= n) return;
          const u = (t - s.birth) / s.life;
          if (u <= 0 || u >= 1) return;
          const { x, y, angle: rot } = s;
          if (dust) {
            const size = s.r * finish * Math.min(1, 0.4 + 3 * u, (1 - u) * 1.8) * (fx.look.solid ? 1 : 1.72);
            pen.mark({ x, y, size, rot, sprite: s.grit ? 'shard' : 'puff',
              color: s.grit ? 'primary' : i % 2 ? 'accent' : 'core',
              alpha: fx.look.solid ? 1 : 1 - u * u, glow: 0.12 });
            if (!fx.look.solid && !s.grit) {
              pen.mark({ x, y, size: size * 0.43, sprite: 'disc', color: 'accent', alpha: 0.69 * (1 - u) });
            }
          } else {
            const size = s.r * finish * Math.min(1, u * 10, (1 - u) * 4) * (fx.look.solid ? 1 : 1.48);
            const dx = Math.cos(rot) * size, dy = Math.sin(rot) * size;
            pen.mark({ x, y, size, rot, sprite: 'square', color: 'secondary', aspect: 0.83, glow: 0 });
            pen.mark({ x: x + dx * 0.19, y: y + dy * 0.19, size: size * 0.86, rot: rot + 0.26,
              sprite: 'square', color: 'primary', aspect: 0.72, glow: 0 });
            pen.mark({ x: x + dx * 0.51, y: y + dy * 0.51, size: size * 0.48, rot,
              sprite: 'triangle', color: 'accent' });
          }
        });
      },
    });
  }
}

export default defineEffect({
  id: 'earth.ledge-rockfall',
  title: 'Rockfall on dusty ledges',
  category: 'earth',
  use: 'Place between two cliff shelves as stones break loose and kick up dust on each ledge.',
  find: {
    en: ['falling stones puffing dust ledges', 'dusty cliff rockfall', 'rocks bouncing off shelves'],
    zh: ['落石扬尘', '悬崖落石', '岩石撞击岩壁'],
  },
  events: ['break.stone'],
  kind: 'debris',
  objects: ['ledges'],
  timing: 'once',
  duration: 2.12,
  extent: 2.55,
  extentMax: 3.6,
  params: {
    count: { default: 6, min: 3, max: 10, about: 'Number of stones in the fall.' },
    radius: { default: 0.225, min: 0.13, max: 0.28, about: 'Radius of the tumbling stones.' },
    sway: { default: 0.09, min: 0, max: 0.32, about: 'Sideways oscillation before impact, 0 for none.' },
    span: { default: 1.05, min: 0.88, max: 1.35, about: 'Half length of each ledge.' },
    fallSpeed: { default: 1, min: 0.7, max: 1.35, about: 'Acceleration of the falling stones.' },
    cloud: { default: 0.22, min: 0.14, max: 0.33, about: 'Size of each puff of powdered rock.' },
    spread: { default: 1.12, min: 0.7, max: 1.55, about: 'Speed of dust thrown sideways at impact.' },
    dust: { default: 11, min: 6, max: 18, about: 'Puffs and chips per impact.' },
  },
  variants: {
    swaying: {
      about: 'Loose stones swing from side to side on their way down and scatter fine falling dust.',
      params: { sway: 0.32, fallSpeed: 0.7, dust: 17, cloud: 0.14, spread: 0.7 },
      colors: ['#cab49b', '#775846', '#f6ce89'],
    },
    scree: {
      about: 'A fast shower of small slate chips breaks over the ledges.',
      params: { count: 10, radius: 0.13, fallSpeed: 1.35, dust: 6 }, speed: 1.18,
      colors: ['#7994b1', '#38415c', '#c0d4e7'],
    },
    boulders: {
      about: 'Three heavy boulders throw broad clouds of ochre dust.',
      params: { count: 3, radius: 0.28, cloud: 0.32, spread: 1.5 }, speed: 0.83,
      colors: ['#ca6836', '#763535', '#ffb151'],
    },
  },
  build(fx) { rockfall(fx, false); },
  reduced(fx) { rockfall(fx, true); },
});
