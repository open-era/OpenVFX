import { defineEffect, keys, type Fx } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { slidingPin } from '../../shapes/retracting-pin-flash.ts';

type Control = 'length' | 'gauge' | 'pull' | 'streak' | 'reach' | 'rays' | 'collar';

function retract(calm: boolean) {
  return function build(fx: Fx<Control>) {
    const { length, gauge, pull, streak, reach, rays, collar } = fx.p as Record<Control, number>;
    const k = Math.sqrt(fx.intensity);
    const seat = 0.1 + pull;
    const phase = fx.rand.range(-0.24, 0.24);
    const notch = fx.rand.range(0.7, 1.12);
    const travel = (t: number) => {
      const f = Math.min(1, Math.max(0, (t - 0.1) / pull));
      return f * f * (3 - 2 * f);
    };
    const tip = (t: number) => -length * (calm ? 0.36 : 1) * (1 - travel(t));
    const steel = { color: 'primary', color2: 'secondary', color3: 'accent', glow: 0 } as const;
    const body = seat + 0.03;
    const thickness = keys([0, 0.38], [0.13, 1], [0.8, 1], [1, 0]);
    const pad = 1.25; // Matches the local space in slidingPin.
    const shank = (u: number) => k * (0.12 - tip(body * u)) * 0.5;
    for (const facing of ['upright', 'floor'] as const) {
      fx.shape(slidingPin, {
        name: 'pin', ...steel, dur: body, facing, pos: u => [0.12 * k - shank(u), 0, 0],
        size: [u => pad * shank(u), u => pad * gauge * k * thickness(u)], p: { groove: notch },
      });
    }
    const closing = keys([0, 0.48], [0.1, 1], [0.63, 1], [0.81, 0.8], [1, 0]);
    for (const facing of ['upright', 'floor'] as const) {
      fx.shape(slidingPin, {
        name: 'sleeve', ...steel, dur: seat + 0.24, facing, pos: u => [collar * k * closing(u), 0, 0],
        size: [u => pad * collar * k * closing(u), u => pad * gauge * 1.92 * k * closing(u)], p: { sleeve: 1 },
      });
    }

    // A reflection races out to meet the returning tip. Its tail catches up at the mouth.
    const catchUp = (u: number) => Math.min(1, u / 0.47);
    const front = (u: number) => tip(u * seat) * (calm ? 0.88 : 1 - (1 - catchUp(u)) ** 2);
    const gleam = keys([0, 0], [0.21, 0.75], [0.5, 1], [0.82, 0.86], [1, 0]);
    // A diagonal specular band rolls across the front of the cylinder before flattening into the streak.
    const band = keys([0, 0], [0.19, 1], [0.39, 0.94], [0.55, 0], [1, 0]);
    fx.ribbon({
      name: 'streak', dur: seat, segments: 8, color: ['accent', 'core', 'core', 'primary'],
      path: (s, u) => [k * (front(u) + Math.min(-front(u) * 0.7, gauge * (0.25 + 0.54 * s))),
        k * gauge * (s - 0.5) * 1.12 * thickness(u * seat / body),
        k * gauge * (0.38 + 0.52 * Math.sin(Math.PI * s)) * thickness(u * seat / body)],
      width: u => gauge * k * 0.78 * band(u), taper: s => 1 - 0.36 * s,
    });
    for (const [color, width, shift, zOff] of [['accent', 1.24, 0, 0.6], ['core', 0.72, 0.08, 0.74]] as const) {
      fx.ribbon({
        name: 'streak', dur: seat, segments: 14, color, glow: 0.72,
        path: (s, u) => [k * (front(u) + s * Math.min(-front(u), streak * length)), k * gauge * (0.22 + shift),
          k * gauge * (zOff - 0.14 * s)],
        width: u => k * gauge * width * gleam(u), taper: s => (1 - s) ** 0.65,
      });
    }
    const start = seat * 0.31;
    const span = seat - start + 0.26;
    const pos = (u: number): [number, number, number] => {
      const t = start + u * span;
      return [k * front(Math.min(1, t / seat)), k * gauge * 0.24, k * gauge * 0.68];
    };
    const peak = (seat - start) / span;
    const flash = keys([0, 0], [peak * 0.28, 0.64], [peak * 0.68, 0.35], [peak, 1], [peak + (1 - peak) * 0.45, 0.36], [1, 0]);
    const radius = k * reach * (calm ? 0.6 : 1);
    if (fx.look.solid === 0) {
      fx.shape(glow, { name: 'glint', at: start, dur: span, pos, size: u => radius * flash(u),
        color: 'primary', glow: 0.86, alpha: 0.52, p: { power: 2.5 } });
    }
    const n = Math.round(rays);
    for (let i = 0; i < n; i++) {
      const angle = phase + Math.PI * (0.5 + 2 * i / n);
      const r = radius * fx.rand.range(0.8, 1) * (i % 2 ? 0.74 : 1);
      const zTilt = (i % 2 ? 1 : -1) * 0.48;
      fx.ribbon({
        name: 'glint', at: start, dur: span, segments: 8, glow: 0.78,
        color: ['core', 'core', 'accent', 'primary'],
        path: (s, u) => {
          const [x, y, z] = pos(u);
          const a = angle + (calm ? 0 : 0.42 * (u - peak));
          return [x + s * r * flash(u) * Math.cos(a), y + s * r * flash(u) * Math.sin(a), z + s * r * flash(u) * zTilt];
        },
        width: u => radius * 0.34 * flash(u), taper: s => (1 - s) ** 2,
      });
    }
    fx.sound('hit', { at: seat, pitch: 1.75, volume: 0.26 });
    fx.signal('seated', seat);
  };
}

export default defineEffect({
  id: 'light.retracting-pin-flash', title: 'Retracting pin flash', category: 'light',
  use: 'Place the sleeve mouth at the origin when a catch releases and its pin pulls back to the right.',
  find: {
    en: ['light flash along retracting pin', 'sliding latch bolt glint', 'streak on a withdrawing lock pin', 'catch release tip flash'],
    zh: ['插销缩回时的闪光', '锁销回缩亮线', '滑动门闩反光', '卡销尖端闪光'],
  },
  events: ['chest.open'], timing: 'once', duration: 0.82,
  center: [-0.5, 0], extent: 1.65, extentMax: 2.14,
  kind: 'glints', objects: ['pin', 'sleeve'],
  params: {
    length: { default: 1.85, min: 1.2, max: 2.32, about: 'Length of exposed pin before the release.' },
    gauge: { default: 0.21, min: 0.14, max: 0.27, about: 'Thickness of the sliding pin and its guide.' },
    pull: { default: 0.34, min: 0.23, max: 0.42, about: 'Seconds for the tip to reach the sleeve.' },
    streak: { default: 0.68, min: 0.26, max: 1, about: 'Share of the shaft lit behind the reflection.' },
    reach: { default: 0.76, min: 0.42, max: 0.94, about: 'Length of the longest reflected ray at the stop.' },
    rays: { default: 4, min: 3, max: 8, about: 'Number of rays in the flash at the tip.' },
    collar: { default: 0.39, min: 0.31, max: 0.51, about: 'Half the length of the fixed guide sleeve.' },
  },
  variants: {
    deadbolt: { about: 'A heavy brass bolt slides slowly into a wide sleeve.', colors: ['#da842b', '#783613', '#ffe297'], params: { gauge: 0.27, collar: 0.51, pull: 0.42, rays: 6 } },
    hairTrigger: { about: 'A thin short pin snaps back with a tight three-point glint.', speed: 1.3, params: { length: 1.25, gauge: 0.14, pull: 0.24, reach: 0.46, rays: 3 } },
    frostLock: { about: 'A long icy latch releases with a full-length reflection and an eight-point star.', colors: ['#599fdc', '#343c82', '#a3f9ff'], params: { length: 2.28, streak: 1, reach: 0.92, rays: 8 } },
  },
  build: retract(false), reduced: retract(true),
});
