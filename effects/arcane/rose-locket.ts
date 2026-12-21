import { defineEffect, ease } from '../../core/index.ts';
import { clamp01 } from '../../core/curve.ts';
import { disc } from '../../shapes/basic.ts';
import { roseBail, roseCase, roseWhorl } from '../../shapes/rose-locket.ts';

const step = (u: number, start: number, span: number) => ease.smooth(clamp01((u - start) / span));

export default defineEffect({
  id: 'arcane.rose-locket',
  title: 'Blooming rose locket',
  category: 'arcane',
  use: 'Play over a keepsake reward to swing its pendant open and unfurl a deep rose from the enamel well.',
  find: {
    en: ['locket blooming deep rose', 'rose pendant opening', 'enchanted necklace', 'flower in a locket', 'romantic keepsake reveal'],
    zh: ['项坠绽放深红玫瑰', '玫瑰吊坠', '魔法项链打开', '纪念盒开花'],
  },
  events: ['pickup.key', 'reward.big'],
  timing: 'once', duration: 2.4, extent: 2.05, extentMax: 2.65,
  kind: 'peel', objects: ['chain', 'case', 'lid'],
  params: {
    radius: { default: 1, min: 0.72, max: 1.22, about: 'Size of the pendant and its flower together.' },
    span: { default: 0.8, min: 0.54, max: 1.42, about: 'Angle of the two strands above the suspension loop.' },
    bevel: { default: 0.17, min: 0.1, max: 0.26, about: 'Width of the rolled metal around each half.' },
    swing: { default: 0.65, min: 0.35, max: 0.92, about: 'Width of the open lid seen beyond the hinge.' },
    bloom: { default: 1.04, min: 0.76, max: 1.19, about: 'Spread of the outer petals relative to the case.' },
    unfold: { default: 0.75, min: 0.43, max: 1, about: 'Seconds for the outer petals to open.' },
    petals: { default: 6, min: 4, max: 8, about: 'Petals around the outside of the flower.' },
    curl: { default: 1.36, min: 0.65, max: 2.15, about: 'Twist of the petals around the centre.' },
    sparks: { default: 16, min: 4, max: 32, about: 'Number of glints released by the petals.' },
  },
  variants: {
    heirloom: { about: 'A small ruby rose in a heavy gold setting for an heirloom pickup.',
      colors: ['#cd1943', '#631236', '#ffc769', '#fff6d9'], params: { bevel: 0.25, bloom: 0.81, swing: 0.88, sparks: 6 } },
    moonflower: { about: 'A slowly opening silver pendant with a full violet bloom for a lunar blessing.',
      colors: ['#b787ff', '#491d85', '#9acbfa', '#fffaff'], params: { unfold: 1, petals: 8, bloom: 1.19, curl: 1.95 }, speed: 0.8 },
    wildRose: { about: 'A quick five-petal opening with a shower of glints for a lucky find.',
      colors: ['#ff5579', '#912143', '#67caa4', '#fff0bc'], params: { unfold: 0.44, petals: 5, curl: 0.72, sparks: 31 }, speed: 1.29 },
  },
  build(fx) {
    const { radius, span, bevel, swing, bloom, unfold, petals, curl, sparks } = fx.p as
      Record<'radius' | 'span' | 'bevel' | 'swing' | 'bloom' | 'unfold' | 'petals' | 'curl' | 'sparks', number>;
    const phase = fx.rand.angle();
    const R = radius * Math.sqrt(fx.intensity);
    const D = fx.duration;
    const calm = fx.reduced;
    const scale = (u: number) => R * step(u, 0, 0.14) * (1 - step(u, 0.76, 0.21));
    const swingAt = (u: number) => step(u, 0.12, 0.24);
    const x = (u: number) => scale(u) * swingAt(u) * 0.67 * swing;
    const pos = (u: number): [number, number] => [x(u), -0.18 * scale(u)];
    const metal = (part: string) => fx.recoloured(part) ? 'accent' : 'gold';
    const velvet = (part: string) => fx.recoloured(part) ? 'primary' : 'bad';
    const sweep = (u: number) => phase + (calm ? 0 : 4.2 * u);
    const width = (u: number) => scale(u) * 0.89;
    const height = (u: number) => scale(u) * 1.13;
    const hinge = (u: number) => x(u) - width(u) * 0.91;
    const lid = (u: number) => 1 - (1 + swing) * swingAt(u);

    fx.shape(roseBail, { name: 'chain', dur: D, size: u => scale(u) * 0.71,
      pos: u => [x(u), scale(u) * 1.27], color: metal('chain'), color2: 'core', p: { span } });
    fx.shape(roseCase, { name: 'case', dur: D, size: [width, height], pos,
      color: metal('case'), color2: 'secondary', color3: 'core', p: { bevel, sweep } });
    fx.shape(roseCase, { name: 'lid', dur: D,
      size: [u => width(u) * Math.max(0.045, Math.abs(lid(u))), height],
      pos: u => [hinge(u) + width(u) * 0.91 * lid(u), -0.18 * scale(u)],
      color: metal('lid'), color2: 'secondary', color3: 'core', p: { lid: 1, bevel, sweep } });
    for (const sign of [-1, 1]) {
      fx.shape(disc, { name: 'case', dur: D, size: [u => scale(u) * 0.093, u => scale(u) * 0.18],
        pos: u => [hinge(u), scale(u) * (-0.18 + sign * 0.14)], color: metal('case'), color2: 'core',
        p: { radius: 0.91, hole: -0.1, bloom: 0 } });
    }

    // The outer guard petals peel first; each tighter whorl holds its curl a little longer.
    for (let i = 0; i < 4; i++) {
      const name = i < 2 ? 'petals' : 'bud';
      const open = (u: number) => step(u, 0.27 + i * 0.037, unfold / D * (1 - 0.08 * i));
      const spread = bloom * (1 - 0.239 * i) * fx.rand.range(0.97, 1.03);
      const angle = phase + i * 2.4 + fx.rand.range(-0.12, 0.12);
      fx.shape(roseWhorl, { name, dur: D, pos,
        size: u => scale(u) * step(u, 0.245, 0.12) * spread * (0.32 + 0.68 * open(u)),
        rot: u => angle + (calm ? 0 : 0.45 * (1 - open(u))),
        color: velvet(name), color2: 'core', color3: 'secondary',
        p: { petals: Math.max(3, Math.round(petals) - i), curl, open, phase: angle * 0.31,
          brightGround: fx.look.backdrop === 'light' ? 1 : 0 } });
    }
    fx.sprites({ name: 'glints', sprite: 'flare', at: 0.67 + 0.45 * unfold, emit: 0.46 * unfold,
      count: sparks * fx.intensity, life: [0.38, 0.72], from: { shape: 'ring', r: R * bloom * 0.82, at: [0.67 * swing * R, -0.18 * R] },
      size: [0.075 * R, 0.145 * R], speed: [0.52 * R, 1.25 * R], drag: 2, gravity: -0.31 * R,
      sizeOver: u => Math.sin(Math.PI * u), color: ['core', 'accent', 'primary'], glow: 0.68 });
    fx.sound('hit', { at: 0.3, pitch: 1.75, volume: 0.18 });
    fx.signal('bloom', 0.27 * D + unfold);
  },
});
