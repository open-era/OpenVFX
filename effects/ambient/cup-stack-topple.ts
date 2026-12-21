import { clamp01, defineEffect, ease, fall } from '../../core/index.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { stackCup } from '../../shapes/stack-cup.ts';

export default defineEffect({
  id: 'ambient.cup-stack-topple', category: 'ambient', title: 'Stack of cups falling over',
  use: 'Play at the foot of a cup pyramid when a bump knocks out its supports and the cups tumble across the table.',
  find: {
    en: ['stack of cups falling over', 'knock down a cup pyramid', 'plastic tumblers toppling', 'paper cups tumbling off a stack', 'cup tower collapse'],
    zh: ['一摞杯子倒下', '打翻杯塔', '纸杯金字塔倒塌', '塑料杯滚落'],
  },
  events: ['hit.heavy'], kind: 'debris', objects: ['baseCups', 'upperCups'],
  timing: 'once', duration: 1.85, extent: 2.22, extentMax: 3.25, center: [0, 1.04],
  params: {
    rows: { default: 3, min: 2, max: 4, about: 'Number of tiers in the starting pyramid.' },
    size: { default: 0.63, min: 0.51, max: 0.73, about: 'Size of each tumbler, including the rolled lip.' },
    taper: { default: 0.2, min: 0.09, max: 0.29, about: 'How much narrower the foot is than the mouth.' },
    band: { default: 0.145, min: 0.075, max: 0.25, about: 'Half width of the printed stripe on each cup.' },
    spread: { default: 1, min: 0.72, max: 1.26, about: 'How widely the cups roll apart on landing.' },
    delay: { default: 0.28, min: 0.13, max: 0.46, about: 'Seconds the stack stands before the bottom row gives way.' },
    bounce: { default: 0.36, min: 0.12, max: 0.54, about: 'Fraction of falling speed retained on contact.' },
    depth: { default: 0.58, min: 0.22, max: 0.87, about: 'Distance the cups fan out towards and away from the viewer.' },
  },
  variants: {
    party: { about: 'A tall pyramid of striped red cups clatters across the table.', colors: ['#ff3744', '#961531', '#fff6de'], params: { rows: 4, size: 0.54, band: 0.08, bounce: 0.5 } },
    espresso: { about: 'Three squat little coffee cups drop with a muted knock.', colors: ['#e5ac68', '#73372a', '#ffedc4'], params: { rows: 2, taper: 0.09, size: 0.57, spread: 0.78, bounce: 0.13 }, speed: 1.18 },
    slowSpill: { about: 'Wide mouth cups teeter for longer and roll apart in slow motion.', speed: 0.72, params: { delay: 0.45, spread: 1.25, taper: 0.28, depth: 0.83, band: 0.23 } },
    wicker: { about: 'A stack of warm woven wicker baskets tips and tumbles across the floor.', colors: ['#c8a063', '#6a4824', '#e8cb96'], params: { rows: 3, size: 0.73, taper: 0.28, band: 0.075, spread: 1.1, bounce: 0.18, depth: 0.72 } },
    gelTower: {
      about: 'A tall glossy lime gel tower tips, topples and splatters fat green drops and wide splats across the floor.',
      colors: ['#a4ff4d', '#137a46', '#e0ff94', '#c8ff5e'], params: { rows: 4, size: 0.63, taper: 0.29, band: 0.075, spread: 1.26, delay: 0.16, bounce: 0.12, depth: 0.87 },
      speed: 0.82, intensity: 1.25, glow: 1.35,
      parts: { flecks: { size: 3, sprite: 'drop' }, scuffs: { size: 1.3, speed: 0.55 } },
    },
  },
  build(fx) {
    const { rows, size, taper, band, spread, delay, bounce, depth } = fx.p as Record<
      'rows' | 'size' | 'taper' | 'band' | 'spread' | 'delay' | 'bounce' | 'depth', number>;
    const n = Math.round(rows);
    const k = size * Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const ground = fx.look.floor?.y ?? 0;
    const g = 18 * k * fx.look.gravity;
    const restitution = calm ? 0 : (fx.look.floor?.bounce ?? bounce);
    const slide = 1 - (fx.look.floor?.friction ?? 0.12);
    const D = fx.duration;
    const cups = [];
    for (let row = 0; row < n; row++) {
      for (let col = 0; col < n - row; col++) {
        const lane = col - (n - row - 1) / 2;
        const side = lane < 0 ? -1 : 1;
        const x0 = lane * 1.39 * k;
        const y0 = row * 1.29 * k;
        const zEnd = depth * k * (row % 2 ? 1.46 : -1.18) * fx.rand.range(0.74, 1.25);
        const start = delay + 0.065 * row + 0.036 * col + fx.rand.range(0, 0.028);
        const kick = (row ? 0.43 : 1.78) * k * (calm ? 0 : fx.rand.range(0.78, 1.15));
        const impact = Math.sqrt(Math.max(0, kick * kick + 2 * g * y0));
        const flight = g > 0 ? (kick + impact) / g : D;
        const land = start + flight;
        const direction = lane === 0 && row === 0 ? -1 : side;
        const travel = (lane === 0 ? (row ? 0.94 : 0.81) : row ? 0.55 : 1.22) * spread;
        const delta = direction * k * travel * fx.rand.range(0.89, 1.08) * (calm ? 0.53 : 1);
        const lean = fx.rand.range(0.27, 0.73);
        const spin = row === 1 && col === 0 ? -direction : direction;
        const restAngle = spin * fx.rand.range(1.27, 1.65);
        const finish = 1.6 + row * 0.046 + fx.rand.range(-0.045, 0.045);
        const shrink = (t: number) => {
          const remaining = clamp01((finish - t) / 0.32);
          return remaining * remaining * (3 - 2 * remaining);
        };
        // Resolve the first ballistic arc and two progressively smaller rebounds.
        const pose = (t: number) => {
          const a = Math.max(0, t - start);
          const after = Math.max(0, t - land);
          const rollTime = Math.max(0.33, flight + 0.17);
          const roll = clamp01(a / rollTime);
          const turn = roll * roll * (3 - 2 * roll);
          const rock = calm ? 0 : 0.32 * Math.sin(after * 24) * Math.exp(-after * 6);
          const tip = clamp01((t - start + 0.15) / 0.15);
          const precession = 0.12 * tip * tip * (1 - turn) * (calm ? 0.3 : 1);
          const angle = restAngle * turn + direction * (precession + rock);
          const drift = Math.min(a, flight) + slide * (1 - Math.exp(-after * 5)) / 5;
          const advance = 1 - (1 - roll) ** 2;
          const x = x0 + delta * advance + 0.5 * fx.look.wind * drift * drift + k * direction * precession;
          const z = zEnd * advance;
          let lift = y0 + kick * a - 0.5 * g * a * a;
          if (g > 0 && a >= flight) {
            const first = impact * restitution;
            const second = Math.max(0, after - 2 * first / g);
            lift = second > 0 ? second * (first * restitution - 0.5 * g * second) : after * (first - 0.5 * g * after);
          }
          const scale = k * shrink(t) * (1 + 0.1 * z);
          const tilt = 0.255 + (lean - 0.255) * turn;
          const axis = Math.cos(angle);
          const endY = 0.65 * Math.sqrt(1 - tilt * tilt) * axis;
          const rimY = Math.hypot(Math.sin(angle), tilt * axis);
          const support = Math.max(endY + (0.61 - taper) * rimY, 0.66 * rimY - endY);
          const height = support * scale + Math.max(0, lift);
          return { x, y: ground + height - 0.39 * z, z, angle, tilt, scale };
        };
        cups.push({ row, col, pose, zEnd, land, shrink });
      }
    }
    // One contact patch widens under the whole stack as its supports slide away.
    cups.sort((a, b) => a.zEnd - b.zEnd);
    const patch = (u: number) => {
      const t = u * D;
      const width = 0.78 * n + spread * ease.outCubic(clamp01((t - delay) / 0.49));
      return k * width * clamp01((1.61 - t) / 0.27);
    };
    fx.shape(disc, {
      name: 'shadows', space: 'ground', size: [patch, u => 0.115 * patch(u)],
      color: 'dark', color2: 'dark', alpha: 0.33,
      p: { radius: 0.92, bloom: 0, hole: -0.1 }, glow: 0,
    });
    // Each tier hits in a short flurry, with one spatial emission spanning its contact points.
    for (let row = 0; row < n; row++) {
      const tier = cups.filter(c => c.row === row);
      const land = Math.min(...tier.map(c => c.land));
      if (land < D - 0.34) {
        const hits = tier.map(c => c.pose(c.land));
        const left = Math.min(...hits.map(p => p.x));
        const right = Math.max(...hits.map(p => p.x));
        const x = (left + right) / 2;
        const z = hits[0]!.z;
        const span = right - left + k;
        fx.shape(ring, {
          name: 'scuffs', at: land, dur: 0.19, space: 'ground', pos: [x, -0.39 * z],
          size: [u => span * (0.43 + ease.outCubic(u) * 0.21), u => k * (0.13 + ease.outCubic(u) * 0.21)],
          p: { radius: 0.83, width: u => 0.16 * (1 - u), bloom: 0 }, color: 'accent', color2: 'primary', alpha: fall(0.24),
        });
        fx.field({
          name: 'flecks', at: land, count: 5 * tier.length * fx.intensity, emit: 0.06, sprite: 'spark', life: [0.14, 0.24],
          from3d: { shape: 'box', w: span, h: 0.05 * k, d: 0.3 * k, at: [x, ground + 0.08 * k, z] },
          speed: [2.1 * k, 4.2 * k], dir: Math.PI / 2, spread: 2.5, tilt: 0.21, gravity: 14 * k,
          size: [0.045 * k, 0.088 * k], sizeOver: fall(0.27), aspect: 1.8, color: ['core', 'accent', 'secondary'],
        });
        fx.sound('hit', { at: land, pitch: 1.38 + 0.17 * row, volume: 0.32 - row * 0.055 });
      }
    }
    for (const cup of cups) {
      const p = (u: number) => cup.pose(u * D);
      const alternate = (cup.row + cup.col) % 2 === 1;
      fx.shape(stackCup, {
        name: cup.row ? 'upperCups' : 'baseCups', pos: u => [p(u).x, p(u).y],
        size: u => p(u).scale, rot: u => -p(u).angle, p: { taper, band, tilt: u => p(u).tilt },
        color: alternate ? 'accent' : 'primary', color2: 'secondary', color3: alternate ? 'primary' : 'accent', glow: 0,
      });
    }
    fx.feel({ at: delay + 0.22, shake: 0.075 });
  },
});
