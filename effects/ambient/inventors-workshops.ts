import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { workshopDrawer, workshopGear } from '../../shapes/ambient-workshop.ts';

type Param =
  | 'springCount' | 'drawerTilt' | 'bounceKeep' | 'springSize' | 'rollDrag' | 'gearSize' | 'pourTime' | 'heap';

/** The whole play, in seconds. */
const D = 2.7;
/** Seconds the scene takes to go at the end. */
const LEAVE = 0.3;
/** Seconds after the start that the first spring leaves the drawer. */
const POUR_AT = 0.22;
/** Seconds the drawer takes to tip. */
const TIP = 0.34;
/** The bench's own height, where the game gives no floor. */
const BENCH = -1.3;
/** Where the drawer's centre sits. */
const DRAWER: readonly [number, number] = [-1.7, 1.2];
/** Gravity of the falling springs, units per second squared. */
const G = 15;

interface Spring {
  x: number; y: number; vx: number; vy: number; rot: number; spin: number; at: number;
  on: boolean; hits: number; r: readonly [number, number, number]; settled: boolean;
}
interface State { springs: Spring[]; }

/**
 * The spill. A drawer tips, a tangle of springs pours from its lip, bounces on the bench, rolls toward a gear and
 * settles in a crooked heap against it. `calm` is the reduced-motion version: the same drawer and heap, with the
 * springs rolling out gently and no bounce.
 */
function spill(fx: Fx<Param>, calm: boolean): void {
  const p = fx.p;
  const n = Math.max(1, Math.round(p.springCount));
  const tilt = (p.drawerTilt * Math.PI) / 180;
  const gearR = 0.7 * p.gearSize;
  const gearX = 2.3;
  const wallX = gearX - gearR * 0.9;
  const keep = calm ? 0 : p.bounceKeep;
  const stay = (t: number): number => 1 - ease.smooth(clamp01((t - (D - LEAVE)) / LEAVE));
  /** The drawer's angle in radians, positive tipping its open side down: it overshoots a little, then eases back. */
  const angle = (t: number): number => {
    const k = clamp01((t - 0.02) / TIP);
    return tilt * (k < 1 ? ease.outBack(k) : 1);
  };
  const lip = (t: number): [number, number] => {
    const a = angle(t);
    // The drawer's open edge sits at (0.8, 0.6) from its centre; the angle turns it clockwise.
    const ox = 0.95;
    const oy = 0.6;
    return [DRAWER[0] + ox * Math.cos(a) + oy * Math.sin(a), DRAWER[1] - ox * Math.sin(a) + oy * Math.cos(a)];
  };
  const s = 0.13 * p.springSize;

  // The drawer: it tips forward and stays tipped.
  fx.shape(workshopDrawer, {
    name: 'drawer', pos: DRAWER, dur: D, size: [(u) => 1.2 * stay(u * D) + 0.0001, (u) => 0.72 * stay(u * D) + 0.0001],
    rot: (u) => -angle(u * D), color: 'primary', color2: 'core', color3: 'secondary', glow: 0.3, p: { depth: 0.7 },
  });

  // The bench the springs land on: a plain line that draws in first.
  fx.ribbon({
    name: 'bench', dur: D, path: (sx) => [-3.4 + 6.8 * sx, BENCH - 0.1], head: keys([0, 0], [0.1, 1]), width: (u) => 0.14 * stay(u * D),
    taper: () => 1, color: 'secondary', alpha: (u) => stay(u * D), glow: 0.3,
  });

  // The gear the springs roll into: it jolts and turns each time one reaches it.
  fx.shape(workshopGear, {
    name: 'gear', pos: [gearX, BENCH - 0.1 + gearR + 0.05], dur: D, size: (u) => gearR * 1.4 * stay(u * D) + 0.0001,
    rot: (u) => 0.6 * ease.outCubic(clamp01((u * D - 0.9) / 1.4)) * (calm ? 0.4 : 1) + u * 0.02, color: 'accent', color2: 'core', color3: 'secondary', glow: 0.3,
    p: { teeth: 10, hole: 0.22 },
  });

  fx.sim<State>({
    name: 'springs',
    init: (rng) => ({
      springs: Array.from({ length: 40 }, (_, i) => ({
        x: 0, y: 0, vx: 0, vy: 0, rot: rng.range(0, 6.28), spin: rng.range(-9, 9), at: POUR_AT + (i / n) ** 0.9 * p.pourTime + rng.range(0, 0.02),
        on: false, hits: 0, r: [rng.next(), rng.next(), rng.next()], settled: false,
      })),
    }),
    step: (st, dt, t, _rng, io) => {
      const benchY = io.floor ? io.floor.y : BENCH;
      const alive = Math.min(n, Math.floor(40 * io.density));
      st.springs.forEach((sp, i) => {
        if (i >= alive || t < sp.at) return;
        if (!sp.on) {
          sp.on = true;
          const [lx, ly] = lip(sp.at);
          sp.x = lx + (sp.r[0] - 0.5) * 0.25;
          sp.y = ly + (sp.r[1] - 0.5) * 0.15;
          sp.vx = (1.2 + 1.8 * sp.r[2]) * Math.max(0.3, Math.sin(tilt)) * (calm ? 0.6 : 1);
          sp.vy = -0.4 - sp.r[1];
        }
        sp.vy -= G * io.gravity * dt;
        sp.vx += io.wind * dt;
        sp.x += sp.vx * dt;
        sp.y += sp.vy * dt;
        sp.rot += sp.spin * dt;
        // The heap against the gear: the bench rises to it, so springs rest on one another.
        const mound = p.heap * Math.max(0, 1 - Math.max(0, wallX - sp.x) / 1.1) ** 1.5;
        const rest = benchY + 0.05 + s * 1.3 + mound;
        if (sp.y < rest) {
          sp.y = rest;
          if (sp.vy < -1 && keep > 0) {
            sp.vy = -sp.vy * keep;
            sp.vx *= 0.85;
            sp.spin *= 0.7;
            sp.hits++;
          } else {
            sp.vy = 0;
            sp.vx *= Math.exp(-p.rollDrag * dt) * (Math.abs(sp.vx) < 0.3 ? 1 - 5 * dt : 1);
            sp.spin = -sp.vx * 2.2 + (Math.abs(sp.vx) < 0.05 ? 0 : sp.spin * 0.0);
          }
        }
        if (sp.x > wallX - s) {
          sp.x = wallX - s;
          sp.vx = -Math.abs(sp.vx) * 0.25;
        }
        if (sp.y <= rest + 0.001 && Math.abs(sp.vx) < 0.05 && !sp.settled) {
          sp.settled = true;
          sp.vx = 0;
          sp.spin = 0;
        }
      });
    },
    draw: (st, pen, t) => {
      const k = stay(t);
      if (k <= 0) return;
      const roles = ['primary', 'accent', 'secondary'] as const;
      st.springs.forEach((sp) => {
        if (!sp.on) return;
        const c = Math.cos(sp.rot);
        const sn = Math.sin(sp.rot);
        const coils = 5;
        for (let j = 0; j < coils; j++) {
          const o = (j - (coils - 1) / 2) * s * 1.1;
          pen.mark({
            x: sp.x + c * o, y: sp.y + sn * o, size: s * k * 0.6, sprite: 'spark', aspect: 2.6, rot: sp.rot + Math.PI / 2 + (j % 2 === 0 ? 0.75 : -0.75),
            color: j === 0 ? 'core' : roles[(j + Math.floor(sp.r[2] * 3)) % 3] ?? 'primary', glow: 0.5,
          });
        }
      });
    },
  });

  // Dust knocked up where the heap grows.
  if (!calm) {
    fx.sprites({
      name: 'dust', sprite: 'puff', at: POUR_AT + 0.25, count: n * 0.7, emit: p.pourTime + 0.4, life: [0.35, 0.6], from: { shape: 'line', from: [-0.2, BENCH + 0.1], to: [wallX - 0.2, BENCH + 0.1] },
      dir: Math.PI / 2, spread: 0.9, speed: [0.3, 0.9], gravity: -0.4, drag: 1.2, size: [0.12, 0.2], sizeOver: keys([0, 0.4], [0.3, 1], [1, 0.2]),
      alphaOver: keys([0, 0], [0.15, 0.6], [1, 0]), color: ['secondary', 'accent'], glow: 0.1,
    });
  }

  fx.light({ name: 'light', dur: D, color: 'accent', radius: 4, intensity: (u) => (calm ? 0.4 : 0.8) * Math.min(1, u * D / 0.3) * stay(u * D), pos: [0, BENCH + 0.6] });
  fx.feel(calm ? {} : { shake: 0.08 });
  fx.sound('whoosh', { at: 0.05, volume: 0.35, pitch: 0.7 });
  fx.sound('hit', { at: POUR_AT + 0.4, volume: 0.35, pitch: 1.6 });
  fx.sound('coin', { at: POUR_AT + p.pourTime * 0.7 + 0.35, volume: 0.35, pitch: 1.3 });
}

export default defineEffect({
  id: 'ambient.inventors-workshops',
  title: 'Spring drawer spill',
  category: 'ambient',
  kind: 'debris',
  objects: ['drawer', 'bench', 'gear'],
  use: 'A workshop drawer tips over and spills a tangle of springs onto the bench: play it on the bench where the clutter should end up.',
  find: {
    en: ['spring spill', 'drawer spill', 'workshop clutter', 'tinkerer bench', 'loose springs', 'parts falling', 'invention mess', 'gears and springs'],
    zh: ['弹簧散落', '抽屉倒出', '工作台', '发明家工坊', '零件散落', '齿轮弹簧'],
  },
  events: ['item.drop', 'break.wood'],
  timing: 'once',
  duration: D,
  extent: 3.6,
  extentMax: 4.4,
  needs: ['light'],
  source: 'inventors-workshops/spring-drawer-spill',
  params: {
    springCount: { default: 24, min: 8, max: 40, about: 'How many springs pour out of the drawer. Rounded to a whole number.' },
    drawerTilt: { default: 48, min: 25, max: 70, about: 'How far the drawer tips forward, in degrees: shallow lets them slide out, steep sends them out fast.' },
    bounceKeep: { default: 0.45, min: 0.2, max: 0.7, about: 'How much of its speed a spring keeps at each bounce: low thuds once, high keeps bouncing.' },
    springSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of each spring: 0.6 is fine watch-springs, 1.6 chunky coils.' },
    rollDrag: { default: 1.6, min: 0.8, max: 4, about: 'How quickly the springs stop rolling: low rolls them all the way to the gear, high stops them where they land.' },
    gearSize: { default: 1, min: 0.6, max: 1.3, about: 'Size of the gear the springs roll into.' },
    pourTime: { default: 0.7, min: 0.3, max: 0.9, about: 'Seconds the pour takes: short is a tip-out, long a trickle.' },
    heap: { default: 0.4, min: 0, max: 0.8, about: 'How high the heap piles against the gear, in units; 0 leaves them lying flat.' },
  },
  variants: {
    brass: {
      about: 'Warm brass springs and gear: an old clockmaker\'s bench.',
      colors: { primary: '#d9a441', secondary: '#7a4a14', accent: '#ffd98a', core: '#fff3d0' },
    },
    scatter: {
      about: 'A big, bouncy scatter of light coils that bounce far and roll to the edge.',
      params: { springCount: 38, bounceKeep: 0.65, rollDrag: 0.8, springSize: 0.7, drawerTilt: 62 },
    },
    tidy: {
      about: 'A short, quiet pour of a few chunky springs that thud once and stay put.',
      params: { springCount: 10, springSize: 1.5, bounceKeep: 0.22, rollDrag: 3.5, pourTime: 0.4 },
    },
    rivets: {
      about: 'A pour of many tiny steel bits that clatter onto a dark wooden bench.',
      colors: { primary: '#8e9aa5', secondary: '#9a6330', accent: '#b9c3cc', core: '#e4eaee' },
      params: { springCount: 36, springSize: 1, bounceKeep: 0.4, rollDrag: 2.2, pourTime: 0.5, heap: 0.2 },
      parts: { gear: { off: true } },
    },
    bare: {
      about: 'Only the springs: no drawer, no gear and no dust.',
      parts: { drawer: { off: true }, gear: { off: true }, dust: { off: true }, bench: { off: true } },
    },
    hazeSettle: {
      about: 'A drawer tips slowly open and a pale haze billows and parts around the springs as they settle gently in place.',
      colors: { primary: '#b79667', secondary: '#9e9583', accent: '#d8cbb0', core: '#f7efdc' },
      speed: 0.68,
      params: { springCount: 20, drawerTilt: 38, bounceKeep: 0.22, springSize: 0.85, rollDrag: 3.8, gearSize: 0.85, pourTime: 0.9, heap: 0.65 },
      parts: {
        dust: { size: 5.2, density: 4, opacity: 0.75, glow: 3, offset: [0.3, 1.1], brightness: 1.2, delay: -0.1, speed: 0.85, stretch: [1.3, 1] },
        springs: { density: 0.6 },
      },
    },
  },
  build(fx) {
    spill(fx, false);
  },
  reduced(fx) {
    spill(fx, true);
  },
});
