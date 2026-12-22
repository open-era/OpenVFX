import { defineEffect, ease, fade, keys, lerp, TAU } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';
import { amberStrandDarkening } from '../../shapes/amber-strand-darkening.ts';

type Params = 'radius' | 'thickness' | 'bend' | 'branches' | 'darkness' | 'creepTime' | 'grain' | 'flecks';

const DURATION = 2.0;

/** Shared builder for normal and reduced-motion plays. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { radius, thickness, bend, branches, darkness, creepTime, grain, flecks } = fx.p;
  const soft = fx.look.edge > 0.2;
  const k = Math.sqrt(fx.intensity);

  // Clean appear, steady hold while the amber strand darkens, crisp shrink-out before u = 1.
  const grow = keys([0, 0.36], [0.05, 0.9], [0.1, 1], [0.84, 1], [0.905, 0.56], [0.955, 0]);
  const size = (u: number): number => radius * grow(u) * k;
  const rot = (fx.rand.next() - 0.5) * 0.22;
  const patch = { size, rot, dur: DURATION, glow: 0 };

  // Darkening front pauses briefly so the luminous amber strand reads clearly, then creeps end to end.
  const startSec = 0.24;
  const frontCurve = (u: number): number => {
    const t = (u * DURATION - startSec) / creepTime;
    if (t <= 0) return 0.02;
    if (t >= 1) return 1.15;
    return 0.02 + 1.13 * lerp(t, ease.inOut(t), 0.45);
  };

  // Specular resin sheen narrows and extinguishes as the strand darkens.
  const sheenCurve = (u: number): number => {
    const f = frontCurve(u);
    return Math.max(0.28, 1.05 - 0.68 * Math.min(1, Math.max(0, (f - 0.02) / 1.05)));
  };

  const shared = {
    thickness,
    bend,
    branches,
    darkness,
    grain,
    front: frontCurve,
  };

  // 1. Irregular loamy soil bed cradling the amber strand (object layer; stays steady while the strand darkens).
  fx.shape(amberStrandDarkening, {
    ...patch,
    name: 'soil',
    color: 'secondary',
    color2: 'primary',
    color3: 'accent',
    p: { ...shared, coat: 0 },
  });

  // 2. Winding branching amber strand that visibly darkens from golden amber to deep umber behind the front.
  const strandMain: Role = fx.recoloured('strand') ? 'primary' : 'gold';
  fx.shape(amberStrandDarkening, {
    ...patch,
    name: 'strand',
    color: strandMain,
    color2: 'secondary',
    color3: 'core',
    p: { ...shared, coat: 1 },
  });

  // 3. Creeping stain front and dark oxidized patina crust crawling down the darkening strand.
  fx.shape(amberStrandDarkening, {
    ...patch,
    name: 'creep',
    color: 'secondary',
    color2: 'accent',
    color3: 'primary',
    p: { ...shared, coat: 2 },
  });

  // 4. Warm translucent amber specular highlights ahead of the front that shrink away as darkness overtakes them.
  const glintMain: Role = fx.recoloured('glints') ? 'primary' : 'gold';
  fx.shape(amberStrandDarkening, {
    ...patch,
    name: 'glints',
    color: glintMain,
    color2: 'core',
    color3: 'accent',
    glow: soft ? 0.35 : 0.05,
    p: { ...shared, sheen: sheenCurve, coat: 3 },
  });

  // 5. Fine amber and soil flecks gently dislodged along the strand as it darkens and settles under gravity.
  const fleckCount = flecks > 0 ? Math.max(1, Math.round(flecks * k)) : 0;
  if (fleckCount > 0) {
    const fleckPaint: readonly Role[] = fx.recoloured('spores')
      ? ['accent', 'primary', 'secondary']
      : ['gold', 'accent', 'secondary'];
    fx.sprites({
      name: 'spores',
      at: startSec,
      emit: Math.min(creepTime * 0.85, 1.12),
      sprite: 'shard',
      count: fleckCount,
      life: [0.28, 0.5],
      from: { shape: 'box', w: radius * 1.02, h: radius * 0.36 },
      dir: Math.PI * 0.5,
      spread: 1.45,
      speed: calm ? [0.16, 0.38] : [0.32, 0.78],
      drag: 2.3,
      gravity: 1.85,
      size: soft ? [0.052, 0.088] : [0.048, 0.078],
      aspect: [1.1, 1.65],
      rot: [0, TAU],
      spin: calm ? [-1.5, 1.5] : [-4.5, 4.5],
      sizeOver: keys([0, 0.35], [0.2, 1], [0.75, 0.72], [1, 0]),
      alphaOver: fade(0.08, 0.34),
      color: fleckPaint,
      glow: soft ? 0.32 : 0.05,
    });
  }

  // 6. Warm amber light that dims smoothly as the strand darkens.
  fx.light({
    name: 'strand',
    dur: DURATION * 0.92,
    color: strandMain,
    radius: radius * 2.0,
    intensity: (u) => {
      const f = frontCurve(u * 0.92);
      const bright = Math.max(0.08, 1 - 0.88 * Math.min(1, Math.max(0, (f - 0.02) / 1.08)));
      return 0.55 * bright * grow(u * 0.92);
    },
  });

  // Quiet earthy audio for the amber strand darkening.
  fx.sound('rise', { at: 0.06, pitch: 0.68, volume: 0.3 });
  fx.sound('pop', { at: startSec + creepTime * 0.36, pitch: 0.62, volume: 0.34 });
  fx.sound('sweep', { at: startSec + creepTime * 0.78, pitch: 0.56, volume: 0.36 });
}

export default defineEffect({
  id: 'nature.amber-strand-darkening',
  title: 'Amber strand darkening in soil',
  category: 'nature',
  use: 'Play on earth or garden ground when a buried amber root or resinous strand visibly darkens along its length in the soil.',
  find: {
    en: [
      'amber strand darkening in soil',
      'amber root darkening in dirt',
      'golden filament tarnishing in earth',
      'root vein darkening underground',
      'blighted amber root in loam',
    ],
    zh: ['土壤中变暗的琥珀丝', '泥土中琥珀根脉变暗', '土里金色根须发黑', '琥珀纹路在土中暗淡'],
  },
  events: ['break.wood'],
  timing: 'once',
  duration: DURATION,
  extent: 1.75,
  extentMax: 2.35,
  kind: 'creep',
  objects: ['soil'],
  params: {
    radius: { default: 1.68, min: 1.15, max: 2.1, about: 'Half-size of the soil bed and embedded amber strand, in units.' },
    thickness: { default: 0.085, min: 0.055, max: 0.135, about: 'Half-width of the main amber strand.' },
    bend: { default: 0.19, min: 0.04, max: 0.34, about: 'How strongly the amber strand winds across the soil.' },
    branches: { default: 0.72, min: 0.2, max: 1.0, about: 'Reach of the side rootlets branching off the main strand.' },
    darkness: { default: 0.85, min: 0.35, max: 0.96, about: 'How deeply the amber strand darkens behind the creeping front.' },
    creepTime: { default: 1.32, min: 0.6, max: 1.55, about: 'Seconds for the darkening front to travel the length of the strand.' },
    grain: { default: 8.5, min: 3.5, max: 13.5, about: 'Coarseness of the soil clods and loam crumbs around the strand.' },
    flecks: { default: 16, min: 0, max: 32, about: 'Number of fine amber and soil flecks shed as the strand darkens; 0 for none.' },
  },
  variants: {
    blight: {
      about: 'Deep plum-black rot races down a thick, gnarled strand through coarse earth.',
      colors: ['#e89b2d', '#4c1e3a', '#ff5b82'],
      params: { thickness: 0.128, bend: 0.31, branches: 0.95, darkness: 0.94, creepTime: 0.75, flecks: 26 },
    },
    char: {
      about: 'Rapid ember-orange charring sweeps down a slender vein with a shower of flecks.',
      colors: ['#ffae24', '#3d2214', '#ffe875'],
      speed: 1.25,
      params: { thickness: 0.065, bend: 0.1, creepTime: 0.68, darkness: 0.92, flecks: 30 },
    },
    moss: {
      about: 'Slow olive-emerald tarnish creeps across a broad, gentle root over fine soil.',
      colors: ['#b5df45', '#2a5634', '#e8ff9c'],
      params: { radius: 1.38, thickness: 0.115, bend: 0.09, branches: 0.45, darkness: 0.68, creepTime: 1.5, grain: 11.5, flecks: 8 },
    },
    rootGlow: {
      about: 'A faint green glow slowly fades along branching roots beneath the soil.',
      colors: ['#387758', '#30231d', '#75af81'],
      speed: 0.6,
      glow: 1.15,
      parts: {
        creep: { off: true },
        soil: { colors: ['#73543b', '#30231d', '#987850'] },
        glints: { colors: ['#78c68e', '#598d61', '#ade6a3'] },
      },
      params: { thickness: 0.055, bend: 0.19, branches: 1, darkness: 0.35, creepTime: 1.55, flecks: 0 },
    },
    bare: {
      about: 'The darkening amber strand alone without its soil bed, ready to overlay on game terrain.',
      colors: ['#ffbe33', '#5a2b10', '#fff0a8'],
      parts: { soil: { off: true } },
      params: { thickness: 0.11, bend: 0.27, branches: 0.9, flecks: 20 },
    },
    plumDye: {
      about: 'A slender red yarn-like strand slowly dyes over to deep plum as the colour creeps along it.',
      colors: ['#ff3a2e', '#70206b', '#ff6c96'],
      parts: { soil: { colors: ['#6f553b', '#33261c', '#94734e'] } },
      params: { radius: 1.55, thickness: 0.07, bend: 0.3, branches: 0.26, darkness: 0.82, creepTime: 1.5, grain: 7.5, flecks: 12 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
