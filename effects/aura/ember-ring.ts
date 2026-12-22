import { clamp01, defineEffect, fade, keys, TAU } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { emberFlake } from '../../shapes/ember-flake.ts';

type Params = 'count' | 'radius' | 'chipSize' | 'scatter' | 'gather' | 'turn' | 'rise' | 'sparks';
const LIFE = 3.2;

function kindle(fx: Fx<Params>, calm: boolean): void {
  const { count, radius, chipSize, scatter, gather, turn, rise, sparks } = fx.p;
  const weight = Math.sqrt(fx.intensity);
  const n = Math.max(10, Math.round(count * weight));
  const start = fx.rand.range(0, TAU);
  const motion = calm ? 0.14 : 1;
  const flat = fx.look.solid > 0;
  const end = keys([0, 1], [0.73, 1], [0.8, 0.89], [0.94, 0]);

  // Each group drifts in independently, then shares the same angular motion.
  for (let i = 0; i < n; i += 4) {
    const chips = Math.min(4, n - i);
    const phase = fx.rand.range(0, TAU);
    const theta = start + (i + (chips - 1) * 0.5 + fx.rand.range(-0.12, 0.12)) * TAU / n;
    const offset = fx.rand.range(-0.87, 0.56) * scatter * motion;
    const bend = fx.rand.range(-0.72, 0.72) * motion;
    const lane = fx.rand.range(-0.065, 0.065);
    const settle = gather * fx.rand.range(0.7, 1.16) / LIFE;
    const seed = fx.rand.range(1, 60);
    const roll = fx.rand.range(-4, 4) * motion;
    const bright = i % 3 === 0;
    const size = chipSize * Math.sqrt(weight) * fx.rand.range(0.89, 1.11) * (bright ? 1.12 : 0.98);
    const box = radius * Math.sin(1.75 * TAU / n) + size * 1.95 + 0.2 * scatter;
    const light = (u: number) => 0.8 + (calm ? 0.06 : 0.24) * Math.sin(phase + u * TAU * (bright ? 4 : 3));
    const appear = fx.rand.range(0, 0.085);
    const drift = (u: number) => {
      const t = clamp01((u - appear) / settle);
      return 1 - t * t * (3 - 2 * t);
    };
    const angle = (u: number) => theta + bend * drift(u) + motion * turn * u;
    fx.shape(emberFlake, {
      name: bright ? 'hotCoals' : 'cinders', space: 'ground', dur: LIFE,
      pos(u) {
        const a = angle(u);
        const r = radius * (1 + lane + offset * drift(u) + 0.032 * motion * Math.sin(phase + u * TAU * 2));
        return [r * Math.cos(a), r * Math.sin(a) + 0.07 * motion * Math.sin(TAU * u), 0.55 + 0.07 * motion * Math.sin(phase + TAU * u) + 0.25 * offset * drift(u)];
      },
      size: box,
      alpha: (u) => u <= appear || u + 0.07 * appear / 0.085 >= 0.94 ? 0 : 1,
      rot: (u) => angle(u) - Math.PI / 2,
      color: bright ? 'accent' : i % 8 ? 'primary' : 'secondary',
      color2: bright ? 'primary' : 'accent', color3: 'core', glow: 0.58,
      p: {
        chips, radius: radius / box, stepAngle: TAU / n, seed, heat: light,
        chip: (u) => Math.max(0.0001, size * (0.69 + 0.4 * light(u)) * end(u + 0.07 * appear / 0.085) * clamp01((u - appear) / 0.075) / box),
        spread: (u) => scatter * motion * drift(u) * 0.54 / box,
        roll: (u) => roll * u + 0.4 * motion * Math.sin(phase + TAU * u),
      },
    });
  }

  // Only the loose flecks catch the wind and thermal lift.
  fx.sprites({
    name: 'fireDust', sprite: 'mote', from: { shape: 'ring', r: radius },
    at: gather * 0.7, emit: 2.28 - gather * 0.7, count: sparks * fx.intensity,
    life: [0.38, 0.72], gravity: -rise * motion, drag: 1.6, speed: [0.06 * motion, 0.48 * motion],
    size: [chipSize * 0.15, chipSize * (flat ? 0.23 : 0.46)],
    sizeOver: fade(0.16, 0.48), color: ['accent', 'primary', 'secondary'], glow: 0.8,
    depthOffset: (p) => (p.r[3] - 0.5) * radius * 1.6,
  });
  fx.sound('rise', { volume: 0.3, pitch: 0.77 });
  fx.sound('sparkle', { at: gather, volume: 0.22, pitch: 0.82 });
}

export default defineEffect({
  id: 'aura.ember-ring', title: 'Floating ember ring', category: 'aura',
  use: 'Centre on a charged character as scattered coals draw together into a hovering circle and shed sparks.',
  find: {
    en: ['floating embers forming a ring', 'ember halo', 'cinders gathering in a circle', 'orbiting fire sparks'],
    zh: ['漂浮余烬聚成环', '火星光环', '环绕的炭火', '余烬圆环'],
  },
  events: ['charge.release'], timing: 'once', duration: LIFE, extent: 3.2, extentMax: 4.2,
  kind: 'orbit', objects: [], elemental: true,
  params: {
    count: { default: 32, min: 20, max: 44, about: 'Number of tumbling coals in the circle.' },
    radius: { default: 1.22, min: 0.85, max: 1.65, about: 'Radius of the settled ember ring.' },
    chipSize: { default: 0.255, min: 0.18, max: 0.33, about: 'Size of the glowing chips and their sparks.' },
    scatter: { default: 0.88, min: 0.16, max: 1, about: 'How far the coals begin from the finished ring.' },
    gather: { default: 1.04, min: 0.38, max: 1.5, about: 'Seconds for the coals to gather.' },
    turn: { default: 1.42, min: -2.2, max: 2.7, about: 'Angular drift in radians over the play, negative for clockwise.' },
    rise: { default: 2.4, min: 0.6, max: 4.5, about: 'Buoyancy of the fine sparks leaving the ring.' },
    sparks: { default: 96, min: 42, max: 160, about: 'Number of loose sparks shed while the ring floats.' },
  },
  variants: {
    glowingHalo: {
      about: 'A close halo of glowing orange embers forms quickly and hangs almost still above a fire shrine.',
      colors: ['#ff7428', '#d83710', '#ffbc36', '#fff3aa'],
      params: { count: 40, chipSize: 0.29, scatter: 0.16, gather: 0.38, turn: 0.48, sparks: 128 },
    },
    blueAsh: {
      about: 'Sparse blue coals sweep clockwise around a wide frost ward.',
      colors: ['#55cfff', '#5264d4', '#82f7ed'], params: { count: 23, radius: 1.55, turn: -2, sparks: 52 },
    },
    firebrand: {
      about: 'Chunky embers whirl into a small attack mark with a tall spray of sparks.',
      params: { radius: 0.9, chipSize: 0.32, count: 21, rise: 4.4, sparks: 152, turn: 2.55 }, speed: 1.32,
    },
    racingFlame: {
      about: 'A hot flame front of bright coals and dragged sparks sweeps quickly around a wide wreath.',
      colors: ['#ff9a20', '#e8340a', '#ffd84e', '#fff6da'],
      params: { count: 44, radius: 1.42, chipSize: 0.28, scatter: 0.2, gather: 0.38, turn: 2.7, rise: 1.9, sparks: 160 },
      speed: 1.4, glow: 1.2, parts: { fireDust: { size: 1.25, glow: 1.25 } },
    },
  },
  build(fx) { kindle(fx, false); },
  reduced(fx) { kindle(fx, true); },
});
