import { defineEffect } from '../../core/index.ts';
import { towerRuin } from '../../shapes/ruined-tower-rim.ts';

export default defineEffect({
  id: 'light.ruined-tower-rim',
  title: 'Ruined tower glow',
  category: 'light',
  use: 'Place at the foot of a ruined watchtower to trace its broken crown and hollow windows in warning light.',
  find: {
    en: ['red glow outlines ruined tower', 'crimson rim light on broken battlements', 'castle ruin outline', 'haunted watchtower silhouette'],
    zh: ['红光勾勒残塔', '破败塔楼轮廓', '城堡废墟红色辉光', '断壁残垣发光'],
  },
  events: ['hit.heavy'],
  timing: 'once', duration: 2.4,
  extent: 2.62, extentMax: 3.55, center: [0, 1.925],
  kind: 'glow', objects: ['stonework'],
  params: {
    height: { default: 2.5, min: 2, max: 3, about: 'Vertical half-size of the tower and its aura in units.' },
    breadth: { default: 2.55, min: 1.85, max: 3.3, about: 'Horizontal half-size of the tower and its aura in units.' },
    breach: { default: 0.34, min: 0.22, max: 0.45, about: 'Depth of the diagonal break across the battlements.' },
    thickness: { default: 0.025, min: 0.016, max: 0.041, about: 'Half-width of the illuminated stone edges relative to the tower.' },
    halo: { default: 0.105, min: 0.05, max: 0.18, about: 'Spread of the light beyond the broken skyline.' },
    climb: { default: 0.35, min: 0.2, max: 0.53, about: 'Fraction of the play spent lighting the tower from its base.' },
    sparks: { default: 15, min: 5, max: 30, about: 'Number of sparks escaping from the breach.' },
  },
  variants: {
    bloodMoon: { about: 'A deep crimson beacon burns along thick, shattered battlements.',
      colors: ['#ff1936', '#611431', '#ff6350', '#fff0b0'], params: { thickness: 0.037, halo: 0.16, breach: 0.43, sparks: 25 } },
    frostKeep: { about: 'A slow blue glimmer picks out the narrow ruins of a frozen keep.',
      colors: ['#5cdfff', '#313b83', '#a8faff'], speed: 0.78, params: { breadth: 1.95, height: 2.9, thickness: 0.019, climb: 0.5, sparks: 6 } },
    phantom: { about: 'Violet light sketches an absent tower without the stone walls.',
      colors: ['#bb61ff', '#412280', '#ffc4fa'], parts: { stonework: { off: true } }, params: { breadth: 3.1, height: 2.1, climb: 0.24 } },
  },
  build(fx) {
    const { height, breadth, breach, thickness, halo, climb, sparks } = fx.p as
      Record<'height' | 'breadth' | 'breach' | 'thickness' | 'halo' | 'climb' | 'sparks', number>;
    const seed = fx.rand.next();
    const k = Math.sqrt(fx.intensity);
    const calm = fx.reduced;
    const front = (u: number) => -0.93 + 1.94 * Math.min(1, u / (calm ? 0.16 : climb));
    const back = (u: number) => -1.01 + 2.03 * Math.min(1, Math.max(0, (u - 0.62) / 0.32));
    const heat = (u: number) => k * (calm ? 1 : 1 + 0.14 * Math.sin(13 * u + seed * 4));
    const size: [number, number] = [breadth, height];
    const pos: [number, number] = [0, 0.77 * height];
    const p = { front, back, breach, seed, rim: thickness, haze: halo, heat };
    const dur = fx.duration * 0.98;
    fx.shape(towerRuin, { name: 'stonework', size, pos, dur, color: 'secondary', color2: 'accent',
      color3: fx.recoloured('stonework') ? 'primary' : 'bad', p: { ...p, pass: 0, painted: fx.recoloured('stonework') ? 1 : 0 } });
    fx.shape(towerRuin, { name: 'rim', size, pos, dur, color: fx.recoloured('rim') ? 'primary' : 'bad',
      color2: 'accent', color3: 'core', glow: 0.65, p: { ...p, pass: 1 } });
    fx.sprites({ name: 'sparks', sprite: 'spark', from: { shape: 'line', from: [-0.19 * breadth, 1.45 * height], to: [0.28 * breadth, (1.38 - breach) * height] },
      at: climb * dur * 0.86, count: sparks * fx.intensity, emit: 0.48, life: [0.32, 0.61],
      gravity: -2.1, dir: 1.26, spread: 1.4, speed: [0.2, 0.85], drag: 1.5,
      size: [0.035, 0.068], aspect: [1.1, 2.1], sizeOver: u => (1-u*u),
      color: ['core', 'accent', 'primary'], glow: 0.85 });
    fx.sound('hit', { volume: 0.24 });
  },
});
