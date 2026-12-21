import { defineEffect, hash, Rng } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';

const params = {
  count: { default: 5, min: 3, max: 8, about: 'Number of large sauce dots in the fan.' },
  radius: { default: 0.155, min: 0.105, max: 0.21, about: 'Radius of a full dollop before it flattens.' },
  height: { default: 1.48, min: 0.78, max: 2.02, about: 'Height of the centre hop above the serving surface.' },
  spread: { default: 1.24, min: 0.8, max: 1.65, about: 'Half width of the fan at its first landing.' },
  bounce: { default: 0.55, min: 0.32, max: 0.7, about: 'Share of the landing speed kept for the next hop.' },
  stagger: { default: 0.13, min: 0.03, max: 0.23, about: 'Seconds between the first squeeze and the last dot.' },
  squash: { default: 0.47, min: 0.22, max: 0.68, about: 'How far the sauce spreads sideways at contact.' },
};

const STEP = 1 / 60;

/** Undo the xorshift step of the seeded hash (32-bit lanes). */
function unxor(y: number, k: number): number {
  let x = y >>> 0;
  for (let n = 0; n < 4; n++) x = (y ^ (x >>> k)) >>> 0;
  return x;
}

/**
 * Recover the play's 32-bit seed from the builder's seeded random state (hash(seed, 0xb11d)),
 * so the three fans keep the exact random streams the simulations drew their dots from.
 */
function seedOf(state: number): number {
  const h4 = unxor(state >>> 0, 16);
  const h3 = unxor(Math.imul(h4, 0x7ed1b41d) >>> 0, 15);
  const h2 = unxor(Math.imul(h3, 0xa5cb9243) >>> 0, 16);
  const h1 = unxor(Math.imul(h2, 0x0cf0b109) >>> 0, 13);
  const h0 = unxor(Math.imul((h1 ^ Math.imul(0xb11d, 0xc2b2ae35)) >>> 0, 0x64ea2d65) >>> 0, 15);
  return Math.imul((h0 ^ 0x9e3779b9) >>> 0, 0xa5cb9243) >>> 0;
}

interface Dot {
  x: number; y: number; z: number; vx: number; vy: number; vz: number;
  r: number; start: number; hit: number; rest: boolean; end: number; lean: number;
}

interface Sample {
  x: number; y: number; z: number; vy: number; size: number; w: number; h: number;
  pull: number; lean: number;
}

type Mark = 'nib' | 'rim' | 'body' | 'accent' | 'core' | 'bead';

function squeeze(fx: Fx<keyof typeof params>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const g = 34 * k;
  const up = Math.sqrt(2 * g * k * p.height * (calm ? 0.14 : 1));
  const playSeed = seedOf((fx.rand as unknown as { s: number }).s);
  const side = fx.rand.sign();
  // The engine applies the game's wind, gravity, lift and jitter to every particle before each() runs,
  // at the same acceleration the hop used; the simulated bounce keeps a steady fall and the game's floor.
  const io = { gravity: fx.look.gravity, wind: fx.look.wind, floor: fx.look.floor };
  void io.gravity;
  void io.wind;
  const floorY = io.floor?.y ?? 0;
  const bounce = io.floor?.bounce ?? (calm ? 0.2 : p.bounce);
  const friction = io.floor?.friction ?? 0.69;
  const chunk = fx.look.chunk;

  // Interleave the smaller beads with the big ones rather than covering their faces.
  function fan(name: string, n: number, scale: number, reach: number, delay: number, layer: number) {
    const body: Role = fx.recoloured(name) ? 'primary' : 'good';
    const softness = fx.look.edge;
    const rim: Role = softness > 0.2 && !fx.recoloured(name) ? 'good' : 'secondary';
    const seed = hash(playSeed, layer, 0x51);

    function dots(count: number): Dot[] {
      const rng = new Rng(seed);
      const list: Dot[] = [];
      for (let i = 0; i < count; i++) {
        const lane = side * ((i + 0.5) * 2 / count - 1 + rng.range(-0.28, 0.28) / count);
        const vy = up * Math.sqrt(scale) * (1 - 0.35 * lane * lane) * rng.range(0.86, 1.04);
        const distance = lane * k * p.spread * reach;
        const origin = calm ? 0.76 : 0.27 + 0.2 * Math.min(1, count * scale / 8);
        const start = delay + p.stagger * (0.5 + 0.42 * lane + rng.range(-0.08, 0.08));
        const r = k * scale * p.radius * rng.range(0.82, 1.14);
        const end = fx.duration - rng.range(0.06, 0.21) - (1 - scale) * 0.42;
        const lean = rng.range(-0.3, 0.3);
        // A depth lane for the 3D fan, taken from the dot's own numbers so the 2D drawing stays unchanged.
        const hashed = Math.sin((i + 1) * 12.9898 + start * 78.233 + r * 37.719 + scale * 19.19) * 43758.5453;
        const zLane = (hashed - Math.floor(hashed)) * 2 - 1;
        const zDistance = zLane * k * p.spread * reach * 0.95;
        list.push({
          x: distance * origin, y: floorY, z: zDistance * origin,
          vx: distance * (1 - origin) * g / (2 * vy), vy,
          vz: zDistance * (1 - origin) * g / (2 * vy),
          r, start, hit: -1, rest: false, end, lean,
        });
      }
      return list;
    }

    function sample(index: number, count: number, t: number): Sample | null {
      if (!(index >= 0 && index < count)) return null;
      const d = dots(count)[index]!;
      if (!(t > d.start && t < d.end)) return null;
      let x = d.x, y = d.y, z = d.z, vx = d.vx, vy = d.vy, vz = d.vz;
      let hit = d.hit, rest = d.rest;
      const steps = Math.floor(t / STEP + 1e-6);
      for (let s = 0; s < steps; s++) {
        const ts = s * STEP;
        if (ts >= d.start && ts < d.end && !rest) {
          vy += -g * STEP;
          x += vx * STEP;
          y += vy * STEP;
          z += vz * STEP;
          if (y <= floorY && vy < 0) {
            y = floorY;
            hit = ts;
            vy *= -bounce;
            vx *= 1 - friction;
            vz *= 1 - friction;
            rest = vy < 1.35;
          }
        }
      }
      const size = d.r * (1 + 0.47 * softness) * Math.min(1, (t - d.start) / 0.055, (d.end - t) / 0.24);
      const contact = rest ? 1 : Math.max(0, 1 - (t - hit) / 0.095) ** 2;
      const pull = rest ? 0 : Math.min(1, Math.abs(vy) / up) * (1 - contact);
      const w = size * (1 + p.squash * contact - 0.13 * pull);
      const h = size * (1 - p.squash * contact + 0.29 * pull);
      return { x, y: y + h * 0.8, z, vy, size, w, h, pull, lean: d.lean };
    }

    function emit(mark: Mark, color: Role) {
      fx.sprites({
        name, sprite: 'disc', size: 1, count: n * fx.intensity, life: fx.duration,
        gravity: g,
        color, alphaOver: 1, glow: 0.5,
        flight: { from3d: { shape: 'sphere', at: [0, 0, 0], r: 0 } },
        depthOffset: 0,
        each(part) {
          const s = sample(part.i, part.n, part.age);
          if (!s) { part.size = 0; part.alpha = 0; return; }
          const { w, h, size } = s;
          const x = s.x, y = s.y, z = s.z;
          let mx = x, my = y, mz = z, ms = w, ma = h / w, mr = Math.PI / 2;
          if (mark === 'nib') {
            // The trailing nib retracts into the round drop at the apex.
            if (s.pull <= 0.1) { part.size = 0; part.alpha = 0; return; }
            mx = x - w * s.lean; my = y - Math.sign(s.vy) * h * 0.65; mz = z - w * 0.04;
            ms = w * 0.54 * s.pull; ma = 1.64;
          } else if (mark === 'rim') {
            mz = z - w * 0.05;
          } else if (mark === 'body') {
            mx = x - w * 0.07; my = y + h * 0.1; ms = w * 0.83;
          } else if (mark === 'accent') {
            mx = x - w * 0.23; my = y + h * 0.31; mz = z + w * 0.1;
            ms = w * 0.5; ma = 0.76 * h / w; mr = 0.48;
          } else if (mark === 'core') {
            mx = x - w * 0.39; my = y + h * 0.46; mz = z + w * 0.08;
            ms = size * 0.19; ma = 1.35; mr = 0.56;
          }
          // Add to the engine's place so the game's wind, gravity, lift and jitter still move the dot;
          // the default gravity fall is cancelled so the simulated hop keeps its own pitch.
          const fall = g * (0.5 * part.age * part.age);
          part.x += mx; part.y += my + fall; part.z = mz;
          part.size = ms * chunk; part.aspect = ma; part.rot = mr;
          part.alpha = 1;
        },
      });
    }

    if (scale === 1) {
      emit('nib', rim);
      emit('rim', rim);
      emit('body', body);
      emit('accent', 'accent');
      emit('core', 'core');
    } else if (scale > 0.4) {
      emit('bead', fx.recoloured(name) ? 'accent' : body);
      emit('core', 'core');
    } else {
      emit('bead', body);
    }
  }
  fan('spatter', p.count * 1.6, 0.35, 1.24, 0.08, 0);
  fan('pearls', p.count + 1, 0.58, 1.09, 0.045, 1);
  fan('dollops', p.count, 1, 1, 0, 2);
  fx.sound('pop', { volume: 0.48, pitch: 1.14 });
  fx.sound('pop', { at: 2 * up / g + p.stagger * 0.45, volume: 0.27, pitch: 0.82 });
}

export default defineEffect({
  id: 'liquid.bouncing-condiment-dots',
  title: 'Bouncing green condiment dots',
  category: 'liquid',
  use: 'Play at the surface of a dish when a squeeze of sauce sends glossy dots hopping and settling into dabs.',
  find: {
    en: ['bouncing green condiment dots', 'salsa verde droplets', 'bouncy sauce splatter', 'wasabi beads', 'pesto dollops'],
    zh: ['弹跳的绿色酱料点', '青酱飞溅', '芥末酱滴', '弹起的调味汁'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 1.42, extent: 1.85, extentMax: 2.52, center: [0, 0.74],
  kind: 'drops', objects: [], params,
  variants: {
    salsaVerde: { about: 'A loose shower of small green salsa beads for a fresh garnish.',
      colors: ['#78c936', '#286523', '#cef35a', '#fffcca'], params: { count: 8, radius: 0.115, spread: 1.54 } },
    ketchup: { about: 'Three heavy tomato-red splats make a short, sticky landing.',
      colors: ['#ed3323', '#8f1617', '#ff9452', '#fff1bf'], params: { count: 3, height: 0.88, radius: 0.205, bounce: 0.35, squash: 0.62 } },
    mustard: { about: 'A quick narrow squirt of golden mustard skips high off the plate.',
      colors: ['#ffc014', '#bb5a0c', '#ffe66b', '#ffffdb'], speed: 1.24, params: { spread: 0.86, height: 1.92, stagger: 0.21 } },
  },
  build(fx) { squeeze(fx, false); },
  reduced(fx) { squeeze(fx, true); },
});
