import { defineEffect, ease, fall } from '../../core/index.ts';
import { petalFan, pollenHeart } from '../../shapes/petal-flash.ts';

function flower(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { radius, width, opening, curl, sweep, heart, pollen } = fx.p as Record<'radius' | 'width' | 'opening' | 'curl' | 'sweep' | 'heart' | 'pollen', number>;
  const petals = Math.round(fx.p.petals!);
  const reach = radius * Math.sqrt(fx.intensity);
  const turn = Math.PI / petals;
  const open = (t: number) => ease.outCubic(Math.min(1, t / opening));
  const settle = 0.36 + sweep * 0.5;
  const vanish = (t: number) => 1 - ease.inOut(Math.min(1, Math.max(0, (t - settle) / (0.78 - settle))));

  fx.sprites({
    name: 'pollen', sprite: 'mote', count: pollen * fx.intensity, at: 0.075, emit: 0.065,
    life: [0.4, 0.66], speed: [5.9 * reach, 7.2 * reach], drag: 5.1,
    size: [0.039 * reach, 0.063 * reach], sizeOver: fall(0.32), color: ['core', 'accent', 'primary'], glow: 0.65,
  });

  // The outer fan unfurls from a narrow twist. The inner petals follow in
  // the gaps, then linger for a beat when the larger petals fold away.
  for (const inner of [false, true]) {
    const dur = inner ? 0.82 : 0.8;
    const phase = (u: number) => open(u * dur);
    const scale = reach * (inner ? 0.64 : 1);
    fx.shape(petalFan, {
      name: inner ? 'innerPetals' : 'petals', at: inner ? 0.035 : 0, dur,
      size: u => scale * (calm ? 0.78 + 0.1 * phase(u) : 0.16 + 0.84 * phase(u) + 0.075 * Math.sin(Math.PI * phase(u))) * vanish(u * dur),
      rot: Math.PI * 0.5 + (inner ? turn : 0),
      color: inner ? 'accent' : 'primary', color2: inner ? 'primary' : 'secondary', color3: 'core',
      glow: 0.12,
      p: {
        petals, spread: u => width * (calm ? 1 : 0.55 + 0.45 * phase(u)),
        fold: u => curl * (calm ? 0.16 : 1.12 - 0.96 * phase(u)),
        clock: u => u * dur, sweep, shine: calm ? 0 : 1,
      },
    });
  }
  fx.shape(pollenHeart, {
    name: 'heart', dur: 0.84,
    size: u => reach * heart * (0.44 + 0.56 * open(u * 0.84) + (calm ? 0 : 0.42 * Math.max(0, 1 - Math.abs(u - 0.15) * 8))) * vanish(u * 0.84),
    color: 'accent', color2: 'secondary', color3: 'core', p: { beads: petals + 2 },
  });
  fx.sound('chime' as Parameters<typeof fx.sound>[0], { at: 0.075 });
}

export default defineEffect({
  id: 'nature.petal-flash',
  title: 'Petal flash',
  category: 'nature',
  use: 'Place a flower at a pickup or spell target to make its petals spring open in a single flash.',
  find: {
    en: ['petals opening in quick flash', 'flower burst', 'petal flash', 'instant blossom', 'flower unfurling'],
    zh: ['花瓣瞬间闪光绽放', '花朵盛开', '花瓣闪光', '鲜花绽放特效'],
  },
  events: ['pickup.health'],
  timing: 'once', duration: 0.88, extent: 1.85, extentMax: 2.55,
  kind: 'peel', objects: [], elemental: true,
  params: {
    petals: { default: 7, min: 5, max: 10, about: 'Number of petals in each whorl.' },
    radius: { default: 1.35, min: 0.85, max: 1.85, about: 'Reach of the open flower in units.' },
    width: { default: 0.93, min: 0.64, max: 1, about: 'Fraction of the space between petals filled by each blade.' },
    opening: { default: 0.19, min: 0.1, max: 0.36, about: 'Seconds for the bud to open fully.' },
    curl: { default: 0.98, min: -1.3, max: 1.55, about: 'Twist of the closed petals in radians, negative to reverse.' },
    sweep: { default: 0, min: 0, max: 0.48, about: 'Seconds between first and last petal flashes, zero for a single flash.' },
    heart: { default: 0.24, min: 0.15, max: 0.38, about: 'Size of the pollen centre relative to the flower.' },
    pollen: { default: 16, min: 6, max: 32, about: 'Number of pollen grains thrown out on opening.' },
  },
  variants: {
    sequential: {
      about: 'Light up each petal in turn for a flower that counts out a reward.',
      params: { sweep: 0.48, petals: 6, opening: 0.11, pollen: 7 }, speed: 0.72,
      colors: ['#cf4891', '#70247a', '#ffb741', '#fffae3'],
    },
    cherry: {
      about: 'Open five broad pink petals with a small centre for a spring pickup.',
      params: { petals: 5, width: 1, curl: -0.85, heart: 0.19 }, parts: { innerPetals: { off: true } },
      colors: ['#ffadc5', '#b43266', '#f99533', '#fff6d9'],
    },
    sunburst: {
      about: 'A dense golden flower throws a shower of pollen for a rare prize.',
      params: { petals: 10, width: 0.76, heart: 0.36, pollen: 32, radius: 1.56 },
      colors: ['#ffca32', '#c44918', '#ff762b', '#fffada'],
    },
    sandDollar: {
      about: 'Five flat pale bone petals light up in turn like the markings on a sand dollar shell.',
      params: { petals: 5, width: 0.8, opening: 0.34, curl: 0.08, sweep: 0.48, heart: 0.15, pollen: 6, radius: 1.5 },
      parts: { innerPetals: { off: true } },
      colors: ['#e8d7ac', '#b09563', '#ffd45e', '#fff6dc'], glow: 1.5, speed: 0.9,
    },
  },
  build(fx) { flower(fx, false); },
  reduced(fx) { flower(fx, true); },
});
