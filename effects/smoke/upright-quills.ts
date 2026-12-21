import { defineEffect, keys } from '../../core/index.ts';
import { quillSmoke, ventQuill } from '../../shapes/quill-smoke.ts';

export default defineEffect({
  id: 'smoke.upright-quills',
  title: 'Smoking quills',
  category: 'smoke',
  use: 'Place at the roots of a creature’s raised quills as they vent a continuous cloud of poison.',
  find: {
    en: ['smoke pouring from upright quills', 'smoking porcupine spines', 'poison fumes from raised spikes'],
    zh: ['竖起的刺冒烟', '豪猪背刺喷烟', '尖刺释放毒雾'],
  },
  events: ['debuff.poison'],
  kind: 'vapour', objects: ['quills'], elemental: true,
  timing: 'loop', duration: 2, release: 0.65,
  center: [0, 1.25], extent: 1.64, extentMax: 2.3,
  params: {
    count: { default: 5, min: 3, max: 7, about: 'Number of upright quills venting smoke.' },
    fan: { default: 1.04, min: 0.78, max: 1.35, about: 'Distance from the centre to the outermost tip.' },
    length: { default: 1.24, min: 0.86, max: 1.52, about: 'Length of the tallest quill.' },
    girth: { default: 0.22, min: 0.14, max: 0.29, about: 'Width of a quill near its root.' },
    height: { default: 1.4, min: 0.84, max: 1.82, about: 'Height of the smoke above the central tip.' },
    radius: { default: 0.5, min: 0.34, max: 0.67, about: 'Width of the rolling smoke and its loose puffs.' },
    curl: { default: 0.52, min: 0.15, max: 0.81, about: 'How sharply each plume bends as it rises.' },
    speed: { default: 0.72, min: 0.32, max: 1.04, about: 'Initial speed of escaping puffs in heights per second.' },
  },
  variants: {
    venom: { about: 'Seven close-set barbs leak a thick green venom cloud.', colors: ['#91ce53', '#244636', '#e7fa67'], params: { count: 7, fan: 0.9, radius: 0.65, height: 1.1 } },
    incense: { about: 'Three slender spines release slow, winding threads of incense.', speed: 0.66, params: { count: 3, girth: 0.15, fan: 0.8, curl: 0.8, radius: 0.36, height: 1.78 } },
    scorched: { about: 'Short, splayed quills spit fast ash from hot tips.', colors: ['#cf7842', '#503545', '#ffd982'], params: { length: 0.91, fan: 1.3, speed: 1, curl: 0.25, girth: 0.28 } },
  },
  build(fx) {
    const { count, fan, length, girth, height, radius, curl, speed } = fx.p as Record<
      'count' | 'fan' | 'length' | 'girth' | 'height' | 'radius' | 'curl' | 'speed', number>;
    const n = Math.round(count);
    const calm = fx.reduced;
    const k = Math.sqrt(fx.intensity);
    const flat = fx.look.solid > 0;
    const shut = { size: keys([0, 1], [0.35, 0]) };
    const settle = { size: keys([0, 1], [0.26, 1], [0.61, 0.42], [0.73, 0]) };
    const vents: { x: number; y: number; side: number; h: number; r: number }[] = [];
    for (let i = 0; i < n; i++) {
      const side = 2 * i / (n - 1) - 1;
      const x = fan * side;
      const y = length * (1 - 0.28 * side * side) * fx.rand.range(0.94, 1.03);
      const base = 0.09 * side * side + fx.rand.range(-0.04, 0.04);
      const root = x - Math.sign(x) * Math.min(Math.abs(x) * 0.64, (y - base) * 0.79);
      const w = girth * Math.min(1, 5.5 / n) * fx.rand.range(0.92, 1.08);
      const phase = fx.rand.angle();
      const h = height * fx.rand.range(0.85, 1.03) * (1 - 0.14 * side * side);
      const r = radius * k * fx.rand.range(0.88, 1.06);
      // Raised spines have a bowed shaft, two bands and a fine bevel along the lit edge.
      const band = fx.rand.range(0.44, 0.55);
      const axis = Math.atan2(x - root, y - base);
      const reach = Math.hypot(x - root, y - base);
      fx.shape(ventQuill, { name: 'quills', pos: [(root + x) / 2, (base + y) / 2],
        size: [1.5 * w * 0.87, 1.5 * reach / 1.68], rot: -axis,
        color: 'accent', color2: 'primary', color3: 'secondary', glow: 0.06,
        p: { band, thickness: 1, flex: u => -0.19 * side + (calm ? 0 : 0.085 * Math.sin(phase + 2 * Math.PI * u)),
          heat: u => 1.15 + (calm ? 0 : 0.32 * Math.sin(phase + 4 * Math.PI * u)) },
        close: settle });

      // A continuous neck stays pinned to each tip, while the loose outer smoke can blow away.
      fx.shape(quillSmoke, { name: 'smoke', pos: [x, y + h * 0.495], size: [r, h * 0.55],
        color: 'accent', color2: 'primary', color3: 'secondary', material: 'smoke', glow: 0,
        p: { seed: phase, phase: u => u * 2 * Math.PI * (calm ? 0 : 1), supply: 1,
          curl: curl * (calm ? 0.45 : 1), drift: 0.19 * side },
        close: { p: { supply: keys([0, 1], [0.65, 0]) }, size: keys([0, 1], [0.64, 1], [0.77, 0]) } });
      vents.push({ x, y, side, h, r });
    }
    for (const { x, y, side, h, r } of vents) {
      fx.sprites({ name: 'wisps', sprite: 'puff', from: { shape: 'point', at: [x, y] },
        rate: 10 * fx.intensity, life: [0.72, 1], dir: Math.PI / 2 - 0.12 * side, spread: 0.46,
        speed: [0.62 * speed * h, speed * h], gravity: -0.7 * h, drag: 0.66,
        wobble: { amp: curl * 0.13, freq: 1.2 }, spin: [-1.2, 1.2],
        size: [0.2 * r / fx.look.chunk, 0.4 * r / fx.look.chunk],
        sizeOver: keys([0, 0.1], [0.35, 0.67], [0.69, 1.2], [1, 0.05]),
        alpha: flat ? 0.78 : 0.55, alphaOver: keys([0, 0.2], [0.32, 1], [0.64, 0.76], [1, 0]),
        material: 'smoke', color: ['secondary', 'primary', 'accent'], glow: 0, close: shut });
    }
    fx.sound('pop', { volume: 0.18, pitch: 0.72 });
  },
});
