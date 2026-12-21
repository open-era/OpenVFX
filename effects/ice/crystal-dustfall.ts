import { defineEffect, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';

interface Sample { x: number; y: number; z: number; age: number }
interface Flight { xs: number[]; ys: number[]; hist: Sample[]; firstN: number; K: number }
interface Rec { i: number; j: number }

const DT = 1 / 60;

function build(fx: Fx) {
  const { count, spread, drop, size, cut, drift, linger, scatter, powder, ribbon } = fx.p as Record<
    'count' | 'spread' | 'drop' | 'size' | 'cut' | 'drift' | 'linger' | 'scatter' | 'powder' | 'ribbon', number>;
  const look = fx.look;
  const calm = fx.reduced;
  const height = drop * (calm ? 0.4 : 1);
  const n = Math.max(2, Math.round(count * Math.sqrt(fx.intensity)));
  const soft = look.solid === 0;
  const scale = Math.pow(fx.intensity, 0.24) * (soft ? 1.38 : 0.84);
  const grow = fade(0.13, 0.19);
  const start = fx.rand.next();
  // The shower fills a real volume: x follows the golden-ratio lane and z a second low-discrepancy
  // sequence, both derived from the existing start so every seeded x/y value and the flat
  // projection stay exactly the same. Each shard's depth drifts outward with the same sign.
  const depth = spread * 0.62;
  const seeds = Array.from({ length: n }, (_, i) => {
    const lane = (start + i * 0.618034) % 1;
    const zLane = (start * 3.7 + i * 0.754877666) % 1;
    const life = fx.rand.range(0.92, 1.14);
    return {
      at: (i + fx.rand.range(0, 0.6)) * 0.62 / n, life,
      x: (lane - 0.5) * spread, y: height * fx.rand.range(0.38, 0.56),
      z: (zLane - 0.5) * depth,
      vx: fx.rand.range(-1, 1) * drift * (calm ? 0.2 : 1),
      vz: (zLane - 0.5) * 2 * drift * (calm ? 0.2 : 1) * 0.85,
      width: size * scale * fx.rand.range(0.78, 1.14), aspect: cut * fx.rand.range(0.84, 1.13),
      lean: fx.rand.range(-0.55, 0.55), phase: fx.rand.angle(), flash: fx.rand.range(0.31, 0.77),
    };
  });

  // Replay the shard's fixed-step flight once, so each sprite can draw it at any age: the same
  // positions and powder history in the flat view, plus a real depth axis in the spatial view.
  const io = { gravity: 1, wind: 0, floor: look.floor ?? null };
  const flights: Flight[] = seeds.map(seed => {
    let x = seed.x, y = seed.y, vx = seed.vx, vy = 0;
    const xs = [x], ys = [y];
    const hist: Sample[] = [];
    let firstN = -1;
    const steps = Math.ceil(fx.duration / DT) + 2;
    for (let k = 0; k < steps; k += 1) {
      const age = k * DT - seed.at;
      if (age >= 0 && age < seed.life) {
        vx += io.wind * DT;
        vy -= 2 * height * io.gravity * DT / (seed.life * seed.life);
        x += vx * DT;
        y += vy * DT;
        if (io.floor && y < io.floor.y) {
          y = io.floor.y;
          vy = Math.abs(vy) * io.floor.bounce;
          vx *= 1 - io.floor.friction;
        }
        if (firstN < 0) firstN = k;
        xs.push(x);
        ys.push(y);
        hist.push({ x, y, z: seed.z + seed.vz * age, age });
      }
    }
    return { xs, ys, hist, firstN: firstN < 0 ? 0 : firstN, K: hist.length };
  });
  const stepsAt = (i: number, t: number): number => {
    const flight = flights[i]!;
    const want = Math.floor(t / DT + 1e-6);
    return Math.min(Math.max(want - flight.firstN, 0), flight.K);
  };

  // The game's forces act on each particle's place before each() runs. The layers declare a
  // gravity so the core ships that pull, and each() adds its authored place on top of the pull
  // instead of replacing it: every force still moves the shower.
  const gravityG = 2 * height / (1.03 * 1.03);
  const baseLift = look.element?.lift ?? 0;
  const lift = (t: number): number => (-gravityG + baseLift) * (0.5 * t * t);

  // Wake samples: newest first per shard (the order the powder plume hangs in), split by the
  // three-way mark pattern and the ribbon that twists around the same track.
  const recA: Rec[] = [];
  const recB: Rec[] = [];
  const recRibbon: Rec[] = [];
  flights.forEach((flight, i) => {
    for (let j = flight.hist.length - 1; j >= 0; j -= 1) (j % 3 ? recA : recB).push({ i, j });
    for (let j = flight.hist.length - 2; j >= 0; j -= 1) recRibbon.push({ i, j });
  });

  const layerLife = fx.duration + 1;
  const base = {
    at: 0, life: layerLife, emit: 0, from: { shape: 'point' as const },
    speed: 0, gravity: gravityG, orbit: 0, drag: 0, size: 1, aspect: 1, rot: 0,
    alpha: 1, alphaOver: 1, depthOffset: 0,
  };

  // Two powder looks: the small grains and the soft puff on every third sample.
  const powderLayer = (rec: Rec[], sprite: 'disc' | 'mote' | 'puff', role: 'accent' | 'secondary',
    sizeMul: number, alphaMul: number) => {
    fx.sprites({
      ...base, name: 'wake', sprite, count: powder > 0 ? rec.length : 0, color: role, glow: 0.32,
      each(p) {
        const r = rec[p.i];
        const t = p.age;
        if (!r) { p.alpha = 0; return; }
        const seed = seeds[r.i]!;
        const age = t - seed.at;
        if (!(age > 0) || age >= seed.life + linger) { p.alpha = 0; return; }
        if (r.j >= stepsAt(r.i, t)) { p.alpha = 0; return; }
        const h = flights[r.i]!.hist[r.j]!;
        const s = (age - h.age) / linger;
        const release = Math.max(0, (age - seed.life) / linger);
        const weight = grow(h.age / seed.life) * (1 - s * s) * Math.max(0, 1 - 1.65 * release);
        if (!(s < 1) || !(weight > 0)) { p.alpha = 0; return; }
        const phase = seed.phase + r.j * 2.4 + 1.5 * Math.sin(r.j * 4.72 + seed.phase);
        const radius = scatter * (0.15 + s) * (0.95 + 0.45 * Math.sin(r.j * 1.87)) * (calm ? 0.5 : 1);
        const x = h.x + radius * Math.cos(phase);
        const y = h.y + radius * 0.46 * Math.sin(phase * 1.7);
        const grain = powder * scale * weight * (0.86 + 0.32 * Math.cos(phase * 1.3));
        p.x += x;
        p.y += (io.floor ? Math.max(io.floor.y, y) : y) - lift(t);
        p.z = h.z + radius * 0.58 * Math.sin(phase * 1.3 + 0.7);
        p.size = grain * sizeMul * look.chunk;
        p.aspect = 1;
        p.rot = 0;
        p.alpha = soft ? (1 - s * s) * alphaMul : 1;
      },
    });
  };
  powderLayer(recA, soft ? 'disc' : 'mote', 'accent', 0.66, 0.92);
  powderLayer(recB, 'puff', 'secondary', soft ? 2.25 : 1.52, 0.7);

  // Twisting ribbon in the wake, only for the ribbon parameter. Its colour moves through three
  // roles along the track, so three layers share the samples and each draws the role it owns.
  const ribbonLayer = (role: 'secondary' | 'primary' | 'accent') => {
    fx.sprites({
      ...base, name: 'wake', sprite: 'square', count: ribbon > 0 ? recRibbon.length : 0, color: role, glow: 0.24,
      each(p) {
        const r = recRibbon[p.i];
        const t = p.age;
        if (!r) { p.alpha = 0; return; }
        const seed = seeds[r.i]!;
        const flight = flights[r.i]!;
        const age = t - seed.at;
        if (!(age > 0) || age >= seed.life + linger) { p.alpha = 0; return; }
        const j = r.j;
        if (j + 1 >= stepsAt(r.i, t)) { p.alpha = 0; return; }
        const h = flight.hist[j]!;
        const hLast = flight.hist[j + 1]!;
        const s = (age - h.age) / linger;
        if (!(s < 1) || (s > 0.64 ? 'secondary' : r.i % 2 ? 'primary' : 'accent') !== role) { p.alpha = 0; return; }
        const release = Math.max(0, (age - seed.life) / linger);
        const weight = grow(h.age / seed.life) * (1 - s * s) * Math.max(0, 1 - 1.65 * release);
        const sLast = (age - hLast.age) / linger;
        const x = h.x + s * 0.13 * Math.sin(11 * h.age + seed.phase);
        const lastX = hLast.x + sLast * 0.13 * Math.sin(11 * hLast.age + seed.phase);
        const dx = lastX - x, dy = hLast.y - h.y;
        const w = ribbon * scale * weight * (0.7 + 0.3 * Math.sin(17 * h.age + seed.phase));
        const length = Math.hypot(dx, dy);
        if (!(length > 0.001) || !(w > 0.001)) { p.alpha = 0; return; }
        p.x += x + dx / 2;
        p.y += h.y + dy / 2 - lift(t);
        const zTwist = h.z + s * 0.13 * Math.cos(11 * h.age + seed.phase);
        const zLast = hLast.z + sLast * 0.13 * Math.cos(11 * hLast.age + seed.phase);
        p.z = (zTwist + zLast) / 2;
        p.size = w * look.chunk;
        p.aspect = (length * 0.75 + w * 0.34) / w;
        p.rot = Math.atan2(dy, dx);
        p.alpha = 1;
      },
    });
  };
  ribbonLayer('secondary');
  ribbonLayer('primary');
  ribbonLayer('accent');

  // Falling crystal bodies: one cut diamond per shard.
  fx.sprites({
    ...base, name: 'shards', sprite: 'diamond', count: n, color: 'secondary', glow: 0.08,
    each(p) {
      const seed = seeds[p.i];
      const t = p.age;
      if (!seed) { p.alpha = 0; return; }
      const age = t - seed.at;
      if (!(age > 0) || age >= seed.life) { p.alpha = 0; return; }
      const u = age / seed.life;
      const kSteps = stepsAt(p.i, t);
      const flight = flights[p.i]!;
      const turn = seed.phase + u * (calm ? 0.5 : 4.1);
      p.x += flight.xs[kSteps]!;
      p.y += flight.ys[kSteps]! - lift(t);
      p.z = seed.z + seed.vz * age;
      p.size = seed.width * grow(u) * look.chunk;
      p.aspect = seed.aspect;
      p.rot = Math.PI / 2 + seed.lean + 0.24 * Math.sin(turn);
      p.alpha = 1;
    },
  });

  // Two cut facets riding on each shard: a broad lit face and a thin bright edge.
  fx.sprites({
    ...base, name: 'facets', sprite: 'diamond', count: n, color: 'primary', glow: 0.2,
    each(p) {
      const seed = seeds[p.i];
      const t = p.age;
      if (!seed) { p.alpha = 0; return; }
      const age = t - seed.at;
      if (!(age > 0) || age >= seed.life) { p.alpha = 0; return; }
      const u = age / seed.life;
      const kSteps = stepsAt(p.i, t);
      const flight = flights[p.i]!;
      const turn = seed.phase + u * (calm ? 0.5 : 4.1);
      const rot = Math.PI / 2 + seed.lean + 0.24 * Math.sin(turn);
      const width = seed.width * grow(u);
      const offset = width * 0.24 * Math.cos(turn);
      p.x += flight.xs[kSteps]! - Math.sin(rot) * offset;
      p.y += flight.ys[kSteps]! + Math.cos(rot) * offset - lift(t);
      p.z = seed.z + seed.vz * age + width * 0.24 * Math.sin(turn);
      p.size = width * 0.65 * look.chunk;
      p.aspect = seed.aspect * 1.44;
      p.rot = rot + 0.11;
      p.alpha = 1;
    },
  });
  fx.sprites({
    ...base, name: 'facets', sprite: 'diamond', count: n, color: 'accent', glow: 0.28,
    each(p) {
      const seed = seeds[p.i];
      const t = p.age;
      if (!seed) { p.alpha = 0; return; }
      const age = t - seed.at;
      if (!(age > 0) || age >= seed.life) { p.alpha = 0; return; }
      const u = age / seed.life;
      const kSteps = stepsAt(p.i, t);
      const flight = flights[p.i]!;
      const turn = seed.phase + u * (calm ? 0.5 : 4.1);
      const rot = Math.PI / 2 + seed.lean + 0.24 * Math.sin(turn);
      const width = seed.width * grow(u);
      p.x += flight.xs[kSteps]! + Math.sin(rot) * width * 0.32;
      p.y += flight.ys[kSteps]! - Math.cos(rot) * width * 0.32 - lift(t);
      p.z = seed.z + seed.vz * age + width * 0.28 * Math.sin(turn + 1.1);
      p.size = width * 0.28 * look.chunk;
      p.aspect = seed.aspect * 2.45;
      p.rot = rot - 0.15;
      p.alpha = 1;
    },
  });

  // A four-point glint where a face catches the light during the fall.
  fx.sprites({
    ...base, name: 'glints', sprite: 'star', count: n, color: 'core', glow: 0.85,
    each(p) {
      const seed = seeds[p.i];
      const t = p.age;
      if (!seed) { p.alpha = 0; return; }
      const age = t - seed.at;
      if (!(age > 0) || age >= seed.life) { p.alpha = 0; return; }
      const u = age / seed.life;
      const shine = Math.max(0, 1 - Math.abs(u - seed.flash) / 0.2);
      if (!(shine > 0)) { p.alpha = 0; return; }
      const kSteps = stepsAt(p.i, t);
      const flight = flights[p.i]!;
      const turn = seed.phase + u * (calm ? 0.5 : 4.1);
      const rot = Math.PI / 2 + seed.lean + 0.24 * Math.sin(turn);
      const width = seed.width * grow(u);
      p.x += flight.xs[kSteps]! + Math.cos(rot) * width * seed.aspect * 0.46;
      p.y += flight.ys[kSteps]! + Math.sin(rot) * width * seed.aspect * 0.46 - lift(t);
      p.z = seed.z + seed.vz * age;
      p.size = width * 1.16 * shine * look.chunk;
      p.aspect = 1;
      p.rot = 0.22;
      p.alpha = 1;
    },
  });

  fx.sound('sparkle', { at: 0.14, volume: 0.32, pitch: 1.36 });
  fx.sound('sparkle', { at: 0.65, volume: 0.2, pitch: 0.96 });
}

export default defineEffect({
  id: 'ice.crystal-dustfall', title: 'Falling crystals with dust trails', category: 'ice',
  use: 'Place at the centre of a crystal shower to leave a separate plume of powder behind each falling shard.',
  find: {
    en: ['falling crystal shards trailing dust', 'powder trails behind falling gems', 'dusty crystal rain'],
    zh: ['下落的水晶碎片拖着粉尘', '带尘尾的冰晶雨', '宝石坠落粉尘轨迹'],
  },
  events: ['spell.cast'], elemental: true, timing: 'once', duration: 2.24,
  extent: 2.6, extentMax: 3.45, kind: 'drops', objects: [],
  params: {
    count: { default: 8, min: 4, max: 12, about: 'Number of separately falling crystals.' },
    spread: { default: 3.8, min: 2.6, max: 4.6, about: 'Width of the shower at its source.' },
    drop: { default: 3.65, min: 2.6, max: 4.5, about: 'Distance a shard falls under normal gravity.' },
    size: { default: 0.16, min: 0.115, max: 0.21, about: 'Half width of a crystal at full size.' },
    cut: { default: 2.25, min: 1.45, max: 2.9, about: 'Length of a cut shard relative to its width.' },
    drift: { default: 0.43, min: 0.08, max: 0.68, about: 'Sideways speed of separating shards.' },
    linger: { default: 0.34, min: 0.2, max: 0.46, about: 'Seconds a track hangs in the air.' },
    scatter: { default: 0.18, min: 0.07, max: 0.32, about: 'How far the powder spreads from the path.' },
    powder: { default: 0.09, min: 0, max: 0.14, about: 'Size of the powder grains, 0 for none.' },
    ribbon: { default: 0, min: 0, max: 0.105, about: 'Half width of a twisting ribbon in the wake, 0 for none.' },
  },
  variants: {
    ribbons: { about: 'Each falling shard pulls a broad twisting silk ribbon instead of dust.',
      params: { powder: 0, ribbon: 0.09, linger: 0.46, count: 6, size: 0.19 }, colors: ['#58dbff', '#584bc9', '#ff8bca'] },
    boulders: { about: 'Four broad, heavy gemstones shed coarse mineral flour.',
      params: { count: 4, cut: 1.55, powder: 0.14, size: 0.21, scatter: 0.29 }, speed: 0.82 },
    needles: { about: 'A quick shower of thin golden splinters leaves fine straight tracks.',
      colors: ['#ffba43', '#bf5023', '#fff4ad'], params: { count: 12, size: 0.12, cut: 2.9, scatter: 0.08, drift: 0.1 }, speed: 1.25 },
  },
  build, reduced: build,
});
