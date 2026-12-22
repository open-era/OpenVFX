import { defineEffect, keys, TAU } from '../../core/index.ts';
import { clockworkBird, clockworkCog, clockworkShine } from '../../shapes/clockwork-bird.ts';

export default defineEffect({
  id: 'tech.clockwork-bird', title: 'Glowing gear inside a bird', category: 'tech',
  use: 'Place the axle at chest height to show a mechanical songbird while its good-luck charm is active.',
  find: {
    en: ['glowing gear inside bird', 'clockwork bird', 'mechanical songbird', 'spinning cog in bird chest', 'wind-up bird heart'],
    zh: ['鸟体内的发光齿轮', '机械鸟', '发条小鸟', '胸口旋转的齿轮', '齿轮心脏'],
  },
  events: ['buff.luck'], timing: 'loop', duration: 3, attack: 0.16, release: 0.48,
  extent: 2, extentMax: 2.4, kind: 'orbit', objects: ['bird'], elemental: true,
  params: {
    radius: { default: 2, min: 1.35, max: 2.4, about: 'Half-width of the bird drawing in effect units.' },
    gear: { default: 0.34, min: 0.26, max: 0.385, about: 'Size of the gear relative to the bird.' },
    teeth: { default: 10, min: 6, max: 14, about: 'Number of teeth cut into the wheel.' },
    sweep: { default: 0.42, min: 0.11, max: 0.64, about: 'Wing stroke angle on either side of the resting pose.' },
    span: { default: 1, min: 0.74, max: 1.08, about: 'Length of the fanned flight feathers.' },
    beats: { default: 4, min: 2, max: 6, about: 'Wing beats and pulses of light per revolution.' },
    spread: { default: 0.24, min: 0.12, max: 0.4, about: 'Reach of the light spilling over the breastplate.' },
  },
  variants: {
    fledgling: { about: 'A tiny fast-fluttering bird with a chunky six-tooth wheel.', params: { radius: 1.4, gear: 0.38, teeth: 6, beats: 6, span: 0.79 }, speed: 1.22 },
    brass: { about: 'A slow brass automaton with long wings and finely cut teeth.', colors: ['#e99432', '#542738', '#ffda63', '#fff4bb'], params: { teeth: 14, sweep: 0.19, beats: 2, span: 1.08 }, speed: 0.72 },
    nightingale: { about: 'A blue night bird with a broad pool of light around its silver heart.', colors: ['#5784f6', '#271660', '#a1ffef', '#f7ffff'], params: { gear: 0.37, spread: 0.39, sweep: 0.58, beats: 3 }, mirror: true },
    cuckoo: { about: 'A carved wooden cuckoo with wide flapping wings and a dull wooden gear in its chest.', colors: ['#c98a4b', '#6b3d1d', '#ffd58a', '#fff1cc'], params: { sweep: 0.64, beats: 5, span: 0.94, gear: 0.26 }, parts: { gear: { glow: 0.1 }, radiance: { off: true } }, glow: 0.55, speed: 1.05 },
  },
  build(fx) {
    const { radius, gear, teeth, sweep, span, beats, spread } = fx.p as Record<'radius' | 'gear' | 'teeth' | 'sweep' | 'span' | 'beats' | 'spread', number>;
    const size = radius * Math.sqrt(fx.intensity);
    const start = fx.rand.range(0, TAU);
    const phase = fx.rand.range(0, TAU);
    const calm = fx.reduced;
    const cycle = (u: number) => TAU * u * (calm ? 1 : Math.round(beats)) + phase;
    const heat = (u: number) => 0.5 + (calm ? 0.12 : 0.5) * Math.sin(cycle(u) - 0.5);
    const close = { size: keys([0, 1], [0.18, 0.97], [0.74, 0]) };
    fx.shape(clockworkBird, {
      name: 'bird', size, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0.025, close,
      p: { span, socket: gear, wing: u => 0.51 + sweep * Math.sin(cycle(u)) * (calm ? 0.13 : 1),
        nod: u => (calm ? 0.005 : 0.026) * Math.cos(cycle(u)) },
    });
    fx.shape(clockworkCog, {
      name: 'gear', size: size * gear, color: 'accent', color2: 'core', color3: 'primary', glow: 0.54, close,
      p: { teeth: Math.round(teeth), heat, turn: u => start + (calm ? 0.05 * Math.sin(cycle(u)) : TAU * u - 0.1 * Math.cos(cycle(u))) },
    });
    fx.shape(clockworkShine, {
      name: 'radiance', size: size * gear * 1.66, color: 'primary', color2: 'core', glow: 0.88, close,
      p: { heat, spread, flat: fx.look.solid > 0 ? 1 : 0 },
    });
    fx.sound('sparkle', { volume: 0.21, pitch: 1.26 });
  },
});
