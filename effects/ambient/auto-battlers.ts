import { bump, defineEffect, ease, fade, keys, ramp } from '../../core/index.ts';
import type { Role, SimIo, Vec2 } from '../../core/index.ts';

/** How hard the coins fall, in units per second squared, before the game's own gravity scales it. */
const FALL = 15;
/** Seconds the coins stay lying on the stall at the end before they shrink away. */
const LEAVE = 0.35;
/** Height above its resting place at which a coin lies, as a share of its size. */
const LIE = 0.45;
/** The most coins one pour holds. */
const MOST = 12;

/** One coin's toss: when it leaves the purse, where it starts, how it is thrown and how it tumbles. */
interface Toss { t0: number; x0: number; y0: number; vx: number; vy: number; spin: number; phase: number; jitter: number }

/** Where a coin is at time t, and the times it touched the stall. */
interface Flight { x: number; y: number; roll: number; flying: boolean; hit1: number; hit2: number; rest: number }

/** The stall a coin falls on: its surface, the game's gravity and wind, and how much a coin bounces. */
interface Table { floor: number; g: number; wind: number; bounce: number }

/** A coin's whole flight, from the purse to where it lies: up to two touches of the stall, the second a small hop. */
function fly(c: Toss, t: number, k: Table): Flight {
  const g = k.g;
  const tau = Math.max(0, t - c.t0);
  const drop = c.y0 - k.floor;
  const falls = g > 1e-6;
  const t1 = falls ? (c.vy + Math.sqrt(Math.max(0, c.vy * c.vy + 2 * g * drop))) / g : Infinity;
  if (tau < t1) {
    return {
      x: c.x0 + c.vx * tau + 0.5 * k.wind * tau * tau, y: c.y0 + c.vy * tau - 0.5 * g * tau * tau,
      roll: c.phase + c.spin * tau, flying: true, hit1: t1, hit2: 0, rest: 0,
    };
  }
  const x1 = c.x0 + c.vx * t1 + 0.5 * k.wind * t1 * t1;
  const hop = k.bounce * Math.abs(c.vy - g * t1);
  const hops = hop > 0.7;
  const t2 = hops ? (2 * hop) / g : 0;
  const s = tau - t1;
  const slide = 0.5 * c.vx * (1 - k.bounce);
  if (hops && s < t2) {
    return { x: x1 + slide * s, y: k.floor + hop * s - 0.5 * g * s * s, roll: c.phase + c.spin * t1 + 4 * s, flying: true, hit1: t1, hit2: t2, rest: t1 + t2 };
  }
  return { x: x1 + slide * t2 + 0.12 * slide * Math.min(0.3, s - t2), y: k.floor, roll: 0, flying: false, hit1: t1, hit2: t2, rest: t1 + t2 };
}

export default defineEffect({
  id: 'ambient.auto-battlers',
  title: 'Coin scatter',
  category: 'ambient',
  kind: 'debris',
  objects: [],
  use: 'A purse of coins is poured out over a shop stall. Place it on the stall at the purse: the coins fly out to the right, land with a ring each, the row shivers and dust settles.',
  find: {
    en: ['coin scatter', 'spill coins', 'gold spill', 'shop reroll', 'gold coins fall', 'auto battler', 'purse', 'treasure scatter', 'coin shower', 'payout'],
    zh: ['金币散落', '洒金币', '商店刷新', '金币雨', '钱袋', '自走棋'],
  },
  events: ['item.drop', 'pickup.coin', 'reward.big'],
  timing: 'once',
  duration: 2.2,
  extent: 2.8,
  center: [2.2, 0.85],
  extentMax: 6.4,
  params: {
    coins: { default: 7, min: 3, max: MOST, about: 'How many coins the purse spills. Rounded to a whole number.' },
    scatter: { default: 1.6, min: 0.5, max: 2.6, about: 'The arc the coins are thrown over, in radians: a tight pile at 0.5, a long row along the stall at 2.6.' },
    toss: { default: 1, min: 0.6, max: 1.5, about: 'How hard the coins are thrown up, so how high they leap and how long they stay in the air.' },
    height: { default: 1, min: 0.4, max: 1.8, about: 'Height of the purse above the stall, in units.' },
    bounce: { default: 0.35, min: 0, max: 0.6, about: 'How much each coin hops when it hits the stall; 0 lands dead.' },
    pour: { default: 0.3, min: 0.08, max: 0.6, about: 'Seconds the purse takes to empty: a quick tip or a slow trickle.' },
    coinSize: { default: 1, min: 0.6, max: 1.6, about: 'Size of each coin.' },
    ringSize: { default: 1, min: 0.5, max: 2, about: 'Size of the soft ring each coin makes as it lands.' },
    shiver: { default: 1, min: 0, max: 2, about: 'How hard the whole row shivers once the last coin has landed; 0 holds the stall still.' },
    dust: { default: 10, min: 0, max: 26, about: 'Puffs of dust that rise and settle over the row; 0 for none.' },
  },
  variants: {
    jackpot: {
      about: 'A fat purse emptied in a rush: twice as many big coins thrown wide, with a heavy cloud of dust.',
      params: { coins: 12, scatter: 2.4, coinSize: 1.25, pour: 0.2, dust: 22, ringSize: 1.4 },
    },
    silver: {
      about: 'A handful of crisp steel-silver coins that land dead with no hop, and almost no dust.',
      colors: ['#7c96bd', '#2d3f5e', '#4d6f9e', '#dbe8ff'], params: { coins: 5, coinSize: 0.9, bounce: 0, dust: 4, ringSize: 0.9 },
    },
    cursed: {
      about: 'Cursed gold: violet coins that tumble slowly and lazily, and land with a hard shiver and thick dust.',
      colors: ['#a24dff', '#4a1a8c', '#e8c8ff', '#ff4da6'], speed: 0.75, params: { shiver: 2, dust: 20, toss: 1.3, height: 1.5 },
    },
    drop: {
      about: 'Coins dropped straight onto the stall from a low hand: a tight pile with no dust and no shiver.',
      params: { scatter: 0.5, height: 0.5, toss: 0.6, shiver: 0, dust: 0 }, parts: { dust: { off: true } },
    },
    dustPlume: {
      about: 'A spilling purse where a thick tan plume of dust rises and hangs over the pile as the coins land.',
      params: { dust: 26, scatter: 1.3, shiver: 0.8, pour: 0.35 },
      parts: { dust: { colors: '#ead9bc', size: 1.75, opacity: 1, density: 1.6, glow: 0.55, speed: 0.9, delay: -0.1, offset: [0, 0.28] } },
    },
  },
  source: 'auto-battlers/coin-scatter',
  build(fx) {
    const soft = fx.look.edge > 0.2;
    const flat = fx.look.solid > 0;
    const pixel = fx.look.theme.pixel > 0;
    const n = Math.max(1, Math.min(MOST, Math.round(fx.p.coins)));
    const { scatter, toss, height, bounce, pour, shiver } = fx.p;
    const floor = fx.look.floor?.y ?? 0;
    const table = (g: number, wind: number, e: number): Table => ({ floor, g: FALL * g, wind, bounce: e });
    const plan = table(fx.look.gravity, fx.look.wind, fx.look.floor ? fx.look.floor.bounce * bounce : bounce);

    // The pour: each coin leaves the purse a moment after the last and is thrown so that it lands in its own place along
    // the stall (the coins land in a row, from near the purse outward, so no two share a spot). The throw is worked out
    // against the game's own gravity-free fall, so the same toss lands in the same place whatever else the game does.
    const x0 = 0;
    const y0 = floor + height;
    const reachX = 0.8 + 3.0 * (scatter / 1.6);
    const tosses: Toss[] = Array.from({ length: n }, (_, i) => {
      const f = (i + 0.5) / n;
      const vy = (2.7 + 1.8 * fx.rand.next()) * toss;
      const target = 0.45 + reachX * f + fx.rand.range(-0.12, 0.12);
      const t0 = i === 0 ? 0 : (i / n) * pour + fx.rand.range(0, 0.02);
      const fall1 = (vy + Math.sqrt(vy * vy + 2 * FALL * height)) / FALL;
      return { t0, x0, y0, vx: (target - x0) / fall1, vy, spin: fx.rand.range(10, 18) * fx.rand.sign(), phase: fx.rand.range(0, 6.28), jitter: fx.rand.range(0, 6.28) };
    });
    const flights = tosses.map((c) => fly(c, 99, plan));
    const lands = tosses.map((c, i) => c.t0 + (flights[i] as Flight).hit1);
    const rests = tosses.map((c, i) => c.t0 + (flights[i] as Flight).rest);
    const firstLand = Math.min(1.0, ...lands);
    const lastRest = Math.min(1.42, Math.max(...rests));
    const xs = flights.map((f) => f.x);
    const xa = Math.min(...xs) - 0.25;
    const xb = Math.max(...xs) + 0.25;

    // Painting. In its own colours a coin is gold with a deeper rim and a bright glint. A recolour of the whole effect
    // puts the first colour on the coin faces, the second on the rims and dust, the third on the landing rings and
    // shiver, and the fourth on the glint; a single part recoloured on its own takes its primary colour directly.
    const hot: Role = fx.look.backdrop === 'light' ? 'gold' : 'core';
    const coinRimRole: Role = 'secondary';
    const coinCrestRole: Role = fx.recoloured('coins', true) ? 'core' : fx.recoloured('coins') ? 'accent' : hot;
    const coinGlintRole: Role = fx.recoloured('coins', true) ? 'core' : hot;
    const ringRole: Role = fx.recoloured('rings', true) ? 'primary' : fx.recoloured('rings') ? 'accent' : hot;
    const dustRole: Role = fx.recoloured('dust', true) ? 'primary' : fx.recoloured('dust') ? 'secondary' : fx.look.backdrop === 'light' ? 'secondary' : 'gold';
    const shiverRole: Role = fx.recoloured('shiver', true) ? 'primary' : fx.recoloured('shiver') ? 'accent' : 'gold';
    const lightRole: Role = fx.recoloured('light', true) ? 'primary' : 'gold';
    const coinSize = 0.4 * fx.p.coinSize * (pixel ? 0.78 : 1);
    const shown = (io: SimIo): number => Math.max(1, Math.ceil(n * Math.min(1, Math.max(0.2, io.density))));
    const world = (io: SimIo): Table => ({ floor: io.floor ? io.floor.y : floor, g: FALL * io.gravity, wind: io.wind, bounce: io.floor ? io.floor.bounce * bounce : bounce });
    // Everything lying on the stall shrinks away at the end, so nothing is left behind.
    const leave = (t: number): number => 1 - ease.in(Math.min(1, Math.max(0, (t - (fx.duration - LEAVE - 0.14)) / LEAVE)));
    // The shiver after the last coin: a quick tremble that dies away.
    const tremble = (t: number): number => {
      const s = t - lastRest;
      return s < 0 || s > 0.5 ? 0 : Math.sin(s * 70) * (1 - s / 0.5) * (1 - s / 0.5);
    };

    // ---- dust the pour stirred up, rising softly behind and above the coins and clearing before the end
    const dustAt = Math.max(0, Math.min(firstLand, 0.95));
    const dustEnd = Math.min(Math.max(dustAt + 0.1, lastRest + 0.1), 1.32);
    const dustLifeMax = Math.max(0.28, Math.min(0.64, fx.duration - 0.24 - dustEnd));
    fx.sprites({
      name: 'dust', sprite: 'puff', count: fx.p.dust * fx.intensity * (pixel ? 0.65 : 1), at: dustAt, emit: Math.max(0.08, dustEnd - dustAt),
      life: [dustLifeMax * 0.55, dustLifeMax], from: { shape: 'line', from: [xa, floor + 0.12], to: [xb, floor + 0.12] }, dir: Math.PI / 2, spread: 0.9,
      speed: [0.95, 1.95], drag: 2.0, gravity: -0.75, size: flat ? [0.16, 0.27] : [0.24, 0.38], sizeOver: bump(0.32),
      alpha: soft ? 0.5 : 1, alphaOver: flat ? fade(0.1, 0.55) : fade(0.18, 0.55), color: dustRole, glow: soft ? 0.25 : 0,
    });

    // ---- the rings where each coin lands, and where it hops again, smaller
    fx.sim({
      name: 'rings', at: 0,
      init: () => ({}),
      step: () => undefined,
      draw: (_s, pen, t, io) => {
        const away = leave(t);
        if (away <= 0.001) return;
        const k = world(io);
        const upto = shown(io);
        tosses.forEach((c, i) => {
          if (i >= upto) return;
          const f = fly(c, t, k);
          [[c.t0 + f.hit1, 1], [c.t0 + f.rest, 0.58]].forEach(([at, power], j) => {
            const s = t - (at as number);
            if (j === 1 && f.hit2 <= 0) return;
            if (s < 0 || s > 0.42) return;
            const u = s / 0.42;
            const life = ease.outCubic(u);
            const flatShrink = u > 0.65 ? Math.max(0, 1 - (u - 0.65) / 0.35) : 1;
            const sz = (0.24 + 0.68 * life) * (power as number) * fx.p.ringSize * away * (soft ? 1 : flatShrink);
            if (sz <= 0.01) return;
            const hx = j === 0 ? c.x0 + c.vx * f.hit1 + 0.5 * k.wind * f.hit1 * f.hit1 : f.x;
            pen.mark({
              x: hx, y: k.floor + 0.02, sprite: 'ring', size: sz,
              aspect: soft ? 0.42 : 0.52, rot: Math.PI / 2, color: ringRole, alpha: soft ? (1 - u) * 0.92 : 1, glow: soft ? 0.8 * (1 - u) : 0,
            });
          });
        });
      },
    });

    // ---- the coins: tossed from the purse, tumbling, landing, hopping once, lying face up, then shivering as a row
    fx.sim({
      name: 'coins', at: 0,
      init: () => ({}),
      step: () => undefined,
      draw: (_s, pen, t, io) => {
        const away = leave(t);
        if (away <= 0.001) return;
        const k = world(io);
        const upto = shown(io);
        tosses.forEach((c, i) => {
          if (i >= upto || t < c.t0) return;
          const f = fly(c, t, k);
          const shake = f.flying ? 0 : tremble(t) * 0.08 * shiver * (1 + 0.5 * Math.sin(c.jitter));
          const flat0 = 0.56;
          const tumble = f.flying ? 0.24 + 0.76 * Math.abs(Math.cos(f.roll)) : flat0;
          const y = f.y + (f.flying ? 0 : LIE * coinSize * flat0 + Math.max(0, shake));
          const size = coinSize * away;
          if (size <= 0.001) return;
          // Coin rim drawn underneath the face so each coin reads as a thick disc with depth.
          pen.mark({
            x: f.x, y: y - (soft ? 0.13 : 0.19) * size, sprite: 'disc', size: soft ? 0.96 * size : size, aspect: tumble,
            rot: Math.PI / 2, color: coinRimRole, alpha: 1, glow: 0, rand: c.jitter,
          });
          pen.mark({
            x: f.x, y, sprite: 'disc', size, aspect: tumble,
            rot: Math.PI / 2, color: 'gold', alpha: 1, glow: soft ? 0.25 : 0, rand: c.jitter,
          });
          // Minted inner emblem stamped on the coin's face.
          const shine = f.flying ? Math.abs(Math.cos(f.roll)) : 1;
          if (soft || shine > 0.3) {
            pen.mark({
              x: f.x, y, sprite: pixel ? 'square' : 'diamond',
              size: (soft ? 0.54 : 0.56) * size, aspect: tumble,
              rot: Math.PI / 2, color: coinCrestRole, alpha: soft ? 0.75 * shine : 1, glow: soft ? 0.35 : 0,
            });
          }
          // The glint on the coin's upper rim, turning with it.
          if (soft || shine > 0.35) {
            pen.mark({
              x: f.x - 0.3 * size, y: y + 0.26 * size * tumble, sprite: pixel ? 'square' : 'disc',
              size: (soft ? 0.32 : 0.28 * (0.6 + 0.4 * shine)) * size, aspect: tumble,
              rot: Math.PI / 2, color: coinGlintRole, alpha: soft ? 0.9 * shine : 1, glow: soft ? 0.7 : 0,
            });
          }
        });
      },
    });

    // ---- the row shivers: a crisp bright line along the stall that trembles and closes up
    const span = xb - xa;
    const shiverAt = Math.min(lastRest, fx.duration - 0.65);
    const quiver = (s: number, u: number): Vec2 => {
      const env = (1 - u) * (1 - u);
      return [xa + span * s, floor + 0.18 + 0.18 * shiver * env * Math.sin(s * 20 + u * 38) * Math.sin(Math.PI * s)];
    };
    const w0 = 0.14 * (pixel ? 1.8 : flat ? 1.65 : 1);
    fx.ribbon({
      name: 'shiver', at: shiverAt, dur: 0.5, path: quiver, head: ramp(0, 1, ease.outCubic), tail: keys([0, 0], [0.4, 0], [1, 1]),
      width: keys([0, 0], [0.12, w0], [0.6, w0 * 0.75], [1, 0]),
      color: soft && !fx.recoloured('shiver', true) ? [shiverRole, 'core'] : shiverRole,
      alpha: soft ? keys([0, 0.95], [0.6, 0.65], [1, 0]) : 1, glow: soft ? 0.85 : 0, segments: 24,
    });

    // The warm light of the gold on the stall, and its sound: a clink as the first coin lands, a ring of them at the end.
    const lightDur = Math.max(0.25, Math.min(lastRest - firstLand + 0.55, fx.duration - 0.16 - firstLand));
    fx.light({ name: 'light', color: lightRole, at: firstLand, dur: lightDur, intensity: bump(0.25), radius: 2.2 + 0.4 * span, pos: [(xa + xb) / 2, floor + 0.4] });
    fx.sound('coin', { at: firstLand, volume: 0.8 });
    fx.sound('sparkle', { at: lastRest, volume: 0.6 });
  },
});
