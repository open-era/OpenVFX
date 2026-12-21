import { clamp01, defineEffect } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

const snap = 0.3;
const duration = 1.3;

function close(t: number, start: number, end: number) {
  const u = clamp01((t - start) / (end - start));
  return 1 - u * u * (3 - 2 * u);
}

export default defineEffect({
  id: 'nature.thistle-snap',
  title: 'Thistle ball snapping loose',
  category: 'nature',
  use: 'Play at the neck of a thistle when a brush or tug snaps the prickly flower head off its stalk.',
  find: {
    en: ['thistle ball snapping loose', 'thistle head breaks off', 'pluck a prickly flower', 'burr pops off stem', 'tumbling seed head'],
    zh: ['蓟球突然脱落', '蓟花折断', '刺球从茎上弹开', '摘下带刺的花头', '飞散的种子'],
  },
  events: ['hit.light'],
  timing: 'once', duration, kind: 'debris', objects: ['stem', 'leaves'],
  extent: 1.77, extentMax: 2.35, center: [0.16, 0],
  params: {
    radius: { default: 0.47, min: 0.33, max: 0.6, about: 'Radius of the spiny ball in units.' },
    barbs: { default: 0.4, min: 0.22, max: 0.63, about: 'Length of the pointed bracts relative to the ball.' },
    bend: { default: 0.48, min: 0.26, max: 0.72, about: 'Sideways tension in the stem at the break.' },
    throwSpeed: { default: 2.15, min: 1.35, max: 2.85, about: 'Sideways launch speed of the detached head.' },
    tumble: { default: 5.4, min: 2, max: 9, about: 'Initial spin of the loose head in radians per second.' },
    seeds: { default: 17, min: 6, max: 36, about: 'Number of downy seeds shaken from the break.' },
    leafSize: { default: 0.7, min: 0.44, max: 0.95, about: 'Length of the serrated leaves along the stalk.' },
  },
  variants: {
    wildflower: { about: 'A broad violet bloom breaks from a green stalk and sheds a cloud of down.',
      colors: ['#ab64bf', '#52396f', '#ffa0ee', '#fff8e1'], parts: { stem: { colors: '#568246' }, leaves: { colors: '#87aa51' } },
      params: { radius: 0.58, leafSize: 0.88, seeds: 30, tumble: 3 } },
    dryBurr: { about: 'A small straw burr with long sharp spines whips away in a fast spin.',
      colors: ['#e6b854', '#895339', '#f4d993'], params: { radius: 0.35, barbs: 0.61, tumble: 8.7, seeds: 8, throwSpeed: 2.72 } },
    softPluck: { about: 'A short, gentle pluck frees a round head with only a few trailing seeds.',
      speed: 0.78, params: { bend: 0.27, barbs: 0.23, throwSpeed: 1.42, tumble: 2.3, seeds: 7, leafSize: 0.5 } },
  },
  build(fx) {
    const { radius, barbs, bend, throwSpeed, tumble, seeds, leafSize } = fx.p as Record<
      'radius' | 'barbs' | 'bend' | 'throwSpeed' | 'tumble' | 'seeds' | 'leafSize', number>;
    const calm = fx.reduced;
    const energy = calm ? 0.55 : 1;
    const pull = bend * energy;
    const r = radius * Math.pow(fx.intensity, 0.18);
    const lean = fx.rand.range(-0.12, 0.12);
    const tug = (t: number) => t < snap ? (t / snap) ** 2
      : Math.exp(-9 * (t - snap)) * Math.cos((t - snap) * (calm ? 10 : 24));
    const stalk = (s: number, t: number) => [
      -pull + pull * tug(t) * s * s + (lean - 0.1) * Math.sin(Math.PI * s),
      -1.44 + s * (1.44 + 0.12 * (1 - tug(t))),
    ] as const;
    const retreat = (u: number) => close(u * duration, 0.65, 1.09);
    const finish = (u: number) => close(u * duration, 0.99, 1.2);
    fx.ribbon({ alpha: finish, name: 'stem', segments: 16, width: u => 0.103 * retreat(u), taper: s => 1.1 - 0.44 * s,
      color: ['secondary', 'primary', 'accent'], path: (s, u) => stalk(s, u * duration) });
    for (const side of [-1, 1]) {
      const joint = side < 0 ? 0.51 : 0.28;
      const length = leafSize * (side < 0 ? 1 : 0.84);
      fx.ribbon({ alpha: finish, name: 'leaves', segments: 24, width: u => 0.35 * length * retreat(u),
        color: ['secondary', 'primary', 'accent'],
        taper: s => Math.sin(Math.PI * s) * (0.84 - 0.25 * Math.cos(8 * Math.PI * s)),
        path: (s, u) => {
          const t = u * duration;
          const [x, y] = stalk(joint, t);
          return [x + side * s * length, y + length * s * (0.85 - 0.48 * s + side * 0.21 * tug(t * 0.91))];
        } });
    }

    // Follow the tug to the break, then carry the head away on the same plucking stroke.
    const travel = (t: number) => energy * (1 - Math.exp(-1.24 * Math.max(0, t - snap))) / 1.24;
    const size = (u: number) => r * close(u * duration, 0.82, 1.21);
    const center = (u: number) => {
      const t = u * duration;
      const [x, y] = stalk(1, Math.min(t, snap));
      const d = travel(t);
      return [x + throwSpeed * d, y + 0.74 * r + 0.53 * Math.sin(3.7 * d)] as const;
    };
    // Ribbon paths take xy: rotate the bracts in depth before projecting their tips.
    const project = (u: number, x: number, y: number, z: number) => {
      const t = u * duration;
      const turn = tumble * travel(t);
      const roll = -turn - 0.42 * pull * tug(Math.min(snap, t));
      const yaw = Math.sin(turn * 0.82) * 0.62;
      const a = x * Math.cos(yaw) + z * Math.sin(yaw);
      const [cx, cy] = center(u);
      return [cx + size(u) * (Math.cos(roll) * a - Math.sin(roll) * y),
        cy + size(u) * (Math.sin(roll) * a + Math.cos(roll) * y)] as const;
    };
    fx.shape(disc, { name: 'burr', pos: center, size: u => 1.52 * size(u), alpha: finish,
      color: 'secondary', p: { radius: 0.54, hole: -0.4 } });
    fx.shape(disc, { name: 'burr', pos: u => project(u, -0.08, 0.08, 0.13),
      size: u => size(u) * 1.13, alpha: finish, color: 'primary', p: { radius: 0.54, hole: -0.4 } });
    for (let i = 0; i < 17; i++) {
      const angle = 2.29 + 4.86 * (i + fx.rand.range(-0.17, 0.17)) / 16;
      const length = barbs * fx.rand.range(0.55, 1.12);
      const z = fx.rand.range(-0.36, 0.36);
      fx.ribbon({ alpha: finish, name: 'bracts', segments: 5, width: u => 0.36 * size(u), taper: s => (1 - s) ** 0.8,
        color: ['secondary', i % 3 ? 'primary' : 'secondary', 'accent'],
        path: (s, u) => {
          const a = angle + 0.28 * Math.cos(angle) * s * s;
          const reach = 0.47 + (0.33 + length) * s;
          return project(u, reach * Math.cos(a), reach * Math.sin(a), z * reach);
        } });
    }
    for (let i = 0; i < 7; i++) {
      const x = i < 3 ? (i - 1) * 0.31 : (i - 4.5) * 0.32;
      const y = i < 3 ? -0.59 : -0.24;
      fx.ribbon({ alpha: finish, name: 'bracts', segments: 4, width: u => 0.29 * size(u),
        taper: s => Math.sin(Math.PI * s), color: ['primary', 'secondary', 'primary'],
        path: (s, u) => project(u, x * (0.8 + s * 0.43), y + s * 0.53, 0.47 - x * x) });
    }
    for (let i = -5; i <= 5; i++) {
      const x = i / 5;
      const z = fx.rand.range(-0.35, 0.35);
      const tip = fx.rand.range(1.26, 1.53) - x * x * 0.24;
      fx.ribbon({ alpha: finish, name: 'florets', segments: 6, width: u => 0.17 * size(u), taper: s => 1 - s ** 3,
        color: ['secondary', 'accent', i % 3 ? 'accent' : 'core'],
        path: (s, u) => project(u, x * (0.34 + 0.33 * s * s), 0.32 + (tip - 0.32) * s, z) });
    }
    fx.field({ name: 'down', at: snap, emit: 0.08, count: seeds * fx.intensity, sprite: 'mote',
      from3d: { shape: 'sphere', at: [0, 0.11, 0], r: r * 0.39 },
      life: [0.46, 0.86], speed: [1.25 * energy, 4.3 * energy], drag: 2.7, gravity: 1.4,
      flow: { strength: 0.23 * energy, z: 0.2, scale: 0.5 }, size: [0.046, 0.083],
      sizeOver: u => 1 - u * u, color: ['core', 'accent', 'primary'], glow: 0.22 });
    fx.sprites({ name: 'splinters', at: snap, sprite: 'shard', count: 7 * fx.intensity,
      from: { shape: 'disc', r: 0.055 }, flight: { from3d: { shape: 'sphere', r: 0.055, at: [0, 0, 0] }, tilt: 0.34 },
      dir: 2.3, spread: 2.6, speed: [1.4 * energy, 4.2 * energy], life: [0.26, 0.53], gravity: 7, drag: 2.4,
      size: [0.036, 0.064], aspect: [1.8, 3.4], sizeOver: u => 1 - u * u, spin: [-7, 7], color: ['accent', 'secondary'] });
    fx.sound('hit', { at: snap, pitch: 1.65, volume: 0.46 });
    fx.feel({ at: snap, shake: 0.055 });
  },
});
