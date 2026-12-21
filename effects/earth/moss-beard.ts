import { defineEffect, keys } from '../../core/index.ts';

const reveal = keys([0, 0], [0.07, 1.03], [0.12, 1], [0.72, 1], [0.81, 0.92], [0.93, 0]);
const roots = keys([0.055, 0], [0.12, 1], [0.71, 1], [0.81, 0]);
const chip = keys([0, 0.45], [0.13, 1], [0.72, 1], [1, 0]);

export default defineEffect({
  id: 'earth.moss-beard', category: 'earth', title: 'Pebbles falling from a mossy beard',
  use: 'Place at the ground below a forest elder when a shake of the chin dislodges little stones.',
  find: {
    en: ['pebbles falling from mossy beard', 'tree spirit shedding gravel', 'stones dropping from whiskers', 'moss beard shake'],
    zh: ['苔藓胡须掉落石子', '树精抖胡子', '胡须落石', '长满青苔的胡子'],
  },
  events: ['hit.light'], timing: 'once', duration: 2.25, center: [0, 1.42], extent: 1.66, extentMax: 1.96,
  kind: 'debris', objects: ['beard', 'whiskers', 'moss'],
  params: {
    width: { default: 0.91, min: 0.68, max: 1.17, about: 'Half width of the jaw and whiskers.' },
    length: { default: 1.22, min: 0.94, max: 1.45, about: 'Length of the centre locks below the lip.' },
    tuft: { default: 1, min: 0.65, max: 1.36, about: 'Fullness of the cushions of moss.' },
    shake: { default: 0.11, min: 0.04, max: 0.19, about: 'Sideways tug on the roots before each spill.' },
    count: { default: 13, min: 6, max: 21, about: 'Number of pebbles loosened over three shakes.' },
    radius: { default: 0.108, min: 0.072, max: 0.15, about: 'Typical radius of the larger pebbles.' },
    scatter: { default: 0.63, min: 0.24, max: 1.06, about: 'Speed at which stones separate sideways.' },
    gravity: { default: 7.8, min: 6.1, max: 10.5, about: 'Acceleration of the falling stones.' },
  },
  variants: {
    lichen: { about: 'A broad, leafy chin sheds a thin rain of fine grit.', colors: ['#85b73c', '#234a35', '#d8e977', '#fff4b6'],
      params: { tuft: 1.36, width: 1.1, radius: 0.075, count: 19 }, parts: { pebbles: { colors: ['#a7a589', '#565347', '#ede6d4'] } } },
    boulders: { about: 'A long heavy beard gives up a few large rocks in a hard shake.',
      params: { count: 7, length: 1.42, radius: 0.15, shake: 0.18, gravity: 10 }, speed: 0.88 },
    stubble: { about: 'Short bristles flick a wide spray of gravel for a quick shrug.',
      params: { length: 0.94, width: 0.74, tuft: 0.72, scatter: 1.02, count: 17 }, speed: 1.25 },
  },
  build(fx) {
    const { width, length, tuft, shake, count, radius, scatter, gravity } = fx.p as
      Record<'width' | 'length' | 'tuft' | 'shake' | 'count' | 'radius' | 'scatter' | 'gravity', number>;
    const { duration, rand } = fx;
    const tug = shake * (fx.reduced ? 0.25 : 1);
    const phase = rand.range(-0.025, 0.025);
    const beats = [0.25 + phase, 0.72 - phase, 1.15 + phase];
    const pull = (t: number) => {
      let offset = 0;
      for (let b = 0; b < beats.length; b++) {
        const a = (t - beats[b]!) * 17;
        offset += (b === 1 ? -1 : 1) * tug * Math.cos(a) * Math.exp(-a * a * 0.32);
      }
      return offset;
    };
    // The outer locks curve behind the cheek. Their tips follow the displacement
    // of the jaw through three successively softer spring joints.
    const locks = Array.from({ length: 11 }, (_, i) => {
      const side = (i % 2 === 0 ? 1 : -1) * (1 - Math.floor(i / 2) / 5);
      const edge = Math.abs(side);
      return { side, edge, x: side * width * 0.89, z: 0.24 - 0.56 * edge ** 2,
        reach: length * (1 - 0.47 * edge ** 1.6) * rand.range(0.91, 1.06),
        curl: rand.range(-0.065, 0.065), cushion: rand.range(0.22, 0.7), r: rand.range(0.92, 1.07) };
    });
    // A bowed bank of moss under the beard gives the roots a solid cross section.
    for (const lock of locks) {
      fx.mesh({ name: 'beard', geometry: 'chunks', pos: [lock.x * 0.78, 0.06 - 0.72 * lock.z, 2.13 + 0.1 * lock.edge],
        dur: duration, size: u => roots(u) * (0.19 + 0.12 * width) * lock.r,
        speed: 0, spin: 0, gravity: 0, lift: 0, color: 'secondary', color2: 'primary', color3: 'accent',
        rim: 0.1, fallback: 'none' });
    }
    const joints = () => Array<number>(3).fill(0);
    for (const name of ['beard', 'moss', 'whiskers'] as const) {
      fx.sim({ name,
        init: () => ({ dx: joints(), velocity: joints() }),
        step(state, dt, t) {
          let target = pull(t);
          for (let j = 0; j < 3; j++) {
            const v = state.velocity[j]! + dt * ((target - state.dx[j]!) * (530 - 95 * j) - 23 * state.velocity[j]!);
            state.velocity[j] = v;
            target = state.dx[j] = state.dx[j]! + v * dt;
          }
        },
        draw(state, pen, t, io) {
          const pairs = Math.round(5 * io.density);
          const k = reveal(t / duration);
          if (k <= 0) return;
          const root = pull(t);
          const mark = (x: number, y: number, z: number, size: number, aspect: number, rot: number,
            color: 'primary' | 'secondary' | 'accent' | 'core', sprite: 'disc' | 'petal' | 'drop' = 'disc') => {
            pen.mark({ x: x * k, y: 2.16 + (y - 2.16) * k, z: z * 0.008 * k, size: size * k / fx.look.chunk, color, sprite, aspect, rot, glow: 0 });
          };
          if (name === 'whiskers') {
            // The mouth sits in the notch between two swept moustache halves.
            mark(root, 2.18, 0.37, 0.096, 2.3, 0, 'secondary');
            for (const s of [-1, 1]) {
              for (let j = 0; j < 5; j++) {
                const f = j / 4;
                mark(root + s * width * (0.12 + 0.74 * f), 2.39 - 0.23 * Math.sin(f * 2.1) + 0.13 * f ** 4,
                  0.51 - f * f * 0.36, 0.144 - 0.078 * f, 1.8, s * (f * 1.3 - 0.6), 'accent');
              }
              mark(root + s * width * 0.37, 2.62, 0.17, 0.113, 1.65, -s * 0.12, 'secondary');
              mark(root + s * width * 0.35, 2.62, 0.235, 0.05, 1.18, 0, 'core');
              mark(root + s * width * 0.42, 2.76, 0.21, 0.094, 2.65, s * 0.19, 'primary', 'petal');
            }
            mark(root, 2.54, 0.57, 0.195, 1.12, 0, 'primary');
            mark(root - 0.045, 2.615, 0.61, 0.044, 1.55, 0.23, 'core');
            return;
          }
          // Keep the central point and distribute the remaining pairs along the jaw.
          for (let i = 0; i <= pairs * 2; i++) {
            const index = i === pairs * 2 ? 10 : 2 * Math.floor(Math.floor(i / 2) * 5 / pairs) + i % 2;
            const { side, edge, x, z, reach, curl, cushion, r } = locks[index]!;
            for (let j = 0; j < (name === 'beard' ? 4 : 1); j++) {
              const f = name === 'beard' ? j * 0.28 : cushion;
              const dx = j === 0 && name === 'beard' ? root : state.dx[Math.min(2, Math.floor(f * 3))]!;
              const px = dx + x * (1 - 0.29 * f * f) + curl * Math.sin(4 * f);
              const py = 2.31 + 0.22 * edge - f * reach;
              const pz = z + 0.14 * Math.sin(f * 2.6);
              if (name === 'beard') {
                const w = (0.135 + 0.11 * width) * (1 - 0.55 * f) * r;
                mark(px, py, pz, w, (0.29 + 0.09 * reach - 0.085 * f) / w,
                  Math.PI / 2 - side * f * 0.47 + curl, j === 0 || j === 2 ? 'secondary' : 'primary', j === 3 ? 'petal' : 'disc');
              } else {
                const w = 0.106 * tuft * r;
                mark(px, py, pz + 0.1, w, 1.32, curl * 6, 'primary');
                mark(px - w * 0.5, py + w * 0.5, pz + 0.14, w * 0.72, 1.15, 0, 'accent');
                mark(px + w * 0.55, py + w * 0.82, pz + 0.15, w * 0.44, 2.2, 1.1 + curl * 7, 'accent', 'petal');
              }
            }
          }
        },
      });
    }
    for (let b = 0; b < beats.length; b++) {
      const at = beats[b]! + 0.11;
      const x = (b === 0 ? -0.48 : b === 1 ? 0.47 : 0.02) * width + rand.range(-0.08, 0.08);
      const y = 2.33 - length * (b === 2 ? 0.88 : 0.64);
      const depth = b === 2 ? 0.41 : 0.24;
      const n = Math.round(count * fx.intensity * [0.32, 0.45, 0.23][b]!);
      const life = Math.sqrt(2 * y / gravity);
      fx.mesh({ name: 'pebbles', geometry: 'chunks', at, dur: life, count: Math.max(1, n),
        pos: [x, -depth, y], radius: 0.083, size: u => chip(u) * radius, speed: scatter,
        lift: 0.08, gravity, spin: fx.reduced ? 1 : 7, variation: 0.38,
        color: 'accent', color2: 'secondary', color3: 'core', rim: 0.28, fallback: 'none' });
      fx.field({ name: 'grit', at: at - 0.045, sprite: 'shard', count: n * 2 + 2, emit: 0.14,
        from3d: { shape: 'sphere', at: [x, y, depth], r: 0.13 }, life: [life * 0.69, life],
        speed: [0.12, scatter * 0.91], drag: 0.65, gravity, spin: [-5, 6], size: [radius * 0.29, radius * 0.58],
        sizeOver: chip, color: ['primary', 'accent', 'secondary'], glow: 0 });
      fx.sound('hit', { at, pitch: 1.16 + b * 0.12, volume: 0.16 });
    }
  },
});
