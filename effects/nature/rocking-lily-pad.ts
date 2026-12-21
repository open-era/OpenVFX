import { clamp01, defineEffect, ease, fall, keys, ramp } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { lilyBlade, lilyPearl } from '../../shapes/nature-rocking-lily-pad.ts';

export default defineEffect({
  id: 'nature.rocking-lily-pad', title: 'Rocking lily pad shedding droplets', category: 'nature',
  use: 'Place at the waterline when a passing wake tips a lily pad and sends dew rolling off both sides.',
  find: {
    en: ['rocking lily pad shedding droplets', 'water lily leaf bobbing on a pond', 'dew beads rolling off a floating leaf', 'lilypad wobble and ripple'],
    zh: ['睡莲叶摇晃抖落水滴', '荷叶上的露珠滚落', '池塘浮叶起伏', '莲叶摇摆泛起涟漪'],
  },
  events: ['water.splash'], timing: 'once', duration: 2.5, extent: 2.15, extentMax: 2.85,
  kind: 'drops', objects: ['leaf'],
  params: {
    radius: { default: 1.22, min: 0.84, max: 1.52, about: 'Radius of the floating leaf in units.' },
    slit: { default: 0.36, min: 0.21, max: 0.54, about: 'Opening between the two lobes of the pad.' },
    rock: { default: 0.32, min: 0.12, max: 0.46, about: 'How far the low edge dips on the first roll.' },
    beat: { default: 0.55, min: 0.38, max: 0.65, about: 'Seconds between the first tip and the return roll.' },
    count: { default: 14, min: 6, max: 26, about: 'Drops shaken free on each roll.' },
    bead: { default: 0.105, min: 0.073, max: 0.145, about: 'Size of the dew pearls before they break free.' },
    speed: { default: 1.65, min: 0.96, max: 2.15, about: 'Outward speed of the escaping drops in units per second.' },
    wake: { default: 1.48, min: 1.22, max: 1.69, about: 'Outer reach of the wake in leaf radii.' },
  },
  variants: {
    duckweed: { about: 'A tiny green pad gives a quick twitch and sheds a few fine drops.', scale: 0.72, speed: 1.21,
      colors: ['#89ca45', '#15604a', '#d8f67a', '#efffff'], params: { count: 7, bead: 0.076, beat: 0.39, slit: 0.23 } },
    rainHeavy: { about: 'A broad rain-laden leaf tips deeply under a mass of cold blue beads.',
      colors: ['#34b58c', '#0c485a', '#93e5da', '#f4fffd'], params: { rock: 0.45, count: 25, radius: 1.46, bead: 0.138, wake: 1.67 } },
    stillPond: { about: 'A slow roll in quiet water lets a few large beads slip over the edge.', speed: 0.78,
      params: { rock: 0.14, beat: 0.64, bead: 0.142, count: 6, speed: 1, wake: 1.26, slit: 0.5 } },
  },
  build(fx) {
    const { radius, slit, rock, beat, count, bead, speed, wake } = fx.p as Record<
      'radius' | 'slit' | 'rock' | 'beat' | 'count' | 'bead' | 'speed' | 'wake', number>;
    const motion = fx.reduced ? 0.32 : 1;
    const phase = fx.rand.angle();
    const turn = fx.rand.range(-0.25, 0.25);
    const first = 0.42;
    const span = 2.37;
    const open = (t: number) => (0.74 + 0.26 * ease.outCubic(clamp01(t / 0.25)))
      * (1 - ease.smooth(clamp01((t - 1.9) / (span - 1.9))));
    const roll = (t: number) => rock * motion * Math.cos(Math.PI * (t - first) / beat)
      * Math.exp(-0.86 * Math.max(0, t - first)) * ease.smooth(clamp01(t / first));
    const yaw = (t: number) => turn + 0.18 * roll(t);
    const reach = (t: number) => radius * open(t);
    const depth = (t: number) => reach(t) * (1 - 0.35 * roll(t));
    // Map a location on the blade through the same roll and yaw used by its vein fan.
    const surface = (t: number, x: number, y: number): [number, number] => {
      const a = yaw(t), dx = x * reach(t), dy = (y - roll(t) * x) * depth(t) * 0.77 / 0.84;
      return [dx * Math.cos(a) - dy * Math.sin(a), dy * Math.cos(a) + dx * Math.sin(a)];
    };
    const pearlSize = keys([0, 0], [0.22, 1], [0.93, 1], [1, 0.48]);
    const waveWidth = keys([0, 0.05], [0.28, 0.066], [0.66, 0.032], [1, 0]);
    for (let j = 0; j < 3; j++) {
      const at = 0.04 + beat * j;
      const size = radius * (wake - 0.07 * j) / 0.91;
      fx.shape(ring, { name: 'wake', space: 'ground', at, dur: 1.01, size,
        color: j === 1 ? 'secondary' : 'primary', color2: 'accent', glow: 0.03,
        p: { radius: ramp(0.65 * radius / size, 0.91, ease.out), width: waveWidth, bloom: 0.16 },
        alpha: fall(0.47, ease.smooth) });
    }
    fx.shape(lilyBlade, { name: 'leaf', space: 'ground', dur: span, rot: u => yaw(u * span),
      size: [u => reach(u * span) / 0.84, u => depth(u * span) * 0.77 / (0.68 * 0.84)],
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { slit, rock: u => roll(u * span), phase } });
    // The largest dew lens clings to the central dimple through both swings.
    fx.mesh({ name: 'dew', geometry: 'dome', dur: span, size: u => bead * open(u * span) * (1.45 - roll(u * span)),
      color: 'primary', color2: 'secondary', color3: 'core', rim: 0.72, emissive: 0.15,
      fallback: { shape: lilyPearl, spec: { space: 'ground', dur: span, size: u => bead * 1.7 * open(u * span),
        color: 'primary', color2: 'secondary', color3: 'core' } } });
    for (let j = 0; j < 3; j++) {
      const side = j === 1 ? -1 : 1;
      const tip = first + j * beat;
      const strength = (1 - 0.19 * j) * (fx.reduced ? 0.53 : 1);
      for (let i = 0; i < 3; i++) {
        const y = (i - 1) * 0.34 + fx.rand.range(-0.073, 0.073);
        const x = side * Math.sqrt(0.94 - y * y);
        const start = fx.rand.range(0.29, 0.66);
        const at = tip + (i - 1) * 0.062 + fx.rand.range(-0.021, 0.021);
        const width = bead * fx.rand.range(0.81, 1.25) * (1 - 0.09 * j);
        const begin = Math.max(0, at - 0.64);
        const dur = at - begin;
        fx.shape(lilyPearl, { name: 'dew', space: 'ground', at: begin, dur,
          pos: u => surface(begin + u * dur, x * (start + (1 - start) * u ** 3), y),
          size: u => width * pearlSize(u),
          color: 'accent', color2: 'secondary', color3: 'core', glow: 0.07 });
        const [sx, sy] = surface(at, x, y);
        const v = speed * strength;
        const drop = width * 1.36 / Math.sqrt(fx.look.chunk);
        fx.sprites({ name: 'drops', at, emit: 0.05, count: count * fx.intensity * (1 - 0.21 * j) / 3,
          sprite: 'drop', from: { shape: 'disc', at: [sx, sy], r: 0.04 },
          flight: { from3d: { shape: 'sphere', at: [sx, width, -sy], r: 0.04 }, tilt: -0.53 * sy / radius, dragZ: 1 },
          dir: side === 1 ? 0.75 : Math.PI - 0.75, spread: 0.86, speed: [0.72 * v, 1.27 * v],
          life: [0.32, 0.49], drag: 0.85, gravity: 5.7 * strength, rot: 'velocity',
          size: [drop * 0.47, drop * 0.93], aspect: [1, 1.39], sizeOver: fall(0.59, ease.smooth),
          color: ['core', 'primary', 'accent'], glow: 0.11 });
      }
      fx.sound('pop', { at: tip + 0.13, volume: 0.18 * strength, pitch: 1.26 + 0.16 * j });
    }
  },
});
