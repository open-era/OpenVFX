import { defineEffect } from '../../core/index.ts';
import { deflatingPet, petHalo, petPool } from '../../shapes/deflating-pet.ts';

function smooth(u: number) {
  const v = Math.max(0, Math.min(1, u));
  return v * v * (3 - 2 * v);
}

function settle(u: number, start: number, end: number) {
  return smooth((u - start) / (end - start));
}

export default defineEffect({
  id: 'ambient.deflating-creature',
  title: 'Deflating creature dimming to red',
  category: 'ambient',
  use: 'Play at the feet of a weakened pet as its body sags and loses volume while its glow dims to a banked red ember.',
  find: {
    en: ['deflating creature dimming to red', 'red pet deflates and dims', 'weakened pet sags and loses volume', 'pet sighs out its glow', 'slumped dim creature'],
    zh: ['红宠瘪下去渐暗', '小兽泄气变瘪', '宠物萎靡泄气变暗', '虚弱宠物失去体积'],
  },
  events: ['debuff.curse'],
  timing: 'sustained', duration: 3, release: 0.75,
  extent: 1.9, extentMax: 2.4, center: [0, 0.98],
  kind: 'deform', objects: ['creature'], elemental: true,
  params: {
    radius: { default: 1.5, min: 1.05, max: 1.8, about: 'Size of the curled pet, its halo and the pool of light.' },
    deflate: { default: 0.56, min: 0.25, max: 0.78, about: 'Share of its body volume the pet loses as the light fades.' },
    ember: { default: 0.17, min: 0.06, max: 0.48, about: 'Share of light left in the coat and pool once it has dimmed.' },
    breath: { default: 0.022, min: 0.008, max: 0.042, about: 'Rise of each slow breath along its back.' },
    fold: { default: 0.55, min: 0.15, max: 1, about: 'Depth of the sagging folds that crease the flank as it deflates.' },
    ears: { default: 1, min: 0.62, max: 1.32, about: 'Length of the drooping ears.' },
    curl: { default: 0.24, min: 0.1, max: 0.36, about: 'How tightly the tail curls around the flank.' },
    count: { default: 9, min: 0, max: 16, about: 'Escaping motes of lost volume rising each second; 0 for none.' },
  },
  variants: {
    crimsonSlump: {
      about: 'A deep red pet slumps further and dims almost to embers with slow heavy breaths.',
      colors: ['#e8483a', '#8f1b24', '#ffb8a6'], speed: 0.86,
      params: { deflate: 0.72, ember: 0.09, fold: 0.85, breath: 0.03, count: 10 },
    },
    quickSigh: {
      about: 'A fast, bright pet gives up its volume in a hurry with a rush of escaping motes.',
      colors: ['#ff7b4d', '#a3323e', '#ffe0b0'], speed: 1.4,
      params: { deflate: 0.66, ember: 0.36, fold: 0.35, count: 13 },
    },
    mini: {
      about: 'A tiny pet curls tight, breathes deeply and flickers out with only a few motes.',
      colors: ['#ffd36b', '#a85a1e', '#fff3cf'],
      params: { radius: 1.08, breath: 0.036, deflate: 0.44, curl: 0.34, count: 4 },
    },
    sparkSigh: {
      about: 'A warm rose pet sheds a cloud of spark motes while keeping some light in its coat.',
      colors: ['#ff9a6b', '#6a2a55', '#ffe6d0'],
      params: { count: 14, ember: 0.42, deflate: 0.38, breath: 0.028 },
    },
  },
  build(fx) {
    const { radius, deflate, ember, breath, fold, ears, curl, count } = fx.p as Record<
      'radius' | 'deflate' | 'ember' | 'breath' | 'fold' | 'ears' | 'curl' | 'count', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const S = r * 1.02;
    const phase = fx.rand.range(-0.9, 0.9);
    const fleck = fx.rand.range(-0.035, 0.035);
    const close = { size: (u: number) => 1 - settle(u, 0.05, 0.92) };
    // Opening: it slumps, loses volume and dims. Held: it stays curled and breathes slowly, dimmed.
    const phases = [
      { held: false, timing: { at: 0, dur: fx.duration, loop: false, close } },
      { held: true, timing: { at: fx.duration, dur: fx.duration, loop: true, close } },
    ];
    for (const { held, timing } of phases) {
      const slump = (u: number) => held ? 1 : settle(u, 0.10, 0.86);
      const heat = (u: number) => held ? ember : 1 - (1 - ember) * settle(u, 0.10, 0.90);
      const crease = (u: number) => held ? 1 : settle(u, 0.22, 0.90);
      const breathNow = (u: number) => breath * Math.sin(phase + 2 * Math.PI * (held ? 1 : 2) * u);
      const volume = (u: number) => 1 - 0.20 * deflate * slump(u);
      fx.shape(petHalo, {
        name: 'halo', ...timing,
        pos: [0.05 * S, 0.56 * S],
        size: (u: number) => S * 0.86 * (1 - 0.16 * deflate * slump(u)),
        color: 'core', color2: 'secondary', color3: 'accent', glow: 0.55,
        p: { heat, reach: (u: number) => 0.84 - 0.14 * deflate * slump(u) },
      });
      fx.shape(petPool, {
        name: 'pool', space: 'ground', ...timing,
        pos: [0.07 * S, 0],
        size: [(u: number) => r * 0.82 * volume(u), (u: number) => r * 0.46 * volume(u)],
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.3,
        p: { heat },
      });
      fx.shape(deflatingPet, {
        name: 'creature', ...timing,
        pos: [0, 0.62 * S],
        size: S,
        color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
        p: {
          deflate: (u: number) => deflate * slump(u),
          breath: breathNow,
          fold: (u: number) => fold * crease(u),
          ears, curl, fleck,
          lit: heat,
        },
      });
      fx.field({
        name: 'motes', sprite: 'mote',
        from3d: { shape: 'sphere', at: [0.08 * S, 0.46 * S, 0], r: 0.56 * S },
        rate: (held ? 0.55 : 1) * count * fx.intensity * 1.5,
        life: [0.75, 1.0],
        speed: [0.22, 0.60],
        gravity: -0.52, drag: 1.15, dragZ: 1.15,
        flow: { strength: 0.16, z: 0.22, scale: 0.55, scroll: 0.4 },
        size: [0.065 * Math.sqrt(r / 1.5), 0.115 * Math.sqrt(r / 1.5)],
        sizeOver: (u: number) => 0.55 + 0.65 * Math.sin(Math.PI * Math.min(1, u * 1.6)),
        alphaOver: (u: number) => Math.min(1, u / 0.12) * (1 - 0.9 * Math.pow(Math.max(0, (u - 0.35) / 0.65), 1.4)),
        color: ['core', 'accent', 'secondary'], glow: 0.85,
        ...timing,
      });
    }
    fx.sound('hiss', { at: 0.18, volume: 0.24, pitch: 0.72 });
    fx.sound('sparkle', { at: fx.duration * 0.72, volume: 0.16, pitch: 0.62 });
  },
});
