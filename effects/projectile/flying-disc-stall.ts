import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/types.ts';
import { flightPlate } from '../../shapes/flying-disc-stall.ts';

const duration = 1.65;

function build(fx: Fx) {
  const { reach, climb, hang, drop, radius, bank, turns, wake, count } = fx.p as
    Record<'reach' | 'climb' | 'hang' | 'drop' | 'radius' | 'bank' | 'turns' | 'wake' | 'count', number>;
  const calm = fx.reduced;
  const travel = calm ? 0.48 : 1;
  const r = radius * Math.sqrt(fx.intensity);
  const phase = TAU * fx.rand.next();
  const glide = 0.42;
  const release = glide + hang / duration;
  const fall = (u: number) => clamp01((u - release) / (0.97 - release));
  const brake = (u: number) => ease.out(clamp01(u / glide));
  const wind = fx.look.wind;
  const gravity = fx.look.gravity;
  const path = (u: number): Vec2 => {
    const g = brake(u);
    const t = fall(u);
    const drift = Math.max(0, u - glide) * duration;
    return [travel * (reach * (g - 0.5) + 0.5 * wind * drift * drift),
      travel * (0.25 + climb * g - gravity * drop * t * t)];
  };
  const tip = (u: number) => {
    const stall = ease.inOut(clamp01((u - glide + 0.08) / (release - glide + 0.12)));
    const t = fall(u);
    return travel * (0.16 + 0.12 * brake(u) - bank * (0.45 * stall + 0.88 * t)
      + (0.025 + 0.11 * t) * Math.sin(phase + 19 * u));
  };
  const size = (u: number) => r * ease.out(clamp01(u / 0.07)) * ease.inOut(clamp01((0.985 - u) / 0.115));
  const depth = (u: number) => 0.29 + 0.13 * brake(u) + travel * 0.11 * Math.sin(fall(u) * TAU);
  const lanes = Math.max(2, Math.round(count * Math.sqrt(fx.intensity)));

  // Sample actual earlier positions. As the throw loses speed the parallel
  // slipstreams catch up with the rim rather than trailing a stationary disc.
  for (let i = 0; i < lanes; i++) {
    const side = 2 * i / (lanes - 1) - 1;
    const length = wake * (0.75 + fx.rand.next() * 0.45) * travel;
    const end = glide + 0.05;
    fx.ribbon({
      name: 'slipstream', dur: end * duration, segments: 16,
      path: (s, age) => {
        const u = age * end;
        const v = u - Math.min(u, length / duration) * (1 - s);
        const [x, y] = path(v);
        return [x, y + size(u) * side * (0.16 + 0.11 * (1 - s) * clamp01(u / 0.17))];
      },
      width: age => r * 0.14 * clamp01(age * end / 0.08) * clamp01((1 - age) * end / 0.22),
      taper: s => Math.sqrt(s), color: ['secondary', i % 2 ? 'accent' : 'primary', 'secondary'], glow: 0.32,
    });
  }

  // Rim vortices peel off on opposite sides just as the forward wake folds up.
  for (const side of [-1, 1]) {
    fx.ribbon({
      name: 'eddies', at: (glide - 0.08) * duration, dur: hang + 0.3, segments: 24,
      path: (s, u) => {
        const [x, y] = path(glide - 0.08 + u * (hang + 0.3) / duration);
        const a = (s - 0.5) * 2.65 + 0.8 * u;
        const span = r * (0.94 + 0.48 * u * travel);
        return [x + side * span * Math.cos(a), y + side * span * (0.31 * Math.sin(a) + 0.18 * Math.cos(a))];
      },
      width: u => r * 0.125 * Math.sin(Math.PI * u), taper: s => Math.sin(Math.PI * s),
      color: ['primary', 'secondary', 'accent'], glow: 0.25,
    });
  }

  for (let i = 0; i < lanes; i++) {
    const lane = (i / (lanes - 1) - 0.5) * 1.18;
    const memory = wake * (0.32 + 0.42 * (1 - Math.abs(lane) * 1.4) + fx.rand.next() * 0.16) * travel;
    const descent = 0.955 - release;
    fx.ribbon({
      name: 'downdraft', at: release * duration, dur: descent * duration, segments: 12,
      tail: age => ease.inOut(clamp01((age - 0.72) / 0.28)),
      path: (s, age) => {
        const u = release + descent * age;
        const v = u - Math.min(Math.max(0, u - release), memory / duration) * (1 - s);
        const [x, y] = path(v);
        const offset = lane * size(v);
        return [x + offset * Math.cos(tip(v)), y + offset * Math.sin(tip(v))];
      },
      width: age => 0.135 * size(release + descent * age) * clamp01(age * 2.4)
        * clamp01((1 - age) / 0.18) * clamp01(Math.abs(gravity)),
      taper: s => Math.sqrt(s), color: ['secondary', 'accent', 'primary'], glow: 0.25,
    });
  }

  fx.shape(flightPlate, {
    name: 'disc', dur: duration, pos: path, rot: tip, size: [size, u => size(u) * 0.75],
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: { depth, lip: 0.16, phase: u => phase + TAU * turns * (calm ? 0.15 : 1) * (1.6 * u - 0.6 * u * u) },
  });
  fx.signal('stall', glide * duration);
  fx.signal('drop', release * duration);
  fx.sound('shoot', { volume: 0.28, pitch: 0.78 });
  fx.sound('hit', { at: release * duration, volume: 0.12, pitch: 0.72 });
}

export default defineEffect({
  id: 'projectile.flying-disc-stall', title: 'Flying disc stalls then drops', category: 'projectile',
  use: 'Center the play on the throw to show a spinning disc slowing to a stop, hanging nose-up and falling out of the air.',
  find: {
    en: ['flying disc stalls then drops', 'thrown disc loses lift', 'spinning disc hangs then falls', 'disc flight stall', 'glide to a stop and plummet'],
    zh: ['飞盘失速下坠', '飞盘短暂停滞后落下', '旋转飞盘减速', '飞盘失去升力'],
  },
  events: ['projectile.fire'], timing: 'once', duration, extent: 2.65, extentMax: 3.85,
  kind: 'trail', objects: ['disc'], elemental: true,
  params: {
    reach: { default: 2.9, min: 1.8, max: 3.8, about: 'Horizontal throw distance before the disc stops, in units.' },
    climb: { default: 0.64, min: 0.2, max: 1.1, about: 'Height gained on the approach, in units.' },
    hang: { default: 0.27, min: 0.13, max: 0.42, about: 'Seconds spent stalled before the disc loses lift.' },
    drop: { default: 3.2, min: 2, max: 4, about: 'Distance fallen under normal gravity, in units.' },
    radius: { default: 0.84, min: 0.57, max: 1.12, about: 'Half span of the spinning disc and its wake.' },
    bank: { default: 0.62, min: 0.26, max: 0.92, about: 'How far the leading edge tips over during the fall, in radians.' },
    turns: { default: 2.3, min: 0.6, max: 3.5, about: 'Revolutions of the printed face during the throw.' },
    wake: { default: 0.32, min: 0.18, max: 0.46, about: 'Seconds of recent flight traced by the air streams.' },
    count: { default: 3, min: 2, max: 5, about: 'Number of lines in the approach and falling wakes.' },
  },
  variants: {
    floater: { about: 'A broad, slow disc hangs high and falls almost flat.', speed: 0.8, params: { radius: 1.06, hang: 0.42, climb: 1, drop: 2.3, bank: 0.28 } },
    nosedive: { about: 'A sharp bank sends a small fast throw steeply down.', colors: ['#ff643b', '#912535', '#ffde62'], speed: 1.18, params: { bank: 0.92, hang: 0.14, radius: 0.66, drop: 3.8, count: 4 } },
    longThrow: { about: 'A long low throw with a dense wake runs out of spin.', colors: ['#30dbc5', '#204486', '#e2ff91'], params: { reach: 3.8, climb: 0.28, wake: 0.46, count: 5, turns: 1.2 } },
  },
  build, reduced: build,
});
