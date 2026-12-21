import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';
import { lot, wallPlan } from '../../shapes/tech-wall-plan.ts';

type Params = 'walls' | 'wallHeight' | 'riseSpeed' | 'gridStep' | 'panels' | 'shadow' | 'ghost' | 'dust';

const DURATION = 3;
/** The first wall's plan appears this long before its panels start to rise, and every wall is locked by BUILT. */
const PLAN = 0.35;
const BUILT = 2.2;
/** The walls and the lot clear away between these shares of the play. */
const CLEAR_FROM = 0.86;
/** ...and are gone by this share, so the stepped themes hold nothing in their last drawings. */
const CLEAR_TO = 0.95;
/** Shape of one panel, as a share of its width. */
const PANEL_ASPECT = 0.75;
/** Depth of the strip of ground. */
const GROUND = 0.3;

/** Both versions share one builder; `calm` is the reduced-motion one: no dust and no camera shake. */
function make(fx: Fx<Params>, calm: boolean): void {
  const p = fx.p as Record<Params, number>;
  const k = fx.intensity;
  const nw = Math.round(p.walls);
  const cols = Math.round(p.panels);
  const rows = Math.round(p.wallHeight);
  const gs = p.gridStep;
  const ph = gs * PANEL_ASPECT;
  const wallW = cols * gs;
  const wallH = rows * ph;
  const gap = gs * 1.3;
  const pitch = wallW + gap;
  const totalW = nw * wallW + (nw - 1) * gap;
  const halfLot = totalW / 2 + p.shadow + 0.5;
  const yGround = 0;
  const depth = gs * 0.72;
  const dustSpread = fx.rand.range(0.8, 1.2) * gs;

  // Every wall rises over `rise` seconds, one after another; the later ones overlap the earlier so the whole job fits.
  const rise = 1 / p.riseSpeed;
  const stagger = nw > 1 ? Math.max(0.1, (BUILT - PLAN - rise) / (nw - 1)) : 0;
  const clear = (u: number): number => (u < CLEAR_FROM ? 1 : 1 - ease.smooth(clamp01((u - CLEAR_FROM) / (CLEAR_TO - CLEAR_FROM))));

  const own = (part: string, plain: Role, painted: Role): Role => (fx.recoloured(part) ? painted : plain);

  // ---- the bare lot: a strip of ground with a mark at every grid step.
  fx.shape(lot, {
    name: 'lot', space: 'ground', pos: [0, yGround - GROUND / 2, 0.008], size: [halfLot, GROUND / 2 + 0.2],
    color: own('lot', 'good', 'secondary'), color2: own('lot', 'core', 'core'), glow: 0, alpha: clear,
    p: { step: gs, ground: GROUND },
  });

  for (let w = 0; w < nw; w += 1) {
    const x = (w - (nw - 1) / 2) * pitch;
    const t0 = PLAN + w * stagger;
    const t1 = t0 + rise;
    const eff = (u: number): number => u * DURATION;
    const plan = (u: number): number => clamp01((eff(u) - (t0 - PLAN)) / 0.3);
    const lockAt = (u: number): number => {
      const s = (eff(u) - t1) / 0.3;
      return s < 0 || s > 1 ? 0 : Math.sin(Math.PI * s);
    };
    const yc = yGround + wallH / 2;
    const halfW = wallW / 2 + 0.12;
    const halfH = wallH / 2 + 0.1;

    // ---- the wall: its plan appears over the lot, and its panels rise out of the ground into the plan.
    const progress = (u: number): number => clamp01((eff(u) - t0) / rise);
    // Each course fills behind the moving faces as its last panel rises into place.
    const split = Math.ceil(rows / 2);
    const wide = wallW / 2 - gs * 0.025;
    for (const [bottom, top] of [[0, split], [split, rows]] as const) {
      const low = bottom * ph + ph * 0.025;
      const high = top * ph - ph * 0.025;
      const last = (top * cols - 1) / (rows * cols - 1);
      fx.mesh({
        name: 'wall', pos: [x, 0, yGround], size: 1,
        geometry: {
          kind: 'extrude', depth, bevel: gs * 0.045,
          outline: [[-wide, low], [wide, low], [wide, high], [-wide, high]],
        },
        alpha: (u) => ease.smooth(clamp01((progress(u) * 1.7 - last * 0.7 - 0.08) / 0.48)) * clear(u),
        color: own('wall', 'dark', 'secondary'), color2: own('wall', 'bad', 'primary'),
        color3: own('wall', 'gold', 'accent'), emissive: 0, rim: 0.12, fallback: 'none',
      });
    }
    fx.shape(wallPlan, {
      name: 'wall', facing: 'upright', pos: [x, yc, depth * 0.51], size: [halfW, halfH], color: own('wall', 'bad', 'primary'), color2: own('wall', 'core', 'core'),
      color3: own('wall', 'gold', 'accent'), glow: 0, alpha: clear,
      p: {
        cols, rows, pw: gs, ph,
        rise: progress,
        lock: lockAt, ghost: (u) => p.ghost * plan(u),
      },
    });

    // ---- its soft cast shadow on the ground, laid when the wall locks, thrown to the side the light comes from.
    const shadowLen = p.shadow;
    fx.shape(disc, {
      name: 'shadow', space: 'ground', pos: [x + shadowLen / 2, yGround - depth / 2, 0.014],
      size: [(wallW + shadowLen) * 0.625, 0.175],
      color: own('shadow', 'dark', 'secondary'), color2: own('shadow', 'dark', 'secondary'), glow: 0,
      alpha: (u) => 0.8 * ease.out(clamp01((eff(u) - t1 + 0.1) / 0.3)) * clear(u) * (eff(u) >= t1 - 0.1 ? 1 : 0),
      p: { radius: 0.736, hole: -1, bloom: 0 },
    });

    // ---- a puff of dust where the wall's last panel settles, and a click as it locks.
    if (!calm) {
      fx.sprites({
        name: 'dust', at: t1 - 0.06, sprite: 'puff', count: p.dust * k, life: [0.3, 0.55],
        depthOffset: (particle) => depth / 2 + particle.r[3] * dustSpread * particle.u,
        from: { shape: 'line', from: [x - wallW / 2, yGround + 0.04], to: [x + wallW / 2, yGround + 0.04] },
        dir: Math.PI / 2, spread: 1.6, speed: [0.3, 0.9], drag: 2.5, size: [0.1, 0.2], sizeOver: keys([0, 0.5], [0.4, 1], [1, 0]),
        color: ['secondary', 'primary'], alpha: 0.55, alphaOver: keys([0, 0], [0.15, 1], [1, 0]), glow: 0.1,
      });
    }
    fx.sound('pop', { at: t1, volume: 0.35, pitch: 1.3 - 0.1 * w });
  }
  fx.sound('rise', { at: PLAN, volume: 0.3, pitch: 0.9 });
  if (!calm) fx.feel({ at: BUILT, shake: 0.03 });
}

export default defineEffect({
  id: 'tech.life-sims',
  title: 'Wall build-up',
  kind: 'growth',
  center: [0, 0.575],
  category: 'tech',
  use: 'A life or building game raises walls on a bare lot: ghost plans appear, panels rise out of the ground one by one and each finished wall locks in with a soft shadow. Play it centred on the plot when the player places a build.',
  find: {
    en: ['build', 'building', 'construction', 'wall', 'walls rising', 'house building', 'blueprint', 'ghost plan', 'place building', 'life sim', 'build mode', 'sandbox'],
    zh: ['建造', '建筑', '盖房子', '墙', '蓝图', '施工', '模拟人生', '建造模式'],
  },
  events: ['ui.confirm', 'level.start'],
  source: 'life-sims/wall-rise-grid',
  timing: 'once',
  duration: DURATION,
  extent: 4.3,
  // Three walls of five wide panels at the largest grid step, with the longest shadows.
  extentMax: 6,
  params: {
    walls: { default: 3, min: 2, max: 3, about: 'Number of walls raised side by side, as a whole number.' },
    wallHeight: { default: 4, min: 2, max: 6, about: 'Rows of panels in each wall, as a whole number: 2 a low garden wall, 6 a tall one.' },
    riseSpeed: { default: 1, min: 0.6, max: 1.8, about: 'How quickly each wall rises: 0.6 slow and deliberate, 1.8 snapping up.' },
    gridStep: { default: 0.45, min: 0.3, max: 0.5, about: 'Width of one panel and so of the grid squares on the lot: 0.3 fine panels, 0.5 big blocks.' },
    panels: { default: 4, min: 3, max: 5, about: 'Panels across each wall, as a whole number.' },
    shadow: { default: 0.6, min: 0.2, max: 1.2, about: 'How far each locked wall casts its shadow along the ground beyond its right side, in units.' },
    ghost: { default: 1, min: 0, max: 1, about: 'Strength of the plan lines drawn before the panels rise: 0 for none, 1 clear outlines.' },
    dust: { default: 8, min: 0, max: 20, about: 'Puffs of dust where each wall settles into place; 0 for none.' },
  },
  variants: {
    blueprint: {
      about: 'A cool blue build with bright plan lines, quick and neat, for an architect or planning mode.',
      colors: ['#3a8bff', '#1d4fb8', '#8fd0ff', '#eaf6ff'], params: { ghost: 1, riseSpeed: 1.5, dust: 3 },
    },
    cabin: {
      about: 'Warm timber walls with a long afternoon shadow and plenty of sawdust, for a cosy cabin build.',
      colors: ['#c4793a', '#7a4320', '#e8b25f', '#fff0d4'], params: { shadow: 1.1, dust: 16, gridStep: 0.5 },
    },
    garden: {
      about: 'Low, slow garden walls of small panels with a short shadow, for a quiet patio or yard.',
      params: { wallHeight: 2, riseSpeed: 0.7, gridStep: 0.34, panels: 5, shadow: 0.3 },
    },
    tower: {
      about: 'Two tall, narrow walls snapping up fast, for a keep or a skyscraper going up.',
      params: { walls: 2, wallHeight: 6, panels: 3, riseSpeed: 1.6, shadow: 0.9 }, scale: 0.85,
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
