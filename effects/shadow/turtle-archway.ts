import { clamp01, defineEffect, ease, TAU } from '../../core/index.ts';
import { ring } from '../../shapes/basic.ts';
import { archWater, sunkenVault, turtleShade } from '../../shapes/turtle-archway.ts';

export default defineEffect({
  id: 'shadow.turtle-archway',
  title: 'Turtle shadow at a sunken arch',
  category: 'shadow',
  kind: 'shadow', objects: ['arch'],
  use: 'Place at the foot of a drowned doorway as a sea turtle swims across the filtered sunlight.',
  find: {
    en: ['turtle shadow crossing submerged archway', 'sea turtle silhouette swimming past ruins', 'underwater arch with drifting turtle shadow', 'flippers in sunlit water'],
    zh: ['海龟的影子游过水下拱门', '沉没遗迹中的海龟剪影', '海龟划动鳍肢', '水下石拱门'],
  },
  events: ['checkpoint'], timing: 'once', duration: 3.6,
  center: [0, 1.92], extent: 2.55, extentMax: 3.1,
  params: {
    opening: { default: 0.664, min: 0.56, max: 0.73, about: 'Width of the clear passage relative to the stonework.' },
    blocks: { default: 11, min: 7, max: 17, about: 'Number of wedge stones across the vault, rounded to an odd number.' },
    beams: { default: 0.91, min: 0.28, max: 1.55, about: 'Strength of the moving light shafts and caustics.' },
    size: { default: 1.17, min: 0.78, max: 1.39, about: 'Half span of the swimming silhouette in world units.' },
    span: { default: 1, min: 0.72, max: 1.08, about: 'Length of the front paddles relative to the shell.' },
    beats: { default: 2.1, min: 1, max: 3.8, about: 'Number of flipper strokes in a crossing.' },
    height: { default: -0.1, min: -0.56, max: 0.29, about: 'Height of the swimming path relative to the spring of the arch.' },
    crossing: { default: 0.8, min: 0.61, max: 0.89, about: 'Share of the play taken by the crossing.' },
    bubbles: { default: 36, min: 12, max: 75, about: 'Number of gas bubbles released from the drowned threshold.' },
  },
  variants: {
    hatchling: { about: 'A little turtle paddles quickly across a wide shallow inlet.', params: { size: 0.8, beats: 3.6, height: 0.24, opening: 0.72, crossing: 0.67 }, speed: 1.15 },
    deepRuin: { about: 'A broad slow shadow drifts low through a dim blue vault.', colors: ['#2c92ba', '#172958', '#486ba5', '#68ebdf'], params: { height: -0.49, size: 1.37, beats: 1.14, beams: 0.43, blocks: 7, bubbles: 16 }, speed: 0.8 },
    lagoon: { about: 'Bright turquoise water and a stream of bubbles fill a narrow channel.', colors: ['#21cbc4', '#186884', '#92e7ac', '#edffdb'], params: { beams: 1.5, opening: 0.58, bubbles: 72, span: 0.83, blocks: 15 } },
  },
  build(fx) {
    const { opening, blocks, beams, size, span, beats, height, crossing, bubbles } = fx.p as Record<
      'opening' | 'blocks' | 'beams' | 'size' | 'span' | 'beats' | 'height' | 'crossing' | 'bubbles', number>;
    const k = Math.sqrt(fx.intensity);
    const dur = fx.duration;
    const phase = fx.rand.angle();
    const yaw = fx.rand.range(-0.15, 0.15);
    const calm = fx.reduced;
    const smooth = (x: number) => ease.smooth(clamp01(x));
    const reveal = (u: number) => k * smooth(u / 0.14) * smooth((0.969 - u) / 0.18);
    const arch = (u: number) => 2.2 * reveal(u);
    const dissolve = (u: number) => fx.look.solid > 0 ? 1 : smooth(u / 0.085) * smooth((0.969 - u) / 0.12);
    const tide = (u: number) => phase + u * (calm ? 0.6 : 4.5);
    const center = (u: number): [number, number] => [0, 0.898 * arch(u)];
    for (const side of [-1, 1]) {
      fx.shape(ring, {
        name: 'eddies', space: 'ground', dur, glow: 0,
        pos: u => [side * (0.86 + opening) * 0.5 * arch(u), 0],
        size: [u => 0.77 * reveal(u), u => 0.19 * reveal(u)],
        color: 'primary', color2: 'accent', p: { radius: u => 0.7 + 0.12 * Math.sin(tide(u) + side), width: 0.115, bloom: 0.3 },
      });
    }
    fx.shape(archWater, {
      name: 'water', dur, pos: center, size: arch, alpha: dissolve, color: 'primary', color2: 'secondary', color3: 'core', glow: 0,
      p: { opening, tide, beams },
    });
    fx.shape(sunkenVault, {
      name: 'arch', dur, pos: center, size: arch, alpha: dissolve, color: 'accent', color2: 'secondary', color3: 'primary', glow: 0,
      p: { opening, tide, cut: 2 * Math.round((blocks - 1) / 2) + 1 },
    });
    for (const side of [-1, 1]) {
      fx.field({
        name: 'bubbles', sprite: 'mote', count: Math.round(0.5 * bubbles * fx.intensity), at: 0.4 + 0.09 * side, emit: 1.79,
        from3d: { shape: 'sphere', at: [side * opening * 1.6 * k, 0.61 * k, 0], r: 0.25 * k },
        life: [0.78, 1.12], gravity: -3.8 * k, drag: 0.36, speed: [0.04, 0.24],
        flow: { strength: 0.18, scale: 0.5, z: 0.24 }, size: [0.05 * k, 0.094 * k],
        sizeOver: u => smooth(u / 0.18) * smooth((1 - u) / 0.32), color: ['accent', 'core', 'primary'], glow: 0.28,
      });
    }
    const progress = (u: number) => clamp01((u - 0.48) / crossing + 0.5);
    const swing = (u: number) => (progress(u) - 0.5) * TAU * (calm ? 0.35 : beats) + 0.17 * phase;
    const x = (u: number) => (progress(u) - 0.5) * (calm ? 1.1 : 4.08);
    const z = (u: number) => 0.52 * Math.sin(progress(u) * Math.PI) + yaw * x(u);
    const perspective = (u: number) => 1 / (1.07 - 0.21 * z(u));
    fx.shape(turtleShade, {
      name: 'shadow', dur, color: 'secondary', color2: 'primary', color3: 'accent', glow: 0,
      size: u => size * k * perspective(u) * smooth((progress(u) - 0.042) / 0.155) * smooth((0.939 - progress(u)) / 0.155),
      pos: u => [reveal(u) * x(u) * perspective(u), reveal(u) * (1.89 + height + yaw * x(u) + 0.18 * z(u) - 0.07 * Math.cos(swing(u)))],
      rot: u => yaw + 0.09 - 0.095 * x(u),
      p: { span, tide, tint: fx.recoloured('shadow', true) ? 0.84 : 0.064,
        strokeAngle: u => -0.15 + (calm ? 0.15 : 0.61) * Math.cos(swing(u)),
        bank: u => (calm ? 0.1 : 0.56) * Math.sin(swing(u)) },
    });
    fx.sound('whoosh', { at: 0.35 * dur, pitch: 0.54, volume: 0.18 });
  },
});
