import { clamp01, defineEffect, ease } from '../../core/index.ts';

// Each blade runs from the cup to its pointed tip. The last five overhang the cup:
// water can run down their outer slopes and break free at the tips.
const blades = [
  [-0.25, 1.58, 0.12, 0.41], [0.56, 1.38, 0.24, 0.46],
  [-1.24, 1.03, 0.38, 0.44], [1.48, 0.82, 0.42, 0.43],
  [-0.75, 1.16, 0.14, 0.37], [0.18, 1.01, 0.08, 0.4],
  [-1.94, -0.32, 0.83, 0.47], [1.88, -0.55, 0.92, 0.5],
  [-1.32, -1.03, 0.57, 0.55], [1.02, -1.19, 0.6, 0.56],
  [-0.28, -1.34, 0.24, 0.49],
] as const;

export default defineEffect({
  id: 'water.bromeliad-rinse', category: 'water', title: 'Bromeliad rinse',
  use: 'Place at the cup of a bromeliad when a rain shower washes grit off its leaves.',
  find: {
    en: ['rain flushes dust from bromeliad', 'rain washes dirt off leaves', 'dusty leaf rosette', 'plant rinse', 'muddy runoff from leaf tips'],
    zh: ['雨水冲掉凤梨叶上的灰尘', '冲洗积尘的叶片', '莲座状叶丛', '叶尖滴下泥水'],
  },
  events: ['water.splash'], timing: 'once', duration: 2.4, extent: 2.52, extentMax: 3.04,
  kind: 'spray', objects: ['rosette'],
  params: {
    radius: { default: 1.94, min: 1.42, max: 2.4, about: 'Spread of the outer leaves from the cup in units.' },
    bladeWidth: { default: 1, min: 0.65, max: 1.28, about: 'Breadth of the folded leaf blades.' },
    arch: { default: 1, min: 0.6, max: 1.35, about: 'How high the leaves bow above their tips.' },
    count: { default: 66, min: 24, max: 126, about: 'Number of raindrops in the shower.' },
    grit: { default: 1, min: 0.55, max: 1.65, about: 'Size of the clumps of dust on the leaves and in the runoff.' },
    washTime: { default: 0.68, min: 0.4, max: 0.92, about: 'Seconds for water to wash down a blade.' },
    stream: { default: 0.12, min: 0.065, max: 0.19, about: 'Width of the rivulets down the folded leaves.' },
  },
  variants: {
    jungle: {
      about: 'A tropical downpour rinses broad green leaves in a rush of blue water.',
      params: { count: 120, bladeWidth: 1.22, washTime: 0.45, stream: 0.18 },
      parts: { rosette: { colors: ['#72bf43', '#13594a', '#cef782'] }, dust: { colors: '#ae703e' }, runoff: { colors: '#985333' } },
      colors: ['#47c3ec', '#167499', '#95efed', '#eeffff'],
    },
    drizzle: {
      about: 'A light shower sends slender trickles down a small rosette.',
      params: { count: 26, radius: 1.48, washTime: 0.9, stream: 0.07, grit: 0.62 }, speed: 0.85,
    },
    ashfall: {
      about: 'Heavy ash rolls off the steep leaves of a purple bromeliad.',
      params: { arch: 1.3, bladeWidth: 0.77, grit: 1.56 },
      parts: { rosette: { colors: ['#ba6fbb', '#482055', '#fdacac'] }, dust: { colors: '#95897d' }, runoff: { colors: '#88796d' } },
    },
  },
  build(fx) {
    const { radius, bladeWidth, arch, count, grit, washTime, stream } = fx.p as
      Record<'radius' | 'bladeWidth' | 'arch' | 'count' | 'grit' | 'washTime' | 'stream', number>;
    const k = radius / 1.94;
    const calm = fx.reduced;
    const show = (u: number) => ease.outCubic(clamp01(u * 9)) * ease.outCubic(clamp01((0.97 - u) * 4.4));
    const fallTime = calm ? 0.48 : 0.34;
    const top = calm ? 1.65 : 2.15;
    const rainStart = 0.065;
    fx.sprites({
      name: 'rain', sprite: 'drop', at: rainStart, count: count * fx.intensity, emit: 1.12, life: fallTime,
      from: { shape: 'box', w: 3.25 * k, h: 0.24, at: [-0.08, top * k] },
      gravity: 2 * (top + 0.25) * k / (fallTime * fallTime), dir: 0, spread: 0.15, speed: 0.42 * k,
      size: [0.032 * k, 0.054 * k], aspect: [2.6, 4.2], rot: -1.51, sizeOver: u => Math.min(1, u * 5, (1 - u) * 8),
      color: ['primary', 'core', 'primary'], glow: 0.28,
    });

    const leafLife = 2.29;
    blades.forEach(([x, y, bow, breadth], i) => {
      const dx = k * (x + fx.rand.range(-0.09, 0.09));
      const dy = k * (y + fx.rand.range(-0.08, 0.08));
      const rise = k * bow * arch;
      const width = k * breadth * bladeWidth;
      const side = Math.sign(dx);
      const blade = (s: number, offset = 0): [number, number] => [
        dx * s + side * k * 0.09 * Math.sin(Math.PI * s),
        dy * s - k * 0.2 * (1 - s) + 4 * rise * s * (1 - s) + offset,
      ];
      const taper = (s: number) => (0.55 + 0.7 * Math.sin(Math.PI * s)) * Math.pow(1 - s, 0.48);
      const path = (s: number, u: number) => blade(s * show(u));
      fx.ribbon({
        name: 'rosette', dur: leafLife, path, width: u => width * show(u), taper, segments: 12,
        color: i % 2 ? ['secondary', 'primary', 'accent'] : ['secondary', 'secondary', 'primary'], glow: 0,
      });
      fx.ribbon({
        name: 'rosette', dur: leafLife, path, width: u => 0.17 * width * show(u), taper, segments: 10,
        color: ['primary', 'accent', 'primary'], glow: 0,
      });
      if (i < 6) return;

      // The rain strikes the high shoulder. A slug of water collects the dry grit
      // in its leading edge; only the detached drops below are free to blow away.
      const at = rainStart + fallTime + 0.07 * (i - 6) + fx.rand.range(0, 0.055);
      const start = 0.34;
      const front = (t: number) => start + (1 - start) * Math.pow(clamp01((t - at) / washTime), 1.35);
      const tip = at + washTime;
      fx.sprites({
        name: 'splash', at, from: { shape: 'point', at: blade(start) }, sprite: 'mote',
        count: 5 * fx.intensity, life: [0.18, 0.32], speed: [1.2 * k, 2.7 * k], dir: Math.PI / 2,
        spread: 2.1, gravity: 14 * k, size: [0.034 * k, 0.071 * k], sizeOver: u => 1 - u * u,
        color: ['core', 'primary'], glow: 0.25,
      });
      fx.ribbon({
        name: 'rivulets', at, dur: washTime + 0.3, segments: 14, path: s => blade(s),
        head: u => front(at + u * (washTime + 0.3)), tail: u => front(at + u * (washTime + 0.3) - 0.3),
        width: u => k * stream * Math.min(1, u * 8, (1 - u) * 4), taper: s => 0.7 + 0.5 * s,
        color: ['primary', 'core', 'primary'], glow: 0.18,
      });
      for (let j = 0; j < 6; j++) {
        const spot = 0.41 + j * 0.08 + fx.rand.range(-0.03, 0.03);
        const offset = width * fx.rand.range(-0.35, 0.35);
        const size = k * grit * fx.rand.range(0.079, 0.157);
        fx.ribbon({
          name: 'dust', dur: tip, segments: 5, color: j % 3 ? ['secondary', 'gold', 'secondary'] : 'accent', glow: 0,
          path: (s, u) => {
            const t = tip * u;
            const pos = Math.max(spot, front(t) - 0.015 * (j % 3));
            const span = Math.min(0.68 * size / k, 2 * (1 - pos));
            return blade(pos * show(t / leafLife) + (s - 0.5) * span, offset * (1 - pos));
          },
          width: u => size * show(tip * u / leafLife) * Math.min(1, (1 - u) * 16),
          taper: s => Math.sin(Math.PI * s) ** 0.55,
        });
      }
      const from = { shape: 'point' as const, at: blade(1) };
      const drop = k * Math.sqrt(grit) / Math.sqrt(fx.look.chunk);
      fx.sprites({
        name: 'runoff', at: tip - 0.025, from, sprite: 'drop', emit: 0.105, count: 4 * fx.intensity,
        dir: side < 0 ? Math.PI : 0, spread: 0.6, speed: [0.18 * k, 0.85 * k], gravity: 10 * k,
        life: [0.26, 0.42], size: [0.069 * drop, 0.116 * drop], aspect: [1.1, 1.7], rot: -1.5,
        sizeOver: u => 1 - u ** 3, color: ['gold', 'accent', 'secondary'], glow: 0,
      });
      fx.sprites({
        name: 'rivulets', at: tip + 0.055, from, sprite: 'drop', emit: 0.14, count: 3 * fx.intensity,
        dir: side < 0 ? Math.PI : 0, spread: 0.35, speed: [0.1 * k, 0.38 * k], gravity: 11 * k,
        life: [0.22, 0.37], size: k * stream * 0.53, aspect: 1.55, sizeOver: u => 1 - u * u,
        color: ['core', 'primary'], glow: 0.2,
      });
    });
    fx.sound('rain', { at: rainStart, volume: 0.32 + count * 0.003 });
  },
});
