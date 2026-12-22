import { defineEffect, ease } from '../../core/index.ts';
import { lamplightCorridor } from '../../shapes/lamplight-corridor.ts';

export default defineEffect({
  id: 'light.lamplight-corridor',
  title: 'Narrowing lamplight corridor',
  category: 'light',
  use: 'Place the far threshold at the room exit as a closing doorway pinches the lamplight down to a strip across the hall.',
  find: {
    en: ['narrowing lamplight corridor between rooms', 'door closing on a lit hallway', 'pendant lamp through a doorway', 'tapering strip of light on floorboards', 'light spilling from the next room'],
    zh: ['房间之间逐渐收窄的灯光走廊', '门缝透光', '走廊地板上的光带', '门后吊灯', '关门时变窄的灯光'],
  },
  kind: 'lightcast', objects: ['doorframe', 'pendant'],
  events: ['scene.change', 'level.start'],
  timing: 'once', duration: 2.4, extent: 2.5, extentMax: 2.5,
  elemental: true,
  params: {
    gap: { default: 0.21, min: 0.15, max: 0.31, about: 'Half-width of the doorway as a fraction of the scene radius.' },
    spread: { default: 0.68, min: 0.42, max: 0.83, about: 'How far the lamplight fans out in the near room.' },
    depth: { default: 0.86, min: 0.56, max: 0.96, about: 'Length of the light on the floor relative to the scene radius.' },
    height: { default: 0.68, min: 0.48, max: 0.8, about: 'Height of the lintel above the threshold.' },
    boards: { default: 7, min: 3, max: 12, about: 'Number of floorboards crossed by the light.' },
    lamp: { default: 1, min: 0.7, max: 1.45, about: 'Size of the hanging shade and the bright pool around it.' },
    linger: { default: 0.26, min: 0.13, max: 0.54, about: 'Fraction of the play before the door starts closing.' },
  },
  variants: {
    bedside: { about: 'A small amber reading lamp spills a short wedge across wide planks.', colors: ['#ffb84a', '#9c452b', '#ffdc86', '#fff6d5'], params: { gap: 0.16, lamp: 1.3, depth: 0.62, boards: 4 }, speed: 0.8 },
    nightWatch: { about: 'A cold blue passage with a long thin shaft that closes early.', colors: ['#80bafa', '#34337f', '#56dfdf', '#e5fcff'], params: { spread: 0.43, height: 0.79, linger: 0.14, depth: 0.94 } },
    ballroom: { about: 'A broad double doorway holds open over a polished parquet floor.', colors: ['#ffc184', '#853065', '#ec7373', '#fffadc'], params: { spread: 0.81, boards: 11, gap: 0.3, linger: 0.5 }, parts: { pendant: { off: true } } },
    hearthGlow: { about: 'Firelight from the next room narrows to a thin streak across the boards as the door closes.', colors: ['#ff640e', '#581514', '#ed3c0c', '#ffdb67'], params: { gap: 0.24, height: 0.56, spread: 0.69, depth: 0.87, boards: 6, linger: 0.18 }, parts: { pendant: { off: true } } },
  },
  build(fx) {
    const { gap, spread, depth, height, boards, lamp, linger } = fx.p as Record<'gap' | 'spread' | 'depth' | 'height' | 'boards' | 'lamp' | 'linger', number>;
    const radius = 2.5 * Math.sqrt(fx.intensity);
    const offset = fx.rand.angle();
    const size = (u: number) => radius * ease.smooth(Math.min(1, u / 0.16, Math.max(0, (0.96 - u) / 0.16)));
    const opening = (u: number) => 1 - 0.99 * ease.smooth(Math.min(1, Math.max(0, (u - linger) / (0.83 - linger))));
    const geometry = { gap, spread, depth, height, boards: Math.round(boards), lamp, opening, phase: (u: number) => offset + 3.8*u };
    // Keep the glowing room and pendant nested just behind the doorway frame while pitching the floor light forward.
    fx.shape(lamplightCorridor, { name: 'doorframe', pos: [0, 0, 0], facing: 'upright', size, color: 'secondary', color2: 'accent', p: { ...geometry, part: 0 } });
    fx.shape(lamplightCorridor, { name: 'spill', pos: u => [0, 0, 0.04 * size(u)], facing: [0, 0.58, 1], size, color: 'primary', color2: 'secondary', color3: 'core', glow: 0.38, p: { ...geometry, part: 1 } });
    fx.shape(lamplightCorridor, { name: 'doorlight', pos: u => [0, 0, -0.07 * size(u)], facing: 'upright', size, color: 'accent', color2: 'primary', color3: 'core', glow: 0.25, p: { ...geometry, part: 2 } });
    fx.shape(lamplightCorridor, { name: 'pendant', pos: u => [0, 0, -0.14 * size(u)], facing: 'upright', size, color: 'secondary', color2: 'primary', color3: 'core', p: { ...geometry, part: 3 } });
    fx.sound('hit', { at: fx.duration * 0.83, volume: 0.11, pitch: 0.65 });
  },
});
