import { TAU, clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { signFace } from '../../shapes/bus-sign-letters-stutter.ts';

type Params = 'columns' | 'signHeight' | 'letterSize' | 'lurches' | 'journey' | 'stagger' | 'overshoot' | 'sparks' | 'motes';

/** One play of the sign update: open, letters stutter forward in, hold the destination, then collapse shut. */
const DURATION = 2.25;
const OPEN = 0.12;
const ENTER_AT = 0.1;
const EXIT_AT = 1.86;
const EXIT_LEN = 0.28;
/** Depth of the solid sign housing and its chamfer, in effect units. */
const DEPTH = 0.46;
const BEVEL = 0.045;
/** Bezel border width and quad margin, in vertical uv units, shared with the shape. */
const BORDER = 0.12;
const MARGIN = 0.26;
const BOX_Y = 0.72;
const CAP_SHARE = 0.72;
/** Draw-item budget: at most eight letter layers, each a text draw item. */
const MAX_CELLS = 8;
const DEFAULT_WORD = 'CENTRAL';
const MOTE_ROLES: readonly Role[] = ['primary', 'accent', 'core'];

type HousingSolid = { kind: 'extrude'; outline: readonly (readonly [number, number])[]; depth: number; bevel: number };

interface Letter {
  ch: string;
  x: number;
  halfW: number;
  startT: number;
  seat: number;
  sizes: number[];
  cum: number[];
  duties: number[];
  overs: number[];
  zAmp: number;
}

interface Glint {
  x: number; y: number; z: number;
  vx: number; vy: number; vz: number;
  age: number; life: number;
  size: number; aspect: number;
  role: Role;
}
interface GlintState { list: Glint[]; next: number; }

/** Rounded rectangle outline in effect units [right, up] for the solid sign housing. */
function roundedOutline(w: number, h: number, r: number): readonly (readonly [number, number])[] {
  const hw = w / 2;
  const hh = h / 2;
  const rr = Math.min(r, hw * 0.9, hh * 0.9);
  const seg = 3;
  const pts: [number, number][] = [];
  const corners: readonly (readonly [number, number, number])[] = [
    [hw - rr, hh - rr, 0],
    [-hw + rr, hh - rr, Math.PI / 2],
    [-hw + rr, -hh + rr, Math.PI],
    [hw - rr, -hh + rr, Math.PI * 1.5],
  ];
  for (const [cx, cy, a0] of corners) {
    for (let i = 0; i <= seg; i += 1) {
      const a = a0 + (i / seg) * (Math.PI / 2);
      pts.push([cx + Math.cos(a) * rr, cy + Math.sin(a) * rr]);
    }
  }
  return pts;
}

/** Approximate advance width of one character in cap-height units. */
function advanceOf(ch: string): number {
  if (/\s/.test(ch)) return 0.46;
  if (/[ilI!.,:;'|]/.test(ch)) return 0.54;
  if (/[MW@%]/.test(ch) || ch.codePointAt(0)! > 0x2ff) return 1.12;
  if (/[0-9]/.test(ch)) return 0.7;
  return 0.76;
}

/** Shared builder for normal and reduced-motion plays so the two cannot drift apart. */
function make(fx: Fx<Params>, calm: boolean): void {
  const k = Math.sqrt(fx.intensity);
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const playPhase = fx.rand.next();

  const H = fx.p.signHeight;
  const cols = Math.max(4, Math.min(MAX_CELLS, Math.round(fx.p.columns)));
  const halfH = H / 2;
  const quadHalfH = halfH / BOX_Y;
  const borderWorld = BORDER * quadHalfH;
  const innerH = H - 2 * borderWorld;
  const innerW = (2 * cols / 3) * innerH;
  const W = innerW + 2 * borderWorld;
  const halfW = W / 2;
  const quadHalfW = halfW + MARGIN * quadHalfH;
  const winLeft = -innerW / 2;
  const liftY = halfH;
  const faceZ = DEPTH / 2 + 0.02;
  const textZ = faceZ + 0.045;

  const tOf = (u: number): number => u * DURATION;
  const scaleAt = (t: number): number => {
    const open = 0.86 + 0.14 * ease.outCubic(clamp01(t / OPEN));
    const x = clamp01((t - EXIT_AT) / EXIT_LEN);
    const shut = 1 - ease.inCubic(x);
    return open * (flat && shut < 0.06 ? 0 : shut);
  };
  const alphaAt = (t: number): number => {
    if (flat) return 1;
    return 1 - ease.in(clamp01((t - EXIT_AT) / EXIT_LEN));
  };

  // ---- Destination letters: the play's text, fitted across the LED window, up to eight characters.
  const rawLabel = fx.label.trim().replace(/\s+/g, ' ') || DEFAULT_WORD;
  const chars = Array.from(rawLabel).slice(0, MAX_CELLS);
  const n = Math.max(1, chars.length);
  const adv = chars.map(advanceOf);
  const units = adv.reduce((sum, v) => sum + v, 0) || 1;
  const cap = Math.min(fx.p.letterSize, (innerW * 0.86) / units, innerH * CAP_SHARE);
  const wordW = units * cap;
  const rawTotal = fx.p.stagger * (n - 1) + fx.p.journey;
  const avail = Math.max(0.35, EXIT_AT - 0.26 - ENTER_AT);
  const tempo = rawTotal > avail ? avail / rawTotal : 1;
  const journey = fx.p.journey * tempo;
  const stagger = fx.p.stagger * tempo;
  const overshoot = fx.p.overshoot;

  const letters: Letter[] = [];
  let cursor = -wordW / 2;
  for (let i = 0; i < n; i += 1) {
    const w = (adv[i] ?? 0.76) * cap;
    const x = cursor + w / 2;
    cursor += w;
    const ch = chars[i] ?? ' ';
    if (!/\s/.test(ch)) {
      const startT = ENTER_AT + stagger * (n - 1 - i);
      const S = calm ? 1 : Math.max(2, Math.round(fx.p.lurches));
      const sizes: number[] = [];
      const duties: number[] = [];
      const overs: number[] = [];
      if (calm) {
        sizes.push(1);
        duties.push(0.5);
        overs.push(0);
      } else {
        let total = 0;
        for (let j = 0; j < S; j += 1) {
          const size = 0.88 + 0.24 * fx.rand.next();
          sizes.push(size);
          total += size;
          duties.push(0.36 + 0.1 * fx.rand.next());
          overs.push(overshoot * (0.65 + 0.4 * fx.rand.next()));
        }
        for (let j = 0; j < S; j += 1) sizes[j] = sizes[j]! / total;
      }
      const cum: number[] = [];
      let acc = 0;
      for (let j = 0; j < sizes.length; j += 1) {
        cum.push(acc);
        acc += sizes[j]!;
      }
      const lastDuty = duties[duties.length - 1] ?? 0.5;
      const seatQ = calm ? 1 : (sizes.length - 1 + lastDuty) / sizes.length;
      letters.push({ ch, x, halfW: w / 2, startT, seat: startT + journey * seatQ, sizes, cum, duties, overs, zAmp: cap * 1.7 * overshoot });
    }
  }
  // Shortest and longest arrivals, used by the chevrons, lamp and sounds. The trimmed label always has a glyph.
  const anchor = letters[letters.length - 1] ?? { x: 0, halfW: 0, seat: ENTER_AT + journey };
  const travel = (anchor.x - winLeft) + anchor.halfW + 0.08;
  let lastSeat = ENTER_AT;
  for (const l of letters) lastSeat = Math.max(lastSeat, l.seat);

  const motionOf = (l: Letter, t: number): { p: number; lift: number } => {
    const q = (t - l.startT) / journey;
    if (q <= 0) return { p: 0, lift: 0 };
    if (q >= 1) return { p: 1, lift: 0 };
    if (calm) return { p: ease.inOut(q), lift: 0 };
    const S = l.sizes.length;
    const u = q * S;
    const idx = Math.min(S - 1, Math.floor(u));
    const local = u - idx;
    const duty = l.duties[idx] ?? 0.4;
    const over = l.overs[idx] ?? 0;
    if (local < duty) {
      const x = local / duty;
      return { p: (l.cum[idx] ?? 0) + (l.sizes[idx] ?? 0) * ease.outCubic(x) * (1 + over), lift: Math.sin(Math.PI * x) };
    }
    const y = (local - duty) / (1 - duty);
    return { p: (l.cum[idx] ?? 0) + (l.sizes[idx] ?? 0) * (1 + over * (1 - ease.inOut(y))), lift: 0 };
  };
  const landPulse = (l: Letter, t: number): number => {
    const d = t - l.seat;
    if (calm || d <= 0 || d >= 0.2) return 0;
    return Math.sin(Math.PI * d / 0.2) * (0.05 + 0.55 * overshoot);
  };
  const lampAt = (t: number): number => {
    let v = 0.52 + 0.08 * Math.sin(t * 9.5 + playPhase * TAU);
    for (const l of letters) {
      const d = t - l.seat;
      if (d >= 0 && d < 0.24) v += 0.42 * Math.exp(-d / 0.07);
    }
    return Math.min(1, v);
  };
  const chevAt = (t: number): number => {
    const span = Math.max(0.45, lastSeat - ENTER_AT + 0.18);
    const x = (t - ENTER_AT) / span;
    if (x <= 0 || x >= 1) return 0.1;
    if (calm) return 0.08 + 0.84 * x;
    return 0.06 + 0.94 * ((x * 2 + playPhase * 0.35) % 1);
  };

  // ---- 1. Solid bus sign housing: a deep rounded block standing upright in the scene.
  const housing: HousingSolid = {
    kind: 'extrude',
    outline: roundedOutline(W, H, Math.min(0.14, H * 0.12)),
    depth: DEPTH,
    bevel: BEVEL,
  };
  fx.mesh({
    name: 'housing', geometry: housing, size: (u) => scaleAt(tOf(u)),
    pos: (u) => [0, 0, liftY * scaleAt(tOf(u))], count: 1, variation: 0,
    rot: 0, tilt: 0, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
    color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.5, emissive: 0.14,
    alpha: (u) => (flat ? 1 : alphaAt(tOf(u))),
    fallback: 'none',
  });

  // ---- 2. Solid top visor slab overhanging the bezel toward the viewer.
  const vW = W + 0.08;
  const vT = Math.max(0.09, H * 0.11);
  const vD = Math.max(0.24, DEPTH * 0.66);
  const vAway = -(DEPTH / 2) - Math.max(0.12, H * 0.14) + vD / 2;
  const vZ = H - 0.015 + vT / 2;
  const visor: HousingSolid = {
    kind: 'extrude',
    outline: [[-vW / 2, -vT / 2], [vW / 2, -vT / 2], [vW / 2, vT / 2], [-vW / 2, vT / 2]],
    depth: vD,
    bevel: Math.min(0.03, vT * 0.22),
  };
  fx.mesh({
    name: 'housing', geometry: visor, size: (u) => scaleAt(tOf(u)),
    pos: (u) => {
      const s = scaleAt(tOf(u));
      return [0, vAway * s, vZ * s];
    },
    count: 1, variation: 0, rot: 0, tilt: 0, spin: 0, speed: 0, lift: 0, gravity: 0, drag: 0,
    color: 'secondary', color2: 'primary', color3: 'accent', rim: 0.45, emissive: 0.18,
    alpha: (u) => (flat ? 1 : alphaAt(tOf(u))),
    fallback: 'none',
  });

  // ---- 3. Front bezel, backlit LED panel and its unlit dot matrix, plus lamp bar, chevrons and screws.
  fx.shape(signFace, {
    name: 'housing', dur: DURATION,
    pos: (u) => {
      const s = scaleAt(tOf(u));
      return [0, liftY * s, faceZ * s];
    },
    facing: 'upright',
    size: [(u) => quadHalfW * scaleAt(tOf(u)), (u) => quadHalfH * scaleAt(tOf(u))],
    color: 'primary', color2: 'secondary', color3: 'accent',
    glow: soft ? 0.16 : 0,
    alpha: (u) => (flat ? 1 : alphaAt(tOf(u))),
    p: { border: BORDER, cols, lamp: (u) => lampAt(tOf(u)), chev: (u) => chevAt(tOf(u)) },
  });

  // ---- 4. Destination letters: each enters at the left edge of the LED window and stutter-steps forward to its slot.
  for (const l of letters) {
    fx.text({
      name: 'letters', text: l.ch, dur: DURATION, color: 'primary', facing: 'upright',
      pos: (u) => {
        const t = tOf(u);
        const s = scaleAt(t);
        const m = motionOf(l, t);
        const xRaw = l.x - travel * (1 - m.p);
        return [xRaw * s, liftY * s, (textZ + l.zAmp * m.lift) * s];
      },
      size: (u) => {
        const t = tOf(u);
        return cap * scaleAt(t) * (1 + landPulse(l, t));
      },
      alpha: (u) => {
        const t = tOf(u);
        const m = motionOf(l, t);
        const xRaw = l.x - travel * (1 - m.p);
        const gate = winLeft + l.halfW;
        const enter = flat ? (xRaw >= gate ? 1 : 0) : clamp01((xRaw - gate + 0.18) / 0.2);
        return enter * (flat ? 1 : alphaAt(t));
      },
    });
  }

  // ---- 5. Sparks popping off each letter as it seats in its slot.
  const sparks = Math.max(0, fx.p.sparks);
  const bursts = letters.map((l) => ({ at: l.seat, x: l.x, y: liftY, z: textZ + 0.02 }));
  bursts.sort((a, b) => a.at - b.at);
  fx.sim<GlintState>({
    name: 'glints',
    init: () => ({ list: [], next: 0 }),
    step(state, dt, t, rng, io) {
      while (state.next < bursts.length && t + 1e-6 >= (bursts[state.next]?.at ?? Infinity)) {
        const b = bursts[state.next]!;
        state.next += 1;
        const per = Math.round(sparks * fx.intensity * io.density * (calm ? 0.6 : 1));
        const lifeMax = Math.max(0.16, EXIT_AT + EXIT_LEN - 0.05 - b.at);
        for (let j = 0; j < per; j += 1) {
          const ang = rng.range(0, TAU);
          const speed = rng.range(1.0, 2.6) * (0.75 + 0.25 * k);
          state.list.push({
            x: b.x + rng.range(-0.12, 0.12),
            y: b.y + rng.range(-0.09, 0.09),
            z: b.z + rng.range(0, 0.04),
            vx: Math.cos(ang) * speed + 0.35,
            vy: Math.sin(ang) * speed * 0.85 + 0.85,
            vz: rng.range(0.06, 0.5),
            age: 0,
            life: Math.min(rng.range(0.24, 0.42), lifeMax),
            size: rng.range(0.03, 0.055) * k,
            aspect: rng.range(1.6, 2.8),
            role: rng.next() < 0.18 ? 'core' : 'accent',
          });
        }
      }
      const damp = Math.max(0, 1 - 2.6 * dt);
      for (const g of state.list) {
        g.age += dt;
        g.vx = g.vx * damp + io.wind * dt;
        g.vy = g.vy * damp - 4.6 * io.gravity * dt;
        g.vz *= damp;
        g.x += g.vx * dt;
        g.y += g.vy * dt;
        g.z += g.vz * dt;
        if (io.floor && g.y < io.floor.y) {
          g.y = io.floor.y;
          g.vy = Math.abs(g.vy) * io.floor.bounce;
          g.vx *= Math.max(0, 1 - io.floor.friction);
        }
      }
      if (state.list.length > 0) state.list = state.list.filter((g) => g.age < g.life);
    },
    draw(state, pen, t) {
      const s = scaleAt(t);
      const env = flat ? 1 : alphaAt(t);
      if (s <= 0 || env <= 0.01) return;
      for (const g of state.list) {
        const u = clamp01(g.age / g.life);
        const alpha = flat ? 1 : Math.pow(1 - u, 1.1) * env;
        const shrink = flat ? 1 - u : 1 - 0.5 * u;
        if (alpha > 0.01 && shrink > 0.03) {
          pen.mark({
            x: g.x * s, y: g.y * s, z: g.z * s,
            size: g.size * shrink * s, aspect: g.aspect,
            rot: Math.atan2(g.vy, g.vx), sprite: 'spark', color: g.role,
            alpha, glow: soft ? 0.9 : 0.2,
          });
        }
      }
    },
  });

  // ---- 6. Dust motes drifting in the air around the sign in three dimensions.
  const moteCount = Math.max(0, fx.p.motes);
  if (moteCount > 0) {
    fx.field({
      name: 'motes', sprite: 'mote', dur: DURATION, count: moteCount * fx.intensity * 1.8, emit: 0.9,
      life: [0.45, 0.9], from3d: { shape: 'box', at: [0, liftY, 0.2], w: W + 0.5, h: H + 0.6, d: 1.0 },
      dir: Math.PI / 2, spread: 1.9, speed: [0.03, 0.1], gravity: -0.07, drag: 0.45,
      flow: { strength: 0.045, scale: 0.8, scroll: 0.8, z: 0.05 },
      size: [0.04 * k, 0.085 * k], sizeOver: (u) => Math.sin(Math.PI * u),
      color: MOTE_ROLES, alphaOver: (u) => Math.pow(Math.sin(Math.PI * u), 0.7), glow: 0.75,
    });
  }

  // ---- 7. Backlight pulsing with each letter seating, for hosts that light the scene.
  fx.light({
    name: 'letters', color: 'accent', pos: [0, liftY, faceZ + 0.18], radius: Math.max(1.3, H * 1.5),
    intensity: (u) => 0.55 * lampAt(tOf(u)),
  });

  // A switch click as the sign wakes, one tick per letter seating, and a pop when the destination lands.
  fx.sound('click', { at: 0.01, volume: 0.28, pitch: 1.04 });
  for (let i = 0; i < letters.length; i += 1) {
    const l = letters[i]!;
    fx.sound('tick', { at: l.seat, volume: i === letters.length - 1 ? 0.14 : 0.22, pitch: 0.88 + 0.05 * (i % 4) });
  }
  if (letters.length > 0) fx.sound('pop', { at: lastSeat, volume: 0.26, pitch: 1.1 });
}

export default defineEffect({
  id: 'vehicle.bus-sign-letters-stutter',
  title: 'Bus Sign Letter Stutter',
  category: 'vehicle',
  use: 'A bus destination LED sign whose letters lurch forward across the dot-matrix board in stop-start stutters before clicking into place; play it where a route or stop updates on the vehicle.',
  find: {
    en: ['bus sign letters stutter forward', 'bus destination sign letters', 'stuttering bus sign text', 'led bus route display', 'bus sign update letters'],
    zh: ['公交路牌字母卡顿前进', '巴士目的地牌文字抖动', '公交LED显示屏字母', '公交车牌字幕卡顿'],
  },
  events: ['ui.select', 'ui.confirm'],
  timing: 'once',
  duration: DURATION,
  extent: 2.5,
  extentMax: 3.6,
  center: [0, 0.6],
  kind: 'glyph',
  objects: ['housing'],
  needs: ['text'],
  params: {
    columns: {
      default: 7,
      min: 5,
      max: 8,
      about: 'How many letter cells wide the destination board is; each cell is six LED dot columns.',
    },
    signHeight: {
      default: 1.05,
      min: 0.9,
      max: 1.35,
      about: 'Full height of the sign housing in effect units; the board width follows its cell count.',
    },
    letterSize: {
      default: 0.58,
      min: 0.32,
      max: 0.85,
      about: 'Cap height of the LED letters, shrunk further for long labels so they fit the board.',
    },
    lurches: {
      default: 4,
      min: 2,
      max: 8,
      about: 'How many stop-start lurches each letter takes as it stutters forward into its slot.',
    },
    journey: {
      default: 1.1,
      min: 0.6,
      max: 1.45,
      about: 'Seconds a letter spends stuttering forward from the window edge to its slot.',
    },
    stagger: {
      default: 0.06,
      min: 0.015,
      max: 0.12,
      about: 'Seconds between one letter starting its stutter and the next; the leading letter goes first.',
    },
    overshoot: {
      default: 0.1,
      min: 0,
      max: 0.22,
      about: 'How far each lurch slips past and eases back during its pause, and how much it lifts off the board; 0 for none.',
    },
    sparks: {
      default: 4,
      min: 0,
      max: 10,
      about: 'Sparks popping off each letter as it seats in its slot; 0 for none.',
    },
    motes: {
      default: 12,
      min: 0,
      max: 28,
      about: 'Dust motes drifting in the air around the sign; 0 for none.',
    },
  },
  variants: {
    nightBus: {
      about: 'A warm amber night service with slow soft lurches, a short journey and dense lit dust.',
      colors: ['#ffb42e', '#2a1a10', '#ffe9a0'],
      speed: 0.95,
      params: { journey: 0.95, lurches: 3, stagger: 0.045, sparks: 7, motes: 22 },
    },
    jam: {
      about: 'A jammed mechanism that lurches many short steps with a big overshoot and a red casing.',
      colors: ['#ff5a3c', '#3a1418', '#ffd166'],
      params: { lurches: 7, journey: 1.3, stagger: 0.1, overshoot: 0.2, sparks: 9, motes: 6 },
    },
    miniRoute: {
      about: 'A small compact stop board with five cells, short letters and few sparks.',
      scale: 0.72,
      colors: ['#8be05c', '#173322', '#f2ffd0'],
      params: { columns: 5, signHeight: 0.95, letterSize: 0.36, journey: 0.8, sparks: 4, motes: 5 },
    },
    depot: {
      about: 'A wide eight-cell depot board with large letters, a long heavy stutter and thick dust.',
      colors: ['#f0d37a', '#2b2a22', '#ffffff'],
      speed: 0.95,
      params: { columns: 8, signHeight: 1.25, letterSize: 0.52, journey: 1.35, lurches: 5, overshoot: 0.16, sparks: 10, motes: 26 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
