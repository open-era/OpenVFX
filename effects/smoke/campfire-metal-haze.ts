import { defineEffect, fade, keys } from '../../core/index.ts';
import { hearthSteel, reflectedCoals } from '../../shapes/campfire-metal-haze.ts';

export default defineEffect({
  id: 'smoke.campfire-metal-haze', title: 'Campfire smoke over polished metal', category: 'smoke',
  use: 'Place at the centre of a polished metal surface by a campfire to dim its reflections under each passing gust of smoke.',
  find: {
    en: ['campfire smoke dulling metallic reflections', 'wood smoke veiling polished steel', 'firelight fading on smoky metal'],
    zh: ['篝火烟雾使金属反光变暗', '木烟掠过抛光钢面', '烟雾遮住火光倒影'],
  },
  events: ['weather.fog'], timing: 'loop', duration: 3, release: 0.65,
  extent: 1.95, extentMax: 2.65, kind: 'vapour', objects: ['steel'],
  params: {
    radius: { default: 1.45, min: 1, max: 1.7, about: 'Half length of the receiving metal surface in units.' },
    count: { default: 28, min: 13, max: 48, about: 'Puffs in each gust of wood smoke.' },
    width: { default: 0.54, min: 0.32, max: 0.78, about: 'Breadth of the smoke and its penumbra relative to the metal.' },
    drift: { default: 1, min: 0.82, max: 1.14, about: 'Crosswind speed carrying smoke and shadow across the steel.' },
    veil: { default: 0.94, min: 0.35, max: 1, about: 'Optical thickness of smoke over the reflected bands.' },
    polish: { default: 1, min: 0.45, max: 1.5, about: 'Strength of clear highlights on the brushed finish.' },
    heat: { default: 1, min: 0.65, max: 1.32, about: 'Size of the fire and width of its reflection.' },
  },
  variants: {
    smoulder: { about: 'Slow thick smoke nearly hides a low fire.', speed: 0.72, params: { heat: 0.66, count: 44, width: 0.74, drift: 0.86 } },
    breeze: { about: 'A narrow fast gust briefly hazes mirror-bright steel.', speed: 1.25, params: { width: 0.35, count: 16, drift: 1.1, polish: 1.45, veil: 0.56 } },
    copper: { about: 'High flames throw a broad reflection on warm beaten copper.', colors: ['#ee914d', '#78352f', '#ffbc57', '#fff1c4'], params: { heat: 1.3, polish: 0.64, radius: 1.2 } },
  },
  build(fx) {
    const { radius, count, width, drift, veil, polish, heat } = fx.p as Record<
      'radius' | 'count' | 'width' | 'drift' | 'veil' | 'polish' | 'heat', number>;
    const r = radius * Math.sqrt(fx.intensity);
    const source = -0.68 + 0.06 * fx.rand.next();
    const speed = 0.66 * drift;
    const size = [r, 0.64 * r] as const;
    const close = { size: keys([0, 1], [0.65, 0]) };
    const scatter = { size: keys([0, 1], [0.32, 0]) };
    // Project the centre of the short emission window onto the steel. Fade at the
    // same ages as the moving cloud, leaving an unobscured interval between gusts.
    const envelope = fade(0.18, 0.32);
    const shadow = {
      front: (u: number) => source + speed * (u * 3 - 0.21), width,
      cover: (u: number) => fx.partOff('smoke') ? 0 : veil * envelope(u),
    };
    fx.shape(hearthSteel, {
      name: 'steel', space: 'ground', size, close, color: 'primary', color2: 'secondary', color3: 'accent',
      p: { ...shadow, polish },
    });
    fx.shape(reflectedCoals, {
      name: 'firelight', space: 'ground', size, close, color: 'primary', color2: 'accent', color3: 'core',
      p: { ...shadow, heat }, glow: 0.32,
    });
    const x = source * r;
    fx.sprites({
      name: 'fire', sprite: 'shard', rate: 56 * fx.intensity, life: [0.32, 0.5],
      from: { shape: 'box', at: [x, 0.04], w: 0.34 * r, h: 0.06 },
      flight: { from3d: { shape: 'sphere', at: [x, 0.09, 0], r: 0.13 * r }, flowZ: 0.15 },
      dir: 1.31, spread: 0.52, speed: [0.55 * r, 1.11 * r], gravity: -2.2 * r * heat,
      size: [0.085 * r * heat, 0.16 * r * heat], aspect: [1.5, 2.25], rot: 'velocity',
      sizeOver: keys([0, 0.6], [0.22, 1], [0.7, 0.55], [1, 0]),
      color: ['core', 'primary', 'primary', 'secondary'], material: 'fire', glow: 0.54, close: scatter,
    });
    const puff = width * r * (1 - 0.32 * fx.look.solid);
    fx.sprites({
      name: 'smoke', sprite: 'puff', count: count * fx.intensity, emit: 0.42, life: [1.95, 2.53],
      from: { shape: 'disc', r: 0.11 * r, at: [x, 0.14 * r] },
      flight: { from3d: { shape: 'sphere', at: [x, 0.14 * r, 0], r: 0.13 * r }, flowZ: 0.24, dragZ: 0.4 },
      dir: 0.09, spread: 0.29, speed: [0.91 * speed * r, 1.09 * speed * r], gravity: -0.14 * r,
      wobble: { amp: 0.06 * r, freq: 4 }, spin: [-1.7, 1.9], rot: [0, 6.28],
      size: [0.38 * puff, 0.7 * puff], sizeOver: keys([0, 0.22], [0.45, 1], [0.79, 1.15], [1, 0]),
      color: ['dark', 'secondary', 'primary', 'core'], material: 'smoke', alpha: 0.35 + 0.48 * veil,
      alphaOver: fade(0.14, 0.38), glow: 0, close: scatter,
    });
    fx.sound('wind', { loop: true, volume: 0.12 });
  },
});
