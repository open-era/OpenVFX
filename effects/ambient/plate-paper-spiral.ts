import { defineEffect, keys } from '../../core/index.ts';
import { foldedSlip, glazedDish, stackGlaze } from '../../shapes/plate-paper-spiral.ts';

export default defineEffect({
  id: 'ambient.plate-paper-spiral',
  title: 'Paper spiraling off ceramic plates',
  category: 'ambient',
  use: 'Place at the top of a stack of dishes when a gust lifts loose paper into a corkscrew.',
  find: {
    en: ['paper spiraling off ceramic plates', 'paper scraps twisting up from dishes', 'slips of paper swirling above porcelain', 'whirlwind of order tickets', 'paper lifting off stacked saucers'],
    zh: ['纸片从陶瓷盘上螺旋飞起', '瓷碟上的纸条旋转上升', '纸片旋风', '餐盘上的点菜单飞起'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 2.32, center: [0, 0.93], extent: 1.94, extentMax: 2.58,
  kind: 'vortex', objects: ['plates'],
  params: {
    radius: { default: 1.43, min: 1, max: 1.8, about: 'Half-width of the ceramic plate stack.' },
    count: { default: 7, min: 4, max: 10, about: 'Number of paper slips lifted in sequence.' },
    size: { default: 0.34, min: 0.23, max: 0.46, about: 'Half-length of a loose sheet before it turns edge-on.' },
    spread: { default: 1.24, min: 0.74, max: 1.64, about: 'Outer radius of the widening paper spiral.' },
    height: { default: 2.55, min: 1.84, max: 3.12, about: 'Height the paper climbs above the top plate.' },
    turns: { default: 1.48, min: 0.85, max: 2, about: 'Revolutions each sheet makes as it rises.' },
    flutter: { default: 0.68, min: 0.18, max: 1, about: 'Depth of the rocking and curling of the paper.' },
    stagger: { default: 0.92, min: 0.46, max: 1.02, about: 'Seconds between the first and last sheets lifting off.' },
  },
  variants: {
    teaHouse: {
      about: 'A few large tickets float slowly above blue and white china.',
      colors: ['#488cc7', '#16387b', '#ebad65', '#fff5dc'], speed: 0.79,
      params: { count: 4, size: 0.45, turns: 0.93, flutter: 0.32, spread: 0.95 },
    },
    flurry: {
      about: 'A fast burst of small, tightly curled scraps scatters over a wide setting.',
      speed: 1.35, params: { count: 10, spread: 1.62, size: 0.24, turns: 1.87, flutter: 1, stagger: 0.54 },
    },
    looseNotes: {
      about: 'A tall narrow coil of rose notes rises directly from an existing tabletop.',
      objects: false, colors: ['#e2627c', '#912453', '#ffc277', '#fff1cf'],
      params: { spread: 0.78, height: 3.1, size: 0.38, stagger: 0.95 },
    },
  },
  build(fx) {
    const { radius, count, size, spread, height, turns, flutter, stagger } = fx.p as Record<
      'radius' | 'count' | 'size' | 'spread' | 'height' | 'turns' | 'flutter' | 'stagger', number>;
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const stack = keys([0, 0.85], [0.055, 1], [0.64, 1], [0.75, 0.87], [0.85, 0.4], [0.93, 0]);
    const width = (u: number) => k * radius * stack(u);
    // The lip of each course flares out from the foot of the next dish.
    const offsets = [fx.rand.range(-0.043, 0.043), fx.rand.range(-0.043, 0.043), fx.rand.range(-0.043, 0.043)];
    const dish = (i: number) => {
      const offset = offsets[2 - i]!;
      return { shape: glazedDish, spec: {
        name: 'plates', dur: 2.32, size: [width, (u: number) => 0.41 * width(u)] as const,
        pos: (u: number) => [offset * width(u), (0.30 - i * 0.136) * width(u)] as const,
        color: 'core', color2: i === 1 ? 'accent' : 'primary', color3: 'secondary', glow: 0, p: { trim: 18 },
      } } as const;
    };
    fx.mesh({
      name: 'plates', dur: 2.32, size: width, fallback: dish(2),
      geometry: { kind: 'lathe', segments: 18, profile: [
        [0.63, 0], [0.67, 0.025], [0.83, 0.092], [0.86, 0.12], [0.82, 0.135],
        [0.67, 0.137], [0.67, 0.255], [0.85, 0.32], [0.88, 0.354], [0.87, 0.364],
      ] },
      color: 'core', color2: 'primary', color3: 'secondary', rim: 0.65, emissive: 0,
    });
    fx.mesh({
      name: 'plates', dur: 2.32, size: width, fallback: dish(1),
      geometry: { kind: 'lathe', segments: 18, profile: [[0.66, 0.135], [0.85, 0.214], [0.84, 0.25]] },
      color: 'accent', color2: 'secondary', color3: 'core', emissive: 0,
    });
    fx.shape(stackGlaze, {
      name: 'plates', dur: 2.32, size: width, facing: 'floor', pos: u => [0, 0.368 * width(u), 0],
      color: 'core', color2: 'primary', color3: 'secondary', glow: 0,
      p: { trim: 18, bottom: offsets[0]!, middle: offsets[1]!, top: offsets[2]! },
    });

    const n = Math.max(3, Math.min(10, Math.round(count * k)));
    const start = fx.rand.range(-1.2, 1.2);
    const open = keys([0, 0.38], [0.12, 1], [0.68, 1], [0.82, 0.78], [0.97, 0]);
    const motion = calm ? 0.22 : 1;
    for (let i = 0; i < n; i++) {
      const at = stagger * i / (n - 1);
      const dur = 2.18 - stagger;
      const phase = start + fx.rand.range(-0.15, 0.15) + (calm ? i * 1.7 : 0);
      const bend = fx.rand.range(0, 6.28);
      const orbit = fx.rand.range(0.8, 1.04) * spread * (calm ? 0.74 : 1);
      const half = size * k * fx.rand.range(0.83, 1.12);
      const angle = (u: number) => phase + 2 * Math.PI * turns * motion * u * (1.21 - 0.21 * u);
      const reach = (u: number) => k * (radius * 0.19 * (1 - u) + orbit * (1 - (1 - u) ** 2));
      const depth = (u: number) => reach(u) * Math.sin(angle(u));
      const launch = fx.partOff('plates') ? 0 : 0.36 * width(at / 2.32);
      const track = (u: number): [number, number, number] => {
        const climb = height * u * (1.1 - 0.1 * u) * (calm ? 0.64 : 1);
        const y = launch * (1 - u) + k * (0.07 + climb) + 0.115 * depth(u);
        return [reach(u) * Math.cos(angle(u)), y, depth(u)];
      };
      const flap = (u: number) => bend + motion * 13 * u;
      const paperSize = (u: number) => half * open(u) * (1 - 0.14 * Math.sin(angle(u)));
      // The outer slips trace smooth currents; the middle one sheds a spiral of torn corners.
      if (i === 0 || i === n - 1) fx.ribbon({
        name: 'draft', at, dur, segments: 20,
        path: (s, u) => track(Math.max(0, u - (1 - s) * 0.195 * open(u))),
        width: u => paperSize(u) * 0.21 * Math.min(1, 12 * u), taper: s => Math.sin(Math.PI * s),
        color: ['secondary', 'primary', 'accent'], glow: 0.12,
      });
      if (i === Math.floor(n / 2)) {
        const u = 0.22;
        const [x, y] = track(u);
        const a = angle(u);
        const chip = paperSize(u) * 0.33;
        const tangent = 1.6 * reach(u) * turns * motion / dur;
        const across = -tangent * Math.sin(a);
        const up = height * k * (calm ? 0.22 : 0.42) / dur;
        const away = tangent * Math.cos(a);
        fx.sprites({
          name: 'draft', at: at + dur * u, emit: dur * 0.26, life: dur * 0.48,
          count: 2 * n, sprite: 'shard', from: { shape: 'disc', at: [x, y], r: half },
          flight: { from3d: { shape: 'sphere', at: [x, y, depth(u)], r: half },
            tilt: Math.atan2(away, Math.hypot(across, up)), dragZ: 2 },
          dir: Math.atan2(up, across), spread: 0.72, speed: Math.hypot(across, up, away),
          drag: 2, gravity: -k * flutter, spin: motion * Math.cos(flap(u)) * 8,
          size: [chip * 0.58, chip], aspect: 1.45, sizeOver: t => Math.sin(Math.PI * t),
          color: ['secondary', 'primary', 'accent'], glow: 0.12,
        });
      }
      fx.shape(foldedSlip, {
        name: 'paper', at, dur, pos: track,
        facing: [0.55 * Math.sin(bend), 0.36 + 0.35 * Math.cos(bend), 1],
        size: [paperSize, u => paperSize(u) * (0.92 - 0.46 * flutter * Math.cos(flap(u)))],
        rot: u => 0.23 + flutter * 0.84 * Math.sin(flap(u)) + 0.27 * Math.cos(angle(u)),
        color: i % 2 === 1 ? 'accent' : 'core', color2: i % 2 === 1 ? 'primary' : 'accent', color3: 'secondary',
        glow: 0, p: { curl: u => 0.25 * flutter * Math.sin(flap(u) + 0.7) },
      });
    }
    fx.sound('whoosh', { at: 0.09, pitch: 1.18, volume: 0.45 });
    fx.sound('sparkle', { at: stagger, pitch: 1.46, volume: 0.18 });
  },
});
