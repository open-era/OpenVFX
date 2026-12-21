import { defineEffect, ease, clamp01 } from '../../core/index.ts';
import type { Fx } from '../../core/types.ts';
import { glassSwimmer } from '../../shapes/glass-swimmer.ts';

const smooth = (a: number, b: number, u: number) => ease.smooth(clamp01((u - a) / (b - a)));

function build(fx: Fx) {
  const { length, tuck, turnTime, kick, wake, bubbles, buoyancy, opacity } = fx.p as Record<
    'length' | 'tuck' | 'turnTime' | 'kick' | 'wake' | 'bubbles' | 'buoyancy' | 'opacity', number>;
  const calm = fx.reduced;
  const phase = fx.rand.range(0, Math.PI * 2);
  const tilt = fx.rand.range(0.31, 0.52);
  const scale = length * Math.sqrt(fx.intensity);
  const turn = (u: number) => smooth(0.46 - turnTime / 2, 0.46 + turnTime / 2, u);
  const curl = (u: number) => tuck * smooth(0.1, 0.44, u) * (1 - smooth(0.48, 0.78, u));
  const angle = (u: number) => calm ? -0.36 - 0.26 * curl(u) : 0.06 - Math.PI * turn(u);
  const envelope = (u: number) => smooth(0, 0.105, u) * (1 - smooth(0.77, 0.955, u));
  const origin = (u: number): [number, number, number] => [
    scale * (calm ? 0 : 0.32 - 1.92 * (u - 0.46) ** 2),
    scale * (calm ? 0 : 0.21 - 0.47 * turn(u)),
    scale * 0.22 * Math.sin(Math.PI * u),
  ];

  const flutter = (u: number) => kick * (calm ? 0.55 : Math.sin(phase + 13 * u));
  const bank = (u: number) => tilt + 0.36 * curl(u);
  // Carry the same hip, knee and ankle chain as the silhouette through the bank and turn.
  const toe = (u: number, side: number): [number, number, number] => {
    const c = curl(u);
    const thigh = 0.045 + 1.94 * c + side * flutter(u) * (1 - 0.64 * c);
    const shin = thigh - 0.27 - 1.89 * c - 0.14 * side;
    const dx = -0.25 - 0.575 * Math.cos(thigh) - 0.535 * Math.cos(shin) - 0.234 * Math.cos(shin + 0.42);
    const dy = -0.575 * Math.sin(thigh) - 0.535 * Math.sin(shin) - 0.234 * Math.sin(shin + 0.42);
    const dz = side * 0.179;
    const b = bank(u), a = angle(u);
    const depth = dz * Math.cos(b) - dy * Math.sin(b);
    const px = dx + 0.105 * depth, py = dy * Math.cos(b) + dz * Math.sin(b);
    const k = scale * (1 + 0.055 * depth);
    const [x, y, z] = origin(u);
    return [x + k * (px * Math.cos(a) - py * Math.sin(a)),
      y + k * (px * Math.sin(a) + py * Math.cos(a)), z + scale * depth];
  };

  // Two counterposed sheets of water peel off the feet and stay behind the turn.
  for (const side of [-1, 1]) {
    fx.ribbon({ name: 'wake', segments: 36, head: 1, tail: 0,
      path(s, u) {
        const t = Math.max(0, u - (1 - s) * (calm ? 0.08 : 0.21));
        const [x, y, z] = toe(t, side);
        const drift = scale * (1 - s) * 0.18;
        const depth = origin(t)[2] * s + z * (1 - s);
        return [x + 0.1 * depth - drift * Math.cos(angle(t)), y + 0.34 * depth + side * drift];
      },
      width: u => wake * scale * envelope(u) * (0.23 + Math.sin(Math.PI * turn(u))),
      taper: s => Math.sin(Math.PI * s) ** 0.7,
      alpha: u => (fx.look.solid ? 1 : 0.48) * envelope(u), glow: 0.28,
      color: side > 0 ? ['secondary', 'primary', 'core'] : ['primary', 'accent', 'secondary'],
    });
  }

  const frame = (u: number) => scale * (fx.look.solid ? envelope(u) : 1);
  fx.shape(glassSwimmer, {
    name: 'swimmer', size: [u => 1.88 * frame(u), u => 1.34 * frame(u)],
    pos: u => { const [x, y, z] = origin(u); return [x + z * 0.1, y + z * 0.34]; },
    rot: angle, alpha: fx.look.solid ? 1 : envelope, glow: 0.12,
    color: 'primary', color2: 'secondary', color3: 'accent',
    p: {
      curl, kick: flutter,
      scull: u => -0.34 + (calm ? 0.93 : 2.06) * curl(u),
      bank, glass: opacity, solid: fx.look.solid ? 1 : 0,
      phase: u => phase + u * (calm ? 1.5 : 8),
    },
  });

  // Exhale from the face, then shed a separate cloud as the feet break out of the tuck.
  for (const t of [0.12, 0.32, 0.47, 0.59]) {
    const [x, y, z] = origin(t);
    const a = angle(t);
    const foot = t > 0.45;
    const r = scale * (0.75 - 0.15 * curl(t));
    const h = scale * (-0.17 - 0.26 * curl(t));
    const bead = scale * (fx.look.solid ? 0.48 : 1);
    fx.field({ name: 'bubbles', sprite: fx.look.solid ? 'mote' : 'ring', at: fx.duration * t, emit: 0.155,
      count: Math.ceil(bubbles * fx.intensity / 4), life: [0.32, 0.62],
      from3d: { shape: 'sphere', r: scale * (foot ? 0.23 : 0.145),
        at: foot ? toe(t, t < 0.5 ? -1 : 1) : [x + r * Math.cos(a) - h * Math.sin(a), y + r * Math.sin(a) + h * Math.cos(a), z] },
      speed: [0.16 * scale, (calm ? 0.38 : 0.86) * scale], gravity: -buoyancy * scale, drag: 1.9,
      size: [0.055 * bead, 0.115 * bead], sizeOver: u => smooth(0, 0.16, u) * (1 - smooth(0.52, 1, u)),
      color: ['accent', 'core', 'primary'], glow: 0.27,
    });
  }
  fx.sound('bubble', { at: 0.22, volume: 0.38 });
  fx.sound('water', { at: fx.duration * 0.46, volume: 0.29 });
}

export default defineEffect({
  id: 'water.translucent-swimmer-flip', category: 'water', title: 'Translucent swimmer flipping over',
  use: 'Place at the midpoint of an underwater flip turn to show a ghost swimmer tuck and push away in reverse.',
  find: {
    en: ['translucent swimmer flipping over', 'underwater flip turn', 'ghost swimmer somersault', 'swimming tumble turn', 'transparent diver rolling over'],
    zh: ['半透明游泳者翻身', '水下翻滚转身', '游泳翻转蹬壁', '幽灵泳者'],
  },
  events: ['water.splash', 'dash'], timing: 'once', duration: 2.2, extent: 2.65, extentMax: 3.25,
  elemental: true, kind: 'figure', objects: ['swimmer'],
  params: {
    length: { default: 1, min: 0.72, max: 1.22, about: 'Scale of the swimmer and the water displaced by the turn.' },
    tuck: { default: 0.93, min: 0.58, max: 1.07, about: 'How closely the knees fold against the chest.' },
    turnTime: { default: 0.52, min: 0.34, max: 0.75, about: 'Fraction of the swim spent turning over.' },
    kick: { default: 0.24, min: 0.09, max: 0.45, about: 'Flutter kick angle before and after the turn.' },
    wake: { default: 0.094, min: 0.042, max: 0.19, about: 'Width of the two curves shed by the feet.' },
    bubbles: { default: 32, min: 12, max: 72, about: 'Number of bubbles in the breath and kick clouds.' },
    buoyancy: { default: 3, min: 1, max: 5, about: 'Upward acceleration of the bubbles.' },
    opacity: { default: 0.48, min: 0.24, max: 0.84, about: 'Density of the translucent figure in soft styles.' },
  },
  variants: {
    sprint: { about: 'A fast racing turn with a tight tuck and a frothy kick.', speed: 1.35, params: { turnTime: 0.36, tuck: 1.04, bubbles: 64, wake: 0.16 } },
    phantom: { about: 'A pale, nearly weightless swimmer glides back without stirring bubbles.', colors: ['#7cdeff', '#5256cb', '#d5fff6'], speed: 0.77, params: { opacity: 0.27, kick: 0.12 }, parts: { bubbles: { off: true } } },
    deepDive: { about: 'A swimmer makes a wide, slow roll through a deep blue wake.', params: { opacity: 0.68, turnTime: 0.72, tuck: 0.64, wake: 0.18 }, colors: ['#259dff', '#4432a5', '#43fadc'] },
  },
  build, reduced: build,
});
