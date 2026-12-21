import { clamp01, defineEffect, ease, fade } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { frostFern } from '../../shapes/icy-breath-fern.ts';

type Params = 'reach' | 'fronds' | 'spread' | 'curl' | 'feather' | 'unfurl' | 'breath' | 'drift' | 'sparkle';

const DURATION = 2.4;
// Every frond layer finishes (melting back to nothing) a moment before the end of the effect.
const FROND_END = DURATION - 0.18;
const MELT_TIME = 0.3;

/** Shared builder for the normal and calm reduced-motion versions. */
function make(fx: Fx<Params>, calm: boolean): void {
  const { reach, fronds, spread, curl, feather, unfurl, breath, drift, sparkle } = fx.p;
  const flat = fx.look.solid > 0;
  const solid = flat ? 1 : 0;
  const softGlow = (g: number): number => (flat ? 0 : g);
  const k = Math.sqrt(fx.intensity);
  const frondLen = reach * k;
  const count = Math.max(1, Math.round(fronds * Math.min(1.6, fx.intensity)));
  const pairs = 6;

  // ---- 1. The icy exhale: a soft cold mist bursting forward from the mouth, behind the fronds it feeds.
  const flatScale = flat ? 0.58 : 1;
  fx.sprites({
    name: 'breath', at: 0.04, emit: 0.46, sprite: 'puff',
    count: Math.max(1, Math.round(breath * fx.intensity * (flat ? 0.65 : 1))),
    from: { shape: 'disc', r: 0.08 }, dir: 0, spread: 0.48,
    life: [0.5, 0.95], speed: [drift * (calm ? 0.55 : 0.8), drift * (calm ? 0.95 : 1.35)], drag: 0.9,
    gravity: calm ? 0.16 : 0.3,
    size: [0.12 * flatScale, 0.25 * flatScale], sizeOver: (u) => 0.6 + 0.75 * ease.out(u) * (1 - 0.2 * u),
    rot: [0, 6.2831853], spin: calm ? 0 : [-0.6, 0.6],
    alphaOver: fade(0.08, 0.55), color: ['core', 'accent', 'secondary'], glow: softGlow(0.4),
  });

  // ---- 2. Frost fern fronds fan out from the breath at the origin and unfurl one after another.
  for (let i = 0; i < count; i += 1) {
    const side = count === 1 ? 0 : (2 * i) / (count - 1) - 1;
    const r1 = fx.rand.next();
    const r2 = fx.rand.next();
    const r3 = fx.rand.next();
    const ang = side * spread + (r1 - 0.5) * 0.18;
    const len = frondLen * (1 - 0.34 * Math.abs(side)) * (0.84 + 0.24 * r2);
    const half = len / 1.72;
    const at = 0.14 + Math.abs(side) * 0.24 * (0.5 + 0.7 * r3) + 0.05 * r3;
    const end = FROND_END - 0.14 * r3;
    const dur = Math.max(0.5, end - at);
    const rootX = 0.06 + 0.12 * (1 - Math.abs(side));
    const rootY = side * 0.13;
    const bend = (side === 0 ? 0.4 : side) * curl;
    const px = rootX + Math.cos(ang) * 0.86 * half;
    const py = rootY + Math.sin(ang) * 0.86 * half;
    const growTime = Math.max(0.05, unfurl * (0.85 + 0.25 * Math.abs(side)) * (calm ? 1 : 1));
    const grow = (u: number): number => {
      const t = at + u * dur;
      const up = ease.out(clamp01((t - at) / growTime));
      const down = 1 - ease.inOut(clamp01((t - (end - MELT_TIME)) / MELT_TIME));
      return Math.min(up, down);
    };
    fx.shape(frostFern, {
      name: 'frond', at, dur, pos: [px, py], rot: ang, size: half,
      color: 'primary', color2: 'secondary', color3: 'accent',
      p: {
        grow,
        bend,
        pairs,
        feather: feather * (0.92 + 0.16 * r3),
        girth: 0.95 + 0.2 * r1,
        phase: r2,
        solid,
      },
    });
  }

  // ---- 3. Ice glints twinkling around the growing fronds and drifting out with the breath.
  fx.sprites({
    name: 'glint', at: 0.22, emit: 0.7, sprite: 'mote', count: Math.max(1, Math.round(sparkle * fx.intensity)),
    from: { shape: 'disc', r: Math.max(0.3, frondLen * 0.28) }, dir: 0, spread: 2.6,
    life: [0.5, 1.15], speed: [0.25, 1.0], gravity: calm ? 0.1 : 0.26, drag: 1.4,
    size: [0.04, 0.085], sizeOver: (u) => 0.5 + 0.5 * Math.sin(Math.PI * u),
    alphaOver: fade(0.12, 0.55), color: ['core', 'primary', 'accent'], glow: softGlow(0.95),
  });

  fx.sound('hiss', { volume: 0.55, pitch: 1.15 });
  fx.sound('sparkle', { at: 0.32, volume: 0.45, pitch: 1.2 });
  if (!calm) fx.feel({ shake: 0.04 });
}

export default defineEffect({
  id: 'ice.frost-fern',
  title: 'Icy breath frost ferns',
  category: 'ice',
  use: 'Play at a caster when a cold breath is exhaled and frost feathers out into fern patterns across the air or a pane just ahead of them.',
  find: {
    en: ['icy breath forming fern patterns', 'frost breath ferns', 'ice breath fern frost', 'cold breath frost crystals', 'window frost fern', 'freezing breath fern patterns'],
    zh: ['冰息凝成蕨纹', '寒息结霜成蕨', '冰霜蕨叶', '冷气吹出霜蕨'],
  },
  events: ['spell.cast'],
  timing: 'once',
  duration: DURATION,
  extent: 1.9,
  center: [1.2, 0],
  extentMax: 3.2,
  elemental: true,
  kind: 'branch',
  objects: [],
  params: {
    reach: { default: 2.4, min: 1.4, max: 3.4, about: 'Length of the tallest frost fern frond in units.' },
    fronds: { default: 7, min: 3, max: 9, about: 'Number of fern fronds fanning out from the breath.' },
    spread: { default: 0.95, min: 0.35, max: 1.35, about: 'Half-angle of the frond fan in radians.' },
    curl: { default: 0.3, min: -0.6, max: 0.8, about: 'How strongly the fronds arch outward or, below zero, curl inward.' },
    feather: { default: 1, min: 0.55, max: 1.35, about: 'Length of the feathery leaflets along each frond.' },
    unfurl: { default: 0.85, min: 0.35, max: 1.3, about: 'Seconds the fronds take to grow from root to tip.' },
    breath: { default: 26, min: 6, max: 46, about: 'Cold mist puffs blowing out from the mouth.' },
    drift: { default: 3.0, min: 1.6, max: 4.4, about: 'How fast and far the cold breath cloud travels forward.' },
    sparkle: { default: 22, min: 6, max: 44, about: 'Glittering ice motes twinkling around the fronds.' },
  },
  variants: {
    windowFrost: {
      about: 'A broad silver window-pane of many small fronds creeping slowly across cold glass.',
      colors: ['#d6f4ff', '#4a7fb5', '#7fe9ff', '#f4feff'],
      speed: 0.85,
      params: { fronds: 9, reach: 2.7, spread: 1.25, feather: 0.8, curl: 0.2, unfurl: 1.15, breath: 18, drift: 2.2, sparkle: 12 },
    },
    deepFreeze: {
      about: 'A heavy, slow deep-blue freeze with thick frost fronds and dense sinking breath.',
      colors: ['#7fd0ff', '#1c3d8a', '#5fa8ff', '#e6f8ff'],
      speed: 0.8,
      params: { reach: 3.0, fronds: 5, spread: 0.75, curl: 0.45, feather: 1.25, unfurl: 1.05, breath: 42, drift: 3.4, sparkle: 26 },
    },
    quickSpray: {
      about: 'A fast sharp spurt of needle-thin ferns and thin mist for a quick sneeze.',
      speed: 1.35,
      params: { reach: 1.6, fronds: 4, spread: 0.4, curl: -0.25, feather: 0.6, unfurl: 0.4, breath: 12, drift: 1.7, sparkle: 8 },
    },
    mintFern: {
      about: 'A cool green-tinted frost fern bloom with playful glitter for a nature spirit.',
      colors: ['#8dffd2', '#1e6b5c', '#b8ff8a', '#f0fff8'],
      params: { spread: 1.1, feather: 1.1, curl: 0.5, breath: 18, sparkle: 34 },
    },
  },
  build(fx) {
    make(fx, false);
  },
  reduced(fx) {
    make(fx, true);
  },
});
