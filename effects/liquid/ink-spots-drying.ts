import { clamp01, defineEffect, ease } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { inkBead, inkPool, inkSheen } from '../../shapes/ink-spot.ts';

type Param = 'count' | 'spread' | 'size' | 'dryTime' | 'gloss' | 'wobble' | 'beads' | 'beadSize';
const duration = 3.6;
/** Shape quad half-size per unit of drawn spot radius: the contour sits near 0.76 and wobbles a little past it. */
const QUAD = 1.3;
const BEAD = 1.34;
/** A bead's drawn radius as a share of its host spot's radius, times beadSize. */
const BEAD_SCALE = 0.36;

function paint(fx: Fx<Param>, calm: boolean) {
  const { count, spread, size, dryTime, gloss, wobble, beads, beadSize } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const n = Math.max(2, Math.min(5, Math.round(count * k)));
  const R = size * k;
  const ring = Math.max(spread, (1.24 * R) / Math.sin(Math.PI / n));
  const seedAngle = fx.rand.range(0, Math.PI * 2);
  const leave = (u: number) => 1 - ease.smooth(clamp01((u - 0.88) / 0.11));
  const wobbleAmt = calm ? wobble * 0.8 : wobble;

  const spots: { x: number; y: number; r: number; appear: number; begin: number; span: number }[] = [];
  for (let i = 0; i < n; i++) {
    const angle = seedAngle + (i / n) * Math.PI * 2 + fx.rand.range(-0.08, 0.08);
    const dist = ring * fx.rand.range(0.96, 1.04);
    const r = R * fx.rand.range(0.8, 1.05);
    const appear = 0.012 + i * 0.045 + fx.rand.range(0, 0.03);
    const begin = fx.rand.range(0.1, 0.26);
    const span = Math.min(dryTime * fx.rand.range(0.84, 1), 0.9 - begin);
    spots.push({ x: Math.cos(angle) * dist, y: Math.sin(angle) * dist, r, appear, begin, span });
  }

  const spotTint = fx.recoloured('spots') ? 1 : 0;
  const beadTint = fx.recoloured('beads') ? 1 : 0;
  for (const s of spots) {
    const quad = s.r * QUAD;
    const grow = (u: number) => quad * ease.outCubic(clamp01((u - s.appear) / 0.07)) * leave(u);
    const dry = (u: number) => ease.smooth(clamp01((u - s.begin) / s.span));
    const wetSpan = Math.min(s.span * 1.12, 0.92 - s.begin);
    const wet = (u: number) => 1 - ease.smooth(clamp01((u - s.begin) / wetSpan));
    fx.shape(inkPool, {
      name: 'spots', space: 'ground', dur: duration, pos: [s.x, s.y], size: grow,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { wobble: wobbleAmt, dry, ring: 1, tint: spotTint },
    });
    fx.shape(inkSheen, {
      name: 'sheen', space: 'ground', dur: duration, pos: [s.x, s.y], size: grow,
      color: 'accent', color2: 'core', color3: 'primary', glow: 0,
      p: { wobble: wobbleAmt, wet, gloss },
    });
  }

  // Small satellite droplets sit pinned beside the pools and lose their glint on their own clock.
  const nb = Math.round(beads * k);
  for (let i = 0; i < nb; i++) {
    const host = spots[i % n]!;
    const angle = fx.rand.range(0, Math.PI * 2);
    const dist = host.r * fx.rand.range(1.08, 1.26);
    const bx = host.x + Math.cos(angle) * dist;
    const by = host.y + Math.sin(angle) * dist;
    const br = host.r * beadSize * BEAD_SCALE * fx.rand.range(0.82, 1.14);
    const appear = host.appear + fx.rand.range(0.015, 0.05);
    const begin = fx.rand.range(0.14, 0.36);
    const span = Math.min(dryTime * fx.rand.range(0.8, 1), 0.88 - begin);
    const grow = (u: number) => br * BEAD * ease.outCubic(clamp01((u - appear) / 0.07)) * leave(u);
    const dry = (u: number) => ease.smooth(clamp01((u - begin) / span));
    fx.shape(inkBead, {
      name: 'beads', space: 'ground', dur: duration, pos: [bx, by], size: grow,
      color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
      p: { wobble: wobbleAmt * 0.7, dry, gloss, ring: 1, tint: beadTint },
    });
  }

  fx.sound('drip', { volume: 0.26, pitch: 1.12 });
  fx.sound('hiss', { at: duration * 0.42, volume: 0.07, pitch: 1.5 });
}

export default defineEffect({
  id: 'liquid.ink-spots-drying',
  title: 'Round ink spots drying slowly',
  category: 'liquid',
  use: 'Play on a floor or tabletop where several separate drops of ink have settled into round spots whose wet shine slowly dries to matte stains.',
  find: {
    en: ['round ink spots drying', 'ink spots losing gloss', 'wet ink drops turning matte', 'separate ink stains drying', 'ink pools drying out'],
    zh: ['圆形墨点慢慢变干', '墨渍失去光泽', '墨滴渐渐干涸', '墨点变哑光', '桌面上的墨点'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration,
  extent: 1.38,
  extentMax: 1.78,
  kind: 'liquid',
  objects: [],
  params: {
    count: { default: 4, min: 2, max: 5, about: 'Number of separate round ink spots.' },
    spread: { default: 0.8, min: 0.62, max: 0.98, about: 'Radius of the patch the spots are laid out over.' },
    size: { default: 0.34, min: 0.22, max: 0.44, about: 'Radius of the largest ink spot.' },
    dryTime: { default: 0.7, min: 0.42, max: 0.84, about: 'Share of the play over which the wet sheen dries away.' },
    gloss: { default: 1, min: 0.4, max: 1.6, about: 'Size and breadth of the wet reflections on each spot.' },
    wobble: { default: 0.35, min: 0, max: 1, about: 'How uneven the round edge is; 0 is a perfect circle.' },
    beads: { default: 4, min: 0, max: 6, about: 'Small satellite ink droplets around the spots; 0 for none.' },
    beadSize: { default: 0.42, min: 0.22, max: 0.62, about: 'Size of the satellite droplets relative to their spot.' },
  },
  variants: {
    slowPools: {
      about: 'Three broad glossy pools hold their wet shine for most of the play before turning to ringed stains.',
      params: { count: 3, size: 0.4, spread: 0.84, dryTime: 0.84, gloss: 1.4, beads: 3, beadSize: 0.36 },
      speed: 0.78,
    },
    manySpecks: {
      about: 'A scatter of small round spots and droplets dries quickly across a wider patch.',
      params: { count: 5, size: 0.24, spread: 0.94, dryTime: 0.52, gloss: 0.9, beads: 6, beadSize: 0.5 },
      speed: 1.18,
    },
    rubyInk: {
      about: 'Crimson seal ink leaves soft red spots whose reflections glow pink before they dry.',
      colors: ['#b4142f', '#4a0a22', '#ff7188', '#ffe7ec'],
      params: { gloss: 1.3, wobble: 0.2, count: 4, size: 0.37, dryTime: 0.76 },
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
