import { clamp01, defineEffect, ease } from '../../core/index.ts';
import { crushedGravel } from '../../shapes/wood-chips-on-gravel.ts';

const smooth = (t: number) => ease.smooth(clamp01(t));
const duration = 2.85;

export default defineEffect({
  id: 'nature.wood-chips-on-gravel',
  title: 'Wood chips drifting onto gravel',
  category: 'nature',
  use: 'Place on a gravel path under fresh woodwork as loose chips flutter down and lodge between the stones.',
  find: {
    en: ['wood chips drifting onto gravel', 'wood shavings falling on pebbles', 'floating bark flakes', 'splinters settling on a stony path'],
    zh: ['木屑飘落在碎石上', '刨花落在石子路上', '树皮碎片飘落', '木片落地'],
  },
  events: ['item.drop'], kind: 'debris', objects: ['gravel'], timing: 'once', duration,
  center: [0, 0.94], extent: 1.78, extentMax: 2.18,
  params: {
    count: { default: 15, min: 7, max: 25, about: 'Number of broad chips released in the shower.' },
    size: { default: 0.19, min: 0.13, max: 0.25, about: 'Half length of a typical shaving.' },
    height: { default: 2.14, min: 1.45, max: 2.53, about: 'Height of the cut above the gravel.' },
    spread: { default: 1.05, min: 0.55, max: 1.29, about: 'Half span of the falling chips and their landing patch.' },
    flutter: { default: 1, min: 0.32, max: 1.5, about: 'Side slip and roll as each chip catches the air.' },
    fallTime: { default: 1.24, min: 0.88, max: 1.54, about: 'Seconds for a typical chip to reach the stones.' },
    stones: { default: 14, min: 9, max: 20, about: 'Number of pebbles across the gravel bed.' },
    fines: { default: 28, min: 8, max: 55, about: 'Amount of fine splinters following the broad chips.' },
  },
  variants: {
    cedar: { about: 'Broad reddish bark tumbles onto coarse grey stones.', colors: ['#cd6536', '#643023', '#ffbd69', '#ffe2a7'], parts: { gravel: { colors: ['#a2a6ab', '#515363', '#dcdacf'] } }, params: { size: 0.25, count: 9, stones: 9, fallTime: 0.94 } },
    planeShavings: { about: 'A narrow spill of pale thin shavings rocks slowly from side to side.', colors: ['#e0a863', '#8e6138', '#ffe1a3', '#fff2de'], params: { spread: 0.62, size: 0.15, flutter: 1.45, fallTime: 1.52, fines: 12 } },
    sawmill: { about: 'A wide shower of tiny offcuts and fine splinters sifts down onto small grit.', params: { spread: 1.29, count: 25, size: 0.13, fines: 55, stones: 20, flutter: 0.62 }, speed: 1.18 },
    twigBite: { about: 'Small fresh-green and bark-brown twig bits snap off quickly and drop onto mossy gravel after a bite.', colors: ['#b2d25a', '#6a4f32', '#dce897', '#f7f0d4'], parts: { gravel: { colors: ['#9a9f88', '#5a5846', '#c6c4a6'] } }, params: { count: 14, size: 0.15, height: 1.62, spread: 0.85, flutter: 0.6, fallTime: 0.9, stones: 14, fines: 22 }, speed: 1.04 },
  },
  build(fx) {
    const { count, size, height, spread, flutter, fallTime, stones, fines } = fx.p as Record<
      'count' | 'size' | 'height' | 'spread' | 'flutter' | 'fallTime' | 'stones' | 'fines', number>;
    const calm = fx.reduced ? 0.35 : 1;
    const top = height * (fx.reduced ? 0.56 : 1);
    const breeze = fx.rand.sign() * fx.rand.range(0.12, 0.26) * calm;
    const bed = spread + 0.63;
    const scale = Math.pow(fx.intensity, 0.18);
    fx.shape(crushedGravel, {
      name: 'gravel', space: 'ground', size: [bed, bed * 0.36],
      color: 'primary', color2: 'secondary', color3: 'accent',
      alpha: u => smooth((0.97 - u) / 0.055),
      p: { across: stones, reveal: u => smooth(u / 0.075) * smooth((0.965 - u) / 0.18) },
    });

    // Air drag makes the fall asymptotically steady. Solve for the acceleration
    // that covers the release height in fallTime seconds with that drag.
    const drag = 2.5;
    const pull = top * drag / (fallTime - (1 - Math.exp(-drag * fallTime)) / drag);
    for (let lane = 0; lane < 5; lane++) {
      const x = (lane - 2) * spread * 0.38 - breeze;
      fx.field({
        name: 'splinters', sprite: 'shard', count: fines * fx.intensity / 5, emit: 0.76,
        from3d: { shape: 'box', at: [x, top * fx.rand.range(0.79, 0.96), 0], w: spread * 0.36, h: top * 0.12, d: 0.018 },
        life: [fallTime * 0.78, fallTime], dir: breeze > 0 ? 0 : Math.PI, spread: 0.7,
        speed: [0.14 * calm, 0.72 * calm], gravity: pull * 0.85, drag,
        flow: { strength: 0.19 * flutter * calm, z: 0.009 * calm, scale: 2.1, scroll: 1.7 },
        size: [size * 0.11, size * 0.2], aspect: [1.6, 3.1], rot: [-1, 1], spin: [-5 * calm, 5 * calm],
        sizeOver: u => smooth(u / 0.1) * smooth((1 - u) / 0.22), color: ['accent', 'primary', 'secondary'], glow: 0,
      });
    }

    // Each curled flake is a small cluster of marks at the same depth. Its
    // exposed cut, grain and bark edge travel together through the rebound.
    fx.sim({
      name: 'chips',
      init(rng) {
        const n = Math.round(count * fx.intensity);
        return Array.from({ length: n }, (_, i) => ({
          born: 0.7 * (i + rng.next()) / n, phase: rng.angle(), rate: rng.range(5.2, 9.1),
          x: (((i * 0.618034 + rng.range(0.04, 0.22)) % 1) * 2 - 1) * spread - breeze,
          y: top * rng.range(0.74, 1.04), z: rng.range(-0.23, 0.23),
          vx: breeze * 1.7, vy: 0, vz: rng.range(-0.15, 0.15),
          length: size * scale * rng.range(0.72, 1.2), thickness: rng.range(0.26, 0.45),
          weight: rng.range(0.88, 1.18), rest: rng.range(-0.28, 0.28),
          bank: rng.range(-0.45, 0.45), landed: false, settled: false, fade: rng.range(2.42, 2.73),
        }));
      },
      step(chips, dt, t, rng, io) {
        chips.forEach(chip => {
          const age = t - chip.born;
          if (age < 0 || chip.settled) return;
          const wave = chip.phase + age * chip.rate;
          const sail = chip.landed ? 0 : flutter * calm;
          chip.vx += dt * (io.wind + 6.5 * sail * Math.cos(wave) + 2 * breeze - 2.8 * chip.vx);
          chip.vy += dt * (-pull * chip.weight * io.gravity + fx.look.lift - drag * chip.vy);
          chip.vz += dt * (0.85 * sail * Math.sin(wave) - 1.8 * chip.vz);
          chip.x += dt * chip.vx;
          chip.y += dt * chip.vy;
          chip.z += dt * chip.vz;
          const ridge = 0.065 * (1 + Math.sin(chip.x * stones + chip.phase));
          const floor = (io.floor?.y ?? ridge) + chip.length * 0.24;
          if (chip.y <= floor && chip.vy < 0) {
            chip.y = floor;
            chip.vy *= -(io.floor?.bounce ?? 0.18);
            chip.vx *= 1 - (io.floor?.friction ?? 0.66);
            chip.vz *= 0.32;
            chip.settled = chip.vy < 0.12;
            chip.landed = true;
          }
        });
      },
      draw(chips, pen, t, io) {
        const visible = Math.round(chips.length * io.density);
        chips.forEach((chip, i) => {
          if (i >= visible) return;
          const age = t - chip.born;
          const length = chip.length * smooth(age / 0.115) * smooth((chip.fade - t) / 0.4);
          if (length <= 0) return;
          const wave = chip.phase + chip.rate * age;
          const sail = chip.landed ? 0 : calm * smooth(chip.y / 0.32);
          const angle = chip.rest + sail * (chip.bank + 0.91 * flutter * Math.sin(wave));
          const width = length * chip.thickness * (0.72 + sail * (0.28 - 0.56 * Math.sin(wave * 1.3) ** 2));
          const dx = Math.cos(angle), dy = Math.sin(angle);
          const { x, y } = chip;
          const z = chip.z * 0.04;
          const face = i % 3 ? 'primary' : 'accent';
          pen.mark({ x, y, z, sprite: 'square', rot: angle, size: width, aspect: length * 0.82 / width, color: 'secondary' });
          pen.mark({ x: x - 0.26 * width * dy, y: y + 0.26 * width * dx, z, sprite: 'square', rot: angle,
            size: width * 0.72, aspect: length * 0.76 / (width * 0.72), color: face });
          pen.mark({ x: x + dx * length * 0.61 - dy * width * 0.49, y: y + dy * length * 0.61 + dx * width * 0.49,
            z, sprite: 'diamond', rot: angle + 0.18, size: width * 0.48, aspect: length * 0.55 / (width * 0.48), color: face });
          pen.mark({ x: x + dx * length * 0.18 - dy * width * 0.46, y: y + dy * length * 0.18 + dx * width * 0.46,
            z, sprite: 'diamond', rot: angle + 0.06, size: width * 0.23, aspect: length * 0.65 / (width * 0.23), color: 'core' });
        });
      },
    });
    fx.sound('hit', { at: fallTime * 0.92, volume: 0.12, pitch: 1.54 });
    fx.sound('hit', { at: fallTime + 0.38, volume: 0.08, pitch: 1.77 });
  },
});
