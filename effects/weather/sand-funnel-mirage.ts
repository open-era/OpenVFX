import { clamp01, defineEffect, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { duneSpindle } from '../../shapes/sand-funnel-mirage.ts';
import { haze } from '../../shapes/warp.ts';

const tau = Math.PI * 2;
const smooth = (x: number) => clamp01(x) ** 2 * (3 - 2 * clamp01(x));

function whirl(fx: Fx, calm: boolean) {
  const { height, radius, turns, wobble, grains, collapse, shimmer } = fx.p as Record<'height' | 'radius' | 'turns' | 'wobble' | 'grains' | 'collapse' | 'shimmer', number>;
  const phase = fx.rand.int(1024) * tau / 1024;
  const force = Math.sqrt(fx.intensity);
  const flat = fx.look.solid > 0;
  const grow = (u: number) => 1 - (1 - clamp01(u / 0.23)) ** 3;
  const settle = (u: number) => smooth((u - collapse) / (0.9 - collapse));
  const alive = (u: number) => grow(u) * (1 - smooth((u - 0.77) / 0.17));
  const high = (u: number) => height * grow(u) * (1 - 0.91 * settle(u)) * alive(u);
  const wide = (u: number) => radius * alive(u) * (1 + 0.38 * settle(u));
  const turn = (u: number) => phase + tau * turns * (calm ? 0.08 : 1) * (u + 0.17 * settle(u));
  const sway = (u: number) => phase + u * (calm ? 0.9 : 10);
  const bend = wobble * (calm ? 0.32 : 1);
  const lip = (u: number) => bend * Math.sin(5.5 + sway(u)) * wide(u);
  const vanish = (u: number) => 1 - smooth((u - 0.8) / 0.14);
  const dur = fx.duration;

  fx.shape(duneSpindle, {
    name: 'funnel', dur, size: [wide, u => high(u) * 0.55], pos: u => [0, high(u) * 0.5],
    color: 'primary', color2: 'secondary', color3: 'accent', glow: 0.05,
    p: { turn, bend, phase: sway, flare: settle },
  });

  // Short streaks orbit outside the wall. Their arcs flatten into the spreading foot.
  for (let i = 0; i < 7; i++) {
    const level = (i + 0.55) / 7;
    const offset = i * 2.4 + phase;
    fx.ribbon({
      name: 'spirals', dur, segments: 22,
      path: (s, u) => {
        const h = level + 0.12 * (s - 0.5);
        const a = turn(u) * (1.11 - 0.22 * level) + offset + 3.5 * s;
        const r = 0.18 + 0.69 * h * h + 0.18 * settle(u);
        const x = r * Math.cos(a) + bend * h * Math.sin(5.5 * h + sway(u));
        return [wide(u) * x, high(u) * (0.9 * h + r * 0.083 * Math.sin(a))];
      },
      width: u => alive(u) * (0.044 + 0.068 * level) * force,
      taper: s => Math.sin(Math.PI * s), color: ['secondary', 'primary', 'accent'], alpha: vanish, glow: 0.14,
    });
  }

  // Broken hot-air contours also carry the mirage when the host has no scene texture.
  for (let i = 0; i < 4; i++) {
    fx.ribbon({
      name: 'heatWaves', dur, segments: 32,
      path: (s, u) => {
        const wave = 10 * s + 1.7 * i + sway(u) * 1.65;
        const x = 1.72 * (s - 0.5) * (1 - 0.09 * i) + 0.11 * Math.sin(sway(u) + i);
        const y = 1.003 + 0.066 * i + shimmer * (0.029 * Math.sin(wave) + 0.011 * Math.sin(2.1 * wave));
        return [lip(u) + wide(u) * x, high(u) * y];
      },
      width: u => (flat ? 0.095 : 0.102) * shimmer * force * alive(u) * (1 - settle(u)) * (1 - i * 0.13),
      taper: s => Math.sin(Math.PI * s), color: i % 2 ? ['primary', 'accent'] : ['accent', 'core'],
      alpha: u => (flat ? 1 : 0.9) * (1 - settle(u)), glow: 0.24,
    });
  }
  if (!calm) fx.post(haze, {
    name: 'heatWaves', dur, anchored: true, fallback: 'none',
    p: { width: radius, height: height * 0.4, lift: high, grain: 0.28, rise: 1.1,
      amount: u => 0.105 * shimmer * force * alive(u) * (1 - settle(u)) },
  });

  for (let i = 0; i < 3; i++) {
    fx.ribbon({
      name: 'skirt', dur, segments: 26,
      path: (s, u) => {
        const a = turn(u) + tau * i / 3 + (3.1 - 1.52 * settle(u)) * s;
        const r = radius * (0.38 + 0.13 * i + 0.67 * settle(u)) * grow(u);
        return [r * Math.cos(a), 0.04 + r * 0.13 * Math.sin(a) + 0.09 * s];
      },
      width: u => force * grow(u) * (0.074 + 0.09 * settle(u)) * (1 - smooth((u - 0.78) / 0.15)),
      taper: s => Math.sin(s * Math.PI), color: ['secondary', 'accent', 'primary'], alpha: vanish, glow: 0.06,
    });
  }
  fx.sprites({
    name: 'grit', sprite: 'mote', count: grains * fx.intensity, emit: dur * 0.66,
    from: { shape: 'line', from: [-radius * 0.39, 0.04], to: [radius * 0.39, 0.04] },
    dir: Math.PI / 2, spread: 0.96, speed: calm ? [0.9, 1.4] : [1.65, 3.6], gravity: calm ? 3.1 : 5.8,
    life: [0.26, 0.51], size: [0.048, 0.095], sizeOver: keys([0, 0.4], [0.22, 1], [1, 0]),
    color: ['accent', 'primary', 'secondary'], glow: 0.08,
  });
  for (const side of [-1, 1]) {
    fx.sprites({
      name: 'grit', sprite: 'mote', at: dur * (0.53 + 0.34 * collapse), emit: 0.1,
      count: 0.34 * grains * fx.intensity, life: [0.22, 0.39],
      from: { shape: 'line', from: [side * radius * 0.24, 0.09], to: [side * radius * 0.8, 0.13] },
      dir: side === 1 ? 0.39 : Math.PI - 0.39, spread: 0.29,
      speed: calm ? [0.6, 1.1] : [1.6, 3.1], gravity: calm ? 2.3 : 4.6,
      size: [0.044, 0.104], sizeOver: keys([0, 0], [0.18, 1], [1, 0]),
      color: ['primary', 'accent', 'secondary'], glow: 0.04,
    });
  }
  fx.sound('whoosh', { pitch: 0.67, volume: 0.48 });
  fx.sound('whoosh', { at: collapse * dur, pitch: 0.45, volume: 0.31 });
}

export default defineEffect({
  id: 'weather.sand-funnel-mirage', title: 'Sand funnel mirage', category: 'weather',
  use: 'Place at ground level where hot air ripples above a spinning funnel of sand before it collapses.',
  find: {
    en: ['wobbling air over sand funnels', 'desert heat shimmer', 'sand whirlwind mirage', 'dust devil heat distortion', 'spinning sand funnel collapse'],
    zh: ['沙龙卷上方空气扭曲', '沙漠热浪', '尘旋风', '沙柱旋转崩塌'],
  },
  events: ['spell.cast'], timing: 'once', duration: 2.6, extent: 2.05, center: [0, 1.48], extentMax: 2.8,
  kind: 'vortex', objects: [], elemental: true, needs: ['scene-image'],
  params: {
    height: { default: 2.62, min: 1.8, max: 3.2, about: 'Height of the spinning column below the mirage.' },
    radius: { default: 1.12, min: 0.73, max: 1.55, about: 'Reach of the flared mouth and spreading sand skirt.' },
    turns: { default: 3.2, min: 1.2, max: 5.1, about: 'Revolutions of the outer sand streaks during the gust.' },
    wobble: { default: 0.16, min: 0.04, max: 0.26, about: 'Sideways sway of the neck and its lip.' },
    grains: { default: 68, min: 18, max: 135, about: 'Loose grains kicked up at ground level.' },
    collapse: { default: 0.64, min: 0.32, max: 0.73, about: 'Fraction of the gust before the funnel starts folding down.' },
    shimmer: { default: 1, min: 0.46, max: 1.56, about: 'Strength and waviness of the hot air over the mouth.' },
  },
  variants: {
    spinningCollapse: { about: 'A fast ochre funnel buckles early and flings a broad skirt of grit across the ground.',
      colors: ['#e5ae59', '#9a502e', '#ffe395'], params: { turns: 5, collapse: 0.34, radius: 1.48, grains: 128, shimmer: 0.52 } },
    saltFlat: { about: 'A slender white whirlwind shimmers slowly over a distant salt flat.',
      colors: ['#c4ebef', '#6999bb', '#fffbe2'], params: { height: 3.12, radius: 0.76, turns: 1.6, grains: 29 }, speed: 0.82 },
    sunBaked: { about: 'A low copper dust devil bends under heavy waves of desert heat.',
      colors: ['#ff984a', '#a43926', '#ffe57e'], params: { height: 1.87, wobble: 0.25, shimmer: 1.53, radius: 1.39 } },
    paperTornado: {
      about: 'A tornado of pale paper sheets and tan dust that buckles early and scatters loose scraps across the floor.',
      colors: ['#f6eedc', '#bd9262', '#fffdf5'],
      shapes: { mote: 'square' }, particleSize: 3, density: 1.3, glow: 0.8,
      parts: { heatWaves: { off: true } },
      params: { collapse: 0.38, radius: 1.45, grains: 135, turns: 4.6, height: 2.45, wobble: 0.2 },
    },
    dustPlume: {
      about: 'A tall, thick plume of pale dust billows while heavy waves of hot air ripple over and through it.',
      colors: ['#f0dcb6', '#a9865c', '#fff6d8'],
      shapes: { mote: 'smoke' }, density: 1.8, particleSize: 2.2, glow: 1.1,
      parts: { heatWaves: { size: 1.3, glow: 1.25, offset: [0, -0.35] }, spirals: { opacity: 0.72 } },
      params: { height: 3.18, radius: 1.42, turns: 2.1, wobble: 0.23, grains: 135, collapse: 0.54, shimmer: 1.56 },
    },
  },
  build(fx) { whirl(fx, false); },
  reduced(fx) { whirl(fx, true); },
});
