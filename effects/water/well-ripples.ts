import { defineEffect, keys } from '../../core/index.ts';
import { wellCoping, wellMirror, wellSwell } from '../../shapes/well-ripples.ts';

const duration = 3;

function settle(fx: Parameters<Parameters<typeof defineEffect>[0]['build']>[0], quiet: boolean) {
  const { radius, pitch, stones, rim, wall, count, breadth, travel, reflection } = fx.p as Record<'radius' | 'pitch' | 'stones' | 'rim' | 'wall' | 'count' | 'breadth' | 'travel' | 'reflection', number>;
  const size = radius * Math.sqrt(fx.intensity);
  const opening = 0.92 - rim;
  const flat = fx.look.solid > 0;
  const envelope = keys([0, 0], [0.08, 1], [0.8, 1], [0.89, 0.85], [0.98, 0]);
  const common = {
    dur: duration, space: 'ground' as const, glow: 0,
    size: (u: number) => size * (flat ? envelope(u) : 1),
    alpha: flat ? 1 : envelope,
  };
  const progress = (u: number) => 1 - Math.pow(1 - Math.min(1, u / travel), 1.6);
  const distance = quiet ? 0.14 : 0.54;
  const waves = quiet ? 2 : Math.round(count);
  fx.shape(wellMirror, {
    ...common, name: 'water', color: flat ? 'accent' : 'secondary', color2: flat ? 'secondary' : 'primary', color3: 'core',
    p: { pitch, radius: opening + 0.008, drift: reflection,
      motion: u => (quiet ? 0.15 : 1) * (1 - progress(u)), reach: u => distance * progress(u) },
  });
  fx.shape(wellCoping, {
    ...common, name: 'stonework', color: flat ? 'primary' : 'accent', color2: 'secondary', color3: 'core',
    p: { pitch, stones: Math.round(stones), rim, wall, turn: fx.rand.range(0, 1) },
  });
  // Start with the entire wave train present. The outer crest dies at the wall first.
  for (let i = 0; i < waves; i++) {
    const rank = i / (waves - 1);
    const start = 0.13 + rank * 0.53;
    const end = travel * (1 - 0.29 * rank);
    const strength = (u: number) => Math.max(0, 1 - (u / end) ** 1.7);
    fx.shape(wellSwell, {
      ...common, name: i === 0 ? 'ripple' : 'echoes',
      color: 'primary', color2: 'core', color3: 'secondary',
      alpha: flat ? 1 : u => envelope(u) * Math.sqrt(strength(u)),
      p: { pitch, radius: opening, breadth: breadth * Math.min(1, 2.45 / (waves - 1)), phase: fx.rand.range(0, 6.28),
        reach: u => start + distance * progress(u), strength },
    });
  }
  fx.sound('pop', { volume: 0.14, pitch: 0.7 });
}

export default defineEffect({
  id: 'water.well-ripples', title: 'Calming well ripples', category: 'water',
  use: 'Place over the mouth of a stone well as the last rings soften and a reflection steadies on the water.',
  find: {
    en: ['calming water ripples in well', 'settling well water', 'quiet stone well', 'ripples fading to still water', 'wishing well reflection'],
    zh: ['井水波纹渐息', '水井涟漪', '石井水面恢复平静', '许愿井倒影'],
  },
  events: ['water.splash'], timing: 'once', duration, elemental: true,
  extent: 2.1, extentMax: 2.8, kind: 'rings', objects: ['stonework'],
  params: {
    radius: { default: 2.1, min: 1.45, max: 2.8, about: 'Half span of the well and its water.' },
    pitch: { default: 0.63, min: 0.43, max: 0.82, about: 'Roundness of the opening as seen from above.' },
    stones: { default: 12, min: 7, max: 18, about: 'Number of blocks around the lip.' },
    rim: { default: 0.17, min: 0.11, max: 0.24, about: 'Width of the stone coping relative to the well.' },
    wall: { default: 0.19, min: 0.08, max: 0.26, about: 'Visible height of the front course of stone.' },
    count: { default: 3, min: 2, max: 5, about: 'Number of rings already travelling when the water appears.' },
    breadth: { default: 0.078, min: 0.048, max: 0.103, about: 'Width of each crest relative to the opening.' },
    travel: { default: 0.81, min: 0.52, max: 0.94, about: 'Fraction of the play before the surface is still.' },
    reflection: { default: 0.31, min: -0.55, max: 0.58, about: 'Position of the reflected strip of sky across the water.' },
  },
  variants: {
    moonwell: { about: 'Slow silver rings settle in a broad well under moonlight.', colors: ['#68cbdd', '#17345f', '#6c79a2', '#eaffff'], speed: 0.74, params: { count: 2, pitch: 0.79, travel: 0.93 } },
    courtyard: { about: 'A low view of a thick ochre rim framing several close ripples.', colors: ['#58c8b9', '#185366', '#dc985f', '#fff7d4'], params: { pitch: 0.46, rim: 0.23, stones: 9, count: 5, breadth: 0.059 } },
    stillPool: { about: 'Use just the softening rings over an existing pool or well.', objects: false, params: { count: 4, breadth: 0.096, travel: 0.92 } },
    clearMirror: { about: 'A quick settle leaves glassy water holding one sharp, centered sky reflection.', colors: ['#86dcec', '#15455c', '#a89f8d', '#f5ffff'], speed: 0.88, params: { count: 2, breadth: 0.048, travel: 0.52, reflection: 0.02 } },
  },
  build(fx) { settle(fx, false); },
  reduced(fx) { settle(fx, true); },
});
