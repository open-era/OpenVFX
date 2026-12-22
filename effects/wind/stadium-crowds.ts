import { defineEffect, ease, hash01, TAU } from '../../core/index.ts';
import type { Fx, Role, SimIo, Sprite } from '../../core/index.ts';
import { stadiumBowl } from '../../shapes/wind-bowl.ts';

type Params =
  | 'radius' | 'sections' | 'tiers' | 'squash' | 'speed' | 'armHeight' | 'hold' | 'waves' | 'sway' | 'cheer' | 'flashes';

/** Sim steps are 1/60 s: drawing moves the wave on by the part of a step since the last one. */
const STEP = 1 / 60;
/** Seat columns in each section. */
const COLS = 3;
/** Seconds a section takes to stand up, and to sit back down. */
const RISE = 0.3;
const DROP = 0.45;
/** The bowl's outer edge and pitch edge inside its quad (shares of the quad's half-width). */
const OUT = 0.92;
const PITCH = 0.5;
/** Where the wave begins to show: marks grow in over this many seconds, as a sim is not faded in by `attack`. */
const GROW = 0.3;
/** Most confetti pieces and camera-flash slots alive at once. */
const MAX_PIECES = 90;
const MAX_FLASH = 18;

interface Fan {
  x: number; y: number; z: number; section: number; pos: number; role: Role; r: number; size: number; thin: number;
}
interface Wave { f: number; t: number }
const PAPER_LIFE = 1.6;
const HISTORY = Math.ceil(PAPER_LIFE / STEP) + 1;
interface Confetti extends Wave { fronts: number[] }

/** 0 to 1 over one standing: up in RISE, held, down in DROP. `s` is seconds since the wave reached the fan. */
function stand(s: number, hold: number): number {
  if (s < 0) return 0;
  if (s < RISE) return ease.outCubic(s / RISE);
  if (s < RISE + hold) return 1;
  if (s < RISE + hold + DROP) return 1 - ease.inOut((s - RISE - hold) / DROP);
  return 0;
}

/** Both versions share one builder; `calm` is the reduced-motion one: hands hold still and nothing flashes or flies. */
function make(fx: Fx<Params>, calm: boolean): void {
  const P = fx.p;
  const R = P.radius;
  const S = Math.max(4, Math.round(P.sections));
  const tiers = Math.max(1, Math.round(P.tiers));
  const squash = P.squash;
  const waves = Math.max(1, Math.round(P.waves));
  const quad = R / OUT;
  const rIn = (R * PITCH) / OUT;
  const first = fx.rand.int(S);
  const seed = fx.rand.int(0x7fffffff);
  const soft = fx.look.edge > 0.2;

  // ---- the layout: every fan in the bowl, with the place the wave reaches it. Back rows first, so a nearer fan is
  // drawn over a farther one.
  const rowR = (j: number): number => rIn + ((R - rIn) * (j + 0.5)) / tiers;
  const pitch = (TAU * (rIn + R) * 0.5) / (S * COLS);
  const depth = ((R - rIn) / tiers) * squash;
  const size = Math.max(0.11, Math.min(0.4 * pitch, 0.85 * depth));
  const tierHeight = (rad: number): number => (rad - rIn) * squash * 0.27;
  // A sprite flight has separate flat and spatial origins. Project the same simulated poses into
  // the sheet (seat + rise) or the upright world (height above the tier, depth along the pitch).
  type Pose = { x: number; y: number; height: number; depth: number; size: number; rot?: number; aspect?: number; alpha?: number };
  const batch = (name: string, sprite: Sprite, color: Role, count: number, glow = 0): Pose[] => {
    const poses: Pose[] = [];
    if (count > 0) fx.sprites({
      name, sprite, color, count, glow, life: fx.duration, size: 0.1, alphaOver: 1,
      // The seated crowd resists the wind more than the loose paper.
      drag: 32,
      from: { shape: 'point', at: [0, 0] },
      flight: { from3d: { shape: 'sphere', at: [0, 0, -rIn], r: 0 } },
      each(p) {
        const pose = poses[p.i];
        if (!pose) { p.alpha = 0; return; }
        const spatial = p.z !== 0;
        p.x += pose.x;
        p.y += spatial ? pose.height : pose.y;
        if (spatial) p.z += rIn - pose.depth;
        p.size *= pose.size / 0.1;
        p.rot = pose.rot ?? 0;
        p.aspect = pose.aspect ?? 1;
        p.alpha *= pose.alpha ?? 1;
      },
    });
    return poses;
  };
  const fans: Fan[] = [];
  for (let k = 0; k < S; k += 1) {
    for (let c = 0; c < COLS; c += 1) {
      for (let j = 0; j < tiers; j += 1) {
        const a = -Math.PI / 2 - ((k + (c + 0.5) / COLS) * TAU) / S;
        const section = (k + first) % S;
        const i = fans.length;
        fans.push({
          x: Math.cos(a) * rowR(j), y: Math.sin(a) * rowR(j) * squash, z: tierHeight(rowR(j)), section,
          pos: section + (0.3 * (c + 0.5)) / COLS + (0.12 * j) / tiers, role: k % 2 === 0 ? 'primary' : 'secondary',
          r: hash01(seed, i), size, thin: hash01(seed, i, 7),
        });
      }
    }
  }
  fans.sort((a, b) => b.y - a.y);
  const bySection: Fan[][] = Array.from({ length: S }, () => []);
  for (const fan of fans) bySection[fan.section]!.push(fan);

  // ---- the wave: how far each fan is up (0..1), from where the front is (`f`, in sections, grown by the speed).
  const lift = (fan: Fan, f: number, speed: number, hold: number): number => {
    let up = 0;
    for (let i = 0; i < waves; i += 1) {
      const d = f + (i * S) / waves - fan.pos;
      if (d >= 0) up = Math.max(up, stand((d % S) / speed, hold));
    }
    return up;
  };
  const live = (t: number): number => Math.min(1, t / GROW);
  const now = (w: Wave, io: SimIo, t: number): number => w.f + io.input('speed', P.speed) * Math.max(0, Math.min(STEP, t - w.t));
  const run = (w: Wave, dt: number, t: number, io: SimIo): void => {
    w.f += io.input('speed', P.speed) * dt;
    w.t = t + dt;
  };
  const lo = (io: SimIo, y: number): number => (io.floor ? Math.max(io.floor.y, y) : y);
  const arm = (io: SimIo): number => io.input('arm', P.armHeight) * Math.sqrt(io.intensity);
  const hold = (io: SimIo): number => io.input('hold', P.hold);

  // ---- the stands: stepped concentric seating tiers rising beneath the fans round a ground-level pitch.
  const bowlP = { radius: OUT, pitchEdge: PITCH, squash, sections: S, tiers, aisle: 0.014 * fx.look.chunk, rim: 0.03 * fx.look.chunk };
  const bowlClose = { size: (e: number): number => Math.max(0, Math.min(1, (0.95 - e) / 0.4)) };
  fx.shape(stadiumBowl, {
    name: 'stands', space: 'ground', facing: 'floor', pos: [0, 0, 0.005], size: quad,
    color: 'accent', color2: 'core', color3: 'secondary',
    p: { ...bowlP, minTier: 0 }, close: bowlClose,
  });
  for (let j = 1; j < tiers; j += 1) {
    const rStep = rIn + ((R - rIn) * j) / tiers;
    fx.shape(stadiumBowl, {
      name: 'stands', space: 'ground', facing: 'floor', pos: [0, 0, tierHeight(rStep) * 0.92], size: quad,
      color: 'accent', color2: 'core', color3: 'secondary',
      p: { ...bowlP, minTier: j }, close: bowlClose,
    });
  }

  // ---- the fans: a body and a head in every seat, in the colour of the section. Sections alternate main and
  // highlight colour so the wave reads as blocks passing.
  fx.sim<Wave>({
    name: 'fans',
    space: 'ground',
    init: () => ({ f: 0, t: 0 }),
    step: (w, dt, t, _rng, io) => run(w, dt, t, io),
    draw: (w, _pen, t, io) => {
      bodies.length = stripes.length = heads.length = 0;
      const f = now(w, io, t);
      const g = live(t);
      const speed = io.input('speed', P.speed);
      for (const fan of fans.filter((one) => one.thin <= io.density)) {
        const up = lift(fan, f, speed, hold(io));
        const sb = fan.size * g;
        const rise = sb * 1.3 * up;
        const body = sb * 0.25 + rise * 0.5;
        const head = sb * 1.4 + rise;
        (fan.role === 'primary' ? bodies : stripes).push({ x: fan.x, y: lo(io, fan.y + body), height: fan.z + body, depth: fan.y, size: sb });
        heads.push({ x: fan.x, y: lo(io, fan.y + head), height: fan.z + head, depth: fan.y, size: sb * 0.62 });
      }
    },
  });
  const primaryCount = fans.filter(fan => fan.role === 'primary').length;
  const bodies = batch('fans', 'mote', 'primary', primaryCount);
  const stripes = batch('fans', 'mote', 'secondary', fans.length - primaryCount);
  const heads = batch('fans', 'mote', 'core', fans.length);

  // ---- camera flashes: little white twinkles that go off all over the stands.
  const slots = calm ? 0 : Math.min(MAX_FLASH, Math.round(P.flashes * fx.intensity));
  fx.sim<Wave>({
    name: 'flashes',
    space: 'ground',
    init: () => ({ f: 0, t: 0 }),
    step: (w, dt, t) => { w.t = t + dt; },
    draw: (w, _pen, t, io) => {
      halos.length = flashes.length = 0;
      const g = live(t);
      const n = Math.min(slots, Math.round(slots * io.density));
      for (let i = 0; i < n; i += 1) {
        const period = 0.7 + 1.1 * hash01(seed, i, 1);
        const clock = t + period * hash01(seed, i, 2);
        const cycle = Math.floor(clock / period);
        const local = clock - cycle * period;
        const k = local / 0.16;
        const a = hash01(seed, i, cycle, 3) * TAU;
        const rad = rIn + (R - rIn) * (0.1 + 0.85 * hash01(seed, i, cycle, 4));
        const x = Math.cos(a) * rad;
        const depth = Math.sin(a) * rad * squash;
        const y = lo(io, depth + size * 1.2);
        const height = tierHeight(rad) + size * 1.2;
        const s = (0.15 + 0.2 * hash01(seed, i, cycle, 5)) * Math.sin(Math.PI * Math.min(1, k)) * g * Math.max(0.8, size * 3) * (k <= 1 ? 1 : 0);
        if (soft && s > 0) halos.push({ x, y, depth, height, size: s * 2.2, alpha: 0.5 });
        if (s > 0) flashes.push({ x, y, depth, height, size: s });
      }
    },
  });
  const halos = batch('flashes', 'glow', 'core', soft ? slots : 0, 1);
  const flashes = batch('flashes', 'flare', 'core', slots, soft ? 1 : 0);

  // ---- the arms: as the wave reaches a fan it stands, throws up both arms and waves its hands; held for a beat,
  // then it drops back into its seat.
  fx.sim<Wave>({
    name: 'arms',
    space: 'ground',
    init: () => ({ f: 0, t: 0 }),
    step: (w, dt, t, _rng, io) => run(w, dt, t, io),
    draw: (w, _pen, t, io) => {
      arms.length = mainHands.length = stripeHands.length = 0;
      const f = now(w, io, t);
      const g = live(t);
      const speed = io.input('speed', P.speed);
      const reach = arm(io);
      const sway = calm ? 0 : P.sway;
      for (const fan of fans.filter((one) => one.thin <= io.density)) {
        const up = lift(fan, f, speed, hold(io));
        const sb = fan.size * g;
        const shoulder = sb * (0.9 + 1.3 * up);
        const len = reach * up * Math.max(1, sb * 5);
        const wide = Math.max(0.06, sb * 0.4) * up;
        for (const side of up > 0.02 ? ([-1, 1] as const) : []) {
          const wave = Math.sin(t * 9 + fan.r * TAU + (side > 0 ? 1.7 : 0)) * sway;
          const tilt = side * (0.2 + 0.12 * fan.r) + wave * 0.3;
          const dx = Math.sin(tilt) * len;
          const dy = Math.cos(tilt) * len;
          const sx = fan.x + side * sb * 0.55;
          const h = shoulder + dy / 2;
          arms.push({
            x: sx + dx / 2, y: lo(io, fan.y + h), height: fan.z + h, depth: fan.y,
            size: wide, aspect: Math.max(1, len / 2 / wide), rot: Math.atan2(dy, dx),
          });
          (fan.role === 'primary' ? mainHands : stripeHands).push({
            x: sx + dx, y: lo(io, fan.y + shoulder + dy), height: fan.z + shoulder + dy, depth: fan.y, size: sb * 0.45 * up,
          });
        }
      }
    },
  });
  const arms = batch('arms', 'spark', 'core', fans.length * 2);
  const mainHands = batch('arms', 'mote', 'primary', primaryCount * 2);
  const stripeHands = batch('arms', 'mote', 'secondary', (fans.length - primaryCount) * 2);

  // ---- confetti: the section the wave has just reached throws some up, and it falls under the game's gravity.
  // Remember the front at each launch, even when a live speed change overtakes airborne paper.
  if (!calm && P.cheer > 0) {
    let history: number[] = [];
    let clock = 0;
    fx.sim<Confetti>({
      name: 'cheer',
      init: () => ({ f: 0, t: 0, fronts: [0] }),
      step: (s, dt, t, _rng, io) => {
        run(s, dt, t, io);
        s.fronts[Math.round(s.t / STEP) % HISTORY] = s.f;
      },
      draw: (s, _pen, t) => { history = s.fronts; clock = t; },
    });
    fx.sprites({
      name: 'cheer', sprite: 'shard', color: ['primary', 'accent', 'core', 'primary', 'accent'],
      rate: Math.min(MAX_PIECES / PAPER_LIFE, P.cheer * fx.intensity * P.speed * waves), life: PAPER_LIFE,
      from: { shape: 'disc', r: 0.12 }, flight: { from3d: { shape: 'sphere', at: [0, 0, -R], r: 0.12 } },
      dir: Math.PI / 2, spread: 0.7, speed: [1.8, 3.4], gravity: 3.4, drag: 0.6, spin: [-9, 9],
      size: 0.075, aspect: 1.6, glow: soft ? 0.5 : 0, sizeOver: u => Math.min(1, u * 20, (1 - u) * 4),
      each(p) {
        const birth = Math.max(0, Math.floor((clock - p.age) / STEP + 1e-6));
        const front = history[birth % HISTORY] ?? 0;
        const section = Math.floor(front + Math.floor(p.r[0] * waves) * S / waves - RISE * P.speed);
        const group = bySection[((section % S) + S) % S]!;
        const fan = group[Math.floor(p.r[1] * group.length)]!;
        const reach = fx.input('arm', P.armHeight) * Math.sqrt(fx.intensity);
        const spatial = p.z !== 0;
        p.x += fan.x;
        p.y += (spatial ? fan.z : fan.y) + fan.size * 1.8 + reach * Math.max(1, fan.size * 5);
        if (spatial) p.z += R - fan.y;
      },
    });
  }

  fx.sound('sweep', { loop: true, volume: 0.4 });
}

export default defineEffect({
  id: 'wind.stadium-crowds',
  title: 'Stadium crowd wave',
  category: 'wind',
  kind: 'wave',
  objects: ['stands'],
  use: 'A stadium crowd does the wave: one section stands and throws its arms up, then the motion runs round the bowl section by section. Place it on the middle of the arena.',
  find: {
    en: ['stadium wave', 'crowd wave', 'mexican wave', 'stadium crowd', 'fans cheering', 'arena crowd', 'stands', 'audience', 'ripple'],
    zh: ['球场人浪', '人浪', '观众席', '体育场', '球迷欢呼', '观众'],
  },
  events: ['buff.attack', 'buff.speed'],
  timing: 'reactive',
  duration: 3,
  release: 0.6,
  attack: 0.25,
  extent: 4.9,
  extentMax: 7.6,
  params: {
    radius: { default: 4.2, min: 2.5, max: 6, about: 'Half the width of the bowl in units; 4.2 is about eight characters across.' },
    sections: { default: 12, min: 6, max: 16, about: 'Sections of seating round the bowl, each standing as one block. Rounded to a whole number.' },
    tiers: { default: 3, min: 2, max: 4, about: 'Rows of seating from the pitch to the top of the stands. Rounded to a whole number.' },
    squash: { default: 0.6, min: 0.4, max: 0.85, about: 'How tall the bowl looks against its width: 0.4 a low oval seen from the side, 0.85 nearly from above.' },
    speed: { default: 1.6, min: 0.5, max: 4, about: 'Sections the wave passes each second; 1.6 is a walking pace. The game can drive this live with handle.set("speed", n).' },
    armHeight: { default: 0.8, min: 0.3, max: 1.6, about: 'How high the arms reach once a fan stands, as a multiple of the default. The game can drive this live with handle.set("arm", n).' },
    hold: { default: 0.8, min: 0.2, max: 1.8, about: 'Seconds a section stays up before it drops back into its seats: more makes a wider band of standing fans.' },
    waves: { default: 1, min: 1, max: 3, about: 'Waves running round the bowl at once. Rounded to a whole number.' },
    sway: { default: 1, min: 0, max: 1.6, about: 'How much the raised hands wave side to side; 0 holds the arms still.' },
    cheer: { default: 4, min: 0, max: 10, about: 'Confetti pieces thrown up by each section as the wave reaches it; 0 for none.' },
    flashes: { default: 6, min: 0, max: 16, about: 'Camera flashes going off in the stands each second; 0 for none.' },
  },
  variants: {
    derby: {
      about: 'A fierce local derby: red and gold stands, a fast wave with high arms, and a storm of flashes and confetti.',
      colors: ['#ff3b3b', '#ffd23b', '#fff4d6'], params: { speed: 2.6, armHeight: 1.2, flashes: 14, cheer: 8, hold: 0.6 },
    },
    slowRoll: {
      about: 'A lazy evening wave: a long, slow roll with a wide band of standing fans and only the odd flash.',
      params: { speed: 0.8, hold: 1.6, armHeight: 0.6, flashes: 2, cheer: 1, sway: 0.5 },
    },
    twin: {
      about: 'Two waves chasing each other round a big bowl with many sections.',
      params: { waves: 2, sections: 16, radius: 5.2, tiers: 4, speed: 2.2 },
    },
    smallClub: {
      about: 'A small ground: a handful of sections and rows, with a quick wave and little confetti.',
      params: { radius: 2.8, sections: 8, tiers: 2, speed: 1.2, cheer: 2, flashes: 3 },
    },
    shakerDrop: {
      about: 'Stadium fans shake bright yellow and pink shakers overhead, then lower them section by section.',
      colors: ['#fbff38', '#ff82bc', '#17254a', '#6385ac'],
      params: { sections: 8, tiers: 2, squash: 0.76, armHeight: 0.58, hold: 0.28, sway: 1.15, waves: 2, speed: 2.4 },
      parts: {
        stands: { colors: ['#345891', '#17315c', '#263f70', '#7b9ad1'] },
        fans: { colors: ['#4a91ce', '#7764c7', '#233456', '#c1d8ff'], size: 1.25 },
        arms: { size: 1.65 }, flashes: { off: true }, cheer: { off: true },
      },
    },
    bare: {
      about: 'Only the crowd and the wave: no camera flashes and no confetti.',
      parts: { flashes: { off: true }, cheer: { off: true } },
    },
  },
  source: 'stadium-crowds/tier-ripple-relay',
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
