import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx, Pen, Role, SimIo, Sprite } from '../../core/index.ts';

type Param = 'drop' | 'bounces' | 'fall' | 'badge' | 'reach' | 'ringWidth' | 'glints' | 'halo' | 'squash' | 'drift';

/** Seconds the badge hangs at the phone corner, growing in, before it lets go. */
const HOLD = 0.1;
/** Seconds the whole effect lasts. Everything is gone by then, whatever the parameters are. */
const DUR = 2;
/** How much of its fall speed the badge keeps on each bounce. */
const SPRING = 0.5;
/** Speed in units a second that counts as a hard landing, for the squash and the streak. */
const HARD = 14;
/** Gravity the glints fly under, in units a second squared. */
const FLECK_G = 16;

/** One landing of the badge on the glass. */
interface Hit {
  t: number;
  x: number;
  /** Its speed against the first landing's: 1, then about a half, then about a quarter. */
  k: number;
  /** Its speed against a hard landing, 0..1. */
  hard: number;
}

/** The falling badge: a height above the glass, a sideways position, a speed, and a record of every landing. */
interface Body {
  h: number;
  x: number;
  vx: number;
  vy: number;
  bounced: number;
  restAt: number;
  lastHit: number;
  lastHard: number;
  hits: Hit[];
}

/**
 * The fall, shared by every part so each one sees the same badge. It falls from `drop` units in `fall` seconds at the
 * game's gravity (a gravity of 0 leaves it hanging, a negative one lifts it away), bounces `bounces` times and settles.
 * The game's wind pushes it sideways and its floor, when it gave one, is the glass.
 */
function physics(fx: Fx<Param>) {
  const H = fx.p.drop;
  const tf = fx.p.fall;
  const bounces = Math.round(fx.p.bounces);
  const g0 = (2 * H) / (tf * tf);
  const v1 = g0 * tf;
  const drift = fx.p.drift;
  return {
    init: (): Body => ({ h: H, x: -0.4 * drift, vx: drift, vy: 0, bounced: 0, restAt: -1, lastHit: -9, lastHard: 0, hits: [] }),
    step(s: Body, dt: number, t: number, io: SimIo): void {
      if (t < HOLD) return;
      if (s.restAt >= 0) {
        s.vx += io.wind * dt;
        s.vx *= 1 - Math.min(1, 5 * dt);
        s.x += s.vx * dt;
        return;
      }
      s.vy -= g0 * io.gravity * dt;
      s.vx += io.wind * dt;
      s.x += s.vx * dt;
      s.h += s.vy * dt;
      if (s.h <= 0 && s.vy < 0 && s.restAt < 0) {
        const speed = -s.vy;
        const hard = clamp01(speed / HARD);
        s.h = 0;
        s.hits.push({ t, x: s.x, k: clamp01(speed / v1), hard });
        s.lastHit = t;
        s.lastHard = hard;
        const spring = io.floor ? Math.min(0.9, Math.max(0, io.floor.bounce)) : SPRING;
        if (s.bounced < bounces) {
          s.bounced += 1;
          s.vy = speed * spring;
          s.vx *= 0.75;
        } else {
          s.vy = 0;
          s.restAt = t;
        }
      }
    },
    /** How much of the badge is still there: it grows in at the corner and shrinks away a moment after it settles. */
    presence(s: Body, t: number): number {
      const leave = Math.min(DUR - 0.3, s.restAt >= 0 ? s.restAt + 0.4 : DUR);
      return ease.outCubic(clamp01(t / HOLD)) * (1 - ease.in(clamp01((t - leave) / 0.25)));
    },
  };
}

/** Where the glass is: the game's floor when it gave one, else the effect's own ground. */
const glass = (io: SimIo): number => (io.floor ? io.floor.y : 0);

/** An oval mark with half-width `hx` and half-height `hy`: the sprites stretch along one axis, so pick the longer. */
function oval(pen: Pen, x: number, y: number, hx: number, hy: number, sprite: Sprite, color: Role, glow = 0, alpha = 1): void {
  if (hx >= hy) pen.mark({ x, y, size: hy, aspect: hx / hy, rot: 0, sprite, color, glow, alpha });
  else pen.mark({ x, y, size: hx, aspect: hy / hx, rot: Math.PI / 2, sprite, color, glow, alpha });
}

export default defineEffect({
  id: 'tech.screens',
  title: 'Notification badge drop',
  category: 'tech',
  kind: 'debris',
  objects: [],
  use: 'A red count badge drops onto a phone or a screen: a new message, a mail icon, a task counter. Play it on the screen, at the spot the badge should land.',
  find: {
    en: ['notification', 'badge', 'unread count', 'phone', 'message alert', 'red dot', 'app icon', 'bounce', 'new mail', 'inbox'],
    zh: ['通知', '红点', '角标', '未读消息', '手机', '新消息', '弹跳'],
  },
  events: ['ui.ready', 'item.drop'],
  timing: 'once',
  duration: DUR,
  // Over the glass it reaches 2.2 units sideways at first; the badge stands about 3.4 units up, the rings lie below.
  extent: 3.3,
  center: [0.2, 0.7],
  // At drop 6 the badge starts 6.7 units up; at reach 4 the ring is 4 units out, and the badge may have drifted two more.
  extentMax: 6.7,
  source: 'screens/badge-drop',
  params: {
    drop: { default: 3, min: 1, max: 6, about: 'How high above the glass the badge starts, in units.' },
    bounces: { default: 2, min: 0, max: 4, about: 'How many times it bounces after the first landing; 0 lands and stays. Rounded to a whole number.' },
    fall: { default: 0.42, min: 0.3, max: 0.6, about: 'Seconds the first fall takes: short is a hard snap, long a floaty drop.' },
    badge: { default: 1, min: 0.6, max: 2, about: 'Size of the badge; 1 is about two thirds of a unit across.' },
    reach: { default: 2.2, min: 1, max: 4, about: 'How far the ring of light spreads across the glass at the first landing, in units.' },
    ringWidth: { default: 1, min: 0.4, max: 2.2, about: 'Thickness of the ring: 0.4 a hair line, 2.2 a bold band.' },
    glints: { default: 10, min: 0, max: 24, about: 'Sparks that jump from each landing; 0 for none.' },
    halo: { default: 1, min: 0, max: 2, about: 'Glow around the badge, and how hard it flares on each landing; 0 for none.' },
    squash: { default: 1, min: 0, max: 1.6, about: 'How much the badge flattens on landing and stretches as it falls; 0 for a rigid badge.' },
    drift: { default: 0.5, min: -1.5, max: 1.5, about: 'Sideways speed it falls with in units a second; negative drifts the other way, 0 drops straight down.' },
  },
  variants: {
    mini: {
      about: 'A small, quick badge for a crowded screen: it drops from just above the glass with a tight ring.',
      params: { drop: 1.6, badge: 0.7, reach: 1.3, glints: 4, ringWidth: 0.6, fall: 0.3 },
    },
    urgent: {
      about: 'An alarm badge in hot orange and yellow that drops from high, bounces four times and flares.',
      colors: ['#ff3b30', '#ff9f0a', '#ffe36b', '#fff4cc'],
      params: { drop: 4.6, bounces: 4, halo: 2, reach: 3.2, glints: 18, ringWidth: 1.5, fall: 0.34 },
    },
    soft: {
      about: 'A calm blue badge that floats down, bounces once with no sparks and breathes a fine slow ring.',
      colors: ['#4d9dff', '#8fc4ff', '#cfe6ff', '#ffffff'],
      params: { bounces: 1, fall: 0.6, glints: 0, ringWidth: 0.5, halo: 1.4, squash: 0.5, reach: 2.8 },
      speed: 0.8,
    },
    heavy: {
      about: 'A heavy badge that drops hard, squashes flat, does not bounce and slams a wide bold ring across the glass.',
      params: { drop: 5, bounces: 0, fall: 0.3, squash: 1.6, reach: 3.6, ringWidth: 1.8, glints: 20, badge: 1.3 },
      shake: 1.5,
    },
    redAlarmPulse: {
      about: 'A red alarm badge drops straight down and sends two broad pulses of red light across the screen as it bounces once.',
      colors: ['#ff2441', '#e0091b', '#ff231c', '#fff1e8'],
      params: { drop: 3.4, fall: 0.38, badge: 1.15, bounces: 1, drift: 0, reach: 2.65, ringWidth: 2.2, halo: 1.8, squash: 0.55, glints: 4 },
    },
    goldMedallion: {
      about: 'A gold medallion drops straight down, bounces twice and settles with a few bright glints.',
      colors: ['#ffc43d', '#a45b0c', '#ffdc65', '#fff8cd'],
      glow: 0.2,
      params: { badge: 1.55, drop: 2.15, fall: 0.42, bounces: 2, drift: 0, squash: 0, halo: 0, glints: 8, reach: 1.4, ringWidth: 0.5 },
      parts: { streak: { off: true } },
    },
    logoBounce: {
      about: 'A clean violet logo roundel drops straight in, bounces twice and throws a bold cyan ring across the screen.',
      colors: { bad: '#7b4dff', secondary: '#2d7bff', accent: '#54f2ff', core: '#7b4dff', primary: '#54f2ff' },
      params: { badge: 1.5, drop: 3.4, fall: 0.36, bounces: 2, drift: 0, squash: 0.8, reach: 3.4, ringWidth: 1.7, glints: 6, halo: 0.7 },
    },
  },
  build(fx) {
    const ph = physics(fx);
    const flat = fx.look.solid > 0;
    const soft = fx.look.edge > 0.2 && !flat;
    const B = fx.p.badge;
    const reach = fx.p.reach;
    const wide = fx.p.ringWidth;
    const squash = fx.p.squash;
    const halo = fx.p.halo;
    const n = fx.intensity;
    /** The badge's own half-width, in units. */
    const R = 0.4 * B;

    // The glass under each landing: a soft pool of light, or in flat themes a quick flat thud.
    fx.sim<Body>({
      name: 'pool', space: 'ground', init: ph.init, step: (s, dt, t, _rng, io) => ph.step(s, dt, t, io),
      draw(s, pen, t) {
        const life = flat ? 0.3 : 0.55;
        for (const h of s.hits.filter((x) => t - x.t >= 0 && t - x.t < life)) {
          const u = (t - h.t) / life;
          const power = 0.55 + 0.45 * h.k;
          if (flat) pen.mark({ x: h.x, y: 0, size: reach * 0.07 * power * (1 - ease.in(u)), aspect: 2.8, rot: 0, sprite: 'disc', color: 'secondary' });
          else pen.mark({ x: h.x, y: 0, size: reach * 0.6 * power * (0.35 + 0.65 * ease.outCubic(u)), sprite: 'glow', color: 'secondary', alpha: 0.9 * (1 - u) * (1 - u), glow: 1 });
        }
      },
    });

    // The thin ring of light that spreads across the glass at each landing, with a fainter second ring behind it.
    fx.sim<Body>({
      name: 'ring', space: 'ground', init: ph.init, step: (s, dt, t, _rng, io) => ph.step(s, dt, t, io),
      draw(s, pen, t, io) {
        const lifeOf = (h: Hit): number => Math.min(0.65, DUR - 0.03 - h.t);
        for (const h of s.hits.filter((x) => lifeOf(x) > 0.05 && t - x.t >= 0 && t - x.t < lifeOf(x))) {
          const u = (t - h.t) / lifeOf(h);
          const power = 0.55 + 0.45 * h.k;
          for (const lap of [0, 1].filter((l) => u >= l * 0.14)) {
            const lag = lap * 0.14;
            const v = clamp01((u - lag) / (1 - lag));
            const r = reach * power * (0.12 + 0.88 * ease.outCubic(v)) * (lap === 0 ? 1 : 0.72);
            const fade = flat ? 1 - ease.in(v) : 1;
            const alpha = flat ? 1 : (1 - v * v) * (lap === 0 ? 1 : 0.8);
            const count = Math.max(10, Math.min(64, Math.round(((Math.PI * 2 * r) / 0.3) * Math.min(1, io.density))));
            const half = (soft ? 0.08 : 0.04) * wide * (lap === 0 ? 1 : 0.7) * (flat ? fade : 1);
            const along = 0.8 * ((Math.PI * 2 * r) / count);
            for (let i = 0; i < (half < 0.004 ? 0 : count); i++) {
              const th = (Math.PI * 2 * i) / count + lap * 0.05;
              pen.mark({
                x: h.x + r * Math.cos(th), y: r * Math.sin(th), size: half, aspect: along / half, rot: th + Math.PI / 2,
                sprite: 'square', color: lap === 0 ? 'accent' : 'secondary', alpha, glow: 1,
              });
            }
          }
        }
      },
    });

    // A glow around the badge that flares on each landing; flat themes, which have no soft light, get short
    // attention marks round it instead.
    fx.sim<Body>({
      name: 'halo', init: ph.init, step: (s, dt, t, _rng, io) => ph.step(s, dt, t, io),
      draw(s, pen, t, io) {
        const k = ph.presence(s, t);
        if (k <= 0.01 || halo <= 0.01) return;
        const flare = clamp01(1 - (t - s.lastHit) / 0.28) * (0.5 + 0.5 * s.lastHard);
        const hx = R * (1 + 0.3 * flare * squash);
        const hy = R * (1 - 0.3 * flare * squash);
        const cx = s.x;
        const cy = glass(io) + s.h + hy * k;
        if (soft) {
          pen.mark({ x: cx, y: cy, size: R * k * (1.5 + 0.9 * flare) * (0.7 + 0.3 * halo), sprite: 'glow', color: 'bad', alpha: Math.min(1, halo) * (0.55 + 0.4 * flare), glow: 1 });
        } else if (flare > 0.05) {
          const count = Math.max(1, Math.round(6 * halo));
          for (let i = 0; i < count; i++) {
            const th = (Math.PI * 2 * i) / count + 0.4;
            const r0 = hx * (1.45 + 0.5 * (1 - flare));
            pen.mark({
              x: cx + r0 * Math.cos(th), y: cy + r0 * Math.sin(th), size: 0.05 * Math.min(1.5, halo) * flare * k, aspect: 3,
              rot: th, sprite: 'spark', color: 'accent',
            });
          }
        }
      },
    });

    // Faint afterimages above the badge while it falls fast.
    fx.sim<Body>({
      name: 'streak', init: ph.init, step: (s, dt, t, _rng, io) => ph.step(s, dt, t, io),
      draw(s, pen, t, io) {
        const k = ph.presence(s, t);
        const speed = clamp01(Math.abs(s.vy) / HARD);
        if (k <= 0.01 || speed < (flat ? 0.45 : 0.2) || s.h < 0.15) return;
        for (let i = 1; i <= 5; i++) {
          const tau = 0.024 * i;
          const fadeI = 1 - i / 6;
          const h = Math.max(0, s.h - s.vy * tau);
          pen.mark({
            x: s.x - s.vx * tau, y: glass(io) + h + R * k, size: R * k * (flat ? 0.55 : 0.85) * fadeI, sprite: 'mote', color: 'bad',
            alpha: flat ? 1 : 0.4 * speed * fadeI, glow: flat ? 0 : 0.8,
          });
        }
      },
    });

    // Sparks that jump up and out from each landing and fall back under the game's gravity and wind.
    interface Fleck { x: number; h: number; vx: number; vy: number; age: number; life: number; size: number; role: number }
    interface Flecks { body: Body; seen: number; list: Fleck[] }
    const roles: readonly Role[] = ['primary', 'accent', 'core'];
    fx.sim<Flecks>({
      name: 'glints', init: () => ({ body: ph.init(), seen: 0, list: [] }),
      step(s, dt, t, rng, io) {
        ph.step(s.body, dt, t, io);
        for (const h of s.body.hits.slice(s.seen)) {
          s.seen += 1;
          const count = Math.round(fx.p.glints * (0.35 + 0.65 * h.hard) * n * io.density);
          for (let i = 0; i < count; i++) {
            const dir = Math.PI / 2 + (rng.next() - 0.5) * 2.5;
            const speed = (2.5 + rng.next() * 3.5) * (0.55 + 0.45 * h.hard);
            s.list.push({
              x: h.x, h: 0.05, vx: Math.cos(dir) * speed, vy: Math.max(0.6, Math.sin(dir)) * speed, age: 0,
              life: 0.32 + rng.next() * 0.2, size: 0.045 + rng.next() * 0.04, role: rng.int(3),
            });
          }
        }
        for (const f of s.list) {
          f.age += dt;
          f.vy -= FLECK_G * io.gravity * dt;
          f.vx += io.wind * dt;
          f.x += f.vx * dt;
          f.h += f.vy * dt;
          if (f.h < 0 && f.vy < 0) { f.h = 0; f.vy *= -0.3; }
        }
        s.list = s.list.filter((f) => f.age < f.life);
      },
      draw(s, pen, _t, io) {
        for (const f of s.list) {
          const u = f.age / f.life;
          pen.mark({
            x: f.x, y: glass(io) + f.h, size: f.size * (flat ? 1 - u * u : 1), aspect: 2.6, rot: Math.atan2(f.vy, f.vx),
            sprite: 'spark', color: roles[f.role] ?? 'primary', alpha: flat ? 1 : 1 - u * u, glow: 1,
          });
        }
      },
    });

    // The badge: a deep rim, a red body and a white count mark, flattening on each landing.
    fx.sim<Body>({
      name: 'badge', init: ph.init, step: (s, dt, t, _rng, io) => ph.step(s, dt, t, io),
      draw(s, pen, t, io) {
        const k = ph.presence(s, t);
        if (k <= 0.01) return;
        const q = clamp01(1 - (t - s.lastHit) / 0.11) * s.lastHard;
        const speed = clamp01(Math.abs(s.vy) / HARD);
        const sx = 1 + (0.34 * q - 0.05 * speed) * squash;
        const sy = 1 - (0.34 * q - 0.12 * speed) * squash;
        const body = soft ? 1.5 : 1;
        const hx = R * k * sx * body;
        const hy = R * k * sy * body;
        const x = s.x;
        const y = glass(io) + s.h + hy;
        oval(pen, x, y, hx * 1.26, hy * 1.26, 'disc', 'secondary');
        oval(pen, x, y, hx, hy, 'disc', 'bad', 0.25);
        pen.mark({ x, y, size: 0.05 * B * k * Math.sqrt(sx), aspect: 3.4 / Math.sqrt(sx) * sy, rot: Math.PI / 2, sprite: 'spark', color: 'core' });
      },
    });

    // A flash of light on the glass at the first landing.
    const land = HOLD + fx.p.fall;
    fx.light({ name: 'pool', at: land, dur: 0.5, color: 'bad', radius: 2 + reach * 0.8, intensity: (u) => 1.4 * (1 - u) * (1 - u) });
    fx.feel({ at: land, shake: 0.05 * Math.min(1.5, 0.5 + fx.p.drop / 6) });
    // One pop for each landing, at the times the badge lands in the game's plain gravity.
    let when = land;
    fx.sound('pop', { at: when, volume: 1 });
    for (let i = 0; i < Math.round(fx.p.bounces); i++) {
      when += 2 * fx.p.fall * SPRING ** (i + 1);
      fx.sound('pop', { at: when, pitch: 1 + 0.25 * (i + 1), volume: 0.7 / (i + 1) + 0.15 });
    }
  },
});
