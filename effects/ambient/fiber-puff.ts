import { defineEffect, fade, keys } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';

export default defineEffect({
  id: 'ambient.fiber-puff',
  title: 'Fine fibers puffing from an opening',
  category: 'ambient',
  use: 'Place at the mouth of a vent, torn seam or split cushion as a puff of air dislodges loose fibers.',
  find: {
    en: ['fine fibers puffing from opening', 'lint blown out of a vent', 'puff of loose fibres', 'stuffing escaping a seam', 'tuft of cotton in air'],
    zh: ['细纤维从孔口喷出', '通风口吹出绒毛', '棉絮飞散', '缝隙冒出毛絮'],
  },
  events: ['spawn', 'hit.light'],
  timing: 'once', duration: 1.45,
  extent: 1.65, center: [0, 0.83], extentMax: 2.65,
  kind: 'motes', objects: [],
  params: {
    radius: { default: 0.38, min: 0.22, max: 0.62, about: 'Half width of the opening and its emission area.' },
    count: { default: 32, min: 14, max: 50, about: 'Number of strands in the two breaths of air.' },
    speed: { default: 7.8, min: 5, max: 9.8, about: 'Launch speed of the leading tuft in units per second.' },
    spread: { default: 0.84, min: 0.32, max: 1.14, about: 'Half angle of the fiber fan in radians.' },
    length: { default: 0.46, min: 0.28, max: 0.64, about: 'Length of a loose fiber before it bends.' },
    curl: { default: 0.17, min: 0.04, max: 0.29, about: 'Depth of the kink as a fraction of the strand length.' },
    width: { default: 0.037, min: 0.024, max: 0.056, about: 'Thickness through the middle of a fiber.' },
    lint: { default: 21, min: 6, max: 40, about: 'Number of short flecks carried between the long strands.' },
  },
  variants: {
    down: { about: 'Short cream down drifts in a broad fan from a split cushion.',
      params: { length: 0.29, count: 46, spread: 1.1, speed: 6, width: 0.05 }, speed: 0.78,
      colors: ['#f4dfb4', '#c08567', '#fff8df'] },
    creamPuff: { about: 'Tiny soft cream puffs break off a whipped dollop and drift apart.',
      params: { radius: 0.26, count: 26, speed: 8, spread: 1.1, length: 0.28, curl: 0.04, width: 0.056, lint: 20 },
      scale: 0.45, edge: 1, particleSize: 2.2, glow: 1.3,
      colors: ['#fff8ec', '#f6dfb8', '#fffdf7'] },
    silk: { about: 'A narrow jet of long, nearly straight filaments shoots from a nozzle.',
      params: { radius: 0.22, speed: 9.5, spread: 0.34, length: 0.62, curl: 0.06, lint: 8 },
      colors: ['#a7d9ff', '#7584dc', '#eedbff'] },
    frayed: { about: 'A few thick, kinked threads shake free of a ragged tear.',
      params: { count: 15, width: 0.055, curl: 0.28, length: 0.57, lint: 12, radius: 0.55 },
      colors: ['#f47854', '#ad436b', '#ffca71'] },
  },
  build(fx) {
    const { radius, count, speed, spread, length, curl, width, lint } = fx.p as
      Record<'radius' | 'count' | 'speed' | 'spread' | 'length' | 'curl' | 'width' | 'lint', number>;
    const scale = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const motion = calm ? 0.54 : 1;
    const soft = fx.look.edge > 0.2;
    const mouth = radius * scale;
    const thrust = speed * motion * scale;
    const lean = fx.rand.range(-0.13, 0.13);
    const open = keys([0, 0.4], [0.1, 1.08], [0.2, 1], [0.6, 1], [1, 0]);
    const rx = (u: number) => mouth * 1.7 * open(u);
    const ry = (u: number) => rx(u) * 0.31;
    fx.shape(disc, { name: 'opening', dur: 0.96, size: [rx, ry],
      color: 'secondary', color2: fx.recoloured('opening') ? 'secondary' : 'dark',
      p: { radius: 0.59, hole: -0.1, bloom: 0 } });
    fx.shape(ring, { name: 'opening', dur: 0.96, size: [rx, ry],
      color: 'primary', color2: 'accent', p: { radius: 0.55, width: 0.11, bloom: 0 } });

    // A leading tuft splits the air. A slower second tuft unrolls in its wake.
    const palette = ['primary', 'accent', 'secondary', 'primary', 'core', 'accent'] as const;
    const gauge = width * scale * (soft ? 1.28 : fx.look.theme.pixel ? 0.77 : 0.8);
    for (const wake of [false, true]) {
      const total = Math.ceil(count * fx.intensity * (wake ? 0.38 : 0.62));
      fx.sim({
        name: wake ? 'tufts' : 'fibers',
        init(rng) {
          return Array.from({ length: total }, (_, i) => {
            const lane = rng.range(-1, 1);
            const direction = wake ? lane * spread * 0.58 - lean : lane * spread + lean;
            const launch = thrust * rng.range(0.74, 1.07) * (wake ? 0.71 : 1);
            return {
              x: mouth * (lane * 0.38 + rng.range(-0.18, 0.18)), y: 0,
              vx: launch * Math.sin(direction), vy: launch * Math.cos(direction),
              birth: (wake ? 0.15 : 0.01) + 0.13 * (i % 5 + rng.next()) / 5, life: rng.range(0.77, 1.13),
              direction, phase: rng.angle(), roll: rng.range(-3.2, 3.2), bend: rng.sign() * curl,
              span: length * scale * rng.range(0.68, 1.2) * (wake ? 0.73 : 1),
              gauge: gauge * rng.range(0.74, 1.18), color: palette[i % palette.length]!,
            };
          });
        },
        step(strands, dt, t, _rng, io) {
          const n = Math.round(strands.length * io.density);
          strands.forEach((f, i) => {
            const age = t - f.birth;
            if (i >= n || age < 0 || age >= f.life) return;
            const swirl = Math.sin(f.phase + 7 * age) * 2.3 * motion * scale;
            f.vx += (swirl + io.wind - 4.6 * f.vx) * dt;
            f.vy -= (4.25 * f.vy + 2.6 * scale * motion * io.gravity) * dt;
            f.x += f.vx * dt;
            f.y += f.vy * dt;
            if (io.floor && f.y < io.floor.y) {
              f.y = io.floor.y;
              f.vy = Math.abs(f.vy) * io.floor.bounce;
              f.vx *= 1 - io.floor.friction;
            }
          });
        },
        draw(strands, pen, t, io) {
          const n = Math.round(strands.length * io.density);
          strands.forEach((f, i) => {
            const u = (t - f.birth) / f.life;
            if (i >= n || u <= 0 || u >= 1) return;
            const envelope = Math.min(1, u * 10, (1 - u) * 3.2);
            const turn = Math.PI / 2 - f.direction + motion * (f.roll * u + 0.4 * Math.sin(f.phase + 5 * u));
            const dx = Math.cos(turn), dy = Math.sin(turn);
            const span = f.span * envelope;
            const kink = f.bend * (0.65 + 0.35 * Math.sin(f.phase + motion * 6 * u));
            // Follow the tangent of a waved thread, tapering both torn ends.
            const segments = wake ? 5 : 7;
            for (let j = 0; j < segments; j++) {
              const s = (j + 0.5) / segments;
              const theta = s * 5 + f.phase;
              const bow = kink * Math.sin(theta);
              const slope = kink * 5 * Math.cos(theta);
              const size = f.gauge * envelope * (0.45 + 0.55 * Math.sin(Math.PI * s));
              const half = span * Math.sqrt(1 + slope * slope) * (soft ? 1.08 : 0.74) / segments;
              pen.mark({ sprite: 'disc', color: f.color, size, aspect: Math.max(1, half / size),
                x: f.x + span * ((s - 0.5) * dx - bow * dy), y: f.y + span * ((s - 0.5) * dy + bow * dx),
                rot: turn + Math.atan(slope), alpha: soft ? 0.9 * envelope : 1 });
            }
          });
        },
      });
    }
    fx.sprites({ name: 'lint', sprite: 'mote', count: lint * fx.intensity, at: 0.04, emit: 0.24,
      from: { shape: 'disc', r: mouth * 0.21 }, dir: Math.PI / 2 - lean, spread: spread * 2,
      speed: [thrust * 0.36, thrust * 0.94], gravity: 2.1 * motion * scale, drag: 4.7,
      size: soft ? [0.036 * scale, 0.062 * scale] : [0.016 * scale, 0.029 * scale],
      aspect: [1.8, 3.3], rot: [0, Math.PI], spin: [-4 * motion, 4 * motion],
      life: [0.52, 1.04], sizeOver: keys([0, 0.36], [0.18, 1], [0.68, 0.8], [1, 0]),
      alphaOver: fade(0.08, 0.68), color: ['accent', 'primary', 'secondary'] });
    fx.sound('whoosh', { at: 0.02, volume: 0.17, pitch: 1.55 });
  },
});
