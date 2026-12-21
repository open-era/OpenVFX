import { clamp01, defineEffect, ease, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { glueBead, glueFilm } from '../../shapes/wet-glue-film.ts';

type Param = 'radius' | 'depth' | 'lobes' | 'gloss' | 'dryTime' | 'bubbles' | 'bubbleSize' | 'vapour' | 'beads';
const duration = 2.4;
const UP = Math.PI / 2;
// The film shader's puddle edge sits at 0.80 of its quad, so the quad is that much wider than the patch radius.
const QUAD = 1 / 0.80;

function paint(fx: Fx<Param>, calm: boolean) {
  const { radius, depth, lobes, gloss, dryTime, bubbles, bubbleSize, vapour, beads } = fx.p;
  const k = Math.sqrt(fx.intensity);
  const R = radius * k;
  const grain = fx.rand.range(0, 9);
  const drift = fx.rand.range(-0.14, 0.14);
  const soft = fx.look.edge > 0.2;
  const inked = fx.look.outline > 0.05;
  const flat = fx.look.solid > 0 ? 1 : 0;
  const dry = (u: number) => ease.inOut(clamp01(u / dryTime));
  // The film holds its body while it clears, then eases out completely over the last stretch so no ghost remains.
  const filmAlpha = (u: number) => (u <= 0.74 ? 1 : 1 - ease.in(clamp01((u - 0.74) / 0.22)));
  // The sheen's shader reaches zero by dryTime; this curve closes its layer after that, so it ends empty everywhere.
  const sheenEnd = Math.min(0.97, dryTime + 0.14);
  const sheenAlpha = (u: number) => (u <= dryTime ? 1 : 1 - ease.in(clamp01((u - dryTime) / (sheenEnd - dryTime))));
  const sweep = (u: number) => {
    const t = ease.inOut(clamp01(u / dryTime));
    return calm ? -0.16 + drift * 0.5 : -1.05 + 2.1 * t;
  };
  const quadW = R * QUAD;
  const quadH = quadW * depth;

  // 1. The puddle of wet glue lying on the floor: milky and thick at first, then drying glassy clear.
  fx.shape(glueFilm, {
    name: 'film', space: 'ground', dur: duration, size: [quadW, quadH],
    color: 'primary', color2: 'secondary', color3: 'accent', alpha: filmAlpha,
    p: { mode: 0, clear: dry, lobes, grain, gloss, sweep, edge: 0.80, cloud: 1, flat },
    glow: soft ? 0.2 : 0.04,
  });

  // 2. The wet sheen: glossy reflection bands and cloud glints sliding across while the glue is still wet.
  fx.shape(glueFilm, {
    name: 'sheen', space: 'ground', dur: duration, size: [quadW, quadH],
    color: 'core', color2: 'primary', color3: 'accent', alpha: sheenAlpha,
    p: { mode: 1, clear: dry, lobes, grain, gloss, sweep, edge: 0.80, cloud: 1, flat },
    glow: soft ? 0.55 : 0.12,
  });

  // 3. Thick beads of glue sitting in and around the patch, each sinking away on its own clock as the film clears.
  const beadCount = Math.round(beads * fx.intensity);
  for (let i = 0; i < beadCount; i += 1) {
    const angle = i * 2.4 + grain;
    const dist = fx.rand.range(0.18, 0.74);
    const x = dist * R * Math.cos(angle);
    const y = dist * R * depth * Math.sin(angle);
    const half = R * 0.095 * fx.rand.range(0.68, 1.18);
    const delay = 0.16 + dist * 0.44;
    const shrink = (u: number) => {
      const t = clamp01(u / dryTime);
      return 1 - ease.inOut(clamp01((t - delay) / 0.34));
    };
    fx.shape(glueBead, {
      name: 'beads', space: 'ground', pos: [x, y], dur: duration,
      size: [u => half * shrink(u), u => half * 0.78 * shrink(u)],
      color: 'secondary', color2: 'primary', color3: 'core',
      p: { clear: dry }, glow: soft ? 0.25 : 0.04,
    });
  }

  // 4. Trapped air bubbles in a thin slab of glue on the floor: they swell and pop as the film clears.
  const bubbleCount = Math.round(bubbles * 12 * fx.intensity);
  if (bubbleCount > 0) {
    fx.field({
      name: 'bubbles', space: 'ground', sprite: inked ? 'disc' : 'ring', count: bubbleCount,
      from3d: { shape: 'box', w: R * 1.5, h: R * depth * 1.4, d: 0.06, at: [0, 0, 0.025] },
      emit: Math.min(dryTime * duration * 0.45, 0.95), life: [0.55, 1.15], speed: 0,
      size: [0.045 * bubbleSize * k, 0.095 * bubbleSize * k],
      sizeOver: keys([0, 0.62], [0.2, 0.94], [0.62, 1.0], [0.86, 1.1], [0.96, 0.42], [1, 0]),
      alphaOver: fade(0.06, 0.18),
      color: ['core', 'primary', 'primary'], glow: soft ? 0.75 : 0.12,
    });
  }

  // 5. Fumes of solvent lifting off the wet film as it dries, rising on buoyant negative gravity.
  const vapourCount = Math.round(vapour * 6 * fx.intensity);
  if (vapourCount > 0) {
    const rise = calm ? 0.6 : 1;
    fx.field({
      name: 'vapour', sprite: 'mote', count: vapourCount,
      from3d: { shape: 'sphere', r: R * 0.32, at: [0, 0, 0.02] },
      emit: Math.min(dryTime * duration * 0.5, 0.98), life: [0.6, 1.05],
      dir: UP, spread: 1.35, speed: [0.45 * rise, 0.95 * rise], gravity: -1.6 * rise, drag: 0.45,
      flow: { strength: 0.10, scale: 0.75, scroll: 0.7, z: 0.06 },
      size: [0.05 * k, 0.11 * k],
      sizeOver: keys([0, 0.5], [0.3, 0.92], [0.72, 1.08], [0.94, 0.55], [1, 0]),
      alphaOver: fade(0.1, 0.35),
      color: ['core', 'primary', 'accent'], glow: soft ? 0.55 : 0.05,
    });
  }

  fx.sound('sweep', { volume: 0.21, pitch: 1.22 });
  fx.sound('pop', { at: duration * dryTime * 0.58, volume: 0.13, pitch: 1.5 });
}

export default defineEffect({
  id: 'liquid.wet-glue-fades-clear',
  title: 'Wet glue drying clear',
  category: 'liquid',
  use: 'Place on a floor or tabletop where a patch of wet glue lies: its milky surface shows a wet sheen and trapped bubbles, then dries glassy clear while fumes lift off.',
  find: {
    en: ['wet glue', 'glue drying clear', 'wet glue sheen fades clear', 'milky glue drying transparent', 'adhesive film drying clear', 'glue patch turning glassy'],
    zh: ['湿胶变干变透明', '胶水光泽消退', '湿胶膜变清', '胶水晾干透明', '胶水变透明'],
  },
  events: ['water.splash'],
  timing: 'once',
  duration,
  extent: 2.3,
  extentMax: 3.05,
  kind: 'creep',
  objects: [],
  params: {
    radius: { default: 1.8, min: 1.1, max: 2.4, about: 'Half-width of the wet glue patch in units.' },
    depth: { default: 0.72, min: 0.46, max: 1, about: 'Depth of the patch relative to its width.' },
    lobes: { default: 2.4, min: 1.1, max: 3.2, about: 'Waviness of the lobes along the puddle edge.' },
    gloss: { default: 1, min: 0.45, max: 1.85, about: 'Width of the wet sheen reflection bands.' },
    dryTime: { default: 0.72, min: 0.5, max: 0.9, about: 'Fraction of the play by which the glue has dried glassy clear.' },
    bubbles: { default: 9, min: 0, max: 20, about: 'Bubbles trapped in the glue patch; 0 for none.' },
    bubbleSize: { default: 1, min: 0.5, max: 1.7, about: 'Size multiplier for the trapped bubbles.' },
    vapour: { default: 10, min: 0, max: 22, about: 'Fumes lifting off the glue as it dries; 0 for none.' },
    beads: { default: 6, min: 0, max: 12, about: 'Thick beads of glue in the patch that sink away as it clears; 0 for none.' },
  },
  variants: {
    quickBlob: {
      about: 'A small thick blob of glue that clears glassy well under a second with a burst of bubbles.',
      colors: ['#c9f2ff', '#356f8a', '#ffffff', '#eaffff'],
      params: { radius: 1.35, depth: 0.82, dryTime: 0.5, bubbles: 16, gloss: 1.35, lobes: 3.0, vapour: 6, beads: 7 },
      speed: 1.25,
    },
    honeySlow: {
      about: 'A wide amber pool of thick glue that dries slowly, keeping a deep honey sheen and a few big bubbles.',
      colors: ['#f0b45a', '#6e3b14', '#fff0c2', '#fffbe9'],
      params: { radius: 2.25, depth: 0.88, lobes: 1.6, gloss: 1.55, dryTime: 0.9, bubbles: 6, bubbleSize: 1.35, vapour: 6, beads: 9 },
      speed: 0.8,
    },
    clearThinFilm: {
      about: 'A thin watery film of glue that clears quickly into a bright glassy sheen with little milkiness.',
      colors: ['#d6fff4', '#2c6b62', '#ffffff', '#f0fffb'],
      params: { radius: 1.7, depth: 0.55, lobes: 2.0, gloss: 1.8, dryTime: 0.55, bubbles: 3, bubbleSize: 0.7, vapour: 16, beads: 4 },
      speed: 1.1,
    },
  },
  build(fx) { paint(fx, false); },
  reduced(fx) { paint(fx, true); },
});
