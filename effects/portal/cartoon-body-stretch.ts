import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { rubberTraveler, suctionPool } from '../../shapes/cartoon-body-stretch.ts';

function smooth(x: number) {
  const t = Math.min(1, Math.max(0, x));
  return t * t * (3 - 2 * t);
}

function build(fx: Fx) {
  const { radius, depth, stretch, reach, delay, spin, streaks, rim } = fx.p as Record<
    'radius' | 'depth' | 'stretch' | 'reach' | 'delay' | 'spin' | 'streaks' | 'rim', number>;
  const k = Math.sqrt(fx.intensity);
  const calm = fx.reduced ? 0.23 : 1;
  const phase = fx.rand.angle();
  const lean = fx.rand.range(-0.17, 0.17);
  const dur = fx.duration;
  const pool = (u: number) => radius * k * smooth(u / 0.16) * (1 - smooth((u - 0.74) / 0.23))
    * (1 + calm * 0.09 * Math.sin(phase + u * 17));
  const turn = (u: number) => phase + spin * calm * u;
  fx.shape(suctionPool, {
    name: 'portal', dur, space: 'ground', size: [pool, u => depth * pool(u)],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
    p: { spin: turn, rim },
  });

  // The ankles cross first; the shoulders resist, then catch up in one snap.
  const tug = (u: number) => smooth((u - 0.13) / 0.28);
  const snap = (u: number) => smooth((u - delay) / (0.79 - delay));
  const lift = (u: number) => stretch * calm * smooth((u - 0.17) / 0.32);
  fx.shape(rubberTraveler, {
    name: 'traveler', dur, pos: [0, 1.15*k], size: [1.6*k, 2.06*k],
    alpha: u => 1 - smooth((u - 0.8) / 0.04),
    color: 'accent', color2: 'core', color3: 'ink', glow: 0,
    p: {
      head: u => 1.54 + lift(u) - (2.55 + lift(u))*snap(u) - 0.14*calm*Math.sin(tug(u)*Math.PI),
      feet: u => 0.27 - (0.56 + 0.38*stretch)*tug(u) - 1.5*snap(u),
      lean: u => calm*(lean + 0.12*Math.sin(phase + u*13)) * (1 - snap(u)),
      pull: u => tug(u)*(1 - 0.6*snap(u)), reach,
      flail: u => calm*0.23*Math.sin(phase + u*23),
    },
  });
  fx.shape(suctionPool, {
    name: 'portal', dur, space: 'ground', size: [pool, u => depth * pool(u)],
    color: 'secondary', color2: 'primary', color3: 'core', glow: 0,
    p: { spin: turn, lip: 1, rim },
  });

  const count = Math.max(2, Math.round(streaks * k * (fx.reduced ? 0.4 : 1)));
  for (let i = 0; i < count; i++) {
    const side = i % 2 ? -1 : 1;
    const offset = fx.rand.range(0.83, 1.33);
    const start = fx.rand.range(1.25, 2.3);
    const finish = fx.rand.range(0.14, 0.49);
    fx.ribbon({
      name: 'suction', at: dur * (0.16 + 0.46*i/count), dur: 0.32,
      path: s => [side*k*offset*(1 - 0.55*s*s), k*(start + (finish-start)*s)],
      width: keys([0, 0], [0.34, 0.11*k], [0.68, 0.085*k], [1, 0]), taper: s => 0.31 + 0.69*Math.sin(s*Math.PI),
      head: u => smooth(u/0.67), tail: u => smooth((u-0.34)/0.66),
      color: ['accent', 'primary', 'core'], glow: 0.25,
    });
  }
  fx.sound('portal', { volume: 0.38, pitch: 1.18 });
  fx.sound('whoosh', { at: delay*dur, volume: 0.63, pitch: 1.36 });
  fx.sound('sparkle', { at: 0.76*dur, volume: 0.42, pitch: 1.22 });
  fx.signal('entered', 0.76*dur);
}

export default defineEffect({
  id: 'portal.cartoon-body-stretch', title: 'Cartoon portal stretch', category: 'portal',
  use: 'Place at the center of a floor portal to pull a startled cartoon figure through feet first.',
  find: {
    en: ['cartoon body stretches entering portal', 'rubber limbs pulled into vortex', 'feet first teleport', 'toon sucked into wormhole'],
    zh: ['卡通人物被拉长吸入传送门', '橡皮人掉进漩涡', '脚先进入传送门'],
  },
  events: ['teleport.out'], timing: 'once', duration: 1.6,
  extent: 1.99, extentMax: 2.32, center: [0, 1.01], elemental: true,
  kind: 'vortex', objects: ['traveler'],
  params: {
    radius: { default: 1.65, min: 1.23, max: 2.03, about: 'Half width of the spinning portal.' },
    depth: { default: 0.38, min: 0.24, max: 0.49, about: 'Foreshortening of the portal opening.' },
    stretch: { default: 0.6, min: 0.26, max: 0.84, about: 'Extra height as the head resists the pull.' },
    reach: { default: 1, min: 0.83, max: 1.21, about: 'How far the arms reach sideways.' },
    delay: { default: 0.52, min: 0.4, max: 0.59, about: 'Fraction of the play before the shoulders give way.' },
    spin: { default: 15, min: 5, max: 23, about: 'Angular travel of the whirlpool pattern in radians.' },
    streaks: { default: 9, min: 4, max: 16, about: 'Number of curved suction lines beside the body.' },
    rim: { default: 0.14, min: 0.085, max: 0.22, about: 'Thickness of the lip relative to the opening.' },
  },
  variants: {
    taffy: { about: 'A long rubbery hold before a sudden plunge.', speed: 0.78, params: { stretch: 0.84, delay: 0.59, reach: 1.21, streaks: 13 } },
    drain: { about: 'A small fast drain with very little warning.', speed: 1.36, params: { radius: 1.24, delay: 0.4, spin: 23, reach: 0.84, stretch: 0.32 } },
    wideWell: { about: 'A broad deep well with a heavy rim and slow currents.', params: { radius: 2, rim: 0.21, depth: 0.48, spin: 6, streaks: 4 }, hue: 115 },
  },
  build, reduced: build,
});
