import { clamp01, defineEffect, ease, keys } from '../../core/index.ts';
import { ashImpression } from '../../shapes/ash-impression.ts';

type Control = 'size' | 'drag' | 'slant' | 'pressure' | 'grain' | 'linger' | 'count' | 'fall';

export default defineEffect({
  id: 'smoke.ash-handprint-fade',
  title: 'Smearing ash handprint',
  category: 'smoke',
  use: 'Place on a scorched wall where a sooty hand slips down and its print crumbles away.',
  find: {
    en: ['smearing ash handprint fade', 'soot palm print', 'dragged charcoal fingers', 'crumbling hand mark on a wall'],
    zh: ['灰烬手印拖痕渐隐', '烟灰掌印', '炭粉指痕下滑', '墙上消散的手印'],
  },
  events: ['hit.light'],
  timing: 'once', duration: 2.1, extent: 1.86, extentMax: 2.54,
  kind: 'grains', objects: [],
  params: {
    size: { default: 1.78, min: 1.2, max: 2.42, about: 'Half-size of the print and its drag area in units.' },
    drag: { default: 0.42, min: 0.19, max: 0.54, about: 'Distance the palm slides as a fraction of size.' },
    slant: { default: 0.33, min: -0.46, max: 0.57, about: 'Sideways travel per unit of downward smear.' },
    pressure: { default: 1, min: 0.78, max: 1.16, about: 'Weight of the palm and finger pads against the wall.' },
    grain: { default: 1.13, min: 0.68, max: 1.94, about: 'Coarseness of the charred flakes in the print.' },
    linger: { default: 0.22, min: 0.08, max: 0.39, about: 'Fraction of the play before the hand starts slipping.' },
    count: { default: 42, min: 14, max: 86, about: 'Loose grains shed from the heel of the hand.' },
    fall: { default: 1.75, min: 0.55, max: 3.1, about: 'Downward acceleration of loose ash in units per second squared.' },
  },
  variants: {
    charcoal: {
      about: 'A heavy charcoal print leaves a long black skid across pale plaster.',
      colors: ['#544e4e', '#29272c', '#938779'], params: { pressure: 1.15, drag: 0.53, slant: -0.32, grain: 1.6 },
    },
    boneAsh: {
      about: 'A small pale hand barely slips before the dry residue falls away.',
      colors: ['#d8cbb4', '#958e83', '#ffefde'], speed: 1.32, params: { size: 1.32, drag: 0.2, count: 21, fall: 2.9 },
    },
    hotCinders: {
      about: 'A slow rust-red print sheds a shower of cinders from the palm.',
      colors: ['#c95631', '#683334', '#ffba64'], speed: 0.78, params: { count: 84, linger: 0.36, pressure: 0.86, slant: 0.53 },
    },
  },
  build(fx) {
    const { size, drag, slant, pressure, grain, linger, count, fall } = fx.p as Record<Control, number>;
    const radius = size * Math.sqrt(fx.intensity);
    const tilt = fx.rand.range(-0.105, 0.105);
    const distance = drag * (fx.reduced ? 0.55 : 1);
    const slip = (u: number) => distance * ease.inOut(clamp01((u - linger) / 0.37));
    const wear = keys([0, 0.63], [0.065, 0.13], [linger, 0.16], [linger + 0.29, 0.36], [0.8, 0.7], [0.96, 1.41]);
    for (const residue of [1, 0]) {
      fx.shape(ashImpression, {
        name: residue ? 'smear' : 'print', facing: 'upright',
        pos: [0, 0, (residue ? -0.035 : 0.035) * radius],
        dur: 2, size: radius, rot: tilt,
        material: 'smoke', color: 'accent', color2: 'primary', color3: 'secondary', glow: 0,
        p: { slip, slant, press: pressure, grain, wear, residue },
      });
    }
    const shed = 2 * linger + 0.23;
    const heelX = 0.6 * distance * slant;
    const heelY = -0.27 - 0.63 * distance;
    fx.sprites({
      name: 'flakes', sprite: 'shard', at: shed, emit: 0.4, count: count * fx.intensity,
      from: { shape: 'line', from: [(heelX - 0.31) * radius, heelY * radius], to: [(heelX + 0.32) * radius, (heelY - 0.05) * radius] },
      flight: { from3d: { shape: 'sphere', at: [heelX * radius, heelY * radius, 0.1 * radius], r: 0.34 * radius }, tilt: 0.38 },
      life: [0.33, 0.61], gravity: fall, drag: 1.65, dir: -Math.PI / 2 + slant, spread: 1.76,
      speed: [0.18, 0.55], size: [0.016 * radius, 0.043 * radius], spin: [-4, 4],
      sizeOver: keys([0, 0.38], [0.17, 1], [0.58, 0.7], [1, 0]),
      material: 'smoke', color: ['secondary', 'primary', 'accent'], glow: 0,
    });
    fx.sound('hit', { volume: 0.2, pitch: 0.74 });
  },
});
