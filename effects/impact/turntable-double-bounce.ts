import { defineEffect, ease, ramp } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { disc, ring } from '../../shapes/basic.ts';
import { turntableArm, turntableCase, turntableVinyl } from '../../shapes/turntable-double-bounce.ts';

const duration = 1.64;
const smooth = (x: number) => ease.smooth(Math.max(0, Math.min(1, x)));
const arch = (t: number) => 4 * t * (1 - t);

function build(fx: Fx) {
  const { size, dip, bounce, rebound, view, spin, grooves, label, sparks } = fx.p as Record<
    'size' | 'dip' | 'bounce' | 'rebound' | 'view' | 'spin' | 'grooves' | 'label' | 'sparks', number>;
  const k = size * Math.sqrt(fx.intensity);
  const motion = fx.reduced ? 0.16 : 1;
  const phase = fx.rand.angle();
  const roll = fx.rand.sign() * fx.rand.range(0.085, 0.14);
  const contact = 0.195;
  const second = 0.51;
  const rest = 0.735;
  // Two spring strokes. The suspension recovers part of its travel on the
  // first return and all of it on the second; no oscillation after landing.
  const height = (u: number) => {
    if (u < contact) return -dip * smooth((u - 0.065) / (contact - 0.065));
    if (u < second) {
      const t = (u - contact) / (second - contact);
      return bounce * arch(t) - dip * (1 - 0.55 * t);
    }
    if (u < rest) {
      const t = (u - second) / (rest - second);
      return bounce * rebound * arch(t) - dip * 0.45 * (1 - t);
    }
    return 0;
  };
  const strike = (u: number) => Math.max(0, 1 - Math.abs(u - contact) / 0.098,
    0.72 - Math.abs(u - second) / 0.105, 0.3 - Math.abs(u - rest) / 0.095);
  const envelope = (u: number) => ease.outCubic(Math.min(1, u / 0.105)) * (1 - smooth((u - 0.795) / 0.175));
  const scale = (u: number) => k * envelope(u);
  const pitch = (u: number) => view + motion * (0.08 * height(u) - 0.09 * strike(u));
  const surface = {
    pos: (u: number) => [0, scale(u) * (0.08 + motion * height(u))] as const,
    rot: (u: number) => roll * motion * (height(u) - strike(u) * 0.67),
    size: [(u: number) => 1.68 * scale(u), (u: number) => 1.25 * scale(u)] as const,
  };
  const shadow = (u: number) => scale(u) * (1 - 0.28 * motion * height(u));
  fx.shape(disc, { name: 'shadow', space: 'ground', pos: u => [0, -0.66 * scale(u)],
    size: [u => 1.56 * shadow(u), u => 0.43 * shadow(u)], color: 'dark', color2: 'dark',
    alpha: 0.56, p: { radius: 0.89, hole: -0.2, bloom: 0 } });

  for (const beat of [contact, second]) {
    const first = beat === contact;
    const at = duration * beat;
    const power = first ? 1 : 0.58 + rebound * 0.46;
    const radius = k * power * (fx.reduced ? 1.55 : 1.94);
    fx.shape(ring, { name: 'ripples', space: 'ground', pos: [0, -0.66 * k], at, dur: first ? 0.44 : 0.34,
      size: [radius, radius * 0.3], color: 'accent', color2: 'primary', glow: 0.35,
      alpha: u => 1 - u * u, p: { radius: ramp(0.45, 0.95, ease.outCubic), width: ramp(0.14, 0.008, ease.out) } });
    for (const side of [-1, 1]) {
      fx.field({ name: 'sparks', at, count: Math.ceil(sparks * power * fx.intensity), sprite: 'spark',
        from3d: { shape: 'box', at: [side * 1.32 * k, -0.72 * k, 0.16 * k], w: 0.22 * k, h: 0.32 * k, d: 0.36 * k },
        dir: side > 0 ? 0.58 : Math.PI - 0.58, spread: 1.88, tilt: side * 0.25,
        life: [0.19, 0.38], speed: [1.3 * k * motion, 3.4 * k * motion], gravity: 5 * k * motion,
        drag: 2.5, size: [0.042 * k, 0.082 * k], aspect: [1.3, 2.5], sizeOver: u => 1 - u * u,
        color: ['core', 'accent', 'primary'], glow: 0.65 });
    }
    fx.sound('hit', { at, pitch: first ? 0.72 : 0.96, volume: first ? 0.62 : 0.36 });
  }

  fx.shape(turntableCase, { ...surface, name: 'deck', color: 'primary', color2: 'secondary', color3: 'accent',
    p: { view: pitch, thickness: u => 0.27 - 0.095 * motion * strike(u), beat: strike } });
  fx.shape(turntableVinyl, { ...surface, name: 'vinyl', color: 'secondary', color2: 'core', color3: 'accent',
    p: { view: pitch, label, grooves: Math.round(grooves), angle: u => phase - motion * spin * duration * u } });
  fx.shape(turntableArm, { ...surface, name: 'tonearm', color: 'secondary', color2: 'core', color3: 'accent',
    p: { view: pitch, skip: u => 0.15 * motion * strike(u - 0.048) } });
}

export default defineEffect({
  id: 'impact.turntable-double-bounce', category: 'impact',
  title: 'Turntable dipping and bouncing twice',
  use: 'Place at the centre of a DJ deck for a bass hit that pushes it down and springs it back twice.',
  find: {
    en: ['turntable dipping and bouncing twice', 'record player double bounce', 'vinyl deck bass drop', 'DJ platter spring recoil'],
    zh: ['唱盘下沉后弹跳两次', '黑胶唱机双重回弹', '打碟机低音震动'],
  },
  events: ['hit.heavy'], timing: 'once', duration, extent: 2.12, extentMax: 2.85,
  kind: 'jolt', objects: ['deck', 'vinyl', 'tonearm', 'shadow'],
  params: {
    size: { default: 1, min: 0.72, max: 1.3, about: 'Scale of the chassis, record and contact effects.' },
    dip: { default: 0.4, min: 0.18, max: 0.56, about: 'Downward travel of the suspension before the first bounce.' },
    bounce: { default: 1, min: 0.68, max: 1.28, about: 'Lift of the first rebound measured from the compressed base.' },
    rebound: { default: 0.53, min: 0.32, max: 0.73, about: 'Fraction of the first lift retained by the second bounce.' },
    view: { default: 0.64, min: 0.49, max: 0.79, about: 'Depth of the platter in projection, from shallow to overhead.' },
    spin: { default: 5.6, min: 1.2, max: 10, about: 'Angular speed of the label and strobe rim in radians per second.' },
    grooves: { default: 6, min: 3, max: 10, about: 'Number of groove bands around the paper label.' },
    label: { default: 0.33, min: 0.21, max: 0.46, about: 'Radius of the rotating centre label.' },
    sparks: { default: 6, min: 2, max: 12, about: 'Spark count at each end of the deck on the first beat.' },
  },
  variants: {
    bassDrop: { about: 'A heavy club beat with a deep dip and a high return.',
      params: { dip: 0.55, bounce: 1.26, rebound: 0.71, sparks: 11 }, colors: ['#f74d99', '#47308e', '#ffd64c'] },
    pocket: { about: 'A compact portable player with a large label and a quick light hop.',
      speed: 1.24, params: { size: 0.75, label: 0.45, bounce: 0.7, grooves: 3, sparks: 2 } },
    slowSpin: { about: 'An almost overhead view of a slow record with a muted second beat.',
      speed: 0.8, params: { view: 0.78, spin: 1.5, rebound: 0.33 }, colors: ['#37c8b1', '#25385b', '#ff9069'] },
  },
  build, reduced: build,
});
