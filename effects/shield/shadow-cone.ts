import { defineEffect } from '../../core/index.ts';

const unit = (v: number) => Math.max(0, Math.min(1, v));
const smooth = (v: number) => unit(v) ** 2 * (3 - 2 * unit(v));
const oval = (s: number) => 2 * Math.sqrt(s * (1 - s));

export default defineEffect({
  id: 'shield.shadow-cone',
  title: 'Shadow cone catches a fireball',
  category: 'shield',
  use: 'Place the mouth of the shadow cone at the interception point to swallow a fireball travelling to the right.',
  find: {
    en: ['shadow cone absorbs fire projectile', 'dark funnel swallows a fireball', 'void shield extinguishes incoming flame', 'spell absorption'],
    zh: ['暗影锥吸收火焰弹', '黑暗漏斗吞噬火球', '暗影护盾熄灭来袭火焰', '法术吸收'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 1.2, extent: 2.5, extentMax: 3.15,
  kind: 'vortex', objects: [], elemental: true,
  params: {
    radius: { default: 1.05, min: 0.76, max: 1.34, about: 'Half height of the open shadow cone.' },
    depth: { default: 1.8, min: 1.26, max: 2.32, about: 'Distance from the lip to the vanishing point.' },
    flight: { default: 0.53, min: 0.4, max: 0.64, about: 'Seconds before the fireball reaches the opening.' },
    flame: { default: 0.32, min: 0.22, max: 0.43, about: 'Radius of the incandescent projectile.' },
    tail: { default: 1.05, min: 0.66, max: 1.45, about: 'Length of the forked flame wake.' },
    turns: { default: 2.2, min: 1.25, max: 3.4, about: 'Turns of shadow winding down the funnel.' },
    count: { default: 18, min: 6, max: 32, about: 'Number of dying sparks drawn into the throat.' },
  },
  variants: {
    quickParry: { about: 'A narrow, quick catch for a small bolt.', speed: 1.35, params: { radius: 0.79, flame: 0.23, tail: 0.72, flight: 0.42 } },
    eclipse: { about: 'A slow, wide void closes around a heavy flame.', speed: 0.84, params: { radius: 1.32, depth: 2.22, flame: 0.42, count: 31 } },
    frostWard: { about: 'A tightly wound blue ward takes in a pale frozen shot.', colors: ['#49bbff', '#24135b', '#9cfbff'], params: { turns: 3.3, tail: 1.4, depth: 1.45 } },
  },
  build(fx) {
    const { radius, depth, flight, flame, tail, turns, count } = fx.p as Record<'radius' | 'depth' | 'flight' | 'flame' | 'tail' | 'turns' | 'count', number>;
    const k = Math.sqrt(fx.intensity);
    const phase = fx.rand.range(0, Math.PI * 2);
    const dur = 1.14;
    const open = (u: number) => smooth(u * dur / 0.24) * (1 - smooth((u * dur - flight - 0.14) / (0.96 - flight)));
    const mouth = (u: number) => k * radius * open(u) * (1 + 0.13 * Math.exp(-(((u * dur - flight) / 0.095) ** 2)));
    const lip = (u: number) => depth * k * (1 - open(u));
    const flank = (s: number) => (1 - s) ** 1.22;
    const shade = fx.recoloured('cone') ? 'secondary' : 'dark';

    // The point stays pinned as the cone unfurls and then folds back into itself.
    fx.ribbon({ name: 'cone', dur, color: ['secondary', 'primary', 'secondary'], glow: 0.14,
      path: (s, u) => [lip(u) + s * depth * k * open(u), 0], width: u => 2.08 * mouth(u), taper: flank });
    fx.ribbon({ name: 'cone', dur, color: shade, glow: 0,
      path: (s, u) => [lip(u) + s * depth * k * open(u), 0], width: u => 1.94 * mouth(u), taper: flank });
    for (let i = 0; i < 3; i++) {
      const angle = (s: number, u: number) => phase + i * Math.PI * 2 / 3 + 2 * Math.PI * (s * turns - u * 1.5);
      fx.ribbon({ name: 'coils', dur, color: ['secondary', 'primary', 'secondary', 'accent'], glow: 0.16,
        path: (s, u) => [lip(u) + depth * k * open(u) * s, 0.9 * mouth(u) * flank(s) * Math.sin(angle(s, u))],
        width: u => 0.079 * mouth(u), taper: s => (1 - s) ** 0.72 });
    }
    // The aperture is a solid ellipse. Draw its near rim after the shot to occlude it.
    const throat = fx.recoloured('throat') ? 'secondary' : 'dark';
    fx.ribbon({ name: 'throat', dur, color: ['secondary', throat, throat, throat, 'secondary'], glow: 0,
      path: (s, u) => [lip(u), (2 * s - 1) * mouth(u)], width: u => 0.72 * mouth(u), taper: oval });
    for (const side of [1, -1]) {
      if (side === -1) {
        const burn = flight + 0.24;
        const catchUp = (u: number) => smooth((u * burn - flight) / 0.24);
        const x = (u: number) => k * (-1.86 * (1 - unit(u * burn / flight)) + 0.48 * depth * catchUp(u));
        const heat = (u: number) => k * smooth(u / 0.12) * (1 - catchUp(u));
        const r = (u: number) => flame * heat(u);
        for (let i = -1; i <= 1; i++) {
          const waviness = fx.rand.range(0.13, 0.28);
          fx.ribbon({ name: 'wake', dur: burn, color: ['secondary', 'primary', 'accent'], glow: 0.65,
            path: (s, u) => [x(u) - (1 - s) * tail * heat(u) * (0.35 + 0.65 * smooth(u / 0.52)) * (1 - 0.28 * Math.abs(i)),
              r(u) * (1 - s) * (i * 0.98 + waviness * Math.sin(phase + 9 * s + 18 * u + i))],
            width: u => r(u) * (1.2 - 0.45 * Math.abs(i)), taper: s => s ** 0.7 });
        }
        fx.ribbon({ name: 'fireball', dur: burn, color: ['primary', 'accent', 'primary'], glow: 0.48,
          path: (s, u) => [x(u) + (2 * s - 1) * r(u), 0], width: u => 2 * r(u), taper: oval });
        fx.ribbon({ name: 'fireball', dur: burn, color: ['accent', 'core', 'core'], glow: 0.74,
          path: (s, u) => [x(u) + (1.45 * s - 0.92) * r(u), 0.07 * r(u)], width: u => 1.15 * r(u), taper: oval });
      }
      fx.ribbon({ name: 'rim', dur, color: ['secondary', 'primary', 'accent', 'primary', 'secondary'], glow: 0.42,
        path: (s, u) => [lip(u) + side * 0.36 * mouth(u) * Math.sin(Math.PI * s), mouth(u) * Math.cos(Math.PI * s)],
        width: u => mouth(u) * (0.077 + 0.055 * Math.exp(-(((u * dur - flight) / 0.075) ** 2))) });
    }
    fx.sprites({ name: 'cinders', at: flight - 0.035, emit: 0.18, count: count * fx.intensity,
      from: { shape: 'disc', at: [0.06 * k, 0], r: 0.42 * radius * k },
      sprite: 'spark', dir: 0, spread: 0.46, speed: [1.7 * depth * k, 3.1 * depth * k], life: [0.16, 0.29],
      size: [0.04 * k, 0.066 * k], aspect: [1.4, 2.65], sizeOver: u => 1 - u * u,
      color: ['core', 'accent', 'secondary'], glow: 0.64 });
    fx.signal('absorbed', flight + 0.24);
    fx.feel({ at: flight, shake: 0.08 });
    fx.sound('hit', { at: flight, volume: 0.48 });
  },
});
