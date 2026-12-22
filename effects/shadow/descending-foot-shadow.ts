import { defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { footShadow, woodSteps } from '../../shapes/descending-foot-shadow.ts';

type Params = 'treads' | 'tread' | 'spread' | 'grain' | 'foot' | 'leg' | 'lift' | 'descent' | 'dust';

const Y_TOP = 0.7;
const Y_BOT = -0.78;
const Y_SPAN = Y_TOP - Y_BOT;
const DURATION = 3.2;

// The shadow rests on a tread, swings to the next one, lands, and holds there for a beat.
function stepPath(fx: Fx<Params>, calm: boolean) {
  const { treads, descent } = fx.p;
  const n = Math.max(2, Math.round(treads));
  const down = Math.min(Math.max(1, Math.round(descent)), n - 1);
  const start = 0.075;
  const gap = 0.19;
  const swing = 0.13;
  const end = start + (down - 1) * gap + swing;
  const at = (u: number): number => {
    if (calm) {
      const k = Math.min(1, Math.max(0, (u - start) / (end - start)));
      return down * k * k * (3 - 2 * k);
    }
    let d = 0;
    for (let s = 1; s <= down; s++) {
      const f = Math.min(1, Math.max(0, (u - start - (s - 1) * gap) / swing));
      d = Math.max(d, s - 1 + f * f * (3 - 2 * f));
    }
    return d;
  };
  const landings: number[] = [];
  for (let s = 1; s <= down; s++) landings.push(start + (s - 1) * gap + swing);
  return { n, down, at, landings };
}

function descend(fx: Fx<Params>, calm: boolean) {
  const { treads, tread, spread, grain, foot, leg, lift, dust } = fx.p;
  const { n, at, landings } = stepPath(fx, calm);
  const dur = DURATION;
  const open = keys([0, 0], [0.055, 0.84], [0.10, 1], [0.84, 1], [0.925, 0.58], [0.985, 0], [1, 0]);
  const span = (u: number) => 3 * open(u);
  const band = Y_SPAN / n;
  const tH = band * tread;

  fx.shape(woodSteps, {
    name: 'steps', dur, size: span, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: { treads: n, tread, spread, grain },
  });
  fx.shape(footShadow, {
    name: 'shadow', dur, size: span,
    color: fx.recoloured('shadow') ? 'secondary' : 'dark',
    color2: fx.recoloured('shadow') ? 'accent' : 'dark',
    color3: fx.recoloured('shadow') ? 'core' : 'secondary',
    glow: 0,
    p: { treads: n, tread, spread, foot, leg, lift: calm ? 0 : lift, descend: (u) => at(u) },
  });

  const count = Math.round(dust * fx.intensity);
  for (let s = 0; s < landings.length; s++) {
    const uLand = landings[s] as number;
    const y = Y_TOP - (s + 1) * band - tH * 0.7;
    fx.sprites({
      name: 'motes', sprite: 'mote', count, emit: 0.1, at: uLand * dur, dur: 0.6,
      from: { shape: 'disc', r: 0.26, at: [0, y * 3] }, dir: Math.PI / 2, spread: 1.7,
      speed: [0.4, 1.3], gravity: 2.6, drag: 2.1,
      life: [0.35, 0.6], size: [0.075, 0.14], sizeOver: (v) => 1 - 0.55 * v, alphaOver: (v) => Math.min(1, v * 12) * (1 - v),
      color: ['core', 'accent', 'primary'], glow: 0.45,
    });
    fx.sound('step', { at: uLand * dur, volume: 0.42 - 0.04 * s, pitch: 1.12 - 0.05 * s });
  }
}

export default defineEffect({
  id: 'shadow.descending-foot-shadow',
  title: 'Foot shadow descending wooden steps',
  category: 'shadow',
  use: 'Place over a wooden staircase to show a hidden figure going down it by the boot shadow that steps from tread to tread.',
  find: {
    en: ['foot shadow descending wooden steps', 'boot shadow on stairs', 'shadow walking down wooden steps', 'sneaking feet on a wooden staircase', 'creaking steps shadow'],
    zh: ['脚影走下木楼梯', '木台阶上的脚影', '下楼脚步的影子', '潜行木楼梯'],
  },
  events: ['footstep'],
  timing: 'once',
  duration: DURATION,
  extent: 3,
  kind: 'shadow',
  objects: ['steps'],
  params: {
    treads: { default: 5, min: 4, max: 7, about: 'Number of wooden treads in the flight.' },
    tread: { default: 0.32, min: 0.2, max: 0.44, about: 'Share of each step that shows the top tread board.' },
    spread: { default: 0.26, min: 0.04, max: 0.4, about: 'How much wider the bottom step looks than the top.' },
    grain: { default: 0.65, min: 0, max: 1, about: 'Strength of the wood grain and board seams; 0 for smooth plain boards.' },
    foot: { default: 1, min: 0.7, max: 1.3, about: 'Size of the boot and leg shadow.' },
    leg: { default: 1, min: 0.6, max: 1.5, about: 'How far the leg shadow trails up the steps behind the boot.' },
    lift: { default: 0.085, min: 0, max: 0.16, about: 'How high the shadow swings between treads; 0 for a flat slide.' },
    descent: { default: 3, min: 1, max: 4, about: 'How many treads the shadow steps down during the play.' },
    dust: { default: 5, min: 0, max: 12, about: 'Dust motes kicked up at each footfall; 0 for none.' },
  },
  variants: {
    heavy: {
      about: 'A broad, heavy boot thuds down steep dark stairs in thick dust.',
      colors: ['#c98a4b', '#4a2c1c', '#ffd38a', '#fff1d6'],
      speed: 0.85,
      params: { tread: 0.38, foot: 1.3, leg: 1.35, lift: 0.04, dust: 10, grain: 0.9 },
    },
    moonlit: {
      about: 'A pale, long moonlit shadow drifts down narrow blue stairs with almost no dust.',
      colors: ['#8fb2dd', '#1e2c52', '#dfe9ff', '#f6f8ff'],
      params: { treads: 6, spread: 0.12, foot: 0.85, leg: 1.45, lift: 0.11, dust: 2, grain: 0.35 },
    },
    creak: {
      about: 'A small quick shadow hops down steep narrow steps with heavy grain and few motes.',
      speed: 1.3,
      params: { treads: 7, tread: 0.22, spread: 0.06, foot: 0.75, leg: 0.7, lift: 0.13, dust: 1, grain: 1 },
    },
    roofCreep: {
      about: 'A dark, long stepped shadow creeps slowly down a wide slope of smooth slate courses.',
      colors: ['#8d99a6', '#252c35', '#cfd8e2', '#eef2f7'],
      speed: 0.5,
      params: { treads: 7, tread: 0.2, spread: 0.4, grain: 0, foot: 1.1, leg: 1.5, lift: 0, descent: 4, dust: 0 },
    },
  },
  build(fx) { descend(fx, false); },
  reduced(fx) { descend(fx, true); },
});
