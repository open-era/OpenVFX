import { defineEffect, fade, keys } from '../../core/index.ts';
import type { Fx } from '../../core/index.ts';
import { rainOnBrick } from '../../shapes/rain-on-brick.ts';

type Settings = 'radius' | 'courses' | 'masonry' | 'count' | 'runStreak' | 'soak' | 'rate' | 'dropSize' | 'fallSpeed';

function runoff(fx: Fx<Settings>, calm: boolean): void {
  const p = fx.p;
  const size = p.radius * Math.sqrt(fx.intensity);
  const close = calm ? { p: { reveal: keys([0, 1], [0.83, 0]) } } : { size: keys([0, 1], [0.46, 0.48], [0.84, 0]) };
  const relief = { reveal: 1, courses: Math.round(p.courses), relief: p.masonry };
  fx.shape(rainOnBrick, {
    name: 'wall', size, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: relief,
  });
  fx.shape(rainOnBrick, {
    name: 'stains', size, close, color: 'primary', color2: 'secondary', color3: 'accent', glow: 0,
    p: {
      ...relief, lanes: Math.round(p.count), breadth: p.runStreak, soak: p.soak,
      flow: calm ? 0 : fx.look.gravity, drift: Math.tanh(fx.look.wind * 0.04) * 0.22,
    },
  });

  fx.sound('rain', { loop: true, volume: 0.18 + p.rate / 200 });
  // Keep only the fixed damp channels and beads for players who avoid flashing rain.
  if (calm) return;

  // A rain stroke crosses the face in half a second at full speed.
  const up = fx.look.gravity < 0 ? -1 : 1;
  const pace = size * p.fallSpeed;
  const drop = p.dropSize * size / fx.look.chunk;
  fx.sprites({
    name: 'rain', sprite: 'spark', rate: p.rate * fx.intensity, life: 0.5,
    from: { shape: 'box', w: 1.78 * size, h: 0.11 * size, at: [0, up * 0.75 * size] },
    gravity: 12 * pace, size: [drop * 0.8, drop], aspect: [4.5, 7],
    color: ['accent', 'core', 'core'], alphaOver: fade(0.18, 0.81), glow: 0.15,
    close: { size: keys([0, 1], [0.32, 0]) },
  });
}

export default defineEffect({
  id: 'weather.brick-runoff',
  title: 'Rain streaks on brick',
  category: 'weather',
  use: 'Place at the centre of a vertical wall to show rain soaking the bricks in dark trails along the mortar.',
  find: {
    en: ['rain streaks darkening brick wall', 'wet masonry', 'rain running down bricks', 'dripping facade', 'water stains'],
    zh: ['雨水浸湿砖墙', '墙面雨痕', '顺墙流下的水珠', '湿砖墙'],
  },
  events: ['weather.rain', 'weather.storm'],
  timing: 'loop', duration: 4, release: 0.6,
  extent: 3.2, extentMax: 4.2,
  kind: 'drops', objects: ['wall'],
  params: {
    radius: { default: 3, min: 1.8, max: 4, about: 'Half the span of the surface and its shower in units.' },
    courses: { default: 8, min: 5, max: 12, about: 'Number of staggered brick courses across the height.' },
    masonry: { default: 1, min: 0, max: 1, about: 'Strength of the brick relief, from folded canvas at 0 to solid masonry.' },
    count: { default: 11, min: 5, max: 18, about: 'Number of independent runoff channels across the surface.' },
    runStreak: { default: 1, min: 0.55, max: 1.55, about: 'Width of the damp trails and beads relative to each channel.' },
    soak: { default: 1, min: 0.55, max: 1.38, about: 'How deeply the passing water darkens the surface.' },
    rate: { default: 56, min: 20, max: 100, about: 'Airborne drops crossing the wall each second.' },
    dropSize: { default: 0.015, min: 0.01, max: 0.023, about: 'Thickness of the falling rain relative to the wall span.' },
    fallSpeed: { default: 1, min: 0.65, max: 1.12, about: 'How fast the shower falls past the face.' },
  },
  variants: {
    tarp: {
      about: 'Dark rivulets run over the creases of a green tarpaulin stretched from eyelets.',
      colors: ['#749885', '#243e46', '#cdece0', '#e1f3ff'],
      params: { masonry: 0, count: 8, runStreak: 1.18, soak: 0.94, rate: 40 },
    },
    clay: {
      about: 'A light drizzle leaves thin damp tracks on warm terracotta brickwork.',
      colors: ['#d57b52', '#883c32', '#e8ceb2', '#caeaff'],
      params: { courses: 6, count: 7, rate: 24, runStreak: 0.8, dropSize: 0.012 },
    },
    cloudburst: {
      about: 'Heavy rain covers small slate bricks with closely spaced black runs.',
      colors: ['#859ab5', '#485975', '#bdced6', '#f3fbff'],
      params: { courses: 11, count: 17, rate: 94, runStreak: 1.45, soak: 1.3, dropSize: 0.02 },
    },
    eyelets: {
      about: 'Thin wet drip trails run beneath each eyelet of a blue tarpaulin stretched across the wall.',
      colors: ['#4f83a8', '#173650', '#cfe6f2', '#e6f3ff'],
      params: { masonry: 0, count: 5, runStreak: 0.55, soak: 1.12, rate: 20, dropSize: 0.013, fallSpeed: 0.8 },
    },
    thatch: {
      about: 'A heavy rain wall darkens a golden thatched roof with long wet runs down the combed straw.',
      colors: ['#e0b862', '#6a4720', '#c39a52', '#fff0c8'],
      params: { masonry: 0, count: 17, runStreak: 1.55, soak: 1.34, rate: 100, dropSize: 0.023, fallSpeed: 1.1 },
    },
    mudWall: {
      about: 'Steady rain darkens a continuous earthen plaster wall in long vertical damp trails, with no brick grid.',
      colors: ['#a5805a', '#6b5138', '#a8825d', '#ece0ca'],
      params: { masonry: 0, count: 8, runStreak: 1.22, soak: 1.36, rate: 40, dropSize: 0.013, fallSpeed: 0.85 },
    },
    deckRail: {
      about: 'Thin rainwater streams run along a narrow wet steel deck rail while drops fall from its edge.',
      colors: ['#647d8c', '#0e1d26', '#e8f8ff', '#f7fdff'],
      params: { masonry: 0, courses: 6, count: 10, runStreak: 0.55, soak: 1.38, rate: 64, dropSize: 0.012, fallSpeed: 1 },
      parts: {
        wall: { rotation: Math.PI / 2, stretch: [0.13, 1.3] },
        stains: { rotation: Math.PI / 2, stretch: [0.13, 1.3] },
        rain: { offset: [0, -1.1] },
      },
    },
    rustStreaks: {
      about: 'Rust-orange streaks and rust-tinted drips run down a bare grey steel sheet in steady rain.',
      colors: ['#8a949b', '#57636b', '#d97a36', '#f6d7b0'],
      params: { masonry: 0, courses: 7, count: 9, runStreak: 0.9, soak: 1.3, rate: 50, dropSize: 0.014, fallSpeed: 0.95 },
      parts: {
        wall: { colors: ['#8a949b', '#57636b', '#c3ccd2', '#eaf2f7'] },
        stains: { colors: ['#b5652e', '#7a3514', '#e6a35c', '#ffe6c4'] },
      },
    },
  },
  build(fx) { runoff(fx, false); },
  reduced(fx) { runoff(fx, true); },
});
