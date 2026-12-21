import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { toeWiggle, woolSock } from '../../shapes/wool-hole.ts';

type Key = 'size' | 'hole' | 'toeSize' | 'wiggle' | 'wags' | 'poke' | 'fray' | 'frays' | 'lint' | 'knit';

const TAU = Math.PI * 2;

function wiggle(fx: Fx<Key>, calm: boolean) {
  const p = fx.p;
  const k = Math.sqrt(fx.intensity);
  const S = p.size * k;
  const phase = fx.rand.angle();
  const sway = fx.rand.range(-0.07, 0.07);
  const wags = Math.max(1, Math.round(p.wags));
  const soft = calm ? 0.32 : 1;
  // The loop closes: every curve below is periodic over u in 0..1 with whole wag counts.
  const pull = (u: number) => soft * (Math.sin(TAU * wags * u + phase) + 0.25 * Math.sin(TAU * 2 * wags * u + phase * 1.7 + 0.9));
  const push = (u: number) => 0.5 - 0.5 * Math.cos(TAU * wags * u + phase + 0.5);
  const holeX = (u: number) => (0.04 + 0.05 * pull(u)) * S;
  const holeY = (u: number) => (0.10 + 0.03 * push(u)) * S;
  const R = p.hole * S;
  const grow = 0.85 + 0.75 * p.poke;
  const toeHalf = (p.toeSize * R * grow) / 0.78;
  const toeZ = (u: number) => 0.06 + p.poke * (0.80 + 0.20 * Math.cos(TAU * wags * u + phase + 0.6));
  const nailZ = (u: number) => toeZ(u) + 0.045 * S;
  const toeX = (u: number) => holeX(u) + pull(u) * S * 0.05;
  const toeY = (u: number) => holeY(u) + (push(u) - 0.5) * S * 0.05;
  const rot = (u: number) => (p.wiggle + sway) * pull(u);
  const span = 1.25;
  const rim = { hole: p.hole, pull, push, fray: p.fray, frays: p.frays, knit: p.knit, phase };

  // The wool sock stands upright in space: dark lining behind the opening, knitted front on the plane, and
  // the frayed rim just in front of it.
  fx.shape(woolSock, {
    name: 'sock', size: S, pos: [0, 0, -0.28], facing: 'upright',
    color: 'secondary', color2: 'primary', color3: 'accent', glow: 0, p: { ...rim, panel: 1, span: 1 },
  });
  fx.shape(woolSock, {
    name: 'sock', size: S, pos: [0, 0, 0], facing: 'upright',
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0, p: { ...rim, panel: 0, span: 1 },
  });
  fx.shape(woolSock, {
    name: 'frays', size: S * span, pos: [0, 0, 0.045], facing: 'upright',
    color: 'accent', color2: 'core', color3: 'secondary', glow: 0.25, p: { ...rim, panel: 2, span },
  });

  // Longer loose fibres arch out of the torn rim in space, leaning with the toe's swing.
  const flat = fx.look.solid > 0;
  const close = {
    size: flat ? keys([0, 1], [0.25, 0.7], [0.42, 0], [1, 0]) : keys([0, 1], [0.3, 0.8], [0.7, 0], [1, 0]),
    alpha: flat ? keys([0, 1], [0.3, 1], [0.42, 0], [1, 0]) : keys([0, 1], [0.25, 0.9], [0.7, 0], [1, 0]),
  };
  const nRib = Math.max(2, Math.round(p.frays * 0.55));
  for (let i = 0; i < nRib; i++) {
    const a0 = fx.rand.angle();
    const rBase = R * (1.03 + 0.07 * fx.rand.next()) + 0.02;
    const len = R * p.fray * (0.45 + 0.65 * fx.rand.next()) * (calm ? 0.75 : 1);
    const curl = (fx.rand.next() - 0.5) * 1.5;
    const rise = 0.05 + 0.24 * fx.rand.next();
    const wd = R * (0.055 + 0.04 * fx.rand.next());
    fx.ribbon({
      name: 'frays', segments: 7, close, taper: s => Math.sin(Math.PI * s) ** 0.7,
      width: wd, glow: 0.4, color: i % 2 ? ['secondary', 'accent', 'core'] : ['primary', 'accent', 'core'],
      path: (s, u) => {
        const pu = pull(u);
        const a = a0 + curl * s + pu * 0.20 * s * s;
        const rad = rBase + len * s;
        return [holeX(u) + Math.cos(a) * rad, holeY(u) + Math.sin(a) * rad, 0.045 + rise * s * s + pu * 0.06 * s * s];
      },
    });
  }

  // The toe pokes out in front of the wool: body and nail on two parallel upright planes so it has thickness.
  fx.shape(toeWiggle, {
    name: 'toe', size: toeHalf, facing: 'upright', pos: u => [toeX(u), toeY(u), toeZ(u)], rot,
    color: 'accent', color2: 'secondary', color3: 'core', glow: 0.08, p: { panel: 0, swing: pull, phase },
  });
  fx.shape(toeWiggle, {
    name: 'toe', size: toeHalf, facing: 'upright', pos: u => [toeX(u), toeY(u), nailZ(u)], rot,
    color: 'core', color2: 'accent', color3: 'primary', glow: 0.12, p: { panel: 1, swing: pull, phase },
  });

  // Loose lint drifts off the torn wool through the volume around the opening.
  fx.field({
    name: 'fuzz', sprite: 'mote', rate: p.lint * fx.intensity * (calm ? 0.55 : 1), life: [0.5, 1],
    from3d: { shape: 'box', at: [0.04 * S, 0.12 * S, 0.16], w: 1.30 * S, h: 1.10 * S, d: 0.42 * S },
    speed: [0.03, 0.16], gravity: 0.28, drag: 0.8,
    size: [0.055 * k, 0.105 * k], sizeOver: u => 0.8 + 0.2 * Math.sin(Math.PI * u),
    color: ['core', 'accent', 'primary'], alphaOver: fade(0.15, 0.45), glow: 0.5,
    flow: { strength: 0.09, scale: 0.45, z: 0.07, scroll: 1.1 },
  });

  fx.sound('whoosh', { volume: 0.09, pitch: 0.72, loop: true });
}

export default defineEffect({
  id: 'ambient.toe-wiggle-wool-hole',
  title: 'Toe through a wool hole',
  category: 'ambient',
  use: 'Place over a socked foot when a toe pokes through a frayed hole in the wool and wiggles.',
  find: {
    en: ['toe poking through a sock hole', 'wiggling toe in torn wool', 'sock hole toe wiggle', 'frayed knit opening with toe'],
    zh: ['脚趾从羊毛破洞钻出', '袜子破洞里的脚趾', '脚趾在毛线洞中扭动', '毛线袜破洞'],
  },
  events: ['debuff.sleep'],
  timing: 'loop', duration: 2, release: 0.45, attack: 0.18,
  extent: 1.8, extentMax: 2.55,
  kind: 'deform', objects: ['sock', 'toe'],
  params: {
    size: { default: 1.7, min: 1.3, max: 2.05, about: 'Half-span of the wool sock in units; the whole scene scales with it.' },
    hole: { default: 0.42, min: 0.26, max: 0.46, about: 'Radius of the torn opening relative to the sock half-span.' },
    toeSize: { default: 1.06, min: 0.96, max: 1.36, about: 'Width of the poking toe relative to the hole radius.' },
    wiggle: { default: 0.4, min: 0.12, max: 0.62, about: 'How far the toe swings side to side each wag, in radians.' },
    wags: { default: 2, min: 1, max: 4, about: 'Wags per loop round; rounded to a whole number.' },
    poke: { default: 0.3, min: 0.12, max: 0.44, about: 'How far the toe pushes out of the hole toward the viewer, in units.' },
    fray: { default: 0.5, min: 0.22, max: 0.68, about: 'Length of the frayed wool fibres around the opening.' },
    frays: { default: 12, min: 6, max: 20, about: 'Number of frayed wool fibres around the rim.' },
    lint: { default: 30, min: 8, max: 46, about: 'Loose lint motes drifting off the wool per second.' },
    knit: { default: 8, min: 5, max: 12, about: 'Number of knit stitches across the sock.' },
  },
  variants: {
    bigWag: {
      about: 'A long toe flops far side to side through a wide torn opening, warm coral wool.',
      colors: ['#f5dcc0', '#8a5a3d', '#e8613c', '#fff4e2'], speed: 0.9,
      params: { hole: 0.45, toeSize: 1.34, wiggle: 0.58, wags: 1, poke: 0.4, fray: 0.62 },
    },
    tinyPeek: {
      about: 'A small shy toe peeks through a tight hole and makes quick little wiggles, in mint green.',
      colors: ['#bfe8d8', '#2f6f63', '#ffcf6e', '#f4fff8'], speed: 1.25,
      params: { size: 1.55, hole: 0.3, toeSize: 1.02, wiggle: 0.46, wags: 4, poke: 0.2, fray: 0.34, frays: 8, lint: 14, knit: 11 },
    },
    shaggy: {
      about: 'A shaggy lavender knit sheds a long ragged fringe and a cloud of loose lint around the toe.',
      colors: ['#d9c9f2', '#5a447f', '#ffb3d9', '#fbf4ff'],
      params: { size: 1.85, hole: 0.43, toeSize: 1.14, wiggle: 0.28, wags: 1, fray: 0.68, frays: 20, lint: 46, knit: 5 },
    },
    sleepy: {
      about: 'A slow sleepy sock with one gentle lazy wag and a shallow poke, in deep plum wool.',
      colors: ['#c9b6a4', '#4e3d52', '#ff9f7a', '#fff2e0'], speed: 0.72,
      params: { wiggle: 0.2, wags: 1, poke: 0.16, fray: 0.4, lint: 12, toeSize: 1.03 },
    },
  },
  build: fx => wiggle(fx, false),
  reduced: fx => wiggle(fx, true),
});
