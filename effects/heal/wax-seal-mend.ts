import { defineEffect } from '../../core/index.ts';
import { waxGleam, waxImpression, waxJoin } from '../../shapes/wax-seal-mend.ts';

function smooth(t: number) {
  const x = Math.max(0, Math.min(1, t));
  return x*x*(3-2*x);
}

function seal(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], calm: boolean) {
  const { radius = 1.6, gap = 0.125, closure = 0.4, pool = 1, die = 0.48, crest = 0.96, shine = 1 } = fx.p;
  const whole = gap === 0;
  const size = (u: number) => radius * Math.sqrt(fx.intensity) * (1 - smooth((u-0.75)/0.20));
  const fracture = (u: number) => gap * (calm ? 0.44 : 1) * (1-smooth((u-0.08)/(closure-0.08)));
  const rot = fx.rand.range(-0.13, 0.13);
  const layer = { dur: 1.6, rot, size, space: 'ground' as const };
  // Stack the wax seal flat on the ground so the jagged crack stays open while giving the rim real relief.
  for (const z of [0.015, 0.045]) {
    fx.shape(waxImpression, {
      ...layer, name: 'wax', pos: [0, 0, z],
      color: 'secondary', color2: 'secondary', color3: 'secondary', glow: 0,
      p: { gap: fracture, pool, die, crest },
    });
  }
  fx.shape(waxImpression, {
    ...layer, name: 'wax', pos: [0, 0, 0.075],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { gap: fracture, pool, die, crest },
  });
  fx.shape(waxJoin, {
    ...layer, name: 'seam', pos: [0, 0, 0.105], color: 'accent', color2: 'core', glow: calm ? 0 : 0.42,
    p: { gap: fracture, pool, tip: u => -0.84+1.72*smooth((u-closure+0.18)/0.34),
      heat: u => whole ? 0 : smooth(u/0.15)*(1-smooth((u-closure)/0.18)) },
  });
  const sweep = (u: number) => (u-(whole ? 0.12 : closure+0.05))/(whole ? 0.62 : 0.29);
  fx.shape(waxGleam, {
    ...layer, name: 'glint', pos: [0, 0, 0.135], color: 'accent', color2: 'primary', color3: 'core', glow: 0.24,
    p: { pool, die, shine: shine*(calm ? 0.62 : 1), scan: u => 2*smooth(sweep(u))-1,
      star: u => 1-smooth(Math.abs(sweep(u)-0.63)/0.27) },
  });
  fx.sound('heal', { at: 1.6*(whole ? 0.51 : closure) });
}

export default defineEffect({
  id: 'heal.wax-seal-mend',
  title: 'Broken wax stamp mending',
  category: 'heal',
  use: 'Centre on a letter as the broken wax halves fuse and light skims the restored seal.',
  find: {
    en: ['broken wax stamp mending', 'repair a cracked wax seal', 'reseal a letter', 'signet impression', 'wax stamp glint'],
    zh: ['破碎火漆印章修复', '重新封信', '火漆封印愈合', '印章闪光'],
  },
  events: ['ui.confirm'],
  timing: 'once', duration: 1.6, extent: 1.5, extentMax: 2,
  kind: 'deform', objects: ['wax'],
  params: {
    radius: { default: 1.6, min: 1.1, max: 2, about: 'Half size of the field containing the seal.' },
    gap: { default: 0.125, min: 0, max: 0.19, about: 'Travel of each half; 0 leaves the seal intact with no seam.' },
    closure: { default: 0.4, min: 0.27, max: 0.49, about: 'Fraction of the play before the pieces touch.' },
    pool: { default: 1, min: 0.36, max: 1.45, about: 'Unevenness of the spilled wax around the stamp.' },
    die: { default: 0.48, min: 0.36, max: 0.51, about: 'Radius of the pressed impression relative to its wax field.' },
    crest: { default: 0.96, min: 0.69, max: 1.08, about: 'Size of the fleur-de-lis within the die.' },
    shine: { default: 1, min: 0.52, max: 1.55, about: 'Breadth of the travelling reflection and its star.' },
  },
  variants: {
    glint: { about: 'A broad reflection glides across an intact scarlet wax stamp.',
      colors: ['#da3532', '#570d25', '#ff9b59', '#fff4c9'], params: { gap: 0, shine: 1.48, die: 0.5 } },
    royal: { about: 'A wide fracture closes slowly in violet wax bearing a large gilt lily.',
      colors: ['#8141be', '#35145e', '#ffc760'], params: { gap: 0.18, closure: 0.48, crest: 1.08 }, speed: 0.8 },
    smallSeal: { about: 'A quick repair for a small green seal with a broad skirt of wax.',
      colors: ['#21a281', '#104034', '#91e8ad'], params: { radius: 1.2, die: 0.37, pool: 1.35, closure: 0.28 }, speed: 1.25 },
  },
  build(fx) { seal(fx, false); },
  reduced(fx) { seal(fx, true); },
});
