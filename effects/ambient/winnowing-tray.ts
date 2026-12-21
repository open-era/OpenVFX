import { defineEffect } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { winnowingTray } from '../../shapes/winnowing-tray.ts';

const duration = 2.2;
const smooth = (x: number) => {
  const t = Math.max(0, Math.min(1, x));
  return t * t * (3 - 2 * t);
};
const envelope = (t: number) => smooth(t / 0.16) * smooth((2.12 - t) / 0.36);

export default defineEffect({
  id: 'ambient.winnowing-tray',
  title: 'Bouncing grain in a tilting wooden tray', category: 'ambient',
  use: 'Place at the centre of a winnowing tray when a harvest is tossed and caught twice.',
  find: {
    en: ['tilting wooden tray bouncing grains', 'winnowing wheat', 'rice kernels jumping in a pan', 'shake grain sieve', 'tossing seeds and chaff'],
    zh: ['木盘倾斜谷粒弹跳', '簸箕扬谷', '筛米', '抛起麦粒', '谷壳飞散'],
  },
  events: ['hit.light'], timing: 'once', duration, extent: 1.85, extentMax: 2.4, center: [0, 0.34],
  kind: 'grains', objects: ['tray', 'rim'],
  params: {
    width: { default: 1.63, min: 1.18, max: 2.05, about: 'Half span of the wooden tray.' },
    depth: { default: 0.72, min: 0.52, max: 0.94, about: 'Distance from the middle to the back rail.' },
    tilt: { default: 0.33, min: 0.14, max: 0.46, about: 'Angle in radians of the first tip.' },
    count: { default: 38, min: 14, max: 62, about: 'Number of kernels in the scoop.' },
    size: { default: 0.059, min: 0.039, max: 0.081, about: 'Typical half width of a grain.' },
    toss: { default: 5.55, min: 3.4, max: 6.55, about: 'Speed of the kernels leaving the pan.' },
    beat: { default: 0.71, min: 0.56, max: 0.84, about: 'Seconds between the two throws.' },
    bounce: { default: 0.4, min: 0.18, max: 0.58, about: 'Fraction of impact speed retained by the grain.' },
  },
  variants: {
    millet: { about: 'A broad sieve sifts a dense scattering of tiny millet seeds.', params: { width: 2, count: 61, size: 0.041, tilt: 0.2 }, colors: ['#e09642', '#723b24', '#ffe48a'] },
    beans: { about: 'Heavy beans make short, slow hops in a small deep tray.', params: { width: 1.22, depth: 0.9, count: 16, size: 0.081, toss: 3.65, beat: 0.82 }, speed: 0.84 },
    highToss: { about: 'A steep double flick throws the grain high and scatters the husks.', params: { toss: 6.5, tilt: 0.45, beat: 0.6, bounce: 0.53 }, speed: 1.2 },
    gust: { about: 'A steady crosswind blows the chaff away in a long stream while the heavier grain drops back into the tray.', wind: 2.5, params: { width: 1.58, count: 42, toss: 5.95 }, parts: { husks: { colors: '#fff0b8', size: 1.65, rotation: -0.36, offset: [0.26, 0.06], density: 1.45, speed: 0.88 }, kernels: { colors: '#e2a23c' }, tray: { colors: '#7a4a28' }, rim: { colors: '#9a6236' } } },
  },
  build(fx) {
    const { width, depth, tilt, count, size, toss, beat, bounce } = fx.p as Record<'width' | 'depth' | 'tilt' | 'count' | 'size' | 'toss' | 'beat' | 'bounce', number>;
    const calm = fx.reduced ? 0.38 : 1;
    const phase = fx.rand.angle();
    const first = 0.28;
    const second = first + beat;
    const slope = (t: number) => tilt * calm * (smooth(t / first) - 1.88 * smooth((t - first) / beat)
      + 1.06 * smooth((t - second) / 0.49) - 0.18 * smooth((t - second - 0.49) / 0.23));
    const flick = (dt: number) => Math.exp(-75 * dt * dt);
    const heave = (t: number) => calm * 0.15 * (flick(t - first) + 0.85 * flick(t - second));
    const scale = (u: number) => envelope(u * duration);
    const wood = (rail: number) => fx.shape(winnowingTray, {
      name: rail ? 'rim' : 'tray', dur: duration, rot: u => slope(u * duration),
      pos: u => [0, heave(u * duration) * scale(u)], size: [u => width * scale(u), u => depth * 0.72 * scale(u)],
      color: 'primary', color2: 'secondary', color3: 'accent', p: { rail, phase },
    });
    fx.shape(disc, { name: 'shadow', space: 'ground', dur: duration,
      pos: u => [0, -0.57 * scale(u)], size: [u => width * scale(u), u => 0.3 * depth * scale(u)],
      color: 'dark', color2: 'dark', alpha: 0.38, p: { radius: 0.92, hole: -0.1, bloom: 0 } });
    wood(0);

    // Simulate in the frame of the rocking bed. z spans the grain pile, h is clearance above the wood.
    const n = Math.round(count * fx.intensity);
    const seeds = Array.from({ length: n }, (_, i) => ({
      x: fx.rand.range(-0.69, 0.69) * width, z: fx.rand.range(-0.58, 0.58) * depth,
      h: 0, vx: 0, vz: 0, vy: 0, spin: fx.rand.range(-12, 12), rot: fx.rand.angle(),
      radius: size * fx.rand.range(0.74, 1.22), power: fx.rand.range(0.59, 1.12),
      delay: fx.rand.range(0, 0.074), throws: 0, index: i,
    }));
    fx.sim({
      name: 'kernels', init: () => seeds.map(seed => ({ ...seed })),
      step(grains, dt, t, rng, io) {
        const a = slope(t);
        for (const g of grains) {
          if (g.throws < 2 && t >= (g.throws ? second : first) + g.delay) {
            const side = g.throws ? 1 : -1;
            g.vy = toss * g.power * (g.throws ? 0.84 : 1) * calm;
            g.vx = (side * tilt * 3.1 + rng.range(-0.78, 0.78)) * calm;
            g.vz = rng.range(-0.8, 0.8) * calm;
            g.throws++;
          }
          g.vy -= 15 * io.gravity * dt;
          g.vx += (io.wind - 6 * io.gravity * Math.sin(a)) * dt;
          g.x += g.vx * dt;
          g.z += g.vz * dt;
          g.h += g.vy * dt;
          const floor = io.floor;
          const ground = floor ? floor.y - heave(t) - g.x * Math.sin(a) + 0.42 * g.z : 0;
          if (g.h <= Math.max(0, ground)) {
            const external = floor && ground > 0;
            g.h = Math.max(0, ground);
            g.vy = Math.abs(g.vy) * (external ? floor.bounce : bounce);
            if (g.vy < 0.38) g.vy = 0;
            g.vx *= external ? 1 - floor.friction : 0.83;
            g.vz *= 0.77;
          }
          if (Math.abs(g.x) > width * 0.76) {
            g.x = Math.sign(g.x) * width * 0.76;
            g.vx *= -0.54;
          }
          if (Math.abs(g.z) > depth * 0.62) {
            g.z = Math.sign(g.z) * depth * 0.62;
            g.vz *= -0.5;
          }
          g.rot += dt * (g.h > 0.01 ? g.spin * calm : g.vx * 4);
        }
      },
      draw(grains, pen, t, io) {
        const k = envelope(t);
        if (!k) return;
        const a = slope(t), c = Math.cos(a), s = Math.sin(a);
        const visible = Math.min(grains.length, Math.round(n * io.density));
        for (let i = 0; i < visible; i++) {
          const g = grains[i]!;
          const bed = g.radius - g.z * 0.42;
          const x = (g.x * c - bed * s) * k;
          const y = (heave(t) + g.x * s + bed * c + g.h) * k;
          const r = g.radius * k;
          // Most of the bed depth is foreshortened into y; keep a shallow relief for the grain faces.
          const z = g.z * k * 0.035;
          pen.mark({ sprite: 'disc', x, y, z, size: r, aspect: 1.72, rot: g.rot,
            color: g.index % 3 ? 'accent' : 'core' });
          pen.mark({ sprite: 'disc', x: x + r * 0.26 * Math.cos(g.rot), y: y + r * 0.26 * Math.sin(g.rot),
            z, size: r * 0.17, aspect: 4.5, rot: g.rot, color: 'secondary' });
        }
      },
    });
    for (const at of [first, second]) {
      fx.field({ name: 'husks', at, emit: 0.08, count: Math.ceil(n * 0.34), sprite: 'petal',
        from3d: { shape: 'box', at: [0, 0.17, 0], w: width * 0.76, h: 0.13, d: depth },
        dir: Math.PI / 2 + (at === first ? tilt : -tilt), spread: 0.94, tilt: 0.16,
        speed: [0.83 * toss * calm, 1.27 * toss * calm], drag: 2.5, gravity: 8, life: [0.32, 0.63],
        size: [size * 0.45, size * 0.74], sizeOver: u => 1 - smooth((u - 0.49) * 2),
        spin: [-9, 9], aspect: 1.8, color: ['accent', 'core', 'primary'] });
      fx.sound('hit', { at, volume: 0.23, pitch: at === first ? 1.4 : 1.65 });
    }
    wood(1);
  },
});
