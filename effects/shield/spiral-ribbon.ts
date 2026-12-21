import { defineEffect, ease, keys, TAU } from '../../core/index.ts';
import { burst } from '../../shapes/basic.ts';
import { spiralEscutcheon } from '../../shapes/spiral-escutcheon.ts';

export default defineEffect({
  id: 'shield.spiral-ribbon', title: 'Light ribbon spiraling around a shield', category: 'shield',
  use: 'Play at the defender’s chest when a shield absorbs a hit and a ribbon of light winds around it.',
  find: {
    en: ['light ribbon spiraling around shield', 'luminous band wrapping a shield', 'shield helix', 'defense buff spiral', 'glowing sash around a kite shield'],
    zh: ['光带螺旋缠绕盾牌', '盾牌环绕光带', '防御增益', '护盾光旋'],
  },
  events: ['shield.hit', 'hit.blocked'], kind: 'sweep', objects: ['shield'], elemental: true,
  timing: 'once', duration: 1.6, extent: 1.58, extentMax: 2.25,
  params: {
    radius: { default: 1.2, min: 0.85, max: 1.5, about: 'Half-height of the shield and scale of its winding ribbon.' },
    reach: { default: 1.06, min: 0.91, max: 1.23, about: 'Distance of the ribbon turns from the shield axis in shield radii.' },
    turns: { default: 2.5, min: 1.5, max: 3.5, about: 'Coils from point to crown, rounded to the nearest half turn.' },
    width: { default: 0.18, min: 0.09, max: 0.24, about: 'Width of the luminous band in shield radii.' },
    windTime: { default: 0.52, min: 0.34, max: 0.66, about: 'Fraction of the play spent winding the ribbon up the shield.' },
    rim: { default: 0.105, min: 0.065, max: 0.17, about: 'Thickness of the raised shield border.' },
    jewel: { default: 0.27, min: 0.16, max: 0.38, about: 'Half-height of the diamond set into the face.' },
    glint: { default: 0.22, min: 0.13, max: 0.32, about: 'Size of the four-point light on the leading tip.' },
  },
  variants: {
    quickGuard: { about: 'A small buckler catches a single broad sweep for a quick block.', speed: 1.45, params: { radius: 0.9, turns: 1.5, width: 0.19, windTime: 0.38 } },
    frostWire: { about: 'Fine icy turns wind tightly around a silver-edged shield.', colors: ['#74cfff', '#203e88', '#a3ffff'], params: { turns: 3.5, width: 0.09, reach: 0.94, rim: 0.15 } },
    sunWard: { about: 'A wide gold sash and a bright crest announce a major blessing.', colors: ['#ffae36', '#952935', '#fff493'], params: { reach: 1.2, jewel: 0.37, glint: 0.31, width: 0.18 }, speed: 0.8 },
  },
  build(fx) {
    const { radius, reach, turns, width, windTime, rim, jewel, glint } = fx.p as Record<
      'radius' | 'reach' | 'turns' | 'width' | 'windTime' | 'rim' | 'jewel' | 'glint', number>;
    const calm = fx.reduced;
    const r = radius * Math.sqrt(fx.intensity);
    const phase = fx.rand.next() * TAU;
    const count = Math.round(2 * turns);
    const grow = keys([0, 0.04], [0.07, 0.78], [0.15, 1.04], [0.23, 1], [0.79, 1], [0.85, 1.04], [0.96, 0]);
    const still = keys([0, 0], [0.16, 1], [0.76, 1], [0.96, 0]);
    const open = (u: number) => calm ? still(u) : grow(u);
    const head = (u: number) => calm ? 1 : ease.inOut(Math.min(1, Math.max(0, (u - 0.06) / windTime)));
    const tail = (u: number) => calm ? 0 : ease.inOut(Math.min(1, Math.max(0, (u - 0.64) / 0.29)));
    // Split at the two tangencies of each turn. The back halves go under the shield, the front halves over it.
    const point = (t: number, u: number): [number, number] => {
      const a = t * count * Math.PI;
      const bend = 0.085 * Math.sin(phase + (calm ? 0 : TAU * u) + t * 3);
      const orbit = reach * (0.77 + 0.23 * Math.sin(t * Math.PI));
      const x = -Math.cos(a) * orbit;
      const y = 1.75 * t - 0.9 - (0.32 / count) * Math.sin(a) ** 3 + bend * x;
      return [r * x * open(u), r * y * open(u)];
    };
    const band = (i: number) => {
      const front = i % 2 === 0;
      const clip = (t: number) => Math.max(0, Math.min(1, t * count - i));
      const path = (s: number, u: number) => point((i + s) / count, u);
      const arc = {
        path, segments: 32, head: (u: number) => clip(head(u)), tail: (u: number) => clip(tail(u)),
        taper: (s: number) => 0.45 + (front ? 0.82 : 0.33) * Math.sin(Math.PI * s),
      };
      const w = (u: number) => r * width * open(u);
      fx.ribbon({ ...arc, name: 'ribbon', width: w, color: front ? ['primary', 'accent', 'primary'] : ['primary', 'secondary', 'primary'], glow: 0.19 });
      fx.ribbon({ ...arc, name: 'thread', width: u => 0.24 * w(u), color: front ? 'core' : 'accent', glow: 0.5 });
    };
    const tip = keys([0, 0], [0.08, 0], [0.15, 1], [0.06 + windTime, 1.15], [0.18 + windTime, 0]);
    const gleam = (side: number) => fx.shape(burst, {
      name: 'tip', pos: u => point(head(u), u),
      size: u => {
        const arc = Math.min(count - 1, Math.floor(head(u) * count));
        return arc % 2 === side ? glint * r * (calm ? still(u) : tip(u)) : 0;
      },
      rot: u => phase + (calm ? 0 : TAU * u), color: 'core', color2: 'accent', glow: 0.82,
      p: { spikes: 4, sharp: 1.8, inner: 0.23 },
    });
    for (let i = 1; i < count; i += 2) band(i);
    gleam(1);
    fx.shape(spiralEscutcheon, {
      name: 'shield', size: u => r * open(u), color: 'secondary', color2: 'primary', color3: 'core',
      p: { rim, jewel, gleam: u => calm ? -0.24 : -1.25 + 2.65 * ease.inOut(u) },
    });
    for (let i = 0; i < count; i += 2) band(i);
    gleam(0);
    fx.sound('shield');
  },
});
