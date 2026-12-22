import { clamp01, defineEffect, ease, keys, TAU } from '../../core/index.ts';
import type { Fx, Pen, RngLike, Role } from '../../core/index.ts';
import { huntingShadow } from '../../shapes/school-dodges-shadow.ts';

type Params = 'count' | 'size' | 'spread' | 'clearance' | 'shadowSize' | 'sweep' | 'flutter' | 'bubbles';

interface Fish {
  x0: number;
  ySide: number;
  yRel: number;
  z0: number;
  zSign: number;
  size: number;
  beat: number;
  freq: number;
  tone: number;
}

interface Shoal {
  fish: Fish[];
}

const DURATION = 3.2;
const SWEEP_FROM = -2.55;
const SWEEP_SPAN = 5.1;
// Ground-plane y of the shade: in 3D this lies on the seabed behind the school, and its 2D projection sweeps
// straight through the school at the height where the fish open up around it.
const SHADE_LANE = 1.12;
const TONES = ['primary', 'accent', 'secondary'] as const;

function swim(fx: Fx<Params>, calm: boolean): void {
  const { count, size, spread, clearance, shadowSize, sweep, flutter, bubbles } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const recol = fx.recoloured('shadow');
  const flat = fx.look.solid > 0;
  const n = Math.max(6, Math.round(count * (calm ? 0.6 : 1) * Math.sqrt(fx.intensity)));
  const u0 = 0.07;
  const u1 = u0 + 0.58 * sweep;
  // The shade heads right, faster than the school, and stays visible between u0 and u1.
  const shadowAt = (u: number): number => SWEEP_FROM + SWEEP_SPAN * ((u - u0) / (u1 - u0));
  const shadowTurn = (u: number): number =>
    ease.smooth(clamp01((u - u0) / 0.07)) * ease.smooth(clamp01((u1 - u) / 0.1));
  const visible = (u: number): number =>
    ease.smooth(clamp01(u / 0.06)) * (1 - ease.smooth(clamp01((u - 0.86) / 0.12)));
  const bankOf = (u: number, f: Fish): number => {
    const dx = Math.abs(-1.42 + 2.84 * u + f.x0 - shadowAt(u));
    const inner = shadowSize * 0.22;
    const outer = shadowSize + 0.8 * clearance;
    return (1 - ease.smooth(clamp01((dx - inner) / Math.max(0.08, outer - inner)))) * shadowTurn(u);
  };
  const posOf = (u: number, f: Fish): [number, number, number] => {
    const cx = -1.42 + 2.84 * u;
    const bank = bankOf(u, f);
    const amp = (0.035 + 0.07 * flutter) * (calm ? 0.35 : 1);
    const beat = Math.sin(TAU * f.freq * (0.55 + 0.45 * flutter) * (calm ? 0.3 : 1) * u + f.beat);
    const y = 1.22 + f.yRel + f.ySide * clearance * bank + amp * beat * (0.55 + 0.45 * bank);
    const z = f.z0 + f.zSign * 0.6 * clearance * bank + 0.06 * Math.sin(TAU * 1.1 * u + f.beat * 1.7);
    return [cx + f.x0, y, z];
  };
  const headingOf = (u: number, f: Fish): number => {
    const a = posOf(Math.max(0, u - 0.004), f);
    const b = posOf(Math.min(1, u + 0.004), f);
    return Math.atan2(b[1] - a[1], Math.max(1e-4, b[0] - a[0]));
  };

  // The shade is drawn first so the fish stay on top of it in the flat themes; in 3D it lies on the seabed
  // and the depth buffer keeps the school above it.
  const shadeColor: Role = recol ? 'secondary' : flat ? 'dark' : 'secondary';
  const shadeColor2: Role = recol ? 'primary' : flat ? 'dark' : 'primary';
  const shadeColor3: Role = recol ? 'accent' : flat ? 'dark' : 'accent';
  fx.shape(huntingShadow, {
    name: 'shadow',
    space: 'ground',
    dur: DURATION,
    pos: (u): [number, number, number] => [shadowAt(u), SHADE_LANE, 0],
    size: [(u): number => shadowSize * shadowTurn(u), (u): number => shadowSize * 0.42 * shadowTurn(u)],
    color: shadeColor,
    color2: shadeColor2,
    color3: shadeColor3,
    glow: 0,
    p: { softness: 0.16, shade: recol ? 0.45 : flat ? 1 : 0.34 },
  });

  fx.sim<Shoal>({
    name: 'school',
    init(rng: RngLike): Shoal {
      const fish: Fish[] = [];
      for (let i = 0; i < n; i += 1) {
        const ySide = i % 2 === 0 ? 1 : -1;
        const z0 = rng.range(-0.85, 0.85) * spread;
        fish.push({
          x0: rng.range(-1.12, 1.12) * spread,
          ySide,
          yRel: ySide * rng.range(0.1, 0.44) * spread,
          z0,
          zSign: z0 >= 0 ? 1 : -1,
          size: size * rng.range(0.76, 1.1),
          beat: rng.angle(),
          freq: rng.range(2.4, 4.1),
          tone: (i + rng.int(3)) % 3,
        });
      }
      return { fish };
    },
    step() {},
    draw(shoal: Shoal, pen: Pen, t: number, io) {
      const u = clamp01(t / DURATION);
      const life = visible(u);
      if (life <= 0.001) return;
      const shown = Math.min(shoal.fish.length, Math.round(shoal.fish.length * io.density));
      for (let i = 0; i < shown; i += 1) {
        const f = shoal.fish[i]!;
        const [x, y, z] = posOf(u, f);
        const rot = headingOf(u, f) + 0.2 * flutter * Math.sin(TAU * f.freq * 2 * u + f.beat) * (calm ? 0.3 : 1);
        const r = f.size * k * life;
        pen.mark({ sprite: 'drop', x, y, z, size: r, aspect: 1.7, rot, color: TONES[f.tone]!, alpha: flat ? 1 : life, glow: 0.1 });
        pen.mark({
          sprite: 'mote', x: x + Math.cos(rot) * r * 0.5, y: y + Math.sin(rot) * r * 0.5, z: z + 0.04,
          size: r * 0.34, aspect: 1.4, rot, color: 'core', alpha: flat ? 1 : 0.8 * life, glow: 0.45,
        });
      }
    },
  });

  fx.field({
    name: 'bubbles',
    sprite: 'mote',
    count: bubbles * fx.intensity,
    at: 0.7,
    emit: 1.05,
    life: [0.45, 0.95],
    from3d: { shape: 'box', w: 2.2 * spread, h: 0.6, d: 1.3 * spread, at: [0, 1.22, 0] },
    speed: [0.25, 0.85],
    drag: 1.8,
    gravity: -1.15,
    size: [0.028, 0.07],
    aspect: [0.85, 1.15],
    rot: [0, TAU],
    spin: [-1.2, 1.2],
    sizeOver: keys([0, 0.25], [0.16, 1], [1, 0.72]),
    alphaOver: keys([0, 0], [0.14, 0.85], [0.65, 0.55], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.45,
  });

  fx.field({
    name: 'glints',
    sprite: 'spark',
    count: 22 * fx.intensity,
    at: 0.82,
    emit: 0.95,
    life: [0.24, 0.62],
    from3d: { shape: 'box', w: 2.5 * spread, h: 0.75, d: 1.5 * spread, at: [0, 1.34, 0] },
    speed: [0.5, 2.1],
    drag: 3,
    gravity: 0.7,
    size: [0.02, 0.048],
    aspect: [1.5, 2.7],
    rot: 'velocity',
    sizeOver: keys([0, 0.4], [0.2, 1], [1, 0.35]),
    alphaOver: keys([0, 0], [0.1, 0.95], [0.55, 0.7], [1, 0]),
    color: ['core', 'accent', 'primary'],
    glow: 0.85,
  });

  fx.sound('whoosh', { at: 0.52, volume: 0.26, pitch: 0.72 });
  fx.sound('bubble', { at: 0.9, volume: 0.2, pitch: 1.2 });
}

export default defineEffect({
  id: 'water.school-dodges-shadow',
  title: 'School dodging shadow',
  category: 'water',
  use: 'Place at mid-water where a passing predator shadow sweeps across a shoal: the fish split above and below it and close ranks behind.',
  find: {
    en: ['school of fish dodges shadow', 'shoal parts around a shadow', 'fish scatter from a passing shadow', 'underwater fish school dodging predator shadow', 'bait fish parting and regrouping'],
    zh: ['鱼群避开黑影', '鱼群闪避掠过的阴影', '鱼群分散再聚拢', '水下鱼群避开捕食者影子'],
  },
  events: ['attack.warning'],
  timing: 'once',
  duration: DURATION,
  extent: 3.1,
  extentMax: 4.2,
  center: [0, 1.1],
  kind: 'flock',
  objects: [],
  elemental: true,
  params: {
    count: { default: 26, min: 12, max: 42, about: 'Fish in the school before intensity scaling.' },
    size: { default: 0.24, min: 0.16, max: 0.34, about: 'Half-width of each fish body.' },
    spread: { default: 1, min: 0.7, max: 1.42, about: 'Width, depth and length the school fills.' },
    clearance: { default: 0.62, min: 0.32, max: 1, about: 'How far each fish banks aside as the shadow passes.' },
    shadowSize: { default: 1.4, min: 0.9, max: 1.95, about: 'Half-width of the hunting shadow on the seabed.' },
    sweep: { default: 1, min: 0.72, max: 1.35, about: 'How long the shadow takes to cross the school.' },
    flutter: { default: 1, min: 0.4, max: 1.7, about: 'Strength of each fish tail beat and body wobble.' },
    bubbles: { default: 16, min: 0, max: 34, about: 'Bubbles startled out of the school; 0 for none.' },
  },
  variants: {
    scatter: {
      about: 'A wide, panicked school bursts apart around a broad shadow.',
      colors: ['#9fe3ff', '#2d5f8f', '#ffd27a', '#ffffff'],
      params: { count: 34, spread: 1.32, clearance: 0.98, shadowSize: 1.7, bubbles: 28 },
      speed: 1.05,
    },
    baitBall: {
      about: 'A tight ball of small silver fish darts aside from a narrow, quick shadow.',
      colors: ['#d7f3ff', '#3b648c', '#7fc7ff', '#ffffff'],
      params: { count: 40, size: 0.18, spread: 0.72, clearance: 0.42, shadowSize: 0.95, sweep: 0.78, flutter: 1.4, bubbles: 30 },
      speed: 1.15,
    },
    lazyRay: {
      about: 'A slow, broad shadow drifts across a sparse school of large fish.',
      colors: ['#c7a76b', '#5a4632', '#e8c98a', '#fff4d6'],
      params: { count: 14, size: 0.32, spread: 1.2, clearance: 0.5, shadowSize: 1.9, sweep: 1.3, flutter: 0.6, bubbles: 8 },
      speed: 0.8,
    },
    moonlit: {
      about: 'Pale glowing fish flash bright as a dark shadow slides beneath them.',
      colors: ['#bff6ff', '#2a4a7a', '#6e8cff', '#ffffff'],
      glow: 2,
      params: { count: 28, clearance: 0.8, sweep: 0.95, bubbles: 34 },
      speed: 0.95,
    },
  },
  build(fx) {
    swim(fx, false);
  },
  reduced(fx) {
    swim(fx, true);
  },
});
