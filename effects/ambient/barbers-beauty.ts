import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo } from '../../core/index.ts';
import { disc, glow } from '../../shapes/basic.ts';
import { fadeLadder, hairClipper } from '../../shapes/ambient-barbers-beauty.ts';

type Params =
  | 'rows' | 'passTime' | 'fadeHeight' | 'width' | 'taper' | 'stubble' | 'soften' | 'guard' | 'clipSize' | 'sway' | 'clippings';

/** One round of passes, then a wipe, then it starts again. 3 s is a whole number of frames at 12 and 15 a second. */
const PERIOD = 3;
/** Seconds the stand-up takes after the stop. */
const RELEASE = 0.5;
/** Seconds before the first pass starts to rise (the clipper grows into place just before). */
const START = 0.24;
/** Share of a pass that is the stroke up the head; the rest is the clipper swinging out round the side and back down. */
const UP = 0.72;
/** Seconds into the round when the bands start to lift away from the nape, and how long that takes. */
const CLEAR_AT = 2.54;
const CLEAR_LEN = 0.38;
/** Share of the release over which standing layers shrink shut, so flat themes clear cleanly without specks. */
const CLOSE_CUT = 0.36;
/** Where the head's top and bottom edges are in the ladder shape's own coordinates. */
const TOP = 0.84;
/** Rows a stroke starts below the band it is about to cut, so each pass sweeps in over hair it has already cut. */
const RUN_IN = 2;
/** The blade's half width, and where the top of its teeth sits above the shape's centre, as shares of its half size. */
const BLADE = 0.38;
const TIP = 0.26;
/** Bits of hair thrown off the blade fall under this gravity, in units per second squared, and live this long. */
const FALL = 4.5;
/** The head's cast shadow on the floor: half-width and half-depth per half head width, and how far it lies toward the viewer. */
const SHADE_W = 0.8;
const SHADE_D = 0.42;
const SHADE_FWD = 0.46;
/** The clipper's cast shadow on the floor: half-width and half-depth per its half size, and how far toward the viewer. */
const CLIP_SHADE_W = 0.52;
const CLIP_SHADE_D = 0.28;
const CLIP_SHADE_FWD = 0.34;

/** Where the clipper is, and how far the cut has got, at a moment of the round. */
interface Pose {
  /** How much of the head is cut, 0 to 1 from the nape. */
  cut: number;
  /** Height of the tip of the blade, 0 to 1 over the head. */
  tip: number;
  /** Sideways offset of the clipper, in units. */
  x: number;
  /** Turn of the clipper, in radians. */
  lean: number;
  /** 0 to 1: how much of its size the clipper has. */
  grow: number;
  /** 0 to 1: how much the blade is cutting new hair right now. */
  live: number;
  /** Whole passes done before this one. */
  pass: number;
  /** How far through this pass, 0 to 1. */
  m: number;
}

/** Both versions share one builder; `calm` is the reduced-motion one: a straight stroke, no hair thrown off. */
function make(fx: Fx<Params>, calm: boolean): void {
  const rows = Math.round(fx.p.rows);
  const dp = fx.p.passTime / rows;
  const H = fx.p.fadeHeight;
  const Wu = fx.p.width;
  // The quads: the head fills 0.84 of the ladder quad's height and 0.8 of its width, leaving room for its aura.
  const quadH = H / TOP;
  const quadW = Wu / 0.8;
  const S = 0.96 * fx.p.clipSize;
  const guardH = 0.18 * fx.p.guard;
  const sway = calm ? 0 : fx.p.sway;
  const soft = fx.look.edge > 0.2;
  const flat = fx.look.solid > 0;
  const pix = fx.look.theme.pixel > 0;
  // Over light paper every theme turns `core` deep and saturated, which would put a dark nape on a pale fade; there
  // the accent is the pale end, and the clipper switches its body to `core` so it stays clear against the nape.
  const lightBg = fx.look.backdrop === 'light';
  const pale: Role = lightBg ? 'accent' : 'core';
  const closeCurve = (e: number): number => 1 - ease.in(clamp01(e / CLOSE_CUT));

  const startFrac = (k: number): number => Math.max(0, (k - RUN_IN) / rows);
  // The head stands on the floor at the effect's origin: its nape rests on the ground at y = 0 and its crown reaches
  // 2H above it, so the cast shadows on the floor and the clippings' landings sit under the subject, not through it.
  const base = H;
  const yOf = (frac: number): number => base + H * (2 * frac - 1);
  const out = Wu + BLADE * S + 0.2;
  // A cast shadow stays a real dark shadow unless the game gives that part colours of its own.
  const bandShade: Role = fx.recoloured('bands', true) ? 'primary' : 'dark';
  const bandShade2: Role = fx.recoloured('bands', true) ? 'secondary' : 'dark';
  const clipShade: Role = fx.recoloured('clipper', true) ? 'primary' : 'dark';
  const clipShade2: Role = fx.recoloured('clipper', true) ? 'secondary' : 'dark';

  const pose = (t: number): Pose => {
    const s = t - START;
    if (s < 0) {
      return { cut: 0, tip: 0, x: 0, lean: 0, grow: ease.out(clamp01((t - (START - 0.06)) / 0.06)), live: 0, pass: 0, m: 0 };
    }
    if (s >= fx.p.passTime) return { cut: 1, tip: 0, x: 0, lean: 0, grow: 0, live: 0, pass: rows, m: 1 };
    const k = Math.min(rows - 1, Math.floor(s / dp));
    const m = s / dp - k;
    const prev = k / rows;
    const top = (k + 1) / rows;
    const from = startFrac(k);
    if (m < UP) {
      const p = m / UP;
      const tip = from + (top - from) * ease.inOut(p);
      return {
        cut: Math.max(prev, tip), tip, x: sway * 0.4 * Wu * Math.sin(TAU * p), lean: -sway * 0.3 * Math.cos(TAU * p) * 0.6,
        grow: 1, live: clamp01((tip - prev) * rows * 5) * clamp01((UP - m) / 0.1), pass: k, m,
      };
    }
    // The way back: out round the side of the head and down to where the next stroke starts. The last pass shrinks away.
    const th = (m - UP) / (1 - UP);
    const side = k % 2 === 0 ? 1 : -1;
    const next = startFrac(k + 1);
    return {
      cut: top, tip: top + (next - top) * ease.smooth(th), x: side * out * Math.sin(Math.PI * th), lean: -side * 0.5 * Math.sin(Math.PI * th),
      grow: k === rows - 1 ? 1 - ease.smooth(th) : 1, live: 0, pass: k, m,
    };
  };
  const clearUv = (t: number): number => {
    const c = clamp01((t - CLEAR_AT) / CLEAR_LEN);
    return c <= 0 ? -1.2 : -TOP + (2 * TOP + 0.2) * ease.inOut(c);
  };
  // The head's floor shadow grows in with the fade as the cut rises, and lifts away with the bands' wipe at the end.
  const shown = (t: number): number => ease.smooth(clamp01(pose(t).cut)) * (1 - ease.inOut(clamp01((t - CLEAR_AT) / CLEAR_LEN)));

  // ---- the head: bands of cut hair, one more on every pass, lifting away together at the end of the round.
  const teeth = pix ? 5 : flat ? 5 : 7;
  const grain = fx.rand.range(0, 10);
  const round = Wu * 0.54;
  // Taper successive sections behind the cut surface, preserving the arch and wipe on each one.
  for (const depth of [1, 0.8, 0.6, 0.4, 0.2, 0]) {
    fx.shape(fadeLadder, {
      name: 'bands', facing: 'upright', pos: [0, base, -depth * round],
      size: [quadW * Math.sqrt(1 - 0.62 * depth * depth), quadH * (1 - 0.09 * depth * depth)],
      color: 'secondary', color2: 'primary', color3: pale, glow: depth ? 0 : 0.3,
      p: {
        rows, cut: (u) => pose(u * PERIOD).cut, clear: (u) => clearUv(u * PERIOD), taper: fx.p.taper, stub: fx.p.stubble,
        soften: fx.p.soften, strands: pix ? 10 : 18, depth, grain,
      },
      // Stopped, the cut draws back down to the nape within the first third of the release.
      close: { size: closeCurve, p: { cut: (e) => 1 - clamp01(e / CLOSE_CUT) } },
    });
  }

  // ---- the head's cast shadow on the floor under its nape: the ground mark the upright head stands above.
  fx.shape(disc, {
    name: 'bands', space: 'ground', pos: [0, -SHADE_FWD * Wu],
    size: [(u) => SHADE_W * Wu * shown(u * PERIOD), (u) => SHADE_D * Wu * shown(u * PERIOD)],
    color: bandShade, color2: bandShade2, alpha: 0.46, glow: 0, p: { radius: 0.92, hole: -0.2, bloom: 0.5 },
    close: { size: closeCurve },
  });

  // ---- the line of light the blade leaves along the front of the cut (a soft glow, so soft styles only)
  if (soft) {
    fx.shape(glow, {
      name: 'edge', facing: 'upright', pos: (u) => [0, yOf(pose(u * PERIOD).cut), S * 0.018], size: [Wu * 1.05, 0.34], color: 'primary', color2: 'core', glow: 1,
      alpha: (u) => 0.6 * pose(u * PERIOD).live, p: { power: 1.3 },
      close: { alpha: (e) => 1 - clamp01(e / CLOSE_CUT) },
    });
  }

  // ---- the clipper: rises up the head, swings away round the side and comes back to the nape for the next pass.
  const liftOff = (q: Pose) => S * (0.035 + 0.38 * Math.abs(q.lean)) * q.grow;
  for (const depth of [0, 0.09, 0.18]) {
    fx.shape(hairClipper, {
      name: 'clipper', facing: 'upright', pos: (u) => {
        const q = pose(u * PERIOD);
        return [q.x, yOf(q.tip) - S * (TIP + guardH), liftOff(q) + depth * S * q.grow];
      },
      size: (u) => S * pose(u * PERIOD).grow, rot: (u) => pose(u * PERIOD).lean,
      color: lightBg ? 'core' : 'accent', color2: lightBg ? 'accent' : 'core', color3: 'primary', glow: depth === 0.18 ? 0.35 : 0,
      p: { guard: guardH, teeth, back: depth === 0.18 ? 0 : 1 - depth * 5, shine: (u) => 2 * ((u * PERIOD - START) / dp - Math.floor((u * PERIOD - START) / dp)) - 1 },
      close: { size: closeCurve },
    });
  }

  // ---- the clipper's cast shadow on the floor, swinging under it with the same sway and growing away with it.
  fx.shape(disc, {
    name: 'clipper', space: 'ground',
    pos: (u) => { const q = pose(u * PERIOD); return [q.x, -CLIP_SHADE_FWD * S * q.grow - liftOff(q)]; },
    size: [(u) => { const q = pose(u * PERIOD); return CLIP_SHADE_W * S * q.grow; }, (u) => { const q = pose(u * PERIOD); return CLIP_SHADE_D * S * q.grow; }],
    color: clipShade, color2: clipShade2, alpha: 0.34, glow: 0, p: { radius: 0.92, hole: -0.2, bloom: 0.5 },
    close: { size: closeCurve },
  });

  // ---- bits of hair thrown off the blade as it cuts. A sim, so they fall under the game's gravity and wind.
  if (!calm) {
    interface Bit { x: number; y: number; z: number; vx: number; vy: number; vz: number; born: number; life: number; rot: number; spin: number; role: number; rank: number; size: number }
    interface Bits { list: Bit[]; carry: number; t: number }
    const roles: readonly Role[] = [pale, 'primary', 'secondary'];
    fx.sim<Bits>({
      name: 'clippings',
      init: () => ({ list: [], carry: 0, t: 0 }),
      step: (s, dt, t, rng, io: SimIo) => {
        s.t = t;
        const q = pose(t % PERIOD);
        // The bits fall in space: they bounce on the game's floor, or on the ground the head stands on when none is given.
        const groundY = io.floor ? io.floor.y : 0;
        const bounce = io.floor?.bounce ?? 0.35;
        const friction = io.floor?.friction ?? 0.35;
        if (!io.stopped && fx.p.clippings > 0 && q.live > 0.2) {
          // Each pass throws off the amount asked for, over the time the blade is cutting new hair.
          s.carry += (fx.p.clippings * io.intensity * dt) / (dp * 0.3);
          while (s.carry >= 1) {
            s.carry -= 1;
            const hair = Math.min(2, Math.floor(q.cut * 3));
            s.list.push({
              x: q.x + rng.range(-1, 1) * BLADE * S * 0.9, y: yOf(q.tip) + rng.range(-0.05, 0.1), z: liftOff(q) + (0.18 + rng.range(-0.1, 0.16)) * S,
              vx: rng.range(-0.9, 0.9) - q.lean * 1.5, vy: rng.range(0.2, 1.8), vz: rng.range(-0.55, 1.5),
              born: t, life: rng.range(0.45, 0.7), rot: rng.angle(), spin: rng.range(-9, 9), role: 2 - hair, rank: rng.next(), size: rng.range(0.05, 0.09),
            });
          }
        }
        for (const b of s.list) {
          if (t - b.born <= b.life) {
            const damp = Math.exp(-0.8 * dt);
            b.vx = b.vx * damp + io.wind * dt;
            b.vy = b.vy * damp - FALL * io.gravity * dt;
            b.vz = b.vz * damp;
            b.x += b.vx * dt;
            b.y += b.vy * dt;
            b.z += b.vz * dt;
            if (b.y <= groundY) {
              // On the floor it bounces, losing sideways speed to the floor's friction, and rests on it as a contact mark.
              b.y = groundY;
              if (b.vy < 0) {
                if (b.vy < -0.15) { b.vx *= 1 - friction; b.vz *= 1 - friction; }
                b.vy = Math.abs(b.vy) * bounce;
                if (b.vy * b.vy < 0.004 * Math.max(0.05, FALL * Math.abs(io.gravity))) b.vy = 0;
              }
              if (b.vy < 0.05) { const rest = Math.exp(-3 * dt); b.vx *= rest; b.vz *= rest; }
            }
          }
        }
        // Keep the list short: drop the ones that have finished.
        if (s.list.length > 400) s.list = s.list.filter((b) => t - b.born <= b.life);
      },
      draw: (s, pen: Pen, _t, io: SimIo) => {
        const rel = io.stopped ? closeCurve(io.sinceStop / RELEASE) : 1;
        if (rel <= 0) return;
        for (const b of s.list) {
          const f = (s.t - b.born) / b.life;
          const size = b.size * (1 - ease.in(clamp01((f - 0.5) / 0.5))) * rel;
          if (f >= 0 && f <= 1 && size >= 0.012 && b.rank <= io.density) {
            pen.mark({
              x: b.x, y: b.y, z: b.z, size: size * (flat ? 0.58 : 1), aspect: pix ? 1 : flat ? 1.8 : 2.5, rot: b.rot + b.spin * (s.t - b.born), sprite: pix ? 'mote' : 'spark',
              color: roles[b.role] ?? 'primary', alpha: 1, glow: soft ? 0.5 : 0, rand: b.rank,
            });
          }
        }
      },
    });
  }

  fx.light({
    name: 'light',
    pos: [0, base + 0.2],
    color: 'primary',
    intensity: (u) => {
      const t = u * PERIOD;
      const q = pose(t);
      const wipe = 1 - clamp01((t - CLEAR_AT) / CLEAR_LEN);
      return (0.15 + 0.35 * q.cut + 0.2 * q.live) * wipe;
    },
    radius: 2.6 + H,
  });

  // A soft sweep for each pass, and a chime as the bands lift away.
  for (let k = 0; k < rows; k += 1) {
    fx.sound('sweep', { at: START + k * dp, volume: 0.3, pitch: 0.9 + (0.25 * k) / rows });
  }
  fx.sound('sparkle', { at: CLEAR_AT, volume: 0.25 });
}

export default defineEffect({
  id: 'ambient.barbers-beauty',
  title: 'Clipper fade',
  category: 'ambient',
  kind: 'sweep',
  objects: ['clipper'],
  use: 'A clipper cuts a fade up the back of a head, each pass leaving a shorter band of hair. Play it over a barber or a salon chair and stop it when the cut is done.',
  find: {
    en: ['clipper fade', 'barber', 'haircut', 'barbershop', 'hair clipper', 'fade cut', 'salon', 'shave', 'trim', 'hair stylist', 'grooming'],
    zh: ['理发', '渐变发型', '推子', '理发店', '剪发', '发廊', '修剪', '美发'],
  },
  events: ['charge.gather', 'buff.attack'],
  timing: 'sustained',
  duration: PERIOD,
  release: RELEASE,
  extent: 2.4,
  center: [0, 0.95],
  extentMax: 3.8,
  params: {
    rows: { default: 6, min: 3, max: 9, about: 'Bands in the fade: the number of passes, each leaving a band of shorter hair. Rounded to a whole number.' },
    passTime: { default: 1.85, min: 1, max: 2.25, about: 'Seconds the passes take in all; short is a quick buzz, long a careful blend.' },
    fadeHeight: { default: 1.3, min: 0.8, max: 1.8, about: 'Half the height of the head being cut, in units.' },
    width: { default: 1, min: 0.7, max: 1.5, about: 'Half the width of the head at the crown, in units.' },
    taper: { default: 0.62, min: 0.35, max: 1, about: 'Width of the nape compared with the crown: 1 is a straight-sided block, small a narrow neck.' },
    stubble: { default: 1, min: 0, max: 2, about: 'How much the hair shows its strands and the seams between bands; 0 for smooth, plain bands.' },
    soften: { default: 0.35, min: 0, max: 1, about: 'How smoothly the colour blends from nape to crown: 0 is one flat shade per band, 1 a continuous gradient.' },
    guard: { default: 1, min: 0.5, max: 2, about: 'Height of the comb of teeth on the blade, as a share of the usual height.' },
    clipSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of the clipper, as a share of the usual size.' },
    sway: { default: 1, min: 0, max: 1.5, about: 'How far the clipper weaves from side to side as it rises; 0 for a straight stroke.' },
    clippings: { default: 14, min: 0, max: 30, about: 'Bits of hair thrown off the blade by each pass; 0 for none.' },
  },
  variants: {
    mini: {
      about: 'A small, quick fade on a child or a small character: fewer bands, a little clipper and few clippings.',
      params: { rows: 4, passTime: 1.3, fadeHeight: 0.9, width: 0.75, clipSize: 0.7, clippings: 6 },
    },
    salon: {
      about: 'A salon blow-out in rose and gold: many fine, smooth bands blended softly, without strands.',
      colors: ['#ff6fae', '#8c2f5d', '#ffd6e8', '#ffb347'],
      params: { rows: 9, passTime: 2.2, soften: 1, stubble: 0.2, sway: 0.6 },
    },
    skin: {
      about: 'A sharp skin fade: a high crown shaved to the skin, a narrow neck and a fast, straight clipper.',
      colors: ['#3a2a22', '#c98a5a', '#f6d3b0', '#2f7dff'],
      params: { rows: 7, passTime: 1.4, taper: 0.45, soften: 0, sway: 0.2, guard: 0.6, clippings: 22 },
    },
    silver: {
      about: 'A silver trim for an old head of hair: a slow, careful clipper over grey bands and a light dusting of clippings.',
      colors: ['#6a7385', '#aeb8c9', '#f1f4fa', '#ffd27a'],
      params: { rows: 5, passTime: 2.25, stubble: 1.5, clippings: 5, sway: 0.7 },
    },
    big: {
      about: 'A big stage show: a tall, wide head and an oversized clipper throwing off a storm of hair.',
      params: { rows: 8, fadeHeight: 1.7, width: 1.4, clipSize: 1.4, clippings: 28, guard: 1.4 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
