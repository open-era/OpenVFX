import { defineEffect, keys } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { crystalQuartet } from '../../shapes/crystal-quartet.ts';

type Control = 'span' | 'count' | 'height' | 'tremor' | 'travel' | 'breadth' | 'socket';

// Distances are measured in the two axes of the square before turning it on its corner.
const bell = (delta: number, width: number) => Math.exp(-((delta / width) ** 2));

export default defineEffect({
  id: 'energy.crystal-grid-wave',
  title: 'Vibrating crystal grid wave',
  category: 'energy',
  use: 'Place at the centre of a crystal floor to send a ringing wave of vibrating spires through the grid.',
  find: {
    en: ['vibrating crystal grid wave', 'resonating crystal lattice', 'ripple through a field of gems', 'shaking quartz spikes', 'crystalline floor pulse'],
    zh: ['水晶网格振动波', '晶格共振', '水晶阵列涟漪', '震颤的晶刺', '晶体地面脉冲'],
  },
  events: ['spell.cast', 'charge.release'],
  timing: 'once', duration: 1.8, extent: 3.15, extentMax: 4.25, center: [0, 0.24],
  kind: 'wave', objects: ['lattice'], elemental: true,
  params: {
    span: { default: 2.55, min: 1.85, max: 3.35, about: 'Distance from the centre to the corner crystals.' },
    count: { default: 5, min: 3, max: 5, about: 'Number of crystal sites along each edge of the square.' },
    height: { default: 1.16, min: 0.72, max: 1.5, about: 'Height of a crystal at full resonance in units of grid spacing.' },
    tremor: { default: 0.24, min: 0.06, max: 0.43, about: 'Angle in radians that the ringing spires rock to either side.' },
    travel: { default: 0.48, min: 0.33, max: 0.57, about: 'Fraction of the play the crest takes to reach the corners.' },
    breadth: { default: 0.105, min: 0.07, max: 0.16, about: 'Time a row stays raised, as a fraction of the play.' },
    socket: { default: 0.19, min: 0.11, max: 0.29, about: 'Radius of each faceted socket in grid spacings.' },
  },
  variants: {
    amethyst: { about: 'Tall violet points rock sharply over a fine silver lattice.', colors: ['#bf73ff', '#5635ad', '#ff98dc', '#d6fbff'], params: { height: 1.48, tremor: 0.42, socket: 0.12 }, speed: 0.83 },
    chimes: { about: 'Nine golden crystals ring in quick succession on a small puzzle tile.', colors: ['#ffc74c', '#c55226', '#ffed92'], params: { count: 3, span: 1.9, travel: 0.35, breadth: 0.08 }, speed: 1.32 },
    frostBed: { about: 'A broad slow swell lifts a dense bed of short ice points.', params: { count: 5, span: 3.25, height: 0.84, breadth: 0.16, tremor: 0.09 }, colors: ['#92eeff', '#2c64aa', '#b4beff'], speed: 0.76 },
  },
  build(fx) {
    const { span, count, height, tremor, travel, breadth, socket } = fx.p as Record<Control, number>;
    const calm = !!fx.reduced;
    const n = Math.round(count);
    const radius = span * Math.sqrt(fx.intensity);
    const step = radius / (n - 1);
    const pitch = Math.SQRT2 * step;
    const start = 0.15;
    const envelope = keys([0, 0], [0.13, 1], [0.7, 1], [0.94, 0]);
    const dur = fx.duration;
    const phase = fx.rand.angle();
    // Each noncentral site in this quadrant represents a quartet a quarter-turn apart.
    const box = radius + pitch * height;
    const sites = [];
    for (let i = Math.floor(n / 2); i < n; i++) {
      const first = n - 1 - i;
      // Include the centre once, otherwise stop before the positive away axis.
      for (let j = first; j < i || (j === i && i === first); j++) {
        const x = (i - j) * step;
        const away = (i + j - n + 1) * step;
        const r = Math.hypot(x, away);
        const group = { radius: r, rot: Math.atan2(away, x), count: r === 0 ? 1 : 4, variation: 0 };
        sites.push({ x, away, group });
        const foot = (u: number) => pitch * socket * envelope(u);
        fx.mesh({ name: 'lattice', geometry: 'chunks', dur, ...group, size: foot,
          speed: 0, spin: 0, lift: 0, gravity: 0, color: 'secondary', color2: 'accent', color3: 'primary',
          rim: 0.38, emissive: 0.18, fallback: { shape: crystalQuartet, spec: { space: 'ground', size: box, dur,
            color: 'secondary', color2: 'accent', color3: 'primary',
            p: { right: x / box, away: away / box, height: u => foot(u) / box, base: 1 } } } });
      }
    }
    const crest = (u: number) => radius * Math.min(1.06, Math.max(0, (u - start) / travel));
    const shine = keys([0, 0], [start, 0], [start + 0.06, 1], [start + travel * 0.83, 1], [start + travel + 0.08, 0]);
    fx.mesh({ name: 'crest', geometry: 'ring3', dur, size: crest, erode: u => 1 - shine(u),
      color: 'accent', color2: 'primary', color3: 'core', emissive: 0.56, rim: 0.6,
      fallback: { shape: ring, spec: { space: 'ground', dur, size: [u => crest(u) * 1.2, u => crest(u) * 0.6],
        color: 'accent', color2: 'core', glow: 0.68, alpha: shine, p: { radius: 0.8, width: breadth * 0.6, bloom: 0.55 } } } });

    for (const { x, away, group } of sites) {
      const arrival = start + group.radius / radius * travel;
      const angle = fx.rand.angle();
      const peak = pitch * height * (0.89 + 0.11 * Math.cos(angle));
      const wave = (u: number) => bell(u - arrival, breadth * (calm ? 1.6 : 1));
      const oscillation = (u: number) => calm ? 0 : Math.sin((u - arrival) * 61 + phase + angle * 0.11);
      const size = (u: number) => peak * envelope(u) * (0.46 + wave(u) * (calm ? 0.22 : 0.6 + 0.35 * tremor * oscillation(u)));
      fx.mesh({ name: 'crystals', geometry: 'spikes', dur, ...group,
        size, tilt: u => tremor * wave(u) * oscillation(u),
        color: 'primary', color2: 'secondary', color3: 'accent', rim: 0.55, emissive: 0.25,
        fallback: { shape: crystalQuartet, spec: { size: box, dur, color: 'primary', color2: 'secondary', color3: 'accent',
          p: { right: x / box, away: away / box, height: u => size(u) * 0.866 / box,
            lean: u => tremor * wave(u) * oscillation(u) } } } });
    }
    fx.sound('sweep', { at: start * dur, volume: 0.32, pitch: 1.12 });
    fx.sound('sparkle', { at: (start + travel * 0.5) * dur, volume: 0.45, pitch: 1.21 });
  },
});
