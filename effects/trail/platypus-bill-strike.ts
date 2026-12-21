import { defineEffect, ease, type Fx } from '../../core/index.ts';
import { platypusBill } from '../../shapes/platypus-bill.ts';

const unit = (x: number) => Math.max(0, Math.min(1, x));

function build(fx: Fx) {
  const { reach, length, breadth, count, shutter, lip, impact, snap } = fx.p as Record<
    'reach' | 'length' | 'breadth' | 'count' | 'shutter' | 'lip' | 'impact' | 'snap', number>;
  const calm = fx.reduced;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const travel = reach * k * (calm ? 0.12 : 1);
  const drift = fx.rand.range(-0.18, 0.18) * travel;
  const copies = calm ? 1 : Math.max(1, Math.round(count * k));
  const life = 0.4;
  const progress = (t: number) => ease.smooth(unit(t / snap));
  const weight = (t: number) => ease.out(unit(t / 0.066)) * ease.smooth(unit((life - t) / 0.21));
  const tip = (t: number, lag = 0) => travel * (progress(t - lag) - 1 - 0.22 * ease.out(unit((t - snap) / 0.19)));
  const height = (t: number) => drift * (1 - progress(t));
  const half = length * k * 0.55;
  const wide = breadth * k * 0.58;

  // Streaks skim the sides of the flaring shield and pull in after contact.
  for (const side of [-1, 1]) {
    for (let j = 0; j < 2; j++) {
      const lane = side * wide * (0.74 + 0.29 * j + fx.rand.range(-0.05, 0.05));
      const span = shutter * fx.rand.range(0.85, 1.22);
      fx.ribbon({
        name: 'slipstream', dur: life, segments: 20,
        path: (s, u) => {
          const t = life * u - span * (1 - s);
          return [tip(t) - half * (1.68 - 1.06 * s) * weight(life * u), height(t) + lane * (1 - 0.23 * s * s) * weight(life * u)];
        },
        width: u => wide * (j ? 0.1 : 0.22) * weight(life * u) * (1 - u * u),
        taper: s => Math.sin(Math.PI * s) ** 0.65,
        color: j ? 'accent' : ['secondary', 'primary', 'core'], glow: 0.32,
      });
    }
  }

  // Each exposure follows the same strike, with its own delayed contact and shorter hold.
  for (let i = copies; i >= 0; i--) {
    const old = i / copies;
    const lag = shutter * old * (calm ? 0.25 : 1);
    const scale = (u: number) => weight(u * life) * (1 - 0.12 * old);
    const squash = (u: number) => (calm ? 0 : 0.14) * Math.exp(-(((u * life - lag - snap) / 0.035) ** 2));
    const radius = (u: number) => half * scale(u) * (1 - squash(u));
    fx.shape(platypusBill, {
      name: i ? 'echoes' : 'bill', dur: life,
      pos: u => [tip(u * life, lag) - 0.91 * radius(u) - 0.24 * old * radius(u), height(u * life - lag)],
      size: [radius, u => wide * scale(u) * (1 + squash(u))],
      color: i ? 'secondary' : 'primary', color2: i ? 'accent' : 'secondary', color3: 'accent',
      alpha: i && !flat ? 0.7 - 0.31 * old : 1, glow: i ? 0.25 : 0.07,
      p: { trace: i ? 0.21 - 0.062 * old : 0, rim: lip },
    });
  }

  // A fan of short pressure ticks opens from the point of contact.
  for (let i = -2; i <= 2; i++) {
    const angle = (i + fx.rand.range(-0.15, 0.15)) * 0.68;
    const reachOut = impact * k * fx.rand.range(0.7, 1.12) * (calm ? 0.55 : 1);
    fx.ribbon({
      name: 'contact', at: snap, dur: 0.26, segments: 10,
      path: (s, u) => {
        const r = reachOut * (0.05 + 0.38 * ease.out(u) + 0.61 * s * ease.outCubic(unit(u * 1.6)));
        return [Math.cos(angle) * r, Math.sin(angle) * r];
      },
      width: u => 0.29 * reachOut * ease.out(unit(u * 7)) * (1 - u) ** 1.25,
      taper: s => Math.sin(Math.PI * s) ** 0.6,
      color: ['core', 'accent', 'primary'], glow: 0.44,
    });
  }
  fx.feel({ at: snap, shake: 0.08 });
  fx.sound('hit', { at: snap });
}

export default defineEffect({
  id: 'trail.platypus-bill-strike', category: 'trail', title: 'Platypus bill strike blur',
  use: 'Place at the contact point of a platypus jab, with the broad bill striking along positive X.',
  find: {
    en: ['platypus beak strike motion blur', 'duckbill jab afterimage', 'flat bill attack smear', 'platypus bill strike'],
    zh: ['鸭嘴兽喙击动态模糊', '鸭嘴兽突击残影', '扁嘴前冲拖影'],
  },
  events: ['hit.light'], timing: 'once', duration: 0.49, elemental: true,
  kind: 'echo', objects: ['bill'], center: [-1.14, 0], extent: 2.1, extentMax: 3.05,
  params: {
    reach: { default: 1.55, min: 0.95, max: 2.05, about: 'Forward travel to contact in units.' },
    length: { default: 1.52, min: 1.1, max: 1.92, about: 'Length from the soft shield to the tip.' },
    breadth: { default: 1.04, min: 0.76, max: 1.36, about: 'Width across the paddle at its widest point.' },
    count: { default: 3, min: 1, max: 5, about: 'Number of trailing bill impressions.' },
    shutter: { default: 0.115, min: 0.058, max: 0.16, about: 'Seconds of motion caught behind the tip.' },
    lip: { default: 0.155, min: 0.09, max: 0.26, about: 'Thickness of the coloured rim of the bill.' },
    impact: { default: 0.74, min: 0.48, max: 0.94, about: 'Length of the pressure marks beyond the tip.' },
    snap: { default: 0.155, min: 0.115, max: 0.205, about: 'Seconds before the bill hits the target.' },
  },
  variants: {
    quickPeck: { about: 'A small, quick peck with just one trailing contour.', speed: 1.3, scale: 0.8, params: { count: 1, shutter: 0.07, reach: 1.1, snap: 0.12 } },
    paddleSlap: { about: 'A wide, heavy slap with a thick lip and strong impact marks.', params: { breadth: 1.35, length: 1.28, lip: 0.25, impact: 0.94, snap: 0.19 } },
    longExposure: { about: 'Five overlapping bill prints stretch out behind a long lunge.', params: { count: 5, reach: 2.05, shutter: 0.16 }, speed: 0.8, parts: { contact: { off: true } } },
  },
  build, reduced: build,
});
