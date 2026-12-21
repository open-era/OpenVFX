import { defineEffect, keys } from '../../core/index.ts';
import type { Fx, Role } from '../../core/index.ts';

type GlowParam = 'radius' | 'rise' | 'spread' | 'lag' | 'halo' | 'count' | 'grain';

function lift(fx: Fx<GlowParam>, calm: boolean) {
  const p = fx.p;
  const flat = fx.look.solid > 0;
  const k = Math.sqrt(fx.intensity);
  const height = p.rise * (calm ? 0.36 : 1) * k;
  const width = p.radius * k;
  const side = fx.rand.sign();
  const colors: Role[] = ['accent', 'primary', 'secondary'];
  const swell = keys([0, 0.18], [0.2, 0.84], [0.48, 1], [0.7, 0.93], [0.88, 0.46], [0.98, 0], [1, 0]);
  const breathe = keys([0, 0], [0.17, 0.9], [0.38, 1], [0.64, 0.84], [0.86, 0.32], [1, 0]);

  // A faster crest pulls free of the two shoulders. The same buoyancy carries
  // each colour's broad pool and its tighter interior, even in a crosswind.
  for (let i = 0; i < colors.length; i++) {
    const x = side * [0.14, -0.72, 0.76][i]! * p.spread * k;
    const life = 1.29 + i * (0.025 - 0.5 * (p.lag - 0.095));
    const radius = width * [0.87, 1, 0.82][i]!;
    const flight = {
      at: p.lag * i, life, count: 1,
      from: { shape: 'point' as const, at: [x, 0] as [number, number] },
      gravity: -2 * height * (1 - i * 0.09) / (life * life),
      speed: 0, rot: Math.PI / 2, sizeOver: swell, alphaOver: breathe,
    };
    fx.sprites({
      ...flight, name: 'aura', sprite: flat ? 'disc' : 'glow', color: colors[i]!,
      size: radius * p.halo * (flat ? 0.32 : 0.86), aspect: 1.16, alpha: flat ? 1 : 0.95, glow: 0.62,
    });
    fx.sprites({
      ...flight, name: 'bloom', sprite: flat ? 'flare' : 'mote', size: radius * (flat ? 0.21 : 0.53),
      color: [colors[i]!, colors[i]!, 'core', colors[i]!], aspect: 1.28, glow: 0.72,
    });
  }

  fx.sprites({
    name: 'dust', sprite: 'mote', at: 0.06, count: p.count * fx.intensity, emit: 0.36,
    from: { shape: 'line', from: [-p.spread, 0], to: [p.spread, 0] },
    life: [0.72, 1.18], gravity: -1.53 * height, speed: [0.08, 0.36],
    size: [p.grain * 0.58, p.grain], sizeOver: swell, alphaOver: breathe,
    color: ['secondary', 'primary', 'core', 'accent'], glow: 0.8,
  });
  fx.sound('rise', { volume: 0.22, pitch: 1.12 });
}

export default defineEffect({
  id: 'light.rising-color-glow',
  title: 'Soft rising glow',
  category: 'light',
  use: 'Play at a character’s feet to lift a soft wash of colored light past them as a blessing takes hold.',
  find: {
    en: ['soft colored glow rising', 'floating color bloom', 'light drifting upward', 'gentle rising aura'],
    zh: ['柔和彩光升起', '上浮的微光', '彩色光晕上升', '祝福柔光'],
  },
  events: ['levelup', 'pickup.health', 'pickup.powerup'],
  timing: 'once', duration: 1.7, elemental: true,
  extent: 2.45, extentMax: 3.1, center: [0, 1.28],
  kind: 'glow', objects: [],
  params: {
    radius: { default: 0.78, min: 0.48, max: 1, about: 'Half-width of the main bloom before its surrounding haze.' },
    rise: { default: 2.3, min: 1.2, max: 3.1, about: 'Distance the leading light rises before it dissolves.' },
    spread: { default: 0.35, min: 0.16, max: 0.7, about: 'Sideways spacing of the colored pools and dust.' },
    lag: { default: 0.095, min: 0.045, max: 0.19, about: 'Seconds between the launches of consecutive colors.' },
    halo: { default: 1.48, min: 1.1, max: 1.88, about: 'Width of the outer aura relative to the bloom.' },
    count: { default: 14, min: 4, max: 28, about: 'Number of small lights drifting around the glow.' },
    grain: { default: 0.115, min: 0.065, max: 0.16, about: 'Size of the largest light in the dust.' },
  },
  variants: {
    risingLoops: {
      about: 'Three glowing loops of light rise in succession as a spell releases.',
      colors: ['#52eaff', '#8872ff', '#ff84d9'],
      params: { lag: 0.185, spread: 0.24, rise: 2.85, radius: 0.66, count: 6 },
      parts: { bloom: { sprite: 'ring' }, aura: { opacity: 0.46 } },
    },
    sunrise: {
      about: 'A slow, broad amber glow rises out of a newly opened treasure chest.',
      colors: ['#ffae48', '#ff5844', '#ffe679'], speed: 0.76,
      params: { radius: 1, spread: 0.7, lag: 0.06, rise: 1.55, count: 22 },
    },
    fireflies: {
      about: 'A narrow green wisp carries a spray of bright specks up from the grass.',
      colors: ['#8aff7a', '#23bd9d', '#f3ff63'],
      params: { count: 28, grain: 0.135, rise: 3, radius: 0.49, halo: 1.2, spread: 0.38 },
    },
    dawn: {
      about: 'Rising lights shift from cool blue through violet to warm coral and gold as they climb, like first light breaking.',
      colors: [
        { at: 0, color: '#4a86ff' },
        { at: 0.32, color: '#7f7bff' },
        { at: 0.66, color: '#ff8f6b' },
        { at: 1, color: '#ffd874' },
      ],
      params: { rise: 3, spread: 0.5, lag: 0.14, radius: 0.86, count: 22, halo: 1.6, grain: 0.12 },
    },
  },
  build(fx) { lift(fx, false); },
  reduced(fx) { lift(fx, true); },
});
