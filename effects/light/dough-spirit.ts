import { defineEffect, TAU } from '../../core/index.ts';
import { glow } from '../../shapes/basic.ts';
import { doughGlint, proofBowl, proofRays, risingDough, yeastWisp } from '../../shapes/dough-spirit.ts';

function smooth(t: number): number {
  const v = Math.max(0, Math.min(1, t));
  return v * v * (3 - 2 * v);
}

export default defineEffect({
  id: 'light.dough-spirit',
  title: 'Rising dough spirit',
  category: 'light',
  use: 'Place at the rim of a mixing bowl to show a glowing kitchen spirit swelling in step with proofing bread dough.',
  find: {
    en: ['glowing spirit grows with dough', 'rising dough spirit', 'bread proofing', 'yeast sprite', 'magical baking', 'sourdough fermentation', 'little ghost growing over a bowl'],
    zh: ['面团发酵时发光的精灵逐渐长大', '面团精灵', '面包发酵', '酵母精灵', '魔法烘焙', '醒面'],
  },
  events: ['pickup.powerup'],
  timing: 'once', duration: 3.2,
  extent: 2.18, extentMax: 2.85, center: [0, 0.74],
  kind: 'glow', objects: ['dough', 'bowl'], elemental: true,
  params: {
    radius: { default: 1.34, min: 1.08, max: 1.65, about: 'Half-width of the rolled bowl rim in units.' },
    rise: { default: 1.03, min: 0.62, max: 1.33, about: 'Height of the fully risen dough above the rim.' },
    spirit: { default: 0.95, min: 0.65, max: 1.17, about: 'Size of the fully grown spirit from cheek to cheek.' },
    proofTime: { default: 0.67, min: 0.43, max: 0.79, about: 'Fraction of the play before the dough reaches its full height.' },
    sway: { default: 0.13, min: 0.03, max: 0.29, about: 'Sideways reach of the floating spirit in units.' },
    count: { default: 7, min: 3, max: 12, about: 'Number of stars that wink on around the rising spirit.' },
    glintSize: { default: 0.15, min: 0.09, max: 0.22, about: 'Half-length of the largest star points in units.' },
    band: { default: 0.5, min: 0.1, max: 1, about: 'Width of the diamond stripe around the bowl.' },
  },
  variants: {
    honey: { about: 'Golden brioche rises quickly under a bright shower of sugar stars.',
      colors: ['#ffb435', '#ac4e26', '#ffe586', '#fffbe6'], params: { rise: 1.28, proofTime: 0.45, count: 12, glintSize: 0.2 } },
    starter: { about: 'A tiny mint spirit wakes slowly in a small crock of sourdough starter.',
      colors: ['#52e6c4', '#335285', '#ffc07a', '#ebfff4'], params: { radius: 1.09, spirit: 0.66, count: 3, rise: 0.68, proofTime: 0.77 } },
    moonBaker: { about: 'A large violet wisp leans from side to side over a low mound of dough.',
      colors: ['#be86ff', '#5943a5', '#72dffa', '#fff6ff'], params: { spirit: 1.16, sway: 0.28, rise: 0.71, band: 1 } },
  },
  build(fx) {
    const { radius, rise, spirit, proofTime, sway, count, glintSize, band } = fx.p as
      Record<'radius' | 'rise' | 'spirit' | 'proofTime' | 'sway' | 'count' | 'glintSize' | 'band', number>;
    const phase = fx.rand.angle();
    const calm = fx.reduced;
    const strength = Math.sqrt(fx.intensity);
    const proof = (u: number) => smooth((u - 0.055) / (proofTime - 0.055));
    // Collapse about the rim, so the dough never detaches from the bowl, even in stepped styles.
    const view = (u: number) => smooth(u / 0.095) * (1 - smooth((u - 0.81) / 0.16));
    const dome = (u: number) => view(u) * rise * (0.27 + 0.73 * proof(u));
    const body = (u: number) => view(u) * spirit * (0.32 + 0.68 * proof(u)) * smooth((u - 0.04) / 0.105);
    const center = (u: number): [number, number] => [
      sway * view(u) * Math.sin(phase + u * TAU * 1.38) * (calm ? 0.15 : 1),
      dome(u) + body(u) * (0.71 + (calm ? 0 : 0.055 * Math.sin(phase + u * TAU * 2.4))),
    ];
    if (fx.look.solid > 0) {
      fx.shape(proofRays, {
        name: 'aura', dur: 3.2, pos: center, size: u => body(u) * 1.34, color: 'primary', color2: 'core',
        p: { turn: u => (calm ? 0 : 0.08 * Math.sin(phase + TAU * u)) },
      });
    } else {
      fx.shape(glow, {
        name: 'aura', dur: 3.2, pos: center, size: u => body(u) * 1.58, color: 'primary',
        alpha: u => Math.min(1, (0.48 + 0.38 * proof(u)) * strength), glow: 0.85,
      });
    }
    fx.shape(risingDough, {
      name: 'dough', dur: 3.2, color: 'accent', color2: 'secondary', color3: 'core',
      pos: u => [0, dome(u) * 0.42], size: [u => radius * view(u) * (0.87 + 0.15 * proof(u)), u => dome(u) * 0.67],
      p: { proof, scatter: fx.rand.next() }, glow: 0.03,
    });
    fx.shape(proofBowl, {
      name: 'bowl', dur: 3.2, color: 'secondary', color2: 'primary', color3: 'accent',
      pos: u => [0, -0.36 * radius * view(u)], size: [u => radius * 1.09 * view(u), u => radius * 0.52 * view(u)],
      p: { band }, glow: 0,
    });
    fx.shape(yeastWisp, {
      name: 'spirit', dur: 3.2, pos: center, size: body, color: 'primary', color2: 'core', color3: 'secondary',
      p: { wave: u => phase + (calm ? 0 : u * TAU * 1.75), blink: u => 1.38 - (calm ? 0 : 1.15 * smooth(1 - Math.abs(u - 0.54) / 0.042)) },
      glow: 0.13,
    });
    // Each star is fixed to a spot beside the swelling silhouette rather than drifting off it in wind.
    const stars = Math.max(2, Math.round(count * fx.intensity));
    for (let i = 0; i < stars; i++) {
      const side = i % 2 === 0 ? 1 : -1;
      const angle = -0.45 + 1.24 * (i + fx.rand.next()) / stars;
      const reach = 1.04 + fx.rand.next() * 0.28;
      const at = 0.12 + 0.57 * ((i + fx.rand.next()) / stars);
      const span = Math.min(0.91 - at, 0.32 + 0.15 * fx.rand.next());
      const length = glintSize * (0.62 + 0.62 * fx.rand.next());
      fx.shape(doughGlint, {
        name: 'stars', at: at * 3.2, dur: span * 3.2,
        pos: t => {
          const u = at + t * span;
          const [x, y] = center(u);
          const r = reach * (0.3 + body(u) * 0.84);
          return [x + side * r * Math.cos(angle), y + r * Math.sin(angle)];
        },
        size: t => length * Math.sin(Math.PI * t) ** 2, color: 'core', color2: i % 3 ? 'accent' : 'primary', glow: 0.65,
      });
    }
    fx.sound('pop', { at: 0.32, volume: 0.33 });
    fx.sound('pop', { at: proofTime * 3.2, volume: 0.5 });
  },
});
