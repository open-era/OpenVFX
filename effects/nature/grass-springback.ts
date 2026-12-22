import { clamp01, defineEffect, fall, lerp } from '../../core/index.ts';
import type { Fx, Vec2 } from '../../core/index.ts';
import { disc } from '../../shapes/basic.ts';

function tuft(fx: Fx, calm: boolean) {
  const { span, height, count, width, rebound, bounce, dew, taper } = fx.p as Record<'span' | 'height' | 'count' | 'width' | 'rebound' | 'bounce' | 'dew' | 'taper', number>;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(6, Math.round(count * k));
  const dur = fx.duration;
  const random = () => fx.rand.next();
  for (let i = 0; i < n; i++) {
    // Each alternating pair lies away from the centre of the footprint.
    const side = i % 2 ? 1 : -1;
    const row = i / n;
    const x = side * span * ((i * 0.309 + random() * 0.16) % 1 - 0.12) * k;
    const y = (0.11 - row * 0.16 + random() * 0.03) * k;
    const length = height * (0.76 + random() * 0.32 - 0.26 * row) * k;
    const breadth = width * (0.78 + 0.36 * random()) * k;
    const lean = side * (random() * 0.72 - 0.34) + x * 0.14;
    const curve = side * (0.12 + 0.36 * random());
    const start = 0.07 + row * 0.08 + random() * 0.07;
    const rise = rebound * (0.87 + 0.24 * random());
    const vanish = 0.62 + 0.07 * random();
    const scale = (u: number) => 1 - clamp01((u - vanish) / 0.22) ** 1.6;
    function path(s: number, u: number): Vec2 {
      const t = Math.max(0, (u - start) / rise - 0.14 * s);
      const bend = calm ? 0.6 * Math.exp(-4 * t * t) :
        Math.exp(-1.65 * t * t) * Math.cos(t * 3.4) * (1 + bounce * Math.min(1, t * t));
      const theta = lerp(lean + curve * s, side * (1.31 + 0.22 * s), bend);
      const r = length * s * scale(u);
      return [x + r * Math.sin(theta), y + r * Math.cos(theta)];
    }
    fx.ribbon({
      name: row < 0.5 ? 'stems' : 'blades', dur: dur * 0.92, path: (s, u) => path(s, u * 0.92), segments: 10,
      width: u => breadth * scale(u * 0.92), taper: s => 1 - taper * s ** 1.85,
      color: row < 0.5 ? ['secondary', 'primary', 'accent'] : ['primary', 'accent', 'primary'],
      glow: 0.08,
    });

    if (i % 3 === 1) {
      const bead = 0.76 + random() * 0.22;
      const flick = start + rise * (0.43 + 0.14 * bead);
      const radius = dew * (0.8 + random() * 0.42) * k;
      const attached = calm ? 0.63 : flick;
      fx.shape(disc, {
        name: 'beads', dur: dur * attached, pos: u => path(bead, u * attached),
        size: 1.7 * radius, alpha: u => calm ? clamp01((1 - u) * 4) : 1,
        color: 'primary', color2: 'core', glow: 0.35, p: { hole: -0.1, radius: 0.51 },
      });
      if (!calm) {
        fx.sprites({
          name: 'spray', sprite: 'mote', at: flick * dur, count: 2 * fx.intensity,
          from: { shape: 'point', at: path(bead, flick) }, life: [0.32, 0.49],
          dir: Math.PI / 2 + side * 0.36, spread: 0.36,
          speed: [2.15 * k, 4.25 * k], gravity: 15 * k,
          size: [radius * 0.54, radius], sizeOver: fall(0.42),
          color: ['core', 'primary', 'accent'], glow: 0.5,
        });
      }
    }
  }
  fx.sound('whoosh', { at: dur * 0.12, pitch: 1.65, volume: 0.23 });
  fx.sound('pop', { at: dur * (0.14 + 0.55 * rebound), pitch: 1.85, volume: 0.14 });
}

export default defineEffect({
  id: 'nature.grass-springback',
  title: 'Wet grass springing back',
  category: 'nature',
  use: 'Place at a departing foot to show flattened blades lifting and flicking dew from their tips.',
  find: {
    en: ['flattened wet grass springing back', 'trampled grass recovery', 'dew flicking off blades', 'footprint in wet meadow'],
    zh: ['湿草回弹', '踩扁的草叶弹起', '草尖甩出露珠'],
  },
  events: ['footstep'],
  timing: 'once', duration: 1.42, extent: 2.1, extentMax: 2.7, center: [0, 0.64],
  kind: 'strips', objects: [],
  params: {
    span: { default: 0.72, min: 0.34, max: 1.02, about: 'Half the spread of the roots.' },
    height: { default: 1.26, min: 0.86, max: 1.57, about: 'Length of the tallest blades.' },
    count: { default: 13, min: 8, max: 15, about: 'Number of blades across the patch.' },
    width: { default: 0.184, min: 0.075, max: 0.23, about: 'Thickness at the foot of each blade.' },
    rebound: { default: 0.23, min: 0.14, max: 0.34, about: 'Share of the play spent on the first backswing.' },
    bounce: { default: 0.45, min: 0.05, max: 0.92, about: 'Extra bend past the upright position.' },
    dew: { default: 0.079, min: 0.048, max: 0.13, about: 'Radius of the beads and spray.' },
    taper: { default: 1, min: 0.06, max: 1, about: 'Narrowing along a strand from blunt to pointed.' },
  },
  variants: {
    prismDew: {
      about: 'Pearlescent cyan and pink dew clings to green grass tips before scattering into violet glints.',
      colors: ['#13ccf5', '#6476ff', '#b55aff', '#ffb1ef'], speed: 0.72, glow: 0.55,
      params: { count: 12, width: 0.15, span: 0.92, height: 1.26, rebound: 0.34, bounce: 0.14, dew: 0.13 },
      parts: {
        stems: { colors: ['#49b558', '#105247', '#c8fc68'] },
        blades: { colors: ['#23a570', '#136556', '#a0ef63'] },
        beads: { size: 1.08 },
      },
    },
    threads: {
      about: 'Fine blunt fibres stand back up after fabric is pressed flat.',
      colors: ['#eb8878', '#942058', '#ffd59c'], params: { width: 0.075, taper: 0.06, count: 15, rebound: 0.31 },
      parts: { spray: { off: true }, beads: { off: true } },
    },
    lawn: {
      about: 'Short dense turf snaps upright after a quick step.',
      colors: ['#52b62c', '#0e563d', '#befc48'], params: { height: 0.86, span: 1, count: 15, rebound: 0.15 }, speed: 1.32,
    },
    reeds: {
      about: 'Tall marsh reeds shake off heavy droplets in slow motion.',
      colors: ['#39ceaf', '#115685', '#a4fbc8'], params: { height: 1.57, span: 0.38, count: 9, dew: 0.125 }, speed: 0.8,
    },
    yardRing: {
      about: 'A wide ring of long meadow grass bows outward around circling feet and springs back as children run.',
      colors: ['#9ce04a', '#2e7f3b', '#fff08a'], speed: 1, glow: 0.18,
      params: { span: 1.02, height: 1.01, count: 15, width: 0.15, rebound: 0.2, bounce: 0.92, dew: 0.085, taper: 0.75 },
      parts: {
        stems: { colors: ['#7cc94a', '#1d6836', '#ecf57c'] },
        blades: { colors: ['#9ce04a', '#2e7f3b', '#fff08a'] },
        beads: { size: 0.95 },
      },
    },
  },
  build(fx) { tuft(fx, false); },
  reduced(fx) { tuft(fx, true); },
});
