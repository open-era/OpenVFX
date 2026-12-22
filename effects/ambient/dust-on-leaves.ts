import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Curve, Fx } from '../../core/index.ts';
import { leafContains, leafDust, leafSprig } from '../../shapes/dusty-sprig.ts';

type Controls = 'count' | 'grain' | 'settle' | 'sway' | 'drift' | 'spread' | 'coat' | 'leafSize';

/** Half-size of the foliage quad in effect units at leafSize 1. */
const SPRIG_SIZE = 2.05;
/** Vertical centre of the foliage quad in effect units at leafSize 1. */
const SPRIG_Y = -0.14;
/** Seconds: long enough for airborne dust to drift down and collect, short enough to stay ambient. */
const DURATION = 5.6;

/**
 * Shared builder for the normal and reduced-motion versions: a leafy sprig gains a coating of fine dust while
 * powder drifts down through the air and lands on the blades. Reduced motion calms the eddy currents; the core
 * thins the particle count.
 */
function make(fx: Fx<Controls>, calm: boolean): void {
  const { count, grain, settle, sway, drift, spread, coat, leafSize } = fx.p as Record<Controls, number>;
  const scale = leafSize;
  const size = SPRIG_SIZE * scale;
  const posY = SPRIG_Y * scale;
  const flat = fx.look.solid > 0;
  const soft = fx.look.edge > 0.2;
  const eddy = fx.rand.angle();

  // Foliage and its dust coating appear quickly, hold while the dust lands, then shrink away together at the end.
  const show = (u: number): number => ease.smooth(clamp01(u * 16)) * ease.smooth(clamp01((0.985 - u) / 0.065));
  const coatShape: readonly [Curve, Curve] = [u => size * show(u), u => size * show(u)];
  const arrival = (u: number): number => ease.smooth(clamp01((u * DURATION - 0.4) / (DURATION * 0.72)));

  fx.shape(leafSprig, {
    name: 'leaves', facing: 'upright', size: coatShape, pos: [0, posY, 0],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { part: 0 },
  });
  const norm = (x: number, y: number, z: number): readonly [number, number, number] => {
    const l = Math.hypot(x, y, z);
    return [x / l, y / l, z / l];
  };
  // Pure y-axis tilts keep pos.x = 0 and pos.y = posY exact in 2D while z anchors each group onto the upright stem.
  const groups: readonly { part: number; anchorX: number; normal: readonly [number, number, number] }[] = [
    { part: 1, anchorX: -0.27, normal: norm(-0.32, 0, 0.95) },
    { part: 2, anchorX: -0.109, normal: norm(0.30, 0, 0.95) },
    { part: 3, anchorX: 0.109, normal: norm(-0.30, 0, 0.95) },
    { part: 4, anchorX: 0.356, normal: norm(0.28, 0, 0.96) },
  ];
  const anchorPos = (anchorX: number, n: readonly [number, number, number], lift: number) => (u: number): [number, number, number] => {
    const s = size * show(u);
    return [0, posY, (anchorX * n[0] + lift) * s];
  };
  for (const g of groups) {
    fx.shape(leafSprig, {
      name: 'leaves', facing: [g.normal[0], g.normal[1], g.normal[2]], size: coatShape,
      pos: anchorPos(g.anchorX, g.normal, 0),
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { part: g.part },
    });
  }
  for (const g of groups) {
    fx.shape(leafDust, {
      name: 'leafDust', facing: [g.normal[0], g.normal[1], g.normal[2]], size: coatShape,
      pos: anchorPos(g.anchorX, g.normal, 0.012),
      color: 'core', color2: 'primary', color3: 'accent',
      glow: 0.16, p: { coverage: u => coat * 1.25 * arrival(u), grain, part: g.part },
    });
  }

  // The dust shower: a box above the sprig. Grains fall under real gravity with air drag, wander on slow eddies,
  // and stick where they first touch a leaf blade, leaving a small bright speck that sinks into the coating.
  const topY = 2.35 * scale;
  const columnHalf = 1.25 * spread * scale;
  const fallTime = topY / Math.max(0.3, settle);
  const spawnShift = Math.max(-0.55 * scale, Math.min(0.55 * scale, -0.5 * drift * fallTime));
  const swayAmp = sway * (calm ? 0.35 : 1);
  const breeze = drift;
  const finish = 0.9;
  const amount = Math.round(count * fx.intensity);

  fx.sim({
    name: 'dust',
    init(rng) {
      return Array.from({ length: amount }, () => {
        const fine = rng.next() < 0.7;
        const resistance = fine ? 5 : 3.5;
        return {
          x: spawnShift + rng.range(-1, 1) * columnHalf,
          y: topY + rng.range(-0.14, 0.14) * scale,
          vx: 0, vy: 0,
          start: rng.range(0.05, DURATION * 0.4),
          contact: -1,
          phase: rng.angle(),
          mass: rng.range(0.9, 1.12),
          radius: grain * (fine ? rng.range(0.03, 0.052) : rng.range(0.06, 0.094)),
          resistance,
          weight: settle * resistance * (fine ? 0.95 : 1.28),
          tone: rng.next(),
          fine,
          aspect: fine ? 1 : rng.range(1.25, 1.6),
        };
      });
    },
    step(grains, dt, t, _rng, io) {
      const n = Math.round(grains.length * io.density);
      const yMin = -1.95 * scale;
      const yMax = 1.75 * scale;
      for (let i = 0; i < n; i++) {
        const g = grains[i]!;
        if (g.contact < 0 && t >= g.start) {
          const damping = 1 + g.resistance * dt;
          const air = 0.55 * Math.sin(eddy + 2.3 * t + g.y * 1.4) + 0.45 * Math.cos(g.phase + 3.1 * t * g.mass);
          g.vx = (g.vx + dt * (io.wind + (breeze + swayAmp * air * 1.2) * g.resistance)) / damping;
          g.vy = (g.vy + dt * (fx.look.lift - g.weight * g.mass * io.gravity)) / damping;
          const prevY = g.y;
          g.x += dt * g.vx;
          g.y += dt * g.vy;
          const floor = io.floor;
          if (floor && prevY >= floor.y && g.y <= floor.y) {
            g.y = floor.y;
            g.vy = -g.vy * floor.bounce;
            g.vx *= 1 - floor.friction;
          } else if (prevY > g.y && g.y < yMax && g.y > yMin && leafContains(g.x / size, (g.y - posY) / size)) {
            g.contact = t;
          }
        }
      }
    },
    draw(grains, pen, t, io) {
      const n = Math.round(grains.length * io.density);
      const u = t / DURATION;
      const endFade = ease.smooth(clamp01((finish - u) / 0.08));
      for (let i = 0; i < n; i++) {
        const g = grains[i]!;
        if (t >= g.start) {
          const age = t - g.start;
          if (g.contact >= 0) {
            const rest = t - g.contact;
            if (rest < 0.28) {
              const k = ease.outCubic(clamp01(rest / 0.28));
              const vis = (1 - k) * endFade;
              if (vis > 0.004) {
                pen.mark({
                  x: g.x, y: g.y,
                  size: g.radius * (flat ? 0.9 : 1.45) * (1 - 0.75 * k) * (flat ? vis : 1),
                  sprite: 'mote', color: g.tone < 0.6 ? 'core' : g.tone < 0.86 ? 'primary' : 'accent',
                  alpha: flat ? 1 : 0.95 * vis, glow: soft ? 0.9 : 0.14,
                });
              }
            }
          } else {
            const sideVis = ease.smooth(clamp01((columnHalf + 0.55 * scale - Math.abs(g.x - spawnShift)) / 0.4));
            const bottomVis = ease.smooth(clamp01((g.y + 1.9 * scale) / 0.4));
            const birth = ease.smooth(clamp01(age / 0.24));
            const vis = sideVis * bottomVis * endFade * birth;
            if (vis > 0.004) {
              const twinkle = 0.82 + 0.18 * Math.cos(g.phase + age * 3.2 * (calm ? 0.5 : 1));
              const radius = g.radius * (flat ? 0.66 : g.fine ? 1.55 : 1.02) * (0.86 + 0.14 * twinkle);
              pen.mark({
                x: g.x, y: g.y,
                size: radius * (flat ? vis : 1),
                sprite: g.fine ? 'mote' : 'disc',
                aspect: g.aspect,
                rot: g.fine ? 0 : g.phase + age * 0.6 * (calm ? 0.5 : 1),
                color: g.tone < 0.52 ? 'core' : g.tone < 0.84 ? 'primary' : 'accent',
                alpha: flat ? 1 : vis * (0.7 + 0.3 * twinkle),
                glow: soft ? 0.82 : 0.12,
              });
            }
          }
        }
      }
    },
  });

  fx.sound('wind', { at: 0.06, volume: 0.17, pitch: 1.06 });
}

export default defineEffect({
  id: 'ambient.dust-on-leaves',
  title: 'Dust settling on leaves',
  category: 'ambient',
  use: 'Play centred on a leafy branch or plant when fine dust drifts down through still air and settles onto the foliage.',
  find: {
    en: ['fine dust falling onto leaves', 'dust settling on foliage', 'powder drifting down onto leaves', 'dusty leaves in still air', 'pollen settling on a leaf'],
    zh: ['细尘落在树叶上', '灰尘飘落树叶', '叶面上的积尘', '浮尘落在枝叶', '树叶上的细灰'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DURATION,
  center: [0, 0.2],
  extent: 2.4,
  extentMax: 3.2,
  kind: 'motes',
  objects: ['leaves'],
  params: {
    count: { default: 420, min: 160, max: 760, about: 'Number of fine dust grains drifting down through the air.' },
    grain: { default: 1, min: 0.6, max: 1.6, about: 'Size of each airborne grain and of the specks it leaves on the leaves.' },
    settle: { default: 0.9, min: 0.62, max: 1.5, about: 'Settling speed of the dust in still air, in units per second.' },
    sway: { default: 0.38, min: 0.04, max: 0.74, about: 'Strength of the slow eddies that carry the falling dust sideways.' },
    drift: { default: 0.16, min: -0.4, max: 0.4, about: 'Steady breeze in units per second; negative blows the dust to the left.' },
    spread: { default: 1, min: 0.55, max: 1.35, about: 'Width of the falling dust column relative to the foliage.' },
    coat: { default: 0.72, min: 0.22, max: 1.15, about: 'How thickly dust collects on the leaves.' },
    leafSize: { default: 1, min: 0.75, max: 1.25, about: 'Size of the leafy sprig relative to the default.' },
  },
  variants: {
    breeze: {
      about: 'A steady side wind sweeps the dust across the foliage from the left, leaving a light even coat.',
      colors: ['#8fbf4f', '#3f6b3a', '#e8d26b', '#fff4d6'],
      params: { drift: -0.36, sway: 0.62, spread: 1.3, count: 470, coat: 0.5, grain: 0.86, settle: 1.02 },
    },
    pollen: {
      about: 'Warm golden pollen drifts lazily down and dusts a large sunlit sprig.',
      colors: ['#7fae4b', '#3f6b3a', '#f2c14e', '#fff2b8'],
      params: { count: 230, grain: 1.36, settle: 0.7, sway: 0.28, coat: 0.8, leafSize: 1.18 },
    },
    sprinkle: {
      about: 'A quick dense sprinkle of coarse pale powder lands in a thick coat on a small sprig.',
      colors: ['#a9c46c', '#55703c', '#d9b05f', '#fffbe8'],
      params: { count: 680, grain: 1.2, settle: 1.42, sway: 0.2, coat: 1.08, spread: 1.1, leafSize: 0.88 },
    },
    sparse: {
      about: 'A few large lazy specks settle sparsely onto a broad calm sprig.',
      params: { count: 170, grain: 1.5, settle: 0.68, sway: 0.3, coat: 0.42, leafSize: 1.24 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
